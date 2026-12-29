import { GROUPS } from '~/lib/constants';
import { Group } from '~/types/types';

export const MIN_BPM = 40;
export const MAX_BPM = 399;
export const FADER_DEFAULT = -1;
export const FADER_COUNT = 12;
export const EFFECT_COUNT = 7;
const BPM_OFFSET = 4;
const FADERS_OFFSET = 24;
const ASSIGNMENT_OFFSET = 216;
const SETTINGS_END = 220;
const EFFECT_TYPE_OFFSET = 4;
const EFFECT_X_OFFSET = 12;
const EFFECT_Y_OFFSET = 76;
const COMPRESSOR_OFFSET = 136;
const SIDECHAIN_OFFSET = 144;
const ROUTING_OFFSET = 152;
const DESTINATION_BIT = 0x8000;
const SOURCE_MASK = 0x0fff;
const SETTINGS_SIZES = [222, 224];
const EFFECT_SIZES = [144, 152, 160];

export type FaderParameter = {
  id: number;
  label: string;
  resting: number;
};

export const FADER_PARAMETERS: FaderParameter[] = [
  { id: 0, label: 'Level', resting: 1 },
  { id: 5, label: 'FX send', resting: 0 },
  { id: 8, label: 'Pan', resting: 0.5 },
  { id: 1, label: 'Pitch', resting: 0.5 },
  { id: 9, label: 'Tune', resting: 0.5 },
  { id: 3, label: 'Low pass', resting: 1 },
  { id: 4, label: 'High pass', resting: 0 },
  { id: 6, label: 'Attack', resting: 0 },
  { id: 7, label: 'Release', resting: 1 },
  { id: 2, label: 'Time', resting: 0.5 },
  { id: 10, label: 'Velocity', resting: 1 },
  { id: 11, label: 'Mod', resting: 0 },
];

export const EFFECT_CONTROLS = [
  ['X', 'Y'],
  ['Length', 'Feedback'],
  ['Length', 'Color'],
  ['Drive', 'Color'],
  ['Modulation', 'Feedback'],
  ['Cutoff', 'Resonance'],
  ['Drive', 'Speed'],
];

export type EffectSettings = {
  type: number;
  x: number;
  y: number;
  drive: number;
  speed: number;
  sidechain: {
    length: number;
    shape: number;
    routes: Record<Group, { isDestination: boolean; sources: number }>;
  } | null;
};

function getView(raw: Uint8Array) {
  return new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
}

function edit(raw: Uint8Array, change: (view: DataView) => void) {
  const copy = raw.slice();
  change(getView(copy));
  return copy.every((byte, index) => byte === raw[index]) ? raw : copy;
}

function getGroupIndex(group: Group) {
  return GROUPS.findIndex(({ id }) => id === group);
}

function getFaderOffset(group: Group, parameter: number) {
  return FADERS_OFFSET + (getGroupIndex(group) * FADER_COUNT + parameter) * 4;
}

export function isSettingsFile(name: string, data: Uint8Array) {
  return name === 'settings' && SETTINGS_SIZES.includes(data.length);
}

export function isEffectsFile(name: string, data: Uint8Array) {
  return name === 'fx_settings' && EFFECT_SIZES.includes(data.length);
}

export function clampBpm(bpm: number) {
  return Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(bpm * 100) / 100));
}

export function getBpm(settings: Uint8Array) {
  return Math.round(getView(settings).getFloat32(BPM_OFFSET, true) * 100) / 100;
}

export function setBpm(settings: Uint8Array, bpm: number) {
  return edit(settings, (view) => view.setFloat32(BPM_OFFSET, clampBpm(bpm), true));
}

export function getFader(settings: Uint8Array, group: Group, parameter: number) {
  return getView(settings).getFloat32(getFaderOffset(group, parameter), true);
}

export function setFader(settings: Uint8Array, group: Group, parameter: number, value: number) {
  return edit(settings, (view) => view.setFloat32(getFaderOffset(group, parameter), value, true));
}

export function getFaderAssignment(settings: Uint8Array, group: Group) {
  return settings[ASSIGNMENT_OFFSET + getGroupIndex(group)];
}

export function setFaderAssignment(settings: Uint8Array, group: Group, parameter: number) {
  return edit(settings, (view) =>
    view.setUint8(ASSIGNMENT_OFFSET + getGroupIndex(group), parameter),
  );
}

export function getEffects(raw: Uint8Array): EffectSettings {
  const view = getView(raw);
  const type = raw[EFFECT_TYPE_OFFSET];
  const bank = Math.max(0, Math.min(EFFECT_COUNT - 1, type) - 1) * 4;
  const routes = {} as Record<Group, { isDestination: boolean; sources: number }>;

  if (raw.length >= 160) {
    GROUPS.forEach(({ id }, index) => {
      const value = view.getUint16(ROUTING_OFFSET + index * 2, true);
      routes[id] = {
        isDestination: (value & DESTINATION_BIT) !== 0,
        sources: value & SOURCE_MASK,
      };
    });
  }

  return {
    type,
    x: view.getFloat32(EFFECT_X_OFFSET + bank, true),
    y: view.getFloat32(EFFECT_Y_OFFSET + bank, true),
    drive: view.getFloat32(COMPRESSOR_OFFSET, true),
    speed: view.getFloat32(COMPRESSOR_OFFSET + 4, true),
    sidechain:
      raw.length >= 160
        ? {
            length: view.getFloat32(SIDECHAIN_OFFSET, true),
            shape: view.getFloat32(SIDECHAIN_OFFSET + 4, true),
            routes,
          }
        : null,
  };
}

export function setEffectType(raw: Uint8Array, type: number) {
  return edit(raw, (view) => view.setUint8(EFFECT_TYPE_OFFSET, type));
}

export function setEffectControl(raw: Uint8Array, axis: 'x' | 'y', value: number) {
  const type = raw[EFFECT_TYPE_OFFSET];
  if (type < 1 || type >= EFFECT_COUNT) {
    return raw;
  }
  const offset = (axis === 'x' ? EFFECT_X_OFFSET : EFFECT_Y_OFFSET) + (type - 1) * 4;
  return edit(raw, (view) => view.setFloat32(offset, value, true));
}

export function setCompressor(raw: Uint8Array, control: 'drive' | 'speed', value: number) {
  return edit(raw, (view) =>
    view.setFloat32(COMPRESSOR_OFFSET + (control === 'drive' ? 0 : 4), value, true),
  );
}

export function setSidechain(raw: Uint8Array, control: 'length' | 'shape', value: number) {
  return edit(raw, (view) =>
    view.setFloat32(SIDECHAIN_OFFSET + (control === 'length' ? 0 : 4), value, true),
  );
}

function toggleRoute(raw: Uint8Array, group: Group, bit: number) {
  return edit(raw, (view) => {
    const offset = ROUTING_OFFSET + getGroupIndex(group) * 2;
    view.setUint16(offset, view.getUint16(offset, true) ^ bit, true);
  });
}

export function toggleSidechainSource(raw: Uint8Array, group: Group, pad: number) {
  return toggleRoute(raw, group, 1 << pad);
}

export function toggleSidechainDestination(raw: Uint8Array, group: Group) {
  return toggleRoute(raw, group, DESTINATION_BIT);
}

function isInRange(value: number, min: number, max: number) {
  return Number.isFinite(value) && value >= min && value <= max;
}

function hasChanged(original: Uint8Array, next: Uint8Array, offset: number, length: number) {
  return next
    .subarray(offset, offset + length)
    .some((byte, index) => byte !== original[offset + index]);
}

function hasInvalidFloat(
  original: Uint8Array,
  next: Uint8Array,
  from: number,
  to: number,
  isValid: (value: number) => boolean,
) {
  const view = getView(next);
  for (let offset = from; offset < to; offset += 4) {
    if (hasChanged(original, next, offset, 4) && !isValid(view.getFloat32(offset, true))) {
      return true;
    }
  }
  return false;
}

export function validateSettings(original: Uint8Array, next: Uint8Array) {
  if (original.length !== next.length) {
    return ['settings: wrong size.'];
  }

  const problems: string[] = [];
  const isProtectedChanged =
    hasChanged(original, next, 0, BPM_OFFSET) ||
    hasChanged(original, next, BPM_OFFSET + 4, FADERS_OFFSET - BPM_OFFSET - 4) ||
    hasChanged(original, next, SETTINGS_END, original.length - SETTINGS_END);

  if (isProtectedChanged) {
    problems.push('settings: a protected value was changed.');
  }
  if (
    hasInvalidFloat(original, next, BPM_OFFSET, BPM_OFFSET + 4, (value) =>
      isInRange(value, MIN_BPM, MAX_BPM),
    )
  ) {
    problems.push(`The tempo must be between ${MIN_BPM} and ${MAX_BPM}.`);
  }
  if (
    hasInvalidFloat(
      original,
      next,
      FADERS_OFFSET,
      ASSIGNMENT_OFFSET,
      (value) => value === FADER_DEFAULT || isInRange(value, 0, 1),
    )
  ) {
    problems.push('A fader has an invalid value.');
  }
  for (let offset = ASSIGNMENT_OFFSET; offset < SETTINGS_END; offset++) {
    if (next[offset] !== original[offset] && next[offset] >= FADER_COUNT) {
      problems.push('A fader has an invalid assignment.');
    }
  }
  return problems;
}

export function validateEffects(original: Uint8Array, next: Uint8Array) {
  if (original.length !== next.length) {
    return ['fx_settings: wrong size.'];
  }

  const problems: string[] = [];
  const bankSize = (EFFECT_COUNT - 1) * 4;
  const editable = [
    [EFFECT_TYPE_OFFSET, EFFECT_TYPE_OFFSET + 1],
    [EFFECT_X_OFFSET, EFFECT_X_OFFSET + bankSize],
    [EFFECT_Y_OFFSET, EFFECT_Y_OFFSET + bankSize],
    [COMPRESSOR_OFFSET, original.length],
  ];
  const isProtectedChanged = next.some(
    (byte, index) =>
      byte !== original[index] && !editable.some(([from, to]) => index >= from && index < to),
  );
  const isNormalized = (value: number) => isInRange(value, 0, 1);

  if (isProtectedChanged) {
    problems.push('fx_settings: a protected value was changed.');
  }
  if (
    next[EFFECT_TYPE_OFFSET] !== original[EFFECT_TYPE_OFFSET] &&
    next[EFFECT_TYPE_OFFSET] >= EFFECT_COUNT
  ) {
    problems.push('The effect type is invalid.');
  }
  if (
    hasInvalidFloat(original, next, EFFECT_X_OFFSET, EFFECT_X_OFFSET + bankSize, isNormalized) ||
    hasInvalidFloat(original, next, EFFECT_Y_OFFSET, EFFECT_Y_OFFSET + bankSize, isNormalized) ||
    hasInvalidFloat(
      original,
      next,
      COMPRESSOR_OFFSET,
      Math.min(original.length, ROUTING_OFFSET),
      isNormalized,
    )
  ) {
    problems.push('An effect setting is out of range.');
  }
  return problems;
}
