import { Group } from '~/types/types';
import { ChopRange } from './chop';
import {
  createEmptyPattern,
  EditorDoc,
  getFreePatternIndex,
  getPad,
  getScenes,
  getTicksPerBar,
} from './doc';
import { decodePad } from './pads';
import { addNotes, getPatternName } from './patterns';
import { Waveform } from './samples';
import { setScenePattern } from './scenes';
import { quantizeTick, STRAIGHT } from './timing';

export const LOOP_BARS = [1, 2, 4, 8];
export const TIGHT_GRID = 24;
const FADE_SECONDS = 0.003;
const VELOCITY = 100;
const QUARTER_TICKS = 96;

export type ChopStep = {
  tick: number;
  duration: number;
  chop: number | null;
};

export type PatternTarget = {
  scene: number;
  index: number;
  isNew: boolean;
  ticksPerBar: number;
};

export function getLoopTempo(seconds: number, bars: number, ticksPerBar: number) {
  return (bars * ticksPerBar * 60) / (QUARTER_TICKS * seconds);
}

export function guessLoopBars(seconds: number, bpm: number, ticksPerBar: number) {
  const getDistance = (bars: number) =>
    Math.abs(Math.log2(getLoopTempo(seconds, bars, ticksPerBar) / bpm));
  return LOOP_BARS.reduce((best, bars) => (getDistance(bars) < getDistance(best) ? bars : best));
}

function setDurations(steps: { tick: number; chop: number | null }[], length: number): ChopStep[] {
  return steps
    .map((step, index) => ({ ...step, duration: (steps[index + 1]?.tick ?? length) - step.tick }))
    .filter(({ duration }) => duration > 0);
}

export function createSteps(ranges: ChopRange[], length: number, isTight: boolean): ChopStep[] {
  const first = ranges[0]?.start ?? 0;
  const frames = (ranges.at(-1)?.end ?? 0) - first;
  if (frames <= 0) {
    return [];
  }
  const steps = ranges.map(({ start }, chop) => {
    const tick = Math.round(((start - first) / frames) * length);
    return {
      chop,
      tick: isTight ? quantizeTick(tick, { grid: TIGHT_GRID, strength: 1, swing: STRAIGHT }) : tick,
    };
  });
  return setDurations(
    steps.filter(({ tick }) => tick < length),
    length,
  );
}

export function reverseSteps(steps: ChopStep[]): ChopStep[] {
  return steps.map((step, index) => ({ ...step, chop: steps[steps.length - 1 - index].chop }));
}

export function shuffleSteps(steps: ChopStep[]): ChopStep[] {
  const chops = steps.map(({ chop }) => chop);
  for (let index = chops.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [chops[index], chops[other]] = [chops[other], chops[index]];
  }
  const isSame = chops.every((chop, index) => chop === steps[index].chop);
  if (isSame && chops.length > 1) {
    chops.push(chops.shift() ?? null);
  }
  return steps.map((step, index) => ({ ...step, chop: chops[index] }));
}

export function stutterStep(steps: ChopStep[], index: number): ChopStep[] {
  const step = steps[index];
  const half = Math.round(step.duration / 2);
  return steps.toSpliced(
    index,
    1,
    { ...step, duration: half },
    { ...step, tick: step.tick + half, duration: step.duration - half },
  );
}

export function renderSteps(
  waveform: Waveform,
  sampleRate: number,
  ranges: ChopRange[],
  steps: ChopStep[],
  {
    length,
    bpm,
    shouldCut,
    isHeld,
  }: { length: number; bpm: number; shouldCut: boolean; isHeld: boolean },
) {
  const framesPerTick = (sampleRate * 60) / (bpm * QUARTER_TICKS);
  const total = Math.max(1, Math.round(length * framesPerTick));
  const fade = Math.round(FADE_SECONDS * sampleRate);
  const sounding = steps.filter(({ chop }) => chop !== null && ranges[chop]);

  return waveform.channels.map((source) => {
    const output = new Float32Array(total);
    sounding.forEach(({ chop, tick, duration }, index) => {
      const range = ranges[chop as number];
      const at = Math.round(tick * framesPerTick);
      const nextTick = sounding[index + 1]?.tick ?? sounding[0].tick + length;
      const limits = [range.end - range.start, total];
      if (shouldCut) {
        limits.push(Math.round((nextTick - tick) * framesPerTick));
      }
      if (isHeld) {
        limits.push(Math.round(duration * framesPerTick));
      }
      const frames = Math.min(...limits);
      for (let frame = 0; frame < frames; frame++) {
        const gain = Math.min(1, frame / fade, (frames - frame) / fade);
        output[(at + frame) % total] += (source[range.start + frame] ?? 0) * gain;
      }
    });
    return output;
  });
}

export function findPatternTarget(
  doc: EditorDoc,
  group: Group,
  sceneNumber: number,
): PatternTarget | null {
  const scenes = getScenes(doc);
  const scene = scenes[sceneNumber - 1] ?? scenes[0];
  if (!scene || Object.keys(doc.patterns).length === 0) {
    return null;
  }
  const ticksPerBar = getTicksPerBar(scene.timeSignature);
  const current = scene.patterns[group];
  const pattern = doc.patterns[getPatternName(group, current)];
  const isShared = scenes.some(
    (other) => other.number !== scene.number && other.patterns[group] === current,
  );
  if ((!pattern || pattern.events.length === 0) && !isShared) {
    return { scene: scene.number, index: current, isNew: false, ticksPerBar };
  }
  const index = getFreePatternIndex(doc, group);
  return index === null ? null : { scene: scene.number, index, isNew: true, ticksPerBar };
}

export function writeSteps(
  doc: EditorDoc,
  group: Group,
  firstPad: number,
  steps: ChopStep[],
  bars: number,
  { scene, index, ticksPerBar }: PatternTarget,
): EditorDoc {
  if (!doc.scenes) {
    return doc;
  }
  const notes = steps.flatMap(({ chop, tick, duration }) => {
    const pad = firstPad + (chop ?? 0);
    const raw = chop === null ? null : getPad(doc, group, pad);
    return raw
      ? [{ pad, tick, duration, velocity: VELOCITY, note: decodePad(raw).rootNote || 60 }]
      : [];
  });
  const { pattern } = addNotes(createEmptyPattern(doc, bars), notes, {
    length: bars * ticksPerBar,
    bar: ticksPerBar,
  });
  return {
    ...doc,
    patterns: { ...doc.patterns, [getPatternName(group, index)]: pattern },
    scenes: setScenePattern(doc.scenes, scene, group, index),
  };
}
