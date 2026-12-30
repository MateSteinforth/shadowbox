import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAtomValue } from 'jotai';
import JSZip from 'jszip';
import { deviceSkuAtom } from '~/atoms/deviceSku';
import {
  backupSkuAtom,
  droppedBackupFileAtom,
  droppedProjectFileAtom,
  unzippedBackupAtom,
} from '~/atoms/droppedProjectFile';
import { workspaceSourceAtom } from '~/atoms/workspace';
import { DROPPED_FILE_ID } from '~/lib/constants';
import { withDevice } from '../lib/editor/deviceLock';
import { activateProject } from '../lib/editor/save';
import { takeSentArchive } from '../lib/editor/send';
import { getProjectFile } from '../lib/midi';
import {
  collectEffects,
  collectPads,
  collectScenesAndPatterns,
  collectScenesSettings,
  collectSettings,
  collectSounds,
  loadSoundsFromBackup,
} from '../lib/parsers';
import { store } from '../lib/store';
import { showToast } from '../lib/toast';
import { untar } from '../lib/untar';
import { collectWorkspaceSounds } from '../lib/workspace/sounds';
import { readWorkspaceProject } from '../lib/workspace/storage';
import { ProjectRawData } from '../types/types';
import useDevice from './useDevice';

function useProject(id?: number | string) {
  const { device } = useDevice();
  const workspaceSource = useAtomValue(workspaceSourceAtom);
  const isWorkspace = !!workspaceSource;
  const deviceSku = useAtomValue(deviceSkuAtom);
  const droppedProjectFile = useAtomValue(droppedProjectFileAtom);
  const droppedBackupFile = useAtomValue(droppedBackupFileAtom);
  const backupSku = useAtomValue(backupSkuAtom);

  const queryClient = useQueryClient();

  const queryKey = ['project', id, workspaceSource ?? 'device'];
  const run = isWorkspace ? <T>(task: () => Promise<T>) => task() : withDevice;

  const result = useQuery<ProjectRawData | null>({
    queryKey,
    queryFn: () =>
      run(async () => {
        if (!id) {
          return null;
        }

        if (!droppedBackupFile && !device && !isWorkspace) {
          return null;
        }

        let archiveData: Uint8Array | undefined;
        let unzippedBackup: JSZip | undefined;

        try {
          if (isWorkspace) {
            archiveData = await readWorkspaceProject(Number(id));
          } else if (droppedBackupFile) {
            unzippedBackup = store.get(unzippedBackupAtom) ?? undefined;
            if (!unzippedBackup) {
              unzippedBackup = await JSZip.loadAsync(droppedBackupFile);
            }
            const projectFile = unzippedBackup.file(
              `/projects/P${String(id).padStart(2, '0')}.tar`,
            );
            if (!projectFile) {
              throw new Error('No project file in backup');
            }
            const projectFileData = await projectFile.async('uint8array');
            archiveData = projectFileData;
          } else if (id === DROPPED_FILE_ID && droppedProjectFile) {
            archiveData = droppedProjectFile.data;
          } else {
            archiveData = takeSentArchive(String(id));
            if (!archiveData) {
              if (!queryClient.getQueryData(queryKey)) {
                await activateProject(Number(id));
              }
              const archive = await getProjectFile(Number(id));
              archiveData = archive.data.slice(0, archive.size);
            }
          }

          const files = await untar(archiveData);
          const sounds = isWorkspace
            ? await collectWorkspaceSounds(archiveData)
            : unzippedBackup
              ? await loadSoundsFromBackup(unzippedBackup, files)
              : await collectSounds(files);
          const settings = collectSettings(files);
          const pads = collectPads(files, sounds);
          const scenes = collectScenesAndPatterns(files, device?.sku || backupSku || deviceSku);
          const scenesSettings = collectScenesSettings(files);
          const effects = collectEffects(files);

          // @ts-expect-error wrong typing?
          const projectFileBlob = new Blob([archiveData]);
          const projectFile = new File(
            [projectFileBlob],
            `project-${String(id).padStart(2, '0')}.tar`,
            {
              type: 'application/x-tar',
              lastModified: Date.now(),
            },
          );

          return {
            pads,
            scenes,
            settings,
            sounds,
            effects,
            projectFile,
            scenesSettings,
          };
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to load project';
          showToast(message, 'error');
          return null;
        }
      }),
    retry: false,
    staleTime: Number.POSITIVE_INFINITY,
    enabled: !!id && (!!device || !!droppedBackupFile || isWorkspace),
  });

  return result;
}

export default useProject;
