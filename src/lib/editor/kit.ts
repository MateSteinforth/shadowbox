import { Waveform } from './samples';

export const KIT_SIZE = 12;
export const KIT_SAMPLE_RATE = 46875;
export const MAX_SLOT = 999;
export const DEFAULT_FIRST_SLOT = 700;
export const MAX_NAME_LENGTH = 20;
export const MAX_STORAGE_BYTES = 128_000_000;
const MAX_FRAMES = 0xffffff;
const AUDIO_EXTENSION = /\.(wav|mp3|m4a|aac|flac|ogg|opus|webm|aif|aiff)$/i;

export type KitPad = {
  id: string;
  name: string;
  waveform: Waveform;
  isStereo: boolean;
  start: number;
  end: number;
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
    .slice(0, MAX_NAME_LENGTH);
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
    sentSlot: null,
  };
}

export function encodePcm(channels: Float32Array[], start: number, end: number) {
  const frames = end - start;
  const result = new Uint8Array(frames * channels.length * 2);
  const view = new DataView(result.buffer);

  for (let frame = 0; frame < frames; frame++) {
    channels.forEach((channel, index) => {
      const value = Math.max(-32768, Math.min(32767, Math.round(channel[start + frame] * 32768)));
      view.setInt16((frame * channels.length + index) * 2, value, true);
    });
  }

  return result;
}

export function getKitPadChannels({ waveform, isStereo }: KitPad): Float32Array[] {
  const [left, right] = waveform.channels;
  if (!right || isStereo) {
    return waveform.channels;
  }
  return [left.map((value, frame) => (value + right[frame]) / 2)];
}

export function getKitPadSize({ waveform, isStereo, start, end }: KitPad) {
  return (end - start) * 2 * (isStereo ? waveform.channels.length : 1);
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
