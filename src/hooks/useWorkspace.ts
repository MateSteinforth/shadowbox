import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAtom } from 'jotai';
import { droppedBackupFileAtom, unzippedBackupAtom } from '~/atoms/droppedProjectFile';
import {
  assignedSoundsAtom,
  editorSessionAtom,
  sendErrorAtom,
  soundLibraryAtom,
} from '~/atoms/editor';
import { projectIdAtom } from '~/atoms/project';
import { workspaceOpenAtom, workspaceVersionAtom } from '~/atoms/workspace';
import { PakProject, PakSound } from '~/lib/editor/pak';
import { requestPersistence } from '~/lib/persistence';
import { store } from '~/lib/store';
import { forgetBuffers } from '~/lib/workspace/player';
import { saveWorkspace, WORKSPACE_KEY } from '~/lib/workspace/save';
import { createWorkspace, loadWorkspaceOverview } from '~/lib/workspace/storage';
import { SAMPLE_USAGE_KEY, SOUND_NODES_KEY } from './useSoundLibrary';

export const REPLACE_WORKSPACE_MESSAGE =
  'This replaces everything in your current workspace. Download it as a .pak file first if you want to keep it. Replace it now?';

function useWorkspace() {
  const [isOpen, setIsOpen] = useAtom(workspaceOpenAtom);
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

  const confirmReplace = () => !hasContent || window.confirm(REPLACE_WORKSPACE_MESSAGE);

  return {
    isOpen,
    isLoading,
    overview: overview ?? null,
    hasContent,
    open,
    close,
    create,
    confirmReplace,
    refresh,
  };
}

export default useWorkspace;
