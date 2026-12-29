import { Group } from '~/types/types';

export type PatternDialect = 'legacy' | 'extended' | 'compact';

export type PatternEvent = {
  id: number;
  raw: Uint8Array;
};

export type PatternDoc = {
  dialect: PatternDialect;
  bars: number;
  events: PatternEvent[];
};

export type EditorNote = {
  id: number;
  tick: number;
  pad: number;
  note: number;
  velocity: number;
  duration: number;
};

export const TICKS_PER_QUARTER = 96;
export const MAX_BARS = 99;
const NOTE_SIZE = 8;
const COMPACT_NOTE_SIZE = 7;
const COMPACT_OTHER_SIZE = 6;
const MAX_LEGACY_EVENTS = 255;
const MAX_EVENTS = 65535;

let nextEventId = 1;

function createEvent(raw: Uint8Array): PatternEvent {
  return { id: nextEventId++, raw };
}

function readU16(bytes: Uint8Array, offset: number) {
  return bytes[offset] | (bytes[offset + 1] << 8);
}

function writeU16(bytes: Uint8Array, offset: number, value: number) {
  bytes[offset] = value & 0xff;
  bytes[offset + 1] = value >> 8;
}

export function getPatternName(group: Group, index: number) {
  return `patterns/${group}${String(index).padStart(2, '0')}`;
}

function sliceEvents(data: Uint8Array, offset: number) {
  const events: PatternEvent[] = [];
  for (let i = offset; i < data.length; i += NOTE_SIZE) {
    events.push(createEvent(data.slice(i, i + NOTE_SIZE)));
  }
  return events;
}

export function decodePattern(data: Uint8Array): PatternDoc | null {
  if (data.length < 4 || data[1] < 1 || data[1] > MAX_BARS) {
    return null;
  }

  if (data[0] === 0) {
    if (data.length !== 4 + readU16(data, 2) * NOTE_SIZE) {
      return null;
    }
    return { dialect: 'legacy', bars: data[1], events: sliceEvents(data, 4) };
  }

  if (data[0] !== 1) {
    return null;
  }

  if (data.length >= 6 && data[2] === 255 && data[3] === 255) {
    if (data.length !== 6 + readU16(data, 4) * NOTE_SIZE) {
      return null;
    }
    return { dialect: 'extended', bars: data[1], events: sliceEvents(data, 6) };
  }

  const events: PatternEvent[] = [];
  let offset = 4;
  while (offset < data.length) {
    const kind = data[offset + 2] % 8;
    const size = kind === 0 ? COMPACT_NOTE_SIZE : kind === 1 ? COMPACT_OTHER_SIZE : 0;
    if (size === 0 || offset + size > data.length) {
      return null;
    }
    events.push(createEvent(data.slice(offset, offset + size)));
    offset += size;
  }

  return events.length === readU16(data, 2) ? { dialect: 'compact', bars: data[1], events } : null;
}

export function encodePattern({ dialect, bars, events }: PatternDoc) {
  const header =
    dialect === 'extended'
      ? new Uint8Array([1, bars, 255, 255, 0, 0])
      : new Uint8Array([dialect === 'legacy' ? 0 : 1, bars, 0, 0]);
  writeU16(header, dialect === 'extended' ? 4 : 2, events.length);

  const sorted = events.toSorted((a, b) => readU16(a.raw, 0) - readU16(b.raw, 0));
  const result = new Uint8Array(header.length + sorted.reduce((sum, e) => sum + e.raw.length, 0));
  result.set(header);
  let offset = header.length;
  for (const { raw } of sorted) {
    result.set(raw, offset);
    offset += raw.length;
  }

  return result;
}

export function isNoteEvent({ raw }: PatternEvent) {
  return raw[2] % 8 === 0;
}

export function getNotes(pattern: PatternDoc): EditorNote[] {
  return pattern.events.filter(isNoteEvent).map(({ id, raw }) => ({
    id,
    tick: readU16(raw, 0),
    pad: raw[2] / 8,
    note: raw[3],
    velocity: raw[4],
    duration: readU16(raw, 5),
  }));
}

export function countOtherEvents(pattern: PatternDoc) {
  return pattern.events.filter((event) => !isNoteEvent(event)).length;
}

export function getMaxEvents(dialect: PatternDialect) {
  return dialect === 'legacy' ? MAX_LEGACY_EVENTS : MAX_EVENTS;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, Math.round(value)));
}

function writeNote(raw: Uint8Array, note: Omit<EditorNote, 'id'>, limits: NoteLimits) {
  writeU16(raw, 0, clamp(note.tick, 0, Math.min(limits.length - 1, 0xffff)));
  raw[2] = clamp(note.pad, 0, 11) * 8;
  raw[3] = clamp(note.note, 0, 127);
  raw[4] = clamp(note.velocity, 1, 127);
  writeU16(raw, 5, clamp(note.duration, 1, limits.bar));
  return raw;
}

export type NoteLimits = {
  length: number;
  bar: number;
};

export function addNotes(
  pattern: PatternDoc,
  notes: Omit<EditorNote, 'id'>[],
  limits: NoteLimits,
): { pattern: PatternDoc; ids: number[] } {
  const size = pattern.dialect === 'compact' ? COMPACT_NOTE_SIZE : NOTE_SIZE;
  const created = notes.map((note) => createEvent(writeNote(new Uint8Array(size), note, limits)));

  return {
    pattern: { ...pattern, events: [...pattern.events, ...created] },
    ids: created.map((event) => event.id),
  };
}

export function updateNotes(
  pattern: PatternDoc,
  ids: Set<number>,
  change: (note: EditorNote) => Partial<EditorNote>,
  limits: NoteLimits,
): PatternDoc {
  const notes = new Map(getNotes(pattern).map((note) => [note.id, note]));

  return {
    ...pattern,
    events: pattern.events.map((event) => {
      const note = notes.get(event.id);
      if (!note || !ids.has(event.id)) {
        return event;
      }
      return {
        id: event.id,
        raw: writeNote(event.raw.slice(), { ...note, ...change(note) }, limits),
      };
    }),
  };
}

export function copyNotes(
  pattern: PatternDoc,
  notes: EditorNote[],
  limits: NoteLimits,
): { pattern: PatternDoc; ids: number[] } {
  const raws = new Map(pattern.events.map((event) => [event.id, event.raw]));
  const created = notes.flatMap((note) => {
    const raw = raws.get(note.id);
    return raw ? [createEvent(writeNote(raw.slice(), note, limits))] : [];
  });

  return {
    pattern: { ...pattern, events: [...pattern.events, ...created] },
    ids: created.map((event) => event.id),
  };
}

export function removeNotes(pattern: PatternDoc, ids: Set<number>): PatternDoc {
  return { ...pattern, events: pattern.events.filter((event) => !ids.has(event.id)) };
}

export function setPatternBars(pattern: PatternDoc, bars: number, ticksPerBar: number): PatternDoc {
  const newBars = clamp(bars, 1, MAX_BARS);

  return {
    ...pattern,
    bars: newBars,
    events: pattern.events.filter(
      (event) => newBars >= pattern.bars || readU16(event.raw, 0) < newBars * ticksPerBar,
    ),
  };
}

export function clonePattern(pattern: PatternDoc): PatternDoc {
  return { ...pattern, events: pattern.events.map((event) => createEvent(event.raw.slice())) };
}
