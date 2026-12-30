import {
  editorSessionAtom,
  litPadsAtom,
  patternSelectionAtom,
  playbackSourceAtom,
} from '~/atoms/editor';
import { GROUPS } from '~/lib/constants';
import { EditorDoc, getPad, getScenes, getTicksPerBar, hasPattern } from '~/lib/editor/doc';
import { decodePad } from '~/lib/editor/pads';
import { getPatternName, TICKS_PER_QUARTER } from '~/lib/editor/patterns';
import { getCachedNotes, locatePlayback, PlaybackSource } from '~/lib/editor/playback';
import { FADER_DEFAULT, getFader } from '~/lib/editor/projectSettings';
import { store } from '~/lib/store';
import { Group } from '~/types/types';
import { getAudioContext, playPad, prepareSound, startAudio, stopAllVoices } from './player';

const TICK_MS = 25;
const LOOKAHEAD_SECONDS = 0.15;
const HIDDEN_LOOKAHEAD_SECONDS = 1.8;
const START_DELAY_SECONDS = 0.08;
const LIT_MS = 120;
const LEVEL_FADER = 0;

type ScheduledNote = { group: Group; pad: number; note: number; velocity: number; length: number };

export function getGroupLevel(doc: EditorDoc, group: Group) {
  const level = doc.settings ? getFader(doc.settings, group, LEVEL_FADER) : FADER_DEFAULT;
  return level === FADER_DEFAULT ? 1 : level;
}

export function prepareDoc(doc: EditorDoc) {
  const slots = new Set(Object.values(doc.pads).map((raw) => decodePad(raw).soundId));
  slots.delete(0);
  return Promise.all([...slots].map(prepareSound));
}

const litTimers = new Map<string, ReturnType<typeof setTimeout>>();

export function lightPad(group: Group, pad: number) {
  const key = `${group}-${pad}`;
  clearTimeout(litTimers.get(key));
  store.set(litPadsAtom, (lit) => new Set(lit).add(key));
  litTimers.set(
    key,
    setTimeout(() => {
      litTimers.delete(key);
      store.set(litPadsAtom, (lit) => new Set([...lit].filter((other) => other !== key)));
    }, LIT_MS),
  );
}

function followSelection(doc: EditorDoc): PlaybackSource {
  const { group, index, scene } = store.get(patternSelectionAtom);
  const scenes = getScenes(doc);
  const isUsedBy = (number: number) => scenes[number - 1]?.patterns[group] === index;
  if (isUsedBy(scene) || !hasPattern(doc, group, index)) {
    return { type: 'scene', scene: scenes[scene - 1] ? scene : 1 };
  }
  const other = scenes.find(({ number }) => isUsedBy(number));
  return other ? { type: 'scene', scene: other.number } : { type: 'pattern', group, index };
}

function updateSource(doc: EditorDoc, isSong: boolean) {
  const source: PlaybackSource = isSong ? { type: 'song' } : followSelection(doc);
  const current = store.get(playbackSourceAtom);
  if (JSON.stringify(source) !== JSON.stringify(current)) {
    store.set(playbackSourceAtom, source);
  }
  return source;
}

function collectNotes(doc: EditorDoc, source: PlaybackSource, from: number, to: number) {
  const found: { tick: number; note: ScheduledNote }[] = [];
  let position = from;

  while (position < to) {
    const at = locatePlayback(doc, source, position);
    if (!at) {
      break;
    }
    const end = Math.min(to, position + at.length - at.tick);
    for (const { id: group } of GROUPS) {
      const pattern = doc.patterns[getPatternName(group, at.scene.patterns[group])];
      if (!pattern) {
        continue;
      }
      const length = pattern.bars * getTicksPerBar(at.scene.timeSignature);
      for (const { tick, pad, note, velocity, duration } of getCachedNotes(pattern)) {
        if (tick >= length) {
          continue;
        }
        const wait = (((tick - at.tick) % length) + length) % length;
        for (let next = position + wait; next < end; next += length) {
          found.push({ tick: next, note: { group, pad, note, velocity, length: duration } });
        }
      }
    }
    position = end;
  }
  return found.sort((a, b) => a.tick - b.tick);
}

export function createPreviewTransport(initialBpm: number, isSong: boolean) {
  let bpm = initialBpm;
  let timer: ReturnType<typeof setInterval> | null = null;
  let anchorTime = 0;
  let anchorTick = 0;
  let scheduledTo = 0;
  const lights = new Set<ReturnType<typeof setTimeout>>();

  const getTicksPerSecond = () => (bpm * TICKS_PER_QUARTER) / 60;
  const getTickAt = (time: number) => anchorTick + (time - anchorTime) * getTicksPerSecond();
  const getTimeAt = (tick: number) => anchorTime + (tick - anchorTick) / getTicksPerSecond();

  const tick = () => {
    const doc = store.get(editorSessionAtom)?.doc;
    if (!doc) {
      return;
    }
    const context = getAudioContext();
    const source = updateSource(doc, isSong);
    const now = context.currentTime;
    const lookahead = document.hidden ? HIDDEN_LOOKAHEAD_SECONDS : LOOKAHEAD_SECONDS;
    const from = Math.max(scheduledTo, getTickAt(now - LOOKAHEAD_SECONDS));
    const to = getTickAt(now + lookahead);
    if (to <= from) {
      return;
    }
    scheduledTo = to;

    for (const { tick: noteTick, note } of collectNotes(doc, source, from, to)) {
      const raw = getPad(doc, note.group, note.pad);
      if (!raw || decodePad(raw).soundId === 0) {
        continue;
      }
      const at = getTimeAt(noteTick);
      playPad({
        ...note,
        raw,
        at,
        duration: note.length / getTicksPerSecond(),
        level: getGroupLevel(doc, note.group),
        bpm,
      });
      const light = setTimeout(
        () => {
          lights.delete(light);
          lightPad(note.group, note.pad);
        },
        Math.max(0, (at - now) * 1000),
      );
      lights.add(light);
    }
  };

  return {
    prepare: async () => {
      const doc = store.get(editorSessionAtom)?.doc;
      await startAudio();
      if (doc) {
        await prepareDoc(doc);
      }
    },
    setBpm: (value: number) => {
      const time = Math.max(anchorTime, getAudioContext().currentTime);
      const position = getTickAt(time);
      bpm = value;
      anchorTime = time;
      anchorTick = position;
    },
    start: () => {
      stopAllVoices();
      anchorTime = getAudioContext().currentTime + START_DELAY_SECONDS;
      anchorTick = 0;
      scheduledTo = 0;
      timer = setInterval(tick, TICK_MS);
      document.addEventListener('visibilitychange', tick);
      tick();
    },
    getTicks: () => {
      if (timer === null) {
        return null;
      }
      return Math.max(0, getTickAt(getAudioContext().currentTime));
    },
    dispose: () => {
      if (timer !== null) {
        clearInterval(timer);
        document.removeEventListener('visibilitychange', tick);
        timer = null;
      }
      for (const light of lights) {
        clearTimeout(light);
      }
      stopAllVoices();
      store.set(playbackSourceAtom, null);
      return 0;
    },
  };
}
