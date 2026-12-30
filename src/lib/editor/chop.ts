import { Sound } from '~/types/types';
import { findSliceStarts, SliceMode } from '../audio/slices';
import { getKitPadMono, KitPad } from './kit';
import { getAssignmentChange, PadSettings } from './pads';
import { DEVICE_SAMPLE_RATE, getFrameCount, Waveform } from './samples';

export const MIN_CHOP_FRAMES = 256;

export type ChopSource = { type: 'device'; sound: Sound } | { type: 'file'; file: KitPad };

export type Chop = {
  source: ChopSource;
  start: number;
  end: number;
  cuts: number[];
  mode: SliceMode;
  count: number;
  isEdited: boolean;
};

export type ChopRange = {
  start: number;
  end: number;
};

export function getChopName({ source }: Chop) {
  return source.type === 'file' ? source.file.name : (source.sound.meta.name ?? 'Sample');
}

export function getChopSampleRate({ source }: Chop) {
  return source.type === 'file'
    ? DEVICE_SAMPLE_RATE
    : source.sound.meta.samplerate || DEVICE_SAMPLE_RATE;
}

function getMono(waveform: Waveform, start: number, end: number) {
  return getKitPadMono({ waveform, start, end });
}

export function findCuts(waveform: Waveform, sampleRate: number, chop: Chop) {
  const { start, end, mode, count } = chop;
  const starts = findSliceStarts(getMono(waveform, start, end), sampleRate, mode, count).map(
    (frame) => frame + start,
  );
  return cleanCuts(starts, start, end);
}

export function cleanCuts(cuts: number[], start: number, end: number) {
  const result: number[] = [];
  for (const cut of cuts.toSorted((a, b) => a - b)) {
    const previous = result.at(-1) ?? Number.NEGATIVE_INFINITY;
    if (cut >= start && cut <= end - MIN_CHOP_FRAMES && cut - previous >= MIN_CHOP_FRAMES) {
      result.push(cut);
    }
  }
  return result.length > 0 ? result : [start];
}

export function getChopRanges({ cuts, end }: Chop): ChopRange[] {
  return cuts.map((start, index) => ({ start, end: cuts[index + 1] ?? end }));
}

export function getChopPadChange(
  sound: Sound,
  { start, end }: ChopRange,
  { isInMuteGroup, playMode }: Pick<PadSettings, 'isInMuteGroup' | 'playMode'>,
): Partial<PadSettings> {
  const frames = getFrameCount(sound);
  const trimStart = Math.min(start, Math.max(0, frames - 1));
  return {
    ...getAssignmentChange(sound.id, sound.meta, frames),
    trimStart,
    trimLength: Math.min(end, frames) - trimStart,
    pan: 0,
    isInMuteGroup,
    playMode,
  };
}

export function createChop(source: ChopSource, start: number, end: number): Chop {
  return { source, start, end, cuts: [], mode: 'hits', count: 8, isEdited: false };
}
