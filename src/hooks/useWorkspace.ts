import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAtom, useAtomValue } from 'jotai';
import { droppedBackupFileAtom, unzippedBackupAtom } from '~/atoms/droppedProjectFile';
import {
  assignedSoundsAtom,
  editorSessionAtom,
  sendErrorAtom,
  soundLibraryAtom,
} from '~/atoms/editor';
import { projectIdAtom } from '~/atoms/project';
import { starterWorkspaceAtom, workspaceOpenAtom, workspaceVersionAtom } from '~/atoms/workspace';
import { PakProject, PakSound } from '~/lib/editor/pak';
import { requestPersistence } from '~/lib/persistence';
import { store } from '~/lib/store';
import { forgetBuffers } from '~/lib/workspace/player';
import { saveWorkspace, WORKSPACE_KEY } from '~/lib/workspace/save';
import {
  createStarterWorkspace,
  createWorkspace,
  ensureWorkspace,
  loadWorkspaceOverview,
} from '~/lib/workspace/storage';
import { SAMPLE_USAGE_KEY, SOUND_NODES_KEY } from './useSoundLibrary';

export const REPLACE_WORKSPACE_MESSAGE =
  'This replaces everything in your current workspace. Download it as a .pak file first if you want to keep it. Replace it now?';

function useWorkspace() {
  const [isOpen, setIsOpen] = useAtom(workspaceOpenAtom);
  const isStarter = useAtomValue(starterWorkspaceAtom);
  const queryClient = useQueryClient();
  const { data: overview, isLoading } = useQuery({
    queryKey: WORKSPACE_KEY,
    queryFn: loadWorkspaceOverview,
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
  });
  const hasContent = !!overview && (overview.projects.length > 0 || overview.soundCount > 0);

  const reset = () => {
    store.set(editorSessionAtom, null);
    store.set(sendErrorAtom, null);
    store.set(droppedBackupFileAtom, null);
    store.set(unzippedBackupAtom, null);
    store.set(projectIdAtom, '');
    store.set(soundLibraryAtom, {});
    store.set(assignedSoundsAtom, {});
    store.set(workspaceVersionAtom, (version) => version + 1);
    forgetBuffers();
    for (const queryKey of [['project'], ['waveform'], SOUND_NODES_KEY, SAMPLE_USAGE_KEY]) {
      queryClient.removeQueries({ queryKey, type: 'inactive' });
    }
  };

  const refresh = () => queryClient.invalidateQueries({ queryKey: WORKSPACE_KEY });

  const open = async (projectId = '') => {
    setIsOpen(true);
    requestPersistence();
    reset();
    await refresh();
    store.set(projectIdAtom, projectId);
  };

  const openStarter = async (canOpen: () => boolean) => {
    await ensureWorkspace();
    const projects = (await loadWorkspaceOverview())?.projects ?? [];
    const isAlreadyOpen = store.get(workspaceOpenAtom);
    if (!isAlreadyOpen) {
      if (!canOpen() || store.get(droppedBackupFileAtom)) {
        return;
      }
      store.set(starterWorkspaceAtom, true);
      reset();
    }
    await refresh();
    if (!store.get(projectIdAtom)) {
      store.set(projectIdAtom, String(projects[0]?.projectId ?? 1));
    }
  };

  const close = async () => {
    if (!(await saveWorkspace())) {
      return;
    }
    setIsOpen(false);
    reset();
  };

  const create = async (projects: PakProject[], sounds: PakSound[], projectId = '1') => {
    await createWorkspace(projects, sounds);
    await open(projectId);
  };

  const confirmReplace = () =>
    !hasContent || overview.starter === 'untouched' || window.confirm(REPLACE_WORKSPACE_MESSAGE);

  const createNew = async () => {
    await createStarterWorkspace();
    await open('1');
  };

  const startOver = async (createContent: () => Promise<void>) => {
    if (!(await saveWorkspace()) || !confirmReplace()) {
      return;
    }
    await createContent();
    reset();
    await refresh();
    store.set(projectIdAtom, '1');
  };

  const startEmpty = () => startOver(() => createWorkspace([], []));
  const startWithBeat = () => startOver(createStarterWorkspace);

  return {
    isOpen,
    isStarter,
    isLoading,
    overview: overview ?? null,
    hasContent,
    open,
    openStarter,
    close,
    create,
    confirmReplace,
    createNew,
    startEmpty,
    startWithBeat,
    refresh,
  };
}

export default useWorkspace;
