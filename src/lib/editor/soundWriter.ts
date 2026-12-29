import { getDeviceOutputPort } from '~/lib/midi/device';
import {
  deleteSound,
  getFile,
  getFileMetadata,
  getFileNodeByPath,
  putSound,
  refreshSoundNodes,
  setSoundMetadata,
} from '~/lib/midi/fs';
import { TEFileNode, TESoundMetadata } from '~/lib/midi/types';
import { createDeviceMonitor, DeviceFaultError, DeviceMonitor } from '~/lib/stems/deviceMonitor';
import { MIDI_STOP } from '~/lib/stems/transport';
import { Group, Sound } from '~/types/types';
import { withDevice } from './deviceLock';
import { loadEditorBase } from './doc';
import { decodePad } from './pads';
import { getSoundIdFromNode } from './samples';

const PREFLIGHT_MS = 1_200;
const PROJECT_COUNT = 9;
const SETTINGS_PER_WRITE = 8;
const STRING_SETTINGS = ['sound.playmode', 'time.mode'];

export type SampleUpload = {
  slot: number;
  name: string;
  pcm: Uint8Array;
  channels: number;
  sampleRate: number;
  canOverwrite: boolean;
  isAlreadySent: boolean;
  settings?: Record<string, string | number>;
};

export type SampleUse = {
  projectId: number;
  group: Group;
  pad: number;
};

export type SampleUsage = {
  uses: Map<number, SampleUse[]>;
  unreadable: number[];
};

export type UploadResult = {
  sounds: Sound[];
  error: Error | null;
};

function isSame(a: Uint8Array, b: Uint8Array) {
  return a.length === b.length && a.every((byte, index) => byte === b[index]);
}

async function runSession<T>(
  onProgress: (status: string) => void,
  action: (monitor: DeviceMonitor) => Promise<T>,
) {
  const output = getDeviceOutputPort();
  if (!output) {
    throw new Error('EP-133 is not connected.');
  }
  const monitor = createDeviceMonitor();

  try {
    onProgress('Checking device...');
    output.send([MIDI_STOP]);
    await new Promise((resolve) => setTimeout(resolve, PREFLIGHT_MS));
    monitor.assertHealthy();
    const result = await action(monitor);
    monitor.assertHealthy();
    return result;
  } catch (error) {
    if (monitor.hasFault()) {
      throw new DeviceFaultError(
        'The device reported an error and nothing more was sent. Turn it off and on again, then check your samples.',
      );
    }
    throw error;
  } finally {
    monitor.dispose();
  }
}

function getNodes(nodes: TEFileNode[]) {
  return new Map(nodes.map((node) => [getSoundIdFromNode(node), node]));
}

async function readSound(slot: number, monitor: DeviceMonitor) {
  const file = await getFile(slot, () => monitor.assertHealthy());
  return file.data.slice(0, file.size);
}

function getMetadata(upload: SampleUpload, isReplacing: boolean) {
  const { name, channels, sampleRate, pcm } = upload;
  const basic = { samplerate: sampleRate, channels, format: 's16', name };
  if (!isReplacing) {
    return basic;
  }

  return {
    ...basic,
    'sample.start': 0,
    'sample.end': pcm.length / 2 / channels,
    'sound.loopstart': -1,
    'sound.loopend': -1,
    'sound.amplitude': 100,
    'sound.pan': 0,
    'sound.pitch': 0,
    'sound.rootnote': 60,
    'sound.playmode': 'oneshot',
    'time.mode': 'off',
    'envelope.attack': 0,
    'envelope.release': 255,
  };
}

async function writeSettings(slot: number, settings: Record<string, string | number>) {
  const entries = Object.entries(settings).filter(
    ([key, value]) =>
      !(STRING_SETTINGS.includes(key) && typeof value !== 'string') &&
      !(key === 'sound.bpm' && (Number(value) < 1 || Number(value) > 200)),
  );
  const isPaired = (key: string) => key === 'sound.playmode' || key === 'envelope.release';
  const paired = Object.fromEntries(entries.filter(([key]) => isPaired(key)));
  const others = entries.filter(([key]) => !isPaired(key));

  if (paired['sound.playmode'] !== undefined) {
    await setSoundMetadata(slot, { 'envelope.release': 255, ...paired });
  } else if (paired['envelope.release'] !== undefined) {
    await setSoundMetadata(slot, paired);
  }
  for (let index = 0; index < others.length; index += SETTINGS_PER_WRITE) {
    await setSoundMetadata(
      slot,
      Object.fromEntries(others.slice(index, index + SETTINGS_PER_WRITE)),
    );
  }
}

async function writeSound(
  upload: SampleUpload,
  existing: TEFileNode | undefined,
  monitor: DeviceMonitor,
  onProgress: (ratio: number) => void,
): Promise<Sound> {
  const { slot, pcm, channels, sampleRate, canOverwrite, isAlreadySent } = upload;
  const canReuse =
    isAlreadySent &&
    existing?.fileSize === pcm.length &&
    isSame(await readSound(slot, monitor), pcm);

  if (existing && !canReuse && !canOverwrite) {
    throw new Error(`Slot ${slot} is in use by now. Nothing was overwritten.`);
  }

  if (!canReuse) {
    try {
      await putSound(slot, pcm, getMetadata(upload, !!existing), (written) => {
        monitor.assertHealthy();
        onProgress(written / pcm.length);
      });
      monitor.assertHealthy();
      if (!isSame(await readSound(slot, monitor), pcm)) {
        throw new Error(`Sample ${slot} was not stored correctly.`);
      }
    } catch (error) {
      if (!existing && !monitor.hasFault()) {
        await deleteSound(slot).catch(console.warn);
      }
      if (existing && !monitor.hasFault()) {
        const reason = error instanceof Error ? error.message : String(error);
        throw new Error(`${reason} Slot ${slot} may now hold a broken sample. Send it again.`);
      }
      throw error;
    }
  }

  if (upload.settings) {
    if (canReuse) {
      await setSoundMetadata(slot, getMetadata(upload, false));
    }
    await writeSettings(slot, upload.settings);
    monitor.assertHealthy();
  }

  const meta = await getFileMetadata<TESoundMetadata>(slot);
  monitor.assertHealthy();
  if (meta.channels !== channels || meta.samplerate !== sampleRate) {
    throw new Error(`The device did not store the format of sample ${slot}.`);
  }

  return {
    id: slot,
    meta,
    fileNode: {
      ...existing,
      nodeId: slot,
      flags: existing?.flags ?? 0,
      fileName: `/sounds/${String(slot).padStart(3, '0')}.pcm`,
      fileType: 'file',
      fileSize: pcm.length,
    },
  };
}

export function uploadSamples(
  uploads: SampleUpload[],
  onProgress: (status: string) => void,
): Promise<UploadResult> {
  return withDevice(async () => {
    const sounds: Sound[] = [];

    try {
      await runSession(onProgress, async (monitor) => {
        const nodes = getNodes(await refreshSoundNodes());

        for (const [index, upload] of uploads.entries()) {
          const label = `Sending ${upload.name} (${index + 1} of ${uploads.length})`;
          onProgress(label);
          sounds.push(
            await writeSound(upload, nodes.get(upload.slot), monitor, (ratio) =>
              onProgress(`${label}, ${Math.round(ratio * 100)}%`),
            ),
          );
        }
        await refreshSoundNodes();
      });
      return { sounds, error: null };
    } catch (error) {
      return { sounds, error: error instanceof Error ? error : new Error(String(error)) };
    }
  });
}

export function deleteSamples(slots: number[], onProgress: (status: string) => void) {
  return withDevice(() =>
    runSession(onProgress, async (monitor) => {
      for (const [index, slot] of slots.entries()) {
        onProgress(`Deleting sample ${index + 1} of ${slots.length}`);
        await deleteSound(slot);
        monitor.assertHealthy();
      }

      const remaining = getNodes(await refreshSoundNodes());
      const kept = slots.filter((slot) => remaining.has(slot));
      if (kept.length > 0) {
        throw new Error(`The device did not delete: ${kept.join(', ')}`);
      }
    }),
  );
}

export function findSampleUsage(): Promise<SampleUsage> {
  return withDevice(async () => {
    const uses = new Map<number, SampleUse[]>();
    const unreadable: number[] = [];

    for (let projectId = 1; projectId <= PROJECT_COUNT; projectId++) {
      const node = await getFileNodeByPath(`/projects/${String(projectId).padStart(2, '0')}`);
      if (!node) {
        continue;
      }

      try {
        const file = await getFile(node.nodeId);
        const { doc } = loadEditorBase(file.data.slice(0, file.size));
        for (const [name, raw] of Object.entries(doc.pads)) {
          const { soundId } = decodePad(raw);
          if (soundId > 0) {
            const use = {
              projectId,
              group: name.charAt(5) as Group,
              pad: Number(name.slice(-2)) - 1,
            };
            uses.set(soundId, [...(uses.get(soundId) ?? []), use]);
          }
        }
      } catch (error) {
        console.warn(`Project ${projectId} could not be read:`, error);
        unreadable.push(projectId);
      }
    }

    return { uses, unreadable };
  });
}
