import { useAtomValue } from 'jotai';
import {
  backupProjectIdsAtom,
  droppedBackupFileAtom,
  droppedProjectFileAtom,
} from '~/atoms/droppedProjectFile';
import { workspaceOpenAtom } from '~/atoms/workspace';
import { DROPPED_FILE_ID } from '~/lib/constants';
import useDevice from './useDevice';
import useWorkspace from './useWorkspace';

const PROJECT_COUNT = 9;

export type ProjectOption = {
  value: string;
  label: string;
  isEmpty?: boolean;
};

function useProjectsList(): ProjectOption[] {
  const { device } = useDevice();
  const droppedProjectFile = useAtomValue(droppedProjectFileAtom);
  const droppedBackupFile = useAtomValue(droppedBackupFileAtom);
  const backupProjectIds = useAtomValue(backupProjectIdsAtom);

  const isWorkspace = useAtomValue(workspaceOpenAtom);
  const { overview } = useWorkspace();

  if (isWorkspace) {
    const used = new Set(overview?.projects.map(({ projectId }) => projectId));
    return Array.from({ length: PROJECT_COUNT }, (_, index) => ({
      value: String(index + 1),
      label: `Project ${index + 1}`,
      isEmpty: !used.has(index + 1),
    }));
  }

  const base: ProjectOption[] = [];

  if (device) {
    for (let i = 1; i <= 9; i++) {
      base.push({ value: String(i), label: `Project ${i}` });
    }
  } else if (droppedBackupFile) {
    if (backupProjectIds.length > 0) {
      for (const id of backupProjectIds) {
        base.push({ value: String(id), label: `Project ${id}` });
      }
    }
  }

  if (droppedProjectFile) {
    base.push({ value: DROPPED_FILE_ID, label: droppedProjectFile.name });
  }

  return base;
}

export default useProjectsList;
