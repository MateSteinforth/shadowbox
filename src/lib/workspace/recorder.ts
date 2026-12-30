import { editorSessionAtom } from '~/atoms/editor';
import { isRecordingAtom, recordGridAtom } from '~/atoms/timing';
import { createEmptyPattern, EditorDoc, getTicksPerBar } from '~/lib/editor/doc';
import {
  addNotes,
  getMaxEvents,
  getNotes,
  getPatternName,
  removeNotes,
} from '~/lib/editor/patterns';
import { locatePlayback, PlaybackSource } from '~/lib/editor/playback';
import { quantizeTick, STRAIGHT } from '~/lib/editor/timing';
import { store } from '~/lib/store';
import { showToast } from '~/lib/toast';
import { Group } from '~/types/types';

const MAX_HISTORY = 100;
const DEFAULT_LENGTH = 24;

export type Hit = { group: Group; pad: number; note: number; velocity: number };

type TakeNote = Hit & {
  name: string;
  tick: number;
  playedAt: number;
  targetAt: number;
  duration: number | null;
  bars: number;
  bar: number;
};

export function createTake() {
  let waiting: TakeNote[] = [];
  let lastDoc: EditorDoc | null = null;

  const write = (entry: TakeNote) => {
    const { name, pad, note, velocity, tick, duration, bars, bar } = entry;
    store.set(editorSessionAtom, (session) => {
      if (!session) {
        return session;
      }
      const { doc } = session;
      const pattern = doc.patterns[name] ?? createEmptyPattern(doc, bars);
      const limits = { length: pattern.bars * bar, bar };
      const replaced = getNotes(pattern).filter(
        (other) => other.pad === pad && other.note === note && other.tick === tick,
      );
      const base = removeNotes(pattern, new Set(replaced.map(({ id }) => id)));
      if (base.events.length >= getMaxEvents(base.dialect)) {
        store.set(isRecordingAtom, false);
        showToast('This pattern is full, so the recording stopped.', 'error');
        return session;
      }
      const result = addNotes(
        base,
        [{ pad, note, velocity, tick, duration: duration ?? DEFAULT_LENGTH }],
        limits,
      );
      const next = { ...doc, patterns: { ...doc.patterns, [name]: result.pattern } };
      const isSameTake = doc === lastDoc;
      lastDoc = next;
      return {
        ...session,
        doc: next,
        past: isSameTake ? session.past : [...session.past, doc].slice(-MAX_HISTORY),
        future: [],
      };
    });
  };

  const flush = (scheduledTo: number) => {
    const ready = waiting.filter(
      ({ duration, targetAt }) => duration !== null && targetAt < scheduledTo,
    );
    waiting = waiting.filter((entry) => !ready.includes(entry));
    for (const entry of ready) {
      write(entry);
    }
  };

  const press = (doc: EditorDoc, source: PlaybackSource, hit: Hit, position: number) => {
    const grid = store.get(recordGridAtom);
    if (position < -(grid || DEFAULT_LENGTH) / 2) {
      return null;
    }
    const playedAt = Math.max(0, position);
    const at = locatePlayback(doc, source, playedAt);
    const index = at?.scene.patterns[hit.group];
    if (!at || !index) {
      return null;
    }
    const name = getPatternName(hit.group, index);
    const bar = getTicksPerBar(at.scene.timeSignature);
    const bars = doc.patterns[name]?.bars ?? Math.round(at.length / bar);
    const length = bars * bar;
    const local = at.tick % length;
    const snapped = grid
      ? quantizeTick(local, { grid, strength: 1, swing: STRAIGHT })
      : Math.round(local);
    const entry: TakeNote = {
      ...hit,
      name,
      tick: snapped % length,
      playedAt,
      targetAt: playedAt + snapped - local,
      duration: null,
      bars,
      bar,
    };
    waiting.push(entry);
    return entry;
  };

  const release = (entry: TakeNote, position: number | null) => {
    entry.duration ??=
      position === null
        ? store.get(recordGridAtom) || DEFAULT_LENGTH
        : Math.max(1, position - entry.playedAt);
  };

  const finish = (position: number) => {
    for (const entry of waiting) {
      release(entry, position);
    }
    flush(Number.POSITIVE_INFINITY);
  };

  return { press, release, flush, finish };
}
