import { useSetAtom } from 'jotai';
import JSZip from 'jszip';
import {
  backupProjectIdsAtom,
  backupSkuAtom,
  droppedBackupFileAtom,
  droppedProjectFileAtom,
  unzippedBackupAtom,
} from '~/atoms/droppedProjectFile';
import { projectIdAtom } from '~/atoms/project';
import { DROPPED_FILE_ID, SKU_EP133 } from '~/lib/constants';
import { loadEditorBase } from '~/lib/editor/doc';
import { readPak } from '~/lib/editor/pak';
import { store } from '~/lib/store';
import { showToast } from '~/lib/toast';
import { listWorkspaceProjects, writeWorkspaceProject } from '~/lib/workspace/storage';
import useDevice from './useDevice';
import useLeaveProject from './useLeaveProject';
import useWorkspace from './useWorkspace';

const PROJECT_COUNT = 9;

async function readBackupMeta(zip: JSZip) {
  const metaFile = zip.file('meta.json') || zip.file('/meta.json');
  if (!metaFile) {
    return null;
  }
  try {
    const meta = JSON.parse(await metaFile.async('text'));
    return (meta.device_sku || meta.base_sku || null) as string | null;
  } catch {
    return null;
  }
}

function useOpenFile() {
  const { device, connectedDevice } = useDevice();
  const workspace = useWorkspace();
  const leaveProject = useLeaveProject();
  const setProjectId = useSetAtom(projectIdAtom);
  const setDroppedProjectFile = useSetAtom(droppedProjectFileAtom);
  const setDroppedBackupFile = useSetAtom(droppedBackupFileAtom);
  const setBackupSku = useSetAtom(backupSkuAtom);
  const setBackupProjectIds = useSetAtom(backupProjectIdsAtom);

  const viewBackup = async (data: Uint8Array, zip: JSZip, sku: string | null) => {
    if (workspace.isStarter && !connectedDevice) {
      await workspace.close();
    } else if (device || workspace.isOpen) {
      throw new Error(
        'Backups of other devices can only be viewed. Close the workspace or disconnect the device first.',
      );
    }
    setDroppedBackupFile(data);
    setDroppedProjectFile(null);
    store.set(unzippedBackupAtom, zip);
    setBackupSku(sku);
    const projectIds = Object.values(zip.files).flatMap(({ name }) => {
      const match = name.match(/\/projects\/P(\d{2})\.tar$/);
      return match ? [Number(match[1])] : [];
    });
    setBackupProjectIds(projectIds.sort((a, b) => a - b));
  };

  const openBackup = async (file: File) => {
    const data = new Uint8Array(await file.arrayBuffer());
    const zip = await JSZip.loadAsync(data).catch(() => {
      throw new Error('This is not a valid .pak file.');
    });
    const sku = await readBackupMeta(zip);
    if (sku !== SKU_EP133) {
      await viewBackup(data, zip, sku);
      showToast(`Opened "${file.name}" to view and export`, 'info');
      return;
    }

    const pak = await readPak(file);
    if (!(await leaveProject()) || !workspace.confirmReplace()) {
      return;
    }
    const firstProject = pak.projects.find(
      ({ data: project }) => Object.keys(loadEditorBase(project).doc.pads).length > 0,
    );
    await workspace.create(pak.projects, pak.sounds, String(firstProject?.projectId ?? 1));
    showToast(`Opened "${file.name}" in your workspace`, 'info');
  };

  const addProject = async (file: File) => {
    const data = new Uint8Array(await file.arrayBuffer());
    if (loadEditorBase(data).archive.entries.length === 0) {
      throw new Error('This is not a project file.');
    }
    if (device) {
      setDroppedProjectFile({ name: file.name, data });
      setProjectId(DROPPED_FILE_ID);
      showToast(`Added "${file.name}" to projects`, 'info');
      return;
    }
    if (!(await leaveProject())) {
      return;
    }
    if (!workspace.isOpen && !workspace.overview) {
      await workspace.create([], []);
    }
    const used = new Set((await listWorkspaceProjects()).map(({ projectId }) => projectId));
    const free = Array.from({ length: PROJECT_COUNT }, (_, index) => index + 1).find(
      (projectId) => !used.has(projectId),
    );
    if (!free) {
      throw new Error('All nine projects are in use. Clear one on the Backups page first.');
    }
    await writeWorkspaceProject(free, data);
    await workspace.open(String(free));
    showToast(`"${file.name}" is now project ${free} of your workspace`, 'info');
  };

  return async (file: File) => {
    const name = file.name.toLowerCase();
    try {
      if (name.endsWith('.tar')) {
        await addProject(file);
      } else if (name.endsWith('.pak') || name.endsWith('.ppak')) {
        await openBackup(file);
      } else {
        showToast('Unsupported file. Use a .pak, .ppak or .tar file.', 'error');
      }
    } catch (error) {
      console.error(error);
      showToast(error instanceof Error ? error.message : 'The file could not be read', 'error');
    }
  };
}

export default useOpenFile;
