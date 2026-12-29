import { useQueryClient } from '@tanstack/react-query';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { useRef, useState } from 'preact/hooks';
import { droppedBackupFileAtom } from '~/atoms/droppedProjectFile';
import {
  cancelSavingAtom,
  deviceBusyAtom,
  savingStatusAtom,
  soundLibraryAtom,
} from '~/atoms/editor';
import ConfirmDialog from '~/components/ui/ConfirmDialog';
import useDevice from '~/hooks/useDevice';
import useEditor from '~/hooks/useEditor';
import { SOUND_NODES_KEY } from '~/hooks/useSoundLibrary';
import { SKU_EP133 } from '~/lib/constants';
import { createFullBackup, restoreFullBackup } from '~/lib/editor/fullBackup';
import { Pak, readPak } from '~/lib/editor/pak';
import { formatBytes } from '~/lib/editor/samples';
import { discardChanges } from '~/lib/editor/send';
import { store } from '~/lib/store';
import { showToast } from '~/lib/toast';
import { AbortError } from '~/lib/utils';

function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function FullBackupSection() {
  const { device } = useDevice();
  const { isDirty } = useEditor();
  const deviceBusy = useAtomValue(deviceBusyAtom);
  const [savingStatus, setSavingStatus] = useAtom(savingStatusAtom);
  const setCancel = useSetAtom(cancelSavingAtom);
  const setLibrary = useSetAtom(soundLibraryAtom);
  const [pak, setPak] = useState<Pak | null>(null);
  const [shouldRestoreSamples, setShouldRestoreSamples] = useState(true);
  const [shouldRestoreProjects, setShouldRestoreProjects] = useState(true);
  const [shouldDeleteOthers, setShouldDeleteOthers] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const isReady = device?.sku === SKU_EP133 && !store.get(droppedBackupFileAtom) && !deviceBusy;

  const run = async (action: () => Promise<void>) => {
    let wakeLock: WakeLockSentinel | null = null;
    try {
      wakeLock = (await navigator.wakeLock?.request('screen').catch(() => null)) ?? null;
      await action();
    } catch (error) {
      if (error instanceof AbortError) {
        showToast('Backup cancelled', 'info');
      } else {
        console.error(error);
        showToast(error instanceof Error ? error.message : String(error), 'error');
      }
    } finally {
      setSavingStatus(null);
      setCancel(null);
      await wakeLock?.release().catch(() => undefined);
    }
  };

  const handleBackup = () =>
    run(async () => {
      const controller = new AbortController();
      setSavingStatus('Reading file list...');
      setCancel({ cancel: () => controller.abort() });
      const { blob, projectCount, soundCount } = await createFullBackup(
        device?.metadata.os_version ?? device?.metadata.sw_version ?? '',
        setSavingStatus,
        controller.signal,
      );
      saveFile(blob, `ep133-backup-${new Date().toISOString().slice(0, 10)}.pak`);
      showToast(`Backed up ${projectCount} projects and ${soundCount} samples`, 'info');
    });

  const handleFile = (file: File) =>
    run(async () => {
      setSavingStatus('Reading backup file...');
      const next = await readPak(file);
      setShouldRestoreSamples(next.sounds.length > 0);
      setShouldRestoreProjects(next.projects.length > 0);
      setShouldDeleteOthers(false);
      setPak(next);
    });

  const handleRestore = () => {
    if (!pak) {
      return;
    }
    setPak(null);
    run(async () => {
      if (shouldRestoreProjects) {
        discardChanges();
      }
      setSavingStatus('Checking device...');
      try {
        await restoreFullBackup({
          pak,
          shouldRestoreSamples,
          shouldRestoreProjects,
          shouldDeleteOthers: shouldRestoreSamples && shouldDeleteOthers,
          onProgress: setSavingStatus,
        });
        showToast('The backup was restored', 'info');
      } finally {
        setLibrary({});
        queryClient.removeQueries({ queryKey: ['waveform'] });
        queryClient.invalidateQueries({ queryKey: SOUND_NODES_KEY });
        queryClient.invalidateQueries({ queryKey: ['project'] });
      }
    });
  };

  return (
    <section className="card flex flex-col gap-3 border border-base-300 bg-base-100 p-3 md:p-4">
      <h2 className="font-semibold">Whole device</h2>
      <p className="text-sm">
        Saves all projects and all samples in one .pak file. This can take several minutes when the
        device is full.
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={!isReady}
          onClick={handleBackup}
        >
          Back up everything
        </button>
        <button
          type="button"
          className="btn btn-sm"
          disabled={!isReady}
          onClick={() => inputRef.current?.click()}
        >
          Restore from file
        </button>
        <input
          ref={inputRef}
          type="file"
          accept=".pak,.ppak"
          className="hidden"
          data-testid="pak-file"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (file) {
              handleFile(file);
            }
          }}
        />
      </div>
      {!isReady && !savingStatus && <p className="text-sm opacity-70">Connect an EP-133 first.</p>}

      {pak && (
        <ConfirmDialog
          title="Restore this backup?"
          confirmLabel="Restore"
          isDisabled={!shouldRestoreSamples && !shouldRestoreProjects}
          onConfirm={handleRestore}
          onClose={() => setPak(null)}
        >
          {pak.createdAt && <p>Made on {new Date(pak.createdAt).toLocaleString()}.</p>}
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              className="checkbox checkbox-sm checkbox-primary"
              checked={shouldRestoreProjects}
              disabled={pak.projects.length === 0}
              onChange={(event) => setShouldRestoreProjects(event.currentTarget.checked)}
            />
            {pak.projects.length} projects ({pak.projects.map((p) => p.projectId).join(', ')})
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              className="checkbox checkbox-sm checkbox-primary"
              checked={shouldRestoreSamples}
              disabled={pak.sounds.length === 0}
              onChange={(event) => setShouldRestoreSamples(event.currentTarget.checked)}
            />
            {pak.sounds.length} samples (
            {formatBytes(pak.sounds.reduce((sum, { pcm }) => sum + pcm.length, 0))})
          </label>
          <label className="ml-7 flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              className="checkbox checkbox-sm checkbox-primary"
              checked={shouldRestoreSamples && shouldDeleteOthers}
              disabled={!shouldRestoreSamples || pak.sounds.length === 0}
              onChange={(event) => setShouldDeleteOthers(event.currentTarget.checked)}
            />
            Also delete samples that are not in this backup
          </label>
          <p className="text-error">
            This overwrites these projects and sample slots on the device. Old samples cannot be
            brought back unless you back up everything first.
            {isDirty && ' Changes that are not on the device yet will be lost.'}
          </p>
        </ConfirmDialog>
      )}
    </section>
  );
}

export default FullBackupSection;
