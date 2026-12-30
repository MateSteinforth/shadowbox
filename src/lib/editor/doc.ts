import { GROUPS } from '~/lib/constants';
import { getQuarterNotesPerBar } from '~/lib/exporters/utils';
import { Group, TimeSignature } from '~/types/types';
import {
  Archive,
  getEntryData,
  insertPatternEntry,
  parseArchive,
  replaceEntry,
  serializeArchive,
} from './archive';
import { getPadFileName, PAD_RECORD_MIN_SIZE } from './pads';
import {
  decodePattern,
  encodePattern,
  getMaxEvents,
  getNotes,
  getPatternName,
  PatternDoc,
  TICKS_PER_QUARTER,
} from './patterns';
import {
  isEffectsFile,
  isSettingsFile,
  validateEffects,
  validateSettings,
} from './projectSettings';
import { getScene, getSceneCount, getSong, SCENES_SIZE } from './scenes';

export type EditorDoc = {
  pads: Record<string, Uint8Array>;
  patterns: Record<string, PatternDoc>;
  scenes: Uint8Array | null;
  sceneCount: number;
  settings: Uint8Array | null;
  effects: Uint8Array | null;
};

export type EditorBase = {
  bytes: Uint8Array;
  archive: Archive;
  doc: EditorDoc;
  hasUnknownPatterns: boolean;
};

const PATTERN_NAME = /^patterns\/[abcd]\d{2}$/;
const PAD_NAME = /^pads\/[abcd]\/p\d{2}$/;

export function getTicksPerBar({ numerator, denominator }: TimeSignature) {
  return getQuarterNotesPerBar(numerator, denominator) * TICKS_PER_QUARTER;
}

export function loadEditorBase(bytes: Uint8Array): EditorBase {
  const archive = parseArchive(bytes);
  const doc: EditorDoc = {
    pads: {},
    patterns: {},
    scenes: null,
    sceneCount: 0,
    settings: null,
    effects: null,
  };
  let hasUnknownPatterns = false;

  for (const entry of archive.entries) {
    if (!entry.isFile) {
      continue;
    }

    const data = getEntryData(entry);
    if (PAD_NAME.test(entry.name) && data.length >= PAD_RECORD_MIN_SIZE) {
      doc.pads[entry.name] = data;
    } else if (PATTERN_NAME.test(entry.name)) {
      const pattern = decodePattern(data);
      if (pattern) {
        doc.patterns[entry.name] = pattern;
      } else {
        hasUnknownPatterns = true;
      }
    } else if (entry.name === 'scenes' && data.length === SCENES_SIZE) {
      doc.scenes = data;
    } else if (isSettingsFile(entry.name, data)) {
      doc.settings = data;
    } else if (isEffectsFile(entry.name, data)) {
      doc.effects = data;
    }
  }

  if (doc.scenes) {
    doc.sceneCount = getSceneCount(doc.scenes, (group, index) => hasPattern(doc, group, index));
  }

  return { bytes, archive, doc, hasUnknownPatterns };
}

export function hasPattern(doc: EditorDoc, group: Group, index: number) {
  return !!doc.patterns[getPatternName(group, index)];
}

export function getScenes(doc: EditorDoc) {
  const { scenes } = doc;
  if (!scenes) {
    return [];
  }

  return Array.from({ length: doc.sceneCount }, (_, i) => getScene(scenes, i + 1));
}

export function getPatternIndexes(doc: EditorDoc, group: Group) {
  return Object.keys(doc.patterns)
    .filter((name) => name.startsWith(`patterns/${group}`))
    .map((name) => Number(name.slice(-2)))
    .sort((a, b) => a - b);
}

export function getFreePatternIndex(doc: EditorDoc, group: Group) {
  const used = new Set([
    ...getPatternIndexes(doc, group),
    ...getScenes(doc).map((scene) => scene.patterns[group]),
  ]);
  for (let index = 1; index <= 99; index++) {
    if (!used.has(index)) {
      return index;
    }
  }
  return null;
}

export function createEmptyPattern(doc: EditorDoc, bars: number): PatternDoc {
  const existing = Object.values(doc.patterns)[0];
  if (!existing) {
    throw new Error('The project has no patterns yet. Record one on the device first.');
  }
  return { dialect: existing.dialect, bars, events: [] };
}

export function buildArchive(base: EditorBase, doc: EditorDoc) {
  let { archive } = base;

  for (const [name, raw] of Object.entries(doc.pads)) {
    if (raw !== base.doc.pads[name]) {
      archive = replaceEntry(archive, name, raw);
    }
  }

  for (const [name, pattern] of Object.entries(doc.patterns)) {
    if (!base.doc.patterns[name]) {
      archive = insertPatternEntry(archive, name, encodePattern(pattern));
    } else if (pattern !== base.doc.patterns[name]) {
      archive = replaceEntry(archive, name, encodePattern(pattern));
    }
  }

  if (doc.scenes && doc.scenes !== base.doc.scenes) {
    archive = replaceEntry(archive, 'scenes', doc.scenes);
  }
  if (doc.settings && doc.settings !== base.doc.settings) {
    archive = replaceEntry(archive, 'settings', doc.settings);
  }
  if (doc.effects && doc.effects !== base.doc.effects) {
    archive = replaceEntry(archive, 'fx_settings', doc.effects);
  }

  return serializeArchive(archive);
}

function isSame(a: Uint8Array, b: Uint8Array) {
  return a.length === b.length && a.every((byte, index) => byte === b[index]);
}

export function isSameArchive(a: Uint8Array, b: Uint8Array) {
  if (isSame(a, b)) {
    return true;
  }

  const filesA = parseArchive(a).entries.filter((entry) => entry.isFile);
  const filesB = new Map(
    parseArchive(b)
      .entries.filter((entry) => entry.isFile)
      .map((entry) => [entry.name, entry]),
  );

  return (
    filesA.length === filesB.size &&
    filesA.every((entry) => {
      const other = filesB.get(entry.name);
      return !!other && isSame(getEntryData(entry), getEntryData(other));
    })
  );
}

function validatePads(base: EditorBase, next: EditorBase) {
  return Object.entries(next.doc.pads).flatMap(([name, raw]) => {
    const original = base.doc.pads[name];
    if (!original || raw.length !== original.length) {
      return [`${name}: the pad record has the wrong size.`];
    }
    if (isSame(raw, original)) {
      return [];
    }
    const isTrimIntact = [7, 11].every(
      (offset) =>
        raw[offset] === original[offset] || (original[offset] === 255 && raw[offset] === 0),
    );
    if (raw[0] !== original[0] || !isTrimIntact) {
      return [`${name}: a protected value was changed.`];
    }
    return [];
  });
}

function validatePatterns(base: EditorBase, next: EditorBase) {
  const longestBar = Math.max(
    4 * TICKS_PER_QUARTER,
    ...getScenes(next.doc).map((scene) => getTicksPerBar(scene.timeSignature)),
  );
  const dialects = new Set(Object.values(base.doc.patterns).map((pattern) => pattern.dialect));

  return Object.entries(next.doc.patterns).flatMap(([name, pattern]) => {
    const original = base.doc.patterns[name];
    if (original && isSame(encodePattern(original), encodePattern(pattern))) {
      return [];
    }

    const problems: string[] = [];
    if (!dialects.has(pattern.dialect) || (original && original.dialect !== pattern.dialect)) {
      problems.push(`${name}: the pattern format does not match the project.`);
    }
    if (pattern.events.length > getMaxEvents(pattern.dialect)) {
      problems.push(`${name}: too many notes (${pattern.events.length}).`);
    }
    const isInvalid = getNotes(pattern).some(
      (note) =>
        note.pad > 11 ||
        note.note > 127 ||
        note.velocity < 1 ||
        note.velocity > 127 ||
        note.duration < 1 ||
        note.tick >= pattern.bars * longestBar,
    );
    if (isInvalid) {
      problems.push(`${name}: a note has an invalid value.`);
    }
    return problems;
  });
}

function validateScenes(base: EditorBase, next: EditorBase) {
  const { scenes } = next.doc;
  const original = base.doc.scenes;
  if (!scenes || !original || isSame(scenes, original)) {
    return scenes || !original ? [] : ['The scene list is missing.'];
  }

  const problems: string[] = [];
  const knownMissing = new Set(
    getScenes(base.doc).flatMap((scene) =>
      GROUPS.filter((g) => !hasPattern(base.doc, g.id, scene.patterns[g.id])).map(
        (g) => `${g.id}${scene.patterns[g.id]}`,
      ),
    ),
  );
  const nextScenes = getScenes(next.doc);

  for (const scene of nextScenes) {
    for (const { id } of GROUPS) {
      const index = scene.patterns[id];
      if (index < 1 || index > 99) {
        problems.push(`Scene ${scene.number}: group ${id.toUpperCase()} has no pattern.`);
      } else if (!hasPattern(next.doc, id, index) && !knownMissing.has(`${id}${index}`)) {
        problems.push(`Scene ${scene.number}: pattern ${id.toUpperCase()}${index} does not exist.`);
      }
    }
  }

  const song = getSong(scenes);
  if (song.length < 1 || song.some((scene) => scene < 1 || scene > nextScenes.length)) {
    problems.push('The song contains a scene that does not exist.');
  }
  if (!isSame(scenes.slice(0, 7), original.slice(0, 7))) {
    problems.push('The scene list header was changed.');
  }
  if (!isSame(scenes.slice(601, 604), original.slice(601, 604))) {
    problems.push('The scene list trailer was changed.');
  }

  return problems;
}

function validateProjectSettings(base: EditorBase, next: EditorBase) {
  const problems: string[] = [];
  if (base.doc.settings) {
    problems.push(
      ...(next.doc.settings
        ? validateSettings(base.doc.settings, next.doc.settings)
        : ['The project settings are missing.']),
    );
  }
  if (base.doc.effects) {
    problems.push(
      ...(next.doc.effects
        ? validateEffects(base.doc.effects, next.doc.effects)
        : ['The effect settings are missing.']),
    );
  }
  return problems;
}

export function validateArchive(base: EditorBase, bytes: Uint8Array, sceneCount: number): string[] {
  const loaded = loadEditorBase(bytes);
  const next = { ...loaded, doc: { ...loaded.doc, sceneCount } };
  const problems = [
    ...validatePads(base, next),
    ...validatePatterns(base, next),
    ...validateScenes(base, next),
    ...validateProjectSettings(base, next),
  ];
  const nextEntries = new Map(next.archive.entries.map((entry) => [entry.name, entry]));

  for (const entry of base.archive.entries) {
    const other = nextEntries.get(entry.name);
    if (!other) {
      problems.push(`${entry.name} is missing.`);
      continue;
    }
    const isEditable =
      !!base.doc.pads[entry.name] ||
      !!base.doc.patterns[entry.name] ||
      (entry.name === 'scenes' && !!base.doc.scenes) ||
      (entry.name === 'settings' && !!base.doc.settings) ||
      (entry.name === 'fx_settings' && !!base.doc.effects);
    if (!isEditable && !(isSame(entry.header, other.header) && isSame(entry.body, other.body))) {
      problems.push(`${entry.name} must not change.`);
    }
  }

  for (const entry of next.archive.entries) {
    const isKnown = base.archive.entries.some(({ name }) => name === entry.name);
    if (!isKnown && !next.doc.patterns[entry.name]) {
      problems.push(`${entry.name} is not expected in a project.`);
    }
  }

  return problems;
}

export function getPad(doc: EditorDoc, group: Group, pad: number) {
  return doc.pads[getPadFileName(group, pad)] ?? null;
}
