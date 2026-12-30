import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAtom, useAtomValue } from 'jotai';
import { droppedBackupFileAtom } from '~/atoms/droppedProjectFile';
import { deviceBusyAtom, savingStatusAtom } from '~/atoms/editor';
import { workspaceOpenAtom } from '~/atoms/workspace';
import Icon from '~/components/Icon';
import useDevice from '~/hooks/useDevice';
import useEditor from '~/hooks/useEditor';
import useWorkspace from '~/hooks/useWorkspace';
import { SKU_EP133 } from '~/lib/constants';
import {
  addBackup,
  deleteBackup,
  downloadBackup,
  listBackups,
  ProjectBackup,
} from '~/lib/editor/backups';
import { backUpProject } from '~/lib/editor/fullBackup';
import { writeProject } from '~/lib/editor/save';
import { discardChanges } from '~/lib/editor/send';
import { store } from '~/lib/store';
import { showToast } from '~/lib/toast';
import { saveWorkspace } from '~/lib/workspace/save';
import {
  clearWorkspaceProject,
  readWorkspaceProject,
  writeWorkspaceProject,
} from '~/lib/workspace/storage';
import WorkspaceCard from '../shell/WorkspaceCard';
import FullBackupSection from './FullBackupSection';

const PROJECT_IDS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

function BackupsView() {
  const queryClient = useQueryClient();
  const { device } = useDevice();
  const { session, isDirty } = useEditor();
  const deviceBusy = useAtomValue(deviceBusyAtom);
  const [savingStatus, setSavingStatus] = useAtom(savingStatusAtom);
  const { data: backups = [], error } = useQuery({
    queryKey: ['backups', !!savingStatus],
    queryFn: listBackups,
    networkMode: 'always',
    retry: false,
  });
  const isWorkspace = useAtomValue(workspaceOpenAtom);
  const { refresh } = useWorkspace();
  const isReady =
    (isWorkspace && !deviceBusy) ||
    (device?.sku === SKU_EP133 && !store.get(droppedBackupFileAtom) && !deviceBusy);

  const run = async (action: () => Promise<void>) => {
    try {
      await action();
    } catch (err) {
      console.error(err);
      showToast(err instanceof Error ? err.message : String(err), 'error');
    }
    await queryClient.invalidateQueries({ queryKey: ['backups'] });
  };

  const handleBackUp = (projectId: number) =>
    run(async () => {
      if (isWorkspace) {
        if (await saveWorkspace()) {
          await addBackup(projectId, await readWorkspaceProject(projectId));
          showToast(`Project ${projectId} was backed up`, 'info');
        }
        return;
      }
      try {
        setSavingStatus(`Reading project ${projectId}...`);
        await backUpProject(projectId);
        showToast(`Project ${projectId} was backed up`, 'info');
      } finally {
        setSavingStatus(null);
      }
    });

  const refreshProject = async (projectId: number) => {
    await queryClient.refetchQueries({ queryKey: ['project', String(projectId)] });
    await refresh();
  };

  const handleClear = (projectId: number) => {
    if (!window.confirm(`Clear project ${projectId}? A backup of it is kept below.`)) {
      return;
    }
    run(async () => {
      if (await saveWorkspace()) {
        await addBackup(projectId, await readWorkspaceProject(projectId));
        await clearWorkspaceProject(projectId);
        await refreshProject(projectId);
        showToast(`Project ${projectId} is empty now`, 'info');
      }
    });
  };

  const handleRestore = (backup: ProjectBackup) => {
    const isOpen = session?.projectId === String(backup.projectId);
    const warning =
      isOpen && isDirty ? ' Changes that are not on the device yet will be lost.' : '';
    const place = isWorkspace ? 'in your workspace' : 'on the device';
    const question = `Replace project ${backup.projectId} ${place} with this backup?${isWorkspace ? '' : warning}`;
    if (!window.confirm(question)) {
      return;
    }

    run(async () => {
      if (isWorkspace) {
        if (await saveWorkspace()) {
          await writeWorkspaceProject(backup.projectId, backup.data);
          await refreshProject(backup.projectId);
          showToast(`Project ${backup.projectId} was restored`, 'info');
        }
        return;
      }
      try {
        if (isOpen) {
          discardChanges();
        }
        setSavingStatus('Checking device...');
        await writeProject({
          projectId: backup.projectId,
          data: backup.data,
          expected: null,
          onProgress: setSavingStatus,
        });
        await queryClient.refetchQueries({ queryKey: ['project', String(backup.projectId)] });
        showToast(`Project ${backup.projectId} was restored`, 'info');
      } finally {
        setSavingStatus(null);
      }
    });
  };

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4">
      <h1 className="text-xl font-semibold">Backups</h1>
      <div className="grid gap-4 lg:grid-cols-2">
        {isWorkspace ? <WorkspaceCard /> : <FullBackupSection />}
        <section className="card flex flex-col gap-3 border border-base-300 bg-base-100 p-3 md:p-4">
          <h2 className="font-semibold">One project</h2>
          <p className="text-sm">Choose a project to back it up now, without its samples.</p>
          <div className="grid grid-cols-3 gap-2">
            {PROJECT_IDS.map((projectId) => {
              const latest = backups.find((backup) => backup.projectId === projectId);
              return (
                <button
                  type="button"
                  key={projectId}
                  className="btn h-12 min-w-0 flex-col gap-0 px-2"
                  aria-label={`Back up project ${projectId}`}
                  disabled={!isReady}
                  onClick={() => handleBackUp(projectId)}
                >
                  <span className="truncate">Project {projectId}</span>
                  <span className="text-xs font-normal opacity-70">
                    {latest
                      ? new Date(latest.createdAt).toLocaleDateString(undefined, {
                          day: 'numeric',
                          month: 'short',
                        })
                      : 'No backup'}
                  </span>
                </button>
              );
            })}
          </div>
          {isWorkspace && session && (
            <button
              type="button"
              className="btn btn-sm self-start"
              disabled={!isReady}
              onClick={() => handleClear(Number(session.projectId))}
            >
              Clear project {session.projectId}
            </button>
          )}
        </section>
      </div>
      <div>
        <h2 className="font-semibold">Saved project backups</h2>
        <p className="text-sm opacity-70">
          The previous version is also kept here before your changes are sent, at most every ten
          minutes. These backups stay in this browser, so download the ones you want to keep.
        </p>
      </div>
      {error && <p className="text-sm text-error">{error.message}</p>}
      {backups.length === 0 ? (
        <p className="py-4 text-center opacity-70">No backups yet.</p>
      ) : (
        <ul className="card divide-y divide-base-300 border border-base-300 bg-base-100">
          {backups.map((backup) => (
            <li key={backup.id} className="flex flex-wrap items-center gap-2 p-3">
              <div className="mr-auto">
                <p className="font-medium">Project {backup.projectId}</p>
                <p className="text-sm opacity-70">{new Date(backup.createdAt).toLocaleString()}</p>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                disabled={!isReady}
                onClick={() => handleRestore(backup)}
              >
                Restore
              </button>
              <button type="button" className="btn btn-sm" onClick={() => downloadBackup(backup)}>
                Download
              </button>
              <button
                type="button"
                className="btn btn-sm btn-square"
                aria-label="Delete backup"
                title="Delete backup"
                onClick={() => {
                  if (window.confirm('Delete this backup?')) {
                    run(() => deleteBackup(backup.id));
                  }
                }}
              >
                <Icon name="trash" className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default BackupsView;
