import { withDevice } from '~/lib/editor/deviceLock';
import { restoreFullBackup } from '~/lib/editor/fullBackup';
import { PakProject, PakSound } from '~/lib/editor/pak';
import { getSoundIdFromNode } from '~/lib/editor/samples';
import { findSampleUsage, SampleUse } from '~/lib/editor/soundWriter';
import { getSoundMetadata, refreshSoundNodes } from '~/lib/midi/fs';
import { getUsedSounds } from './sounds';
import { readWorkspaceContent } from './storage';

export type DeviceSample = { size: number; name: string; uses: SampleUse[] };

export type TransferPlan = {
  projects: PakProject[];
  sounds: PakSound[];
  deviceSamples: Map<number, DeviceSample>;
  unreadable: number[];
};

export async function prepareTransfer(): Promise<TransferPlan> {
  const { projects, sounds } = await readWorkspaceContent();
  const slots = new Set(sounds.map(({ slot }) => slot));
  const { uses, unreadable } = await findSampleUsage();
  const deviceSamples = await withDevice(async () => {
    const samples = new Map<number, DeviceSample>();
    for (const node of await refreshSoundNodes()) {
      const slot = getSoundIdFromNode(node);
      const name = slots.has(slot) ? (await getSoundMetadata(node)).name : '';
      samples.set(slot, { size: node.fileSize, name, uses: uses.get(slot) ?? [] });
    }
    return samples;
  });
  return { projects, sounds, deviceSamples, unreadable };
}

export function selectTransfer(plan: TransferPlan, projectIds: Set<number>, withAll: boolean) {
  const projects = plan.projects.filter(({ projectId }) => projectIds.has(projectId));
  const used = new Set(
    projects.flatMap(({ data }) => getUsedSounds(data).map(({ soundId }) => soundId)),
  );
  const sounds = plan.sounds.filter(({ slot }) => withAll || used.has(slot));
  const stored = new Set(plan.sounds.map(({ slot }) => slot));
  const missing = [...used].filter((slot) => !stored.has(slot));
  const replaced = sounds.filter(({ slot, pcm, name }) => {
    const existing = plan.deviceSamples.get(slot);
    return !!existing && (existing.size !== pcm.length || existing.name !== name);
  });
  const affected = new Set(
    replaced.flatMap(({ slot }) =>
      (plan.deviceSamples.get(slot)?.uses ?? [])
        .map(({ projectId }) => projectId)
        .filter((projectId) => !projectIds.has(projectId)),
    ),
  );
  return {
    projects,
    sounds,
    missing,
    replaced,
    affectedProjects: [...affected].sort((a, b) => a - b),
  };
}

export function runTransfer(
  projects: PakProject[],
  sounds: PakSound[],
  onProgress: (status: string) => void,
) {
  return restoreFullBackup({
    pak: { projects, sounds, createdAt: null },
    shouldRestoreSamples: sounds.length > 0,
    shouldRestoreProjects: projects.length > 0,
    shouldDeleteOthers: false,
    onProgress,
  });
}
