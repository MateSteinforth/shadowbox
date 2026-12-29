import { EditorBase, EditorDoc } from './doc';
import { encodePattern, PatternDoc } from './patterns';
import { isSameSceneList } from './scenes';

const CHUNK_SIZE = 4;

function isSameBytes(a: Uint8Array, b: Uint8Array) {
  return a === b || (a.length === b.length && a.every((byte, index) => byte === b[index]));
}

function isSamePattern(a: PatternDoc, b: PatternDoc) {
  return a === b || isSameBytes(encodePattern(a), encodePattern(b));
}

function mergeRecords<T>(
  base: Record<string, T>,
  ours: Record<string, T>,
  theirs: Record<string, T>,
  isSame: (a: T, b: T) => boolean,
) {
  const result = { ...theirs };
  const conflicts: string[] = [];

  for (const [name, value] of Object.entries(ours)) {
    const original = base[name];
    if (original && isSame(original, value)) {
      continue;
    }
    const other = theirs[name];
    const isUntouched = original ? !!other && isSame(original, other) : !other;
    if (isUntouched || (other && isSame(other, value))) {
      result[name] = value;
    } else {
      conflicts.push(name);
    }
  }

  return { result, conflicts };
}

function mergeChunks(base: Uint8Array | null, ours: Uint8Array | null, theirs: Uint8Array | null) {
  if (!base || !ours || !theirs || theirs.length !== ours.length) {
    return theirs;
  }

  const result = theirs.slice();
  for (let offset = 0; offset < ours.length; offset += CHUNK_SIZE) {
    const chunk = ours.subarray(offset, offset + CHUNK_SIZE);
    if (!isSameBytes(chunk, base.subarray(offset, offset + CHUNK_SIZE))) {
      result.set(chunk, offset);
    }
  }
  return isSameBytes(result, theirs) ? theirs : result;
}

export function mergeDocs(base: EditorDoc, ours: EditorDoc, theirs: EditorDoc) {
  const pads = mergeRecords(base.pads, ours.pads, theirs.pads, isSameBytes);
  const patterns = mergeRecords(base.patterns, ours.patterns, theirs.patterns, isSamePattern);
  const conflicts = [...pads.conflicts, ...patterns.conflicts];

  const hasOurScenes = !!ours.scenes && !!base.scenes && !isSameBytes(ours.scenes, base.scenes);
  if (hasOurScenes && !(theirs.scenes && isSameSceneList(base.scenes!, theirs.scenes))) {
    conflicts.push('scenes');
  }
  const { scenes, sceneCount } = hasOurScenes ? ours : theirs;

  const doc: EditorDoc = {
    pads: pads.result,
    patterns: patterns.result,
    scenes,
    sceneCount,
    settings: mergeChunks(base.settings, ours.settings, theirs.settings),
    effects: mergeChunks(base.effects, ours.effects, theirs.effects),
  };
  return { doc, conflicts };
}

export function rebaseDoc(from: EditorDoc, doc: EditorDoc, onto: EditorBase) {
  const merged = mergeDocs(from, doc, onto.doc);
  return merged.conflicts.length === 0 ? merged.doc : doc;
}
