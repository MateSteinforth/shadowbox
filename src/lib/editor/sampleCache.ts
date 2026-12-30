import { Sound } from '~/types/types';
import { createDatabase } from '../database';

const MAX_SAMPLES = 400;

const run = createDatabase('ep-samples', 'pcm');

function getKey({ id, meta, fileNode }: Sound) {
  return meta.crc ? `${id}-${meta.crc}-${fileNode.fileSize}-${meta.channels || 1}` : null;
}

export async function readCachedPcm(sound: Sound) {
  const key = getKey(sound);
  if (!key) {
    return null;
  }
  try {
    const pcm = await run<Uint8Array | undefined>('readonly', (store) => store.get(key));
    return pcm && pcm.length >= sound.fileNode.fileSize ? pcm : null;
  } catch (error) {
    console.warn('The sample cache could not be read:', error);
    return null;
  }
}

export async function cachePcm(sound: Sound, pcm: Uint8Array) {
  const key = getKey(sound);
  if (!key || pcm.length < sound.fileNode.fileSize) {
    return;
  }
  try {
    if ((await run('readonly', (store) => store.count())) >= MAX_SAMPLES) {
      await run('readwrite', (store) => store.clear());
    }
    await run('readwrite', (store) => store.put(pcm, key));
  } catch (error) {
    console.warn('The sample could not be cached:', error);
  }
}
