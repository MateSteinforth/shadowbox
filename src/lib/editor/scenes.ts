import { GROUPS } from '~/lib/constants';
import { Group, TimeSignature } from '~/types/types';

export const SCENES_SIZE = 712;
export const MAX_SCENES = 99;
export const MAX_SONG_LENGTH = 99;
const CHUNKS_OFFSET = 7;
const CHUNK_SIZE = 6;
const CURSOR_OFFSET = 604;
const SONG_LENGTH_OFFSET = 612;
const SONG_OFFSET = 613;

export type SceneInfo = {
  number: number;
  patterns: Record<Group, number>;
  timeSignature: TimeSignature;
};

function getChunkOffset(scene: number) {
  return CHUNKS_OFFSET + (scene - 1) * CHUNK_SIZE;
}

function getChunk(data: Uint8Array, scene: number) {
  return data.slice(getChunkOffset(scene), getChunkOffset(scene) + CHUNK_SIZE);
}

function isUnusedChunk(chunk: Uint8Array, scene: number) {
  const patterns = chunk.subarray(0, 4);
  return patterns.every((p) => p === 0) || patterns.every((p) => p === scene);
}

function getUnusedChunk(data: Uint8Array, scene: number) {
  const last = getChunk(data, MAX_SCENES);
  const fill = last.subarray(0, 4).every((p) => p === MAX_SCENES) ? scene : 0;
  return new Uint8Array([fill, fill, fill, fill, 4, 4]);
}

export function getSong(data: Uint8Array) {
  const length = Math.min(data[SONG_LENGTH_OFFSET], MAX_SONG_LENGTH);
  return Array.from(data.subarray(SONG_OFFSET, SONG_OFFSET + length));
}

export function setSong(data: Uint8Array, song: number[]) {
  const result = data.slice();
  const safe = song.slice(0, MAX_SONG_LENGTH);
  result.fill(0, SONG_OFFSET, SONG_OFFSET + MAX_SONG_LENGTH);
  result.set(safe, SONG_OFFSET);
  result[SONG_LENGTH_OFFSET] = safe.length;
  return result;
}

export function isSameSceneList(a: Uint8Array, b: Uint8Array) {
  return (
    a.length === b.length && a.every((byte, index) => index === CURSOR_OFFSET || byte === b[index])
  );
}

export function getSceneCount(data: Uint8Array, hasPattern: (group: Group, i: number) => boolean) {
  let count = Math.max(1, Math.min(data[CURSOR_OFFSET], MAX_SCENES), ...getSong(data));

  for (let scene = count + 1; scene <= MAX_SCENES; scene++) {
    const chunk = getChunk(data, scene);
    const isUsed =
      !isUnusedChunk(chunk, scene) ||
      GROUPS.some((g, i) => chunk[i] > 0 && hasPattern(g.id, chunk[i]));
    if (isUsed) {
      count = scene;
    }
  }

  return count;
}

export function getScene(data: Uint8Array, scene: number): SceneInfo {
  const chunk = getChunk(data, scene);

  return {
    number: scene,
    patterns: { a: chunk[0], b: chunk[1], c: chunk[2], d: chunk[3] },
    timeSignature: { numerator: chunk[4] || 4, denominator: chunk[5] || 4 },
  };
}

export function setScenePattern(data: Uint8Array, scene: number, group: Group, pattern: number) {
  const result = data.slice();
  result[getChunkOffset(scene) + GROUPS.findIndex((g) => g.id === group)] = pattern;
  return result;
}

export function insertScene(data: Uint8Array, count: number, source: number, position: number) {
  const result = data.slice();
  const chunk = getChunk(data, source);

  for (let scene = count + 1; scene > position; scene--) {
    result.set(getChunk(data, scene - 1), getChunkOffset(scene));
  }
  result.set(chunk, getChunkOffset(position));
  if (data[CURSOR_OFFSET] >= position || data[CURSOR_OFFSET] === count) {
    result[CURSOR_OFFSET] = Math.min(MAX_SCENES, data[CURSOR_OFFSET] + 1);
  }

  return setSong(
    result,
    getSong(data).map((scene) => (scene >= position ? scene + 1 : scene)),
  );
}

export function deleteScene(data: Uint8Array, count: number, target: number) {
  const result = data.slice();

  for (let scene = target; scene < count; scene++) {
    result.set(getChunk(data, scene + 1), getChunkOffset(scene));
  }
  result.set(getUnusedChunk(data, count), getChunkOffset(count));
  if (data[CURSOR_OFFSET] > target || data[CURSOR_OFFSET] === count) {
    result[CURSOR_OFFSET] = Math.max(1, data[CURSOR_OFFSET] - 1);
  }

  const song = getSong(data)
    .filter((scene) => scene !== target)
    .map((scene) => (scene > target ? scene - 1 : scene));

  return setSong(result, song.length > 0 ? song : [1]);
}
