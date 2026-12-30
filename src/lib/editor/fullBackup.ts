import {
  getActiveNode,
  getFile,
  getFileMetadata,
  getFileNodeByPath,
  refreshSoundNodes,
} from '~/lib/midi/fs';
import { TEFileNode, TESoundMetadata } from '~/lib/midi/types';
import { createDeviceMonitor, DeviceMonitor } from '~/lib/stems/deviceMonitor';
import { AbortError } from '~/lib/utils';
import { parseArchive } from './archive';
import { addBackup } from './backups';
import { withDevice } from './deviceLock';
import { isSameArchive } from './doc';
import { createPak, getSoundSettings, Pak, PakProject, PakSound } from './pak';
import { getSoundIdFromNode } from './samples';
import { loadProjectOnDevice, writeProject } from './save';
import { deleteSamples, uploadSamples } from './soundWriter';

const PROJECT_COUNT = 9;
const ESTIMATE_AFTER_MS = 3_000;

export type RestoreOptions = {
  pak: Pak;
  shouldRestoreSamples: boolean;
  shouldRestoreProjects: boolean;
  shouldDeleteOthers: boolean;
  onProgress: (status: string) => void;
};

function throwIfAborted(signal: AbortSignal) {
  if (signal.aborted) {
    throw new AbortError();
  }
}

function createProgress(total: number, onProgress: (status: string) => void) {
  const startedAt = performance.now();
  let finished = 0;

  return {
    update: (label: string, bytes: number) => {
      const done = finished + bytes;
      const elapsed = performance.now() - startedAt;
      const percent = Math.min(99, Math.floor((done / Math.max(1, total)) * 100));
      const minutes = Math.ceil(((elapsed / Math.max(1, done)) * (total - done)) / 60_000);
      const estimate =
        elapsed > ESTIMATE_AFTER_MS && done > 0 && minutes > 0 ? `, about ${minutes} min left` : '';
      onProgress(`${label} ${percent}%${estimate}`);
    },
    finish: (bytes: number) => {
      finished += bytes;
    },
  };
}

async function readComplete(
  nodeId: number,
  monitor: DeviceMonitor,
  onBytes: (bytes: number) => void,
) {
  const file = await getFile(nodeId, (read) => {
    monitor.assertHealthy();
    onBytes(read);
  });
  monitor.assertHealthy();
  if (file.data.length < file.size) {
    throw new Error('The device sent an incomplete file. Please try again.');
  }
  return file.data.slice(0, file.size);
}

async function getProjectNodes() {
  const nodes: { projectId: number; node: TEFileNode }[] = [];
  for (let projectId = 1; projectId <= PROJECT_COUNT; projectId++) {
    const node = await getFileNodeByPath(`/projects/${String(projectId).padStart(2, '0')}`);
    if (node) {
      nodes.push({ projectId, node });
    }
  }
  return nodes;
}

export function readFullBackup(onProgress: (status: string) => void, signal: AbortSignal) {
  return withDevice(async () => {
    const monitor = createDeviceMonitor();
    const projects: PakProject[] = [];
    const sounds: PakSound[] = [];

    try {
      onProgress('Reading file list...');
      const soundNodes = await refreshSoundNodes();
      const projectNodes = await getProjectNodes();

      for (const { projectId, node } of projectNodes) {
        throwIfAborted(signal);
        onProgress(`Reading project ${projectId}...`);
        projects.push({ projectId, data: await readComplete(node.nodeId, monitor, () => {}) });
      }

      const total = soundNodes.reduce((sum, node) => sum + node.fileSize, 0);
      const progress = createProgress(total, onProgress);
      for (const [index, node] of soundNodes.entries()) {
        throwIfAborted(signal);
        const slot = getSoundIdFromNode(node);
        const label = `Reading sample ${index + 1} of ${soundNodes.length}:`;
        const meta = await getFileMetadata<TESoundMetadata>(node.nodeId);
        if (meta.format && meta.format !== 's16') {
          throw new Error(`Sample ${slot} has a format this app cannot back up (${meta.format}).`);
        }
        const pcm = await readComplete(node.nodeId, monitor, (bytes) =>
          progress.update(label, bytes),
        );
        progress.finish(node.fileSize);
        sounds.push({
          slot,
          name: meta.name ?? '',
          pcm,
          channels: meta.channels || 1,
          sampleRate: meta.samplerate || 46875,
          settings: getSoundSettings(meta),
        });
      }
    } finally {
      monitor.dispose();
    }

    throwIfAborted(signal);
    return { projects, sounds };
  });
}

export async function createFullBackup(
  deviceVersion: string,
  onProgress: (status: string) => void,
  signal: AbortSignal,
) {
  const { projects, sounds } = await readFullBackup(onProgress, signal);
  const blob = await createPak(projects, sounds, deviceVersion, (percent) =>
    onProgress(`Packing file: ${Math.floor(percent)}%`),
  );
  return { blob, projectCount: projects.length, soundCount: sounds.length };
}

function readProjectBytes(nodeId: number) {
  return withDevice(async () => {
    const monitor = createDeviceMonitor();
    try {
      return await readComplete(nodeId, monitor, () => {});
    } finally {
      monitor.dispose();
    }
  });
}

export async function backUpProject(projectId: number) {
  const node = await withDevice(() =>
    getFileNodeByPath(`/projects/${String(projectId).padStart(2, '0')}`),
  );
  const data = node ? await readProjectBytes(node.nodeId) : null;
  if (!data || parseArchive(data).entries.length === 0) {
    throw new Error(`Project ${projectId} is empty, so there is nothing to back up.`);
  }
  return addBackup(projectId, data);
}

async function restoreSamples({ pak, shouldDeleteOthers, onProgress }: RestoreOptions) {
  if (shouldDeleteOthers) {
    const kept = new Set(pak.sounds.map(({ slot }) => slot));
    const others = (await withDevice(refreshSoundNodes))
      .map(getSoundIdFromNode)
      .filter((slot) => !kept.has(slot));
    if (others.length > 0) {
      await deleteSamples(others, onProgress);
    }
  }

  const { sounds, error } = await uploadSamples(
    pak.sounds.map((sound) => ({ ...sound, canOverwrite: true, isAlreadySent: true })),
    onProgress,
  );
  if (error) {
    error.message = `${sounds.length} of ${pak.sounds.length} samples were restored. ${error.message}`;
    throw error;
  }
}

async function restoreProjects({ pak, onProgress }: RestoreOptions) {
  const { nodes, active } = await withDevice(async () => {
    const root = await getFileNodeByPath('/projects');
    return {
      nodes: await getProjectNodes(),
      active: root ? await getActiveNode(root.nodeId) : null,
    };
  });

  for (const { projectId, data } of pak.projects) {
    const label = `Project ${projectId}:`;
    onProgress(`${label} comparing...`);
    const node = nodes.find((other) => other.projectId === projectId)?.node;
    if (node && isSameArchive(data, await readProjectBytes(node.nodeId))) {
      continue;
    }
    await writeProject({
      projectId,
      data,
      expected: null,
      onProgress: (status) => onProgress(`${label} ${status}`),
    });
  }

  const activeProject = nodes.find(({ node }) => node.nodeId === active);
  if (activeProject) {
    await loadProjectOnDevice(activeProject.projectId);
  }
}

export async function restoreFullBackup(options: RestoreOptions) {
  if (options.shouldRestoreSamples) {
    await restoreSamples(options);
  }
  if (options.shouldRestoreProjects) {
    await restoreProjects(options);
  }
}
