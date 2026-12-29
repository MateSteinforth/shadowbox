import { GROUPS } from '~/lib/constants';
import { EditorDoc, getScenes, getTicksPerBar } from './doc';
import { getNotes, getPatternName, PatternDoc } from './patterns';
import { getSong, SceneInfo } from './scenes';

export type PlaybackSource = { type: 'song' } | { type: 'scene'; scene: number };

export type ObservedNote = { note: number; ticks: number };

type Section = {
  scene: SceneInfo;
  songIndex: number | null;
  start: number;
  length: number;
};

const TOLERANCE_TICKS = 14;
const MIN_NOTES = 4;
const MIN_SCORE = 0.6;
const notesCache = new WeakMap<PatternDoc, ReturnType<typeof getNotes>>();

function getCachedNotes(pattern: PatternDoc) {
  const notes = notesCache.get(pattern) ?? getNotes(pattern);
  notesCache.set(pattern, notes);
  return notes;
}

export function getSceneBars(doc: EditorDoc, scene: SceneInfo) {
  return Math.max(
    1,
    ...GROUPS.map(({ id }) => doc.patterns[getPatternName(id, scene.patterns[id])]?.bars ?? 1),
  );
}

function getSections(doc: EditorDoc, source: PlaybackSource): Section[] {
  const scenes = getScenes(doc);
  const order = source.type === 'song' && doc.scenes ? getSong(doc.scenes) : [];
  const numbers = source.type === 'song' ? order : [source.scene];
  let start = 0;

  return numbers.flatMap((number, index) => {
    const scene = scenes[number - 1];
    if (!scene) {
      return [];
    }
    const length = getSceneBars(doc, scene) * getTicksPerBar(scene.timeSignature);
    const section = {
      scene,
      songIndex: source.type === 'song' ? index : null,
      start,
      length,
    };
    start += length;
    return [section];
  });
}

function findSection(sections: Section[], ticks: number) {
  const last = sections.at(-1);
  if (!last) {
    return null;
  }
  const position = ticks % (last.start + last.length);
  const section = sections.findLast(({ start }) => start <= position) ?? last;
  return { ...section, tick: position - section.start };
}

export function locatePlayback(doc: EditorDoc, source: PlaybackSource, ticks: number) {
  return findSection(getSections(doc, source), ticks);
}

function isExpected(doc: EditorDoc, sections: Section[], { note, ticks }: ObservedNote) {
  const at = findSection(sections, ticks);
  if (!at) {
    return false;
  }
  return GROUPS.some(({ id }) => {
    const pattern = doc.patterns[getPatternName(id, at.scene.patterns[id])];
    if (!pattern) {
      return false;
    }
    const length = pattern.bars * getTicksPerBar(at.scene.timeSignature);
    return getCachedNotes(pattern).some((other) => {
      const distance = Math.abs(other.tick - (at.tick % length));
      return other.note === note && Math.min(distance, length - distance) <= TOLERANCE_TICKS;
    });
  });
}

function isSameSource(a: PlaybackSource, b: PlaybackSource | null) {
  return a.type === b?.type && (a.type === 'song' || (b.type === 'scene' && a.scene === b.scene));
}

export function detectPlayback(
  doc: EditorDoc,
  observed: ObservedNote[],
  previous: PlaybackSource | null,
) {
  if (observed.length < MIN_NOTES || !doc.scenes) {
    return null;
  }

  const candidates: PlaybackSource[] = [
    ...getScenes(doc).map(({ number }) => ({ type: 'scene' as const, scene: number })),
    { type: 'song' as const },
  ];
  let best: PlaybackSource | null = null;
  let bestScore = MIN_SCORE;
  for (const candidate of candidates) {
    const sections = getSections(doc, candidate);
    const score =
      observed.filter((note) => isExpected(doc, sections, note)).length / observed.length;
    const isBetter =
      score > bestScore || (score === bestScore && isSameSource(candidate, previous));
    if (isBetter || (!best && score === bestScore)) {
      best = candidate;
      bestScore = score;
    }
  }
  return best;
}
