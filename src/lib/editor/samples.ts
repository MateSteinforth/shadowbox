import { unzippedBackupAtom } from '~/atoms/droppedProjectFile';
import { downloadPcm } from '~/lib/exporters/utils';
import { getSoundMetadata, listSoundNodes } from '~/lib/midi/fs';
import { TEFileNode } from '~/lib/midi/types';
import { store } from '~/lib/store';
import { Sound } from '~/types/types';
import { withDevice } from './deviceLock';
import { cachePcm, readCachedPcm } from './sampleCache';

export const SAMPLE_DRAG_TYPE = 'sample';
export const DEVICE_SAMPLE_RATE = 46875;
const BYTES_PER_SAMPLE = 2;

export function getFrameCount(sound: Sound) {
  return Math.floor(sound.fileNode.fileSize / BYTES_PER_SAMPLE / (sound.meta.channels || 1));
}

export function formatBytes(bytes: number) {
  return bytes >= 1_000_000
    ? `${(bytes / 1_000_000).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1_000))} KB`;
}

export function getSoundIdFromNode(node: TEFileNode) {
  return Number(node.fileName.slice(-7, -4));
}

export function listSamples() {
  return withDevice(listSoundNodes);
}

export function loadSound(node: TEFileNode) {
  return withDevice(async (): Promise<Sound> => {
    const meta = await getSoundMetadata(node);
    return { id: getSoundIdFromNode(node), fileNode: node, meta };
  });
}

export type Waveform = {
  peaks: Float32Array;
  channels: Float32Array<ArrayBuffer>[];
};

function decodeWaveform(pcm: Uint8Array, channelCount: number): Waveform {
  const frames = Math.floor(pcm.length / BYTES_PER_SAMPLE / channelCount);
  const view = new DataView(pcm.buffer, pcm.byteOffset, pcm.byteLength);
  const channels = Array.from({ length: channelCount }, () => new Float32Array(frames));
  const peaks = channelCount > 1 ? new Float32Array(frames) : channels[0];

  for (let frame = 0; frame < frames; frame++) {
    let peak = 0;
    for (let channel = 0; channel < channelCount; channel++) {
      const offset = (frame * channelCount + channel) * BYTES_PER_SAMPLE;
      const value = view.getInt16(offset, true) / 32768;
      channels[channel][frame] = value;
      if (Math.abs(value) > Math.abs(peak)) {
        peak = value;
      }
    }
    peaks[frame] = peak;
  }

  return { peaks, channels };
}

export async function loadWaveform(sound: Sound, onProgress: (ratio: number) => void) {
  const hasBackupOpen = !!store.get(unzippedBackupAtom);
  const cached = hasBackupOpen ? null : await readCachedPcm(sound);
  if (cached) {
    return decodeWaveform(cached, sound.meta.channels || 1);
  }

  const pcm = await withDevice(() =>
    downloadPcm(sound.id, (read, total) => onProgress(total ? read / total : 0)),
  );
  if (!hasBackupOpen) {
    cachePcm(sound, pcm);
  }
  return decodeWaveform(pcm, sound.meta.channels || 1);
}
