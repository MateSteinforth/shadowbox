import { loadEditorBase } from '~/lib/editor/doc';
import { decodePad } from '~/lib/editor/pads';
import { SampleUpload, SampleUsage, SampleUse, UploadResult } from '~/lib/editor/soundWriter';
import { Group } from '~/types/types';
import { forgetBuffers } from './player';
import {
  deleteWorkspaceSounds,
  listStoredSounds,
  listWorkspaceProjects,
  readWorkspacePcm,
  readWorkspaceSound,
  toWorkspaceSound,
  writeWorkspaceSounds,
} from './storage';

const DEFAULT_SETTINGS = { 'sound.playmode': 'oneshot', 'sound.rootnote': 60 };

export async function listWorkspaceNodes() {
  return (await listStoredSounds())
    .map((sound) => toWorkspaceSound(sound).fileNode)
    .sort((a, b) => a.fileName.localeCompare(b.fileName));
}

function isSame(a: Uint8Array, b: Uint8Array) {
  return a.length === b.length && a.every((byte, index) => byte === b[index]);
}

export async function uploadToWorkspace(uploads: SampleUpload[]): Promise<UploadResult> {
  try {
    for (const { slot, pcm, canOverwrite, isAlreadySent } of uploads) {
      const isUsed = !canOverwrite && !!(await readWorkspaceSound(slot));
      const isReused = isUsed && isAlreadySent && isSame(await readWorkspacePcm(slot), pcm);
      if (isUsed && !isReused) {
        throw new Error(`Slot ${slot} is in use by now. Nothing was overwritten.`);
      }
    }
    await writeWorkspaceSounds(
      uploads.map(({ slot, name, pcm, channels, sampleRate, settings }) => ({
        slot,
        name,
        pcm,
        channels,
        sampleRate,
        settings: { ...DEFAULT_SETTINGS, ...settings },
      })),
    );
    forgetBuffers(uploads.map(({ slot }) => slot));
    const sounds = await Promise.all(uploads.map(({ slot }) => readWorkspaceSound(slot)));
    return { sounds: sounds.filter((sound) => sound !== null), error: null };
  } catch (error) {
    return { sounds: [], error: error instanceof Error ? error : new Error(String(error)) };
  }
}

export async function deleteFromWorkspace(slots: number[]) {
  await deleteWorkspaceSounds(slots);
  forgetBuffers(slots);
}

export function getUsedSounds(data: Uint8Array) {
  return Object.entries(loadEditorBase(data).doc.pads).flatMap(([name, raw]) => {
    const { soundId } = decodePad(raw);
    return soundId > 0
      ? [{ soundId, group: name.charAt(5) as Group, pad: Number(name.slice(-2)) - 1 }]
      : [];
  });
}

export async function collectWorkspaceSounds(data: Uint8Array) {
  const slots = new Set(getUsedSounds(data).map(({ soundId }) => soundId));
  const sounds = await Promise.all([...slots].map(readWorkspaceSound));
  return sounds.filter((sound) => sound !== null);
}

export async function findWorkspaceUsage(): Promise<SampleUsage> {
  const uses = new Map<number, SampleUse[]>();
  for (const { projectId, data } of await listWorkspaceProjects()) {
    for (const { soundId, group, pad } of getUsedSounds(data)) {
      uses.set(soundId, [...(uses.get(soundId) ?? []), { projectId, group, pad }]);
    }
  }
  return { uses, unreadable: [] };
}
