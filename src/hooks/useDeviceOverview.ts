import { useQuery } from '@tanstack/react-query';
import { useAtomValue } from 'jotai';
import { droppedBackupFileAtom } from '~/atoms/droppedProjectFile';
import { savingStatusAtom } from '~/atoms/editor';
import { withDevice } from '~/lib/editor/deviceLock';
import { loadEditorBase } from '~/lib/editor/doc';
import { getBpm } from '~/lib/editor/projectSettings';
import { getActiveProject } from '~/lib/editor/save';
import { getProjectFile } from '~/lib/midi';
import useDevice from './useDevice';

async function loadOverview() {
  const projectId = await getActiveProject();
  if (projectId === null) {
    return null;
  }

  try {
    const file = await withDevice(() => getProjectFile(projectId));
    const { doc } = loadEditorBase(file.data.slice(0, file.size));
    return {
      projectId,
      bpm: doc.settings ? getBpm(doc.settings) : null,
      scenes: doc.scenes ? doc.sceneCount : null,
      patterns: Object.keys(doc.patterns).length,
    };
  } catch (error) {
    console.warn('The active project could not be read:', error);
    return { projectId, bpm: null, scenes: null, patterns: null };
  }
}

function useDeviceOverview() {
  const { device } = useDevice();
  const droppedBackupFile = useAtomValue(droppedBackupFileAtom);
  const savingStatus = useAtomValue(savingStatusAtom);

  return useQuery({
    queryKey: ['device-overview', device?.serial],
    queryFn: loadOverview,
    enabled: !!device && !droppedBackupFile && !savingStatus,
    staleTime: 0,
    refetchOnWindowFocus: true,
    networkMode: 'always',
    retry: false,
  });
}

export default useDeviceOverview;
