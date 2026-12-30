import { useEffect } from 'preact/hooks';
import { droppedBackupFileAtom } from '~/atoms/droppedProjectFile';
import { projectIdAtom } from '~/atoms/project';
import { getActiveProject } from '~/lib/editor/save';
import { store } from '~/lib/store';
import useDevice from './useDevice';

const PROJECT_COUNT = 9;

function useOpenDeviceProject() {
  const { device } = useDevice();

  useEffect(() => {
    if (!device || store.get(projectIdAtom)) {
      return;
    }
    let isCancelled = false;
    getActiveProject()
      .then((projectId) => {
        const isKnown = projectId !== null && projectId >= 1 && projectId <= PROJECT_COUNT;
        if (
          isCancelled ||
          !isKnown ||
          store.get(projectIdAtom) ||
          store.get(droppedBackupFileAtom)
        ) {
          return;
        }
        store.set(projectIdAtom, String(projectId));
      })
      .catch(console.warn);

    return () => {
      isCancelled = true;
    };
  }, [device]);
}

export default useOpenDeviceProject;
