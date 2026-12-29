import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAtomValue } from 'jotai';
import { droppedBackupFileAtom } from '~/atoms/droppedProjectFile';
import { savingStatusAtom } from '~/atoms/editor';
import { getActiveProject, loadProjectOnDevice } from '~/lib/editor/save';
import { showToast } from '~/lib/toast';
import useDevice from './useDevice';
import useEditor from './useEditor';

export const ACTIVE_PROJECT_KEY = ['active-project'];
const PROJECT_COUNT = 9;

function useActiveProject() {
  const { device } = useDevice();
  const { session } = useEditor();
  const droppedBackupFile = useAtomValue(droppedBackupFileAtom);
  const savingStatus = useAtomValue(savingStatusAtom);
  const queryClient = useQueryClient();
  const isAvailable = !!device && !droppedBackupFile;
  const { data: activeProject } = useQuery({
    queryKey: [...ACTIVE_PROJECT_KEY, device?.serial],
    queryFn: getActiveProject,
    enabled: isAvailable && !savingStatus,
    staleTime: 0,
    gcTime: 0,
    networkMode: 'always',
    retry: false,
  });
  const openProject = Number(session?.projectId);
  const isDeviceProject = isAvailable && openProject >= 1 && openProject <= PROJECT_COUNT;
  const isOtherActive = isDeviceProject && !!activeProject && openProject !== activeProject;

  const switchDevice = async () => {
    try {
      await loadProjectOnDevice(openProject);
    } catch (error) {
      console.error(error);
      showToast(error instanceof Error ? error.message : String(error), 'error');
    }
    await queryClient.invalidateQueries({ queryKey: ACTIVE_PROJECT_KEY });
  };

  return {
    activeProject,
    openProject,
    isAvailable,
    isOtherActive,
    canPlayOnDevice: isDeviceProject && !isOtherActive && !savingStatus,
    switchDevice,
  };
}

export default useActiveProject;
