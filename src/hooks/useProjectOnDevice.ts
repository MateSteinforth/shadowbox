import { useQueryClient } from '@tanstack/react-query';
import { useAtomValue, useSetAtom } from 'jotai';
import { useEffect } from 'preact/hooks';
import { droppedBackupFileAtom } from '~/atoms/droppedProjectFile';
import { switchingProjectAtom } from '~/atoms/editor';
import { projectIdAtom } from '~/atoms/project';
import { loadProjectOnDevice } from '~/lib/editor/save';
import { store } from '~/lib/store';
import { showToast } from '~/lib/toast';
import { ACTIVE_PROJECT_KEY } from './useActiveProject';
import useDevice from './useDevice';

const PROJECT_COUNT = 9;

function useProjectOnDevice() {
  const { device } = useDevice();
  const projectId = useAtomValue(projectIdAtom);
  const setSwitching = useSetAtom(switchingProjectAtom);
  const queryClient = useQueryClient();

  useEffect(() => {
    const project = Number(projectId);
    const isDeviceProject = project >= 1 && project <= PROJECT_COUNT;
    if (!device || !isDeviceProject || store.get(droppedBackupFileAtom)) {
      return;
    }

    let isCurrent = true;
    setSwitching(true);
    loadProjectOnDevice(project)
      .catch((error) => {
        console.error(error);
        showToast(error instanceof Error ? error.message : String(error), 'error');
      })
      .finally(() => {
        if (isCurrent) {
          setSwitching(false);
          queryClient.invalidateQueries({ queryKey: ACTIVE_PROJECT_KEY });
        }
      });

    return () => {
      isCurrent = false;
      setSwitching(false);
    };
  }, [projectId]);
}

export default useProjectOnDevice;
