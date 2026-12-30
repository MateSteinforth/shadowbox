import { TESoundMetadata } from '~/lib/midi/types';
import { decodePadPitch } from '~/lib/parsers';
import { Group } from '~/types/types';

export const PAD_RECORD_MIN_SIZE = 26;
export const PLAY_MODES = ['oneshot', 'key', 'legato'] as const;
export const STRETCH_MODES = ['off', 'bpm', 'bars', 'rev'] as const;

const UNSET_TRIM = 0xffffff;

export type PadSettings = {
  soundId: number;
  midiChannel: number;
  trimStart: number;
  trimLength: number;
  bpm: number;
  volume: number;
  pitch: number;
  pan: number;
  attack: number;
  release: number;
  stretch: (typeof STRETCH_MODES)[number];
  isInMuteGroup: boolean;
  playMode: (typeof PLAY_MODES)[number];
  rootNote: number;
};

export function getPadFileName(group: Group, pad: number) {
  return `pads/${group}/p${String(pad + 1).padStart(2, '0')}`;
}

function toSigned(byte: number) {
  return byte > 127 ? byte - 256 : byte;
}

function getView(raw: Uint8Array) {
  return new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function decodePad(raw: Uint8Array): PadSettings {
  const view = getView(raw);
  const trimStart = raw[4] | (raw[5] << 8) | (raw[6] << 16);

  return {
    soundId: view.getUint16(1, true),
    midiChannel: raw[3],
    trimStart: trimStart === UNSET_TRIM ? 0 : trimStart,
    trimLength: raw[8] | (raw[9] << 8) | (raw[10] << 16),
    bpm: view.getFloat32(12, true),
    volume: raw[16],
    pitch: decodePadPitch(raw[17], raw[26] ?? 0),
    pan: toSigned(raw[18]),
    attack: raw[19],
    release: raw[20],
    stretch: STRETCH_MODES[raw[21]] ?? 'off',
    isInMuteGroup: raw[22] !== 0,
    playMode: PLAY_MODES[raw[23]] ?? 'oneshot',
    rootNote: raw[24],
  };
}

function writeU24(raw: Uint8Array, offset: number, value: number) {
  const safe = clamp(Math.round(value), 0, 0xffffff);
  raw[offset] = safe & 0xff;
  raw[offset + 1] = (safe >> 8) & 0xff;
  raw[offset + 2] = safe >> 16;
  raw[offset + 3] = 0;
}

export function patchPad(original: Uint8Array, change: Partial<PadSettings>) {
  const raw = original.slice();

  if (change.soundId !== undefined) {
    getView(raw).setUint16(1, clamp(change.soundId, 0, 999), true);
  }
  if (change.midiChannel !== undefined) {
    raw[3] = clamp(change.midiChannel, 0, 15);
  }
  if (change.trimStart !== undefined) {
    writeU24(raw, 4, change.trimStart);
  }
  if (change.trimLength !== undefined) {
    writeU24(raw, 8, Math.max(1, change.trimLength));
  }
  if (change.bpm !== undefined) {
    getView(raw).setFloat32(12, clamp(change.bpm, 1, 400), true);
  }
  if (change.volume !== undefined) {
    raw[16] = clamp(Math.round(change.volume), 0, 200);
  }
  if (change.pitch !== undefined) {
    const semitones = clamp(Math.round(change.pitch), -12, 12);
    raw[17] = semitones & 0xff;
    if (raw.length > 26) {
      raw[26] = 0;
    }
  }
  if (change.pan !== undefined) {
    raw[18] = clamp(Math.round(change.pan), -16, 16) & 0xff;
  }
  if (change.attack !== undefined) {
    raw[19] = clamp(Math.round(change.attack), 0, 255);
  }
  if (change.release !== undefined) {
    raw[20] = clamp(Math.round(change.release), 0, 255);
  }
  if (change.stretch !== undefined) {
    raw[21] = STRETCH_MODES.indexOf(change.stretch);
  }
  if (change.isInMuteGroup !== undefined) {
    raw[22] = change.isInMuteGroup ? raw[22] || 1 : 0;
  }
  if (change.playMode !== undefined) {
    raw[23] = PLAY_MODES.indexOf(change.playMode);
  }
  if (change.rootNote !== undefined) {
    raw[24] = clamp(Math.round(change.rootNote), 0, 127);
  }

  return raw;
}

export function getAssignmentChange(
  soundId: number,
  meta: TESoundMetadata,
  frames: number,
): Partial<PadSettings> {
  const playMode = PLAY_MODES.find((mode) => mode === meta['sound.playmode']);
  const rootNote = meta['sound.rootnote'];

  return {
    soundId,
    trimStart: 0,
    trimLength: frames,
    bpm: meta['sound.bpm'] > 0 ? meta['sound.bpm'] : 120,
    volume: 100,
    pitch: 0,
    attack: 0,
    release: 255,
    stretch: 'off',
    playMode: playMode ?? 'oneshot',
    rootNote: rootNote > 0 && rootNote <= 127 ? rootNote : 60,
  };
}
