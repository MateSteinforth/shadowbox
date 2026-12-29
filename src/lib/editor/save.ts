import { getSelectedNodes, restoreSelectedNodes } from '~/lib/midi/cursor';
import { getDeviceOutputPort } from '~/lib/midi/device';
import {
  getActiveNode,
  getFile,
  getFileNodeByPath,
  putProjectArchive,
  setActiveNode,
} from '~/lib/midi/fs';
import { createDeviceMonitor, DeviceFaultError, DeviceMonitor } from '~/lib/stems/deviceMonitor';
import { MIDI_STOP } from '~/lib/stems/transport';
import { parseArchive } from './archive';
import { addBackup, dropRecentBackup } from './backups';
import { withDevice } from './deviceLock';
import { isSameArchive } from './doc';

const PREFLIGHT_MS = 1_200;
const SWITCH_MS = 500;
const SETTLE_MS = 3_000;
const PROJECT_COUNT = 9;

export type WriteOptions = {
  projectId: number;
  data: Uint8Array;
  expected: Uint8Array | null;
  onProgress: (status: string) => void;
  isAutomatic?: boolean;
  rebase?: (current: Uint8Array) => Uint8Array;
};

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function findNode(path: string) {
  const node = await getFileNodeByPath(path);
  if (!node) {
    throw new Error(`${path} was not found on the device.`);
  }
  return node.nodeId;
}

function getProjectName(projectId: number) {
  return String(projectId).padStart(2, '0');
}

async function readProject(nodeId: number, monitor: DeviceMonitor) {
  const file = await getFile(nodeId, () => monitor.assertHealthy());
  return file.data.slice(0, file.size);
}

async function findParkingNode(rootId: number, projectId: number) {
  const active = await getActiveNode(rootId);
  const target = await findNode(`/projects/${getProjectName(projectId)}`);
  if (active !== null && active !== target) {
    return active;
  }
  return findNode(`/projects/${getProjectName(projectId === 1 ? 2 : 1)}`);
}

async function writeVerified(
  rootId: number,
  nodeId: number,
  projectId: number,
  data: Uint8Array,
  monitor: DeviceMonitor,
) {
  try {
    await putProjectArchive(nodeId, rootId, getProjectName(projectId), data, () =>
      monitor.assertHealthy(),
    );
    monitor.assertHealthy();
    const stored = await readProject(nodeId, monitor);
    monitor.assertHealthy();
    return isSameArchive(data, stored);
  } catch (error) {
    if (monitor.hasFault()) {
      throw error;
    }
    console.error(error);
    return false;
  }
}

async function runWrite({
  projectId,
  data: requested,
  expected,
  onProgress,
  isAutomatic = false,
  rebase,
}: WriteOptions) {
  let data = requested;
  const output = getDeviceOutputPort();
  if (!output) {
    throw new Error('EP-133 is not connected.');
  }
  if (parseArchive(data).entries.length === 0) {
    throw new Error('The project is empty. Nothing was written.');
  }

  const monitor = createDeviceMonitor();

  try {
    onProgress('Checking device...');
    await wait(PREFLIGHT_MS);
    monitor.assertHealthy();

    const rootId = await findNode('/projects');
    const nodeId = await findNode(`/projects/${getProjectName(projectId)}`);
    const current = await readProject(nodeId, monitor);
    monitor.assertHealthy();

    const hasChanged = !!expected && !isSameArchive(expected, current);
    if (hasChanged && rebase) {
      data = rebase(current);
    } else if (hasChanged) {
      throw new Error(
        'The project was changed on the device in the meantime. Nothing was written. Reload the project first.',
      );
    }

    onProgress('Storing backup...');
    const backup = await addBackup(projectId, current);
    const selectedNodes = await getSelectedNodes(nodeId).catch((error) => {
      console.warn('The selected pad could not be read:', error);
      return null;
    });

    onProgress('Writing project...');
    output.send([MIDI_STOP]);
    await setActiveNode(rootId, await findParkingNode(rootId, projectId));
    await wait(SWITCH_MS);
    monitor.assertHealthy();

    if (!(await writeVerified(rootId, nodeId, projectId, data, monitor))) {
      onProgress('Undoing...');
      const isUndone = await writeVerified(rootId, nodeId, projectId, current, monitor);
      await setActiveNode(rootId, nodeId);
      throw new Error(
        isUndone
          ? 'The device did not accept the changes, so the previous version was put back.'
          : 'The device did not store the project correctly. Restore the backup from the Backups page.',
      );
    }

    onProgress('Loading project on the device...');
    await setActiveNode(rootId, nodeId);
    if (selectedNodes) {
      await restoreSelectedNodes(selectedNodes).catch((error) => {
        console.warn('The selected pad could not be restored:', error);
      });
    }
    await wait(SETTLE_MS);
    monitor.assertHealthy();
    if (isAutomatic) {
      await dropRecentBackup(backup);
    }
    return data;
  } catch (error) {
    if (monitor.hasFault()) {
      throw new DeviceFaultError(
        'The device reported an error and nothing more was sent. Turn it off and on again, then restore the last version from the Backups page.',
      );
    }
    throw error;
  } finally {
    monitor.dispose();
  }
}

export function writeProject(options: WriteOptions) {
  return withDevice(() => runWrite(options));
}

async function runLoad(projectId: number) {
  const monitor = createDeviceMonitor();
  try {
    const rootId = await findNode('/projects');
    await setActiveNode(rootId, await findNode(`/projects/${getProjectName(projectId)}`));
    await wait(SWITCH_MS);
    monitor.assertHealthy();
  } finally {
    monitor.dispose();
  }
}

export function loadProjectOnDevice(projectId: number) {
  return withDevice(() => runLoad(projectId));
}

export function getActiveProject() {
  return withDevice(async () => {
    const active = await getActiveNode(await findNode('/projects'));
    for (let projectId = 1; projectId <= PROJECT_COUNT; projectId++) {
      const node = await getFileNodeByPath(`/projects/${getProjectName(projectId)}`);
      if (node && node.nodeId === active) {
        return projectId;
      }
    }
    return null;
  });
}
