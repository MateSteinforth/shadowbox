import { getResampledLength, resample } from '../audio/resample';
import { Waveform } from './samples';

export const KIT_SIZE = 12;
export const KIT_SAMPLE_RATE = 46875;
export const MAX_SLOT = 999;
export const DEFAULT_FIRST_SLOT = 700;
export const MAX_NAME_LENGTH = 16;
export const MAX_STORAGE_BYTES = 128_000_000;
export const MAX_FRAMES = 0xffffff;
export const MAX_TUNE = 12;
const NORMALIZED_PEAK = 0.98;
const AUDIO_EXTENSION = /\.(wav|mp3|m4a|aac|flac|ogg|opus|webm|aif|aiff)$/i;

export type KitPad = {
  id: string;
  name: string;
  waveform: Waveform;
  isStereo: boolean;
  start: number;
  end: number;
  gain: number | null;
  tune: number;
  sentSlot: number | null;
};

export type Kit = (KitPad | null)[];

export const EMPTY_KIT: Kit = Array.from({ length: KIT_SIZE }, () => null);

export function isAudioFile(file: File) {
  return file.type.startsWith('audio/') || AUDIO_EXTENSION.test(file.name);
}

export function cleanName(name: string) {
  return name
    .normalize('NFKD')
    .replace(/[^\x20-\x7e]/g, '')
    .replace(/["\\]/g, '')
    .slice(0, MAX_NAME_LENGTH)
    .trimEnd();
}

function getPeaks(channels: Float32Array[]) {
  if (channels.length === 1) {
    return channels[0];
  }
  return channels[0].map((value, frame) => {
    const other = channels[1][frame];
    return Math.abs(other) > Math.abs(value) ? other : value;
  });
}

export async function createKitPad(file: File): Promise<KitPad> {
  const context = new OfflineAudioContext(1, 1, KIT_SAMPLE_RATE);
  let buffer: AudioBuffer;
  try {
    buffer = await context.decodeAudioData(await file.arrayBuffer());
  } catch {
    throw new Error(`${file.name} could not be read. Try a WAV or MP3 file.`);
  }
  if (buffer.length === 0) {
    throw new Error(`${file.name} is empty.`);
  }
  if (buffer.length > MAX_FRAMES) {
    throw new Error(`${file.name} is too long. The limit is about 5 minutes.`);
  }

  const left = buffer.getChannelData(0).slice();
  const right = buffer.numberOfChannels > 1 ? buffer.getChannelData(1).slice() : null;
  const isStereo = !!right?.some((value, frame) => Math.abs(value - left[frame]) > 1e-4);
  const channels = right && isStereo ? [left, right] : [left];

  return {
    id: crypto.randomUUID(),
    name: cleanName(file.name.replace(/\.[^.]+$/, '')).trim() || 'sample',
    waveform: { peaks: getPeaks(channels), channels },
    isStereo,
    start: 0,
    end: buffer.length,
    gain: null,
    tune: 0,
    sentSlot: null,
  };
}

export function encodePcm(channels: Float32Array[]) {
  const frames = channels[0].length;
  const result = new Uint8Array(frames * channels.length * 2);
  const view = new DataView(result.buffer);

  for (let frame = 0; frame < frames; frame++) {
    channels.forEach((channel, index) => {
      const value = Math.max(-32768, Math.min(32767, Math.round(channel[frame] * 32768)));
      view.setInt16((frame * channels.length + index) * 2, value, true);
    });
  }

  return result;
}

function getPeak(channels: Float32Array[]) {
  return channels.reduce(
    (peak, channel) => channel.reduce((max, value) => Math.max(max, Math.abs(value)), peak),
    0,
  );
}

function mixToMono(channels: Float32Array[]) {
  const [left, right] = channels;
  return right ? new Float32Array(left.map((value, frame) => (value + right[frame]) / 2)) : left;
}

function getSpeed({ tune }: KitPad) {
  return 2 ** (tune / 12);
}

export function getKitPadMono({
  waveform,
  start,
  end,
}: Pick<KitPad, 'waveform' | 'start' | 'end'>) {
  return mixToMono(waveform.channels.map((channel) => channel.subarray(start, end)));
}

export function renderKitPad(pad: KitPad): Float32Array<ArrayBuffer>[] {
  const { waveform, isStereo, start, end, gain } = pad;
  const speed = getSpeed(pad);
  const resampled = waveform.channels.map((channel) => resample(channel, start, end, speed));
  const channels = isStereo ? resampled : [new Float32Array(mixToMono(resampled))];
  if (gain === null) {
    return channels;
  }

  const limited = Math.min(gain, NORMALIZED_PEAK / (getPeak(channels) || 1));
  return channels.map((channel) => channel.map((value) => value * limited));
}

export function getNormalizeGain(pad: KitPad) {
  const { waveform, isStereo, start, end } = pad;
  const peak = getPeak(
    isStereo
      ? waveform.channels.map((channel) => channel.subarray(start, end))
      : [getKitPadMono(pad)],
  );
  return peak > 0 ? NORMALIZED_PEAK / peak : null;
}

export function getKitPadFrames(pad: KitPad) {
  return getResampledLength(pad.end - pad.start, getSpeed(pad));
}

export function getKitPadChannelCount({ isStereo, waveform }: KitPad) {
  return isStereo ? waveform.channels.length : 1;
}

export function getKitPadSize(pad: KitPad) {
  return getKitPadFrames(pad) * 2 * getKitPadChannelCount(pad);
}

export function sliceKitPad(pad: KitPad, starts: number[]): KitPad[] {
  return starts.map((start, index) => {
    const suffix = ` ${index + 1}`;
    return {
      ...pad,
      id: crypto.randomUUID(),
      name: `${pad.name.slice(0, MAX_NAME_LENGTH - suffix.length).trimEnd()}${suffix}`,
      start,
      end: starts[index + 1] ?? pad.end,
      sentSlot: null,
    };
  });
}

export function planSlots({
  kit,
  firstSlot,
  shouldSkipUsed,
  usedSizes,
}: {
  kit: Kit;
  firstSlot: number;
  shouldSkipUsed: boolean;
  usedSizes: Map<number, number>;
}) {
  const reused = kit.map((pad) =>
    pad && pad.sentSlot !== null && usedSizes.get(pad.sentSlot) === getKitPadSize(pad)
      ? pad.sentSlot
      : null,
  );
  let next = firstSlot;

  const slots = kit.map((pad, index) => {
    if (!pad || reused[index] !== null) {
      return pad ? reused[index] : null;
    }
    while (reused.includes(next) || (shouldSkipUsed && usedSizes.has(next))) {
      next += 1;
    }
    return next++;
  });

  return {
    slots,
    reused,
    overwritten: slots.filter(
      (slot, index): slot is number =>
        slot !== null && reused[index] === null && usedSizes.has(slot),
    ),
    isValid: slots.every((slot) => slot === null || slot <= MAX_SLOT),
  };
}

export function planFreeSlots(kit: Kit, usedSizes: Map<number, number>, usedBytes: number) {
  const getPlan = (firstSlot: number) =>
    planSlots({ kit, firstSlot, shouldSkipUsed: true, usedSizes });
  const preferred = getPlan(DEFAULT_FIRST_SLOT);
  const plan = preferred.isValid ? preferred : getPlan(1);
  const size = kit.reduce((sum, pad) => sum + (pad ? getKitPadSize(pad) : 0), 0);
  if (!plan.isValid || usedBytes + size > MAX_STORAGE_BYTES) {
    throw new Error('The device has no room for this. Delete some samples first.');
  }
  return plan;
}
