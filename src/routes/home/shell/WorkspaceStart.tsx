import clsx from 'clsx';
import { useAtomValue } from 'jotai';
import { useRef } from 'preact/hooks';
import { deviceBusyAtom, transportAtom } from '~/atoms/editor';
import useDevice from '~/hooks/useDevice';
import useDeviceTask from '~/hooks/useDeviceTask';
import useLeaveProject from '~/hooks/useLeaveProject';
import useOpenFile from '~/hooks/useOpenFile';
import useWorkspace from '~/hooks/useWorkspace';
import { SKU_EP133 } from '~/lib/constants';
import { readFullBackup } from '~/lib/editor/fullBackup';
import { showToast } from '~/lib/toast';

function WorkspaceStart({ isWide = false }: { isWide?: boolean }) {
  const { device } = useDevice();
  const { overview, open, create, createNew, confirmReplace } = useWorkspace();
  const deviceBusy = useAtomValue(deviceBusyAtom);
  const transport = useAtomValue(transportAtom);
  const isBusy = !!deviceBusy || !!transport;
  const inputRef = useRef<HTMLInputElement>(null);
  const openFile = useOpenFile();
  const leaveProject = useLeaveProject();
  const runTask = useDeviceTask();

  const handleNew = async () => {
    if ((await leaveProject()) && confirmReplace()) {
      await createNew();
    }
  };

  const handleCopy = async () => {
    if (!(await leaveProject()) || !confirmReplace()) {
      return;
    }
    await runTask(
      'Reading file list...',
      async (onProgress, signal) => {
        const { projects, sounds } = await readFullBackup(onProgress, signal);
        await create(projects, sounds, '');
        showToast(
          `Copied ${projects.length} projects and ${sounds.length} samples to your workspace`,
          'info',
        );
      },
      { canCancel: true },
    );
  };

  return (
    <div
      className={clsx(
        'flex flex-col items-center gap-3 text-center',
        isWide && 'lg:flex-row lg:gap-6 lg:text-left',
      )}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h2 className="font-semibold">
          {device ? 'Work without touching the device' : 'Work without a device'}
        </h2>
        <p className={clsx('text-sm opacity-70', !isWide && 'text-balance')}>
          A workspace is nine projects with samples in this browser. Edit, chop, preview and export
          there, and send it to an EP-133 when you want.
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap justify-center gap-2">
        {overview && (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={isBusy}
            onClick={async () => {
              if (await leaveProject()) {
                await open();
              }
            }}
          >
            Open workspace
          </button>
        )}
        <button type="button" className="btn btn-sm" disabled={isBusy} onClick={handleNew}>
          New workspace
        </button>
        {device?.sku === SKU_EP133 && (
          <button type="button" className="btn btn-sm" disabled={isBusy} onClick={handleCopy}>
            Copy from EP-133
          </button>
        )}
        <button
          type="button"
          className="btn btn-sm"
          disabled={isBusy}
          onClick={() => inputRef.current?.click()}
        >
          Open backup file
        </button>
        <input
          ref={inputRef}
          type="file"
          accept=".pak,.ppak,.tar"
          className="hidden"
          data-testid="open-backup"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (file) {
              openFile(file);
            }
          }}
        />
      </div>
    </div>
  );
}

export default WorkspaceStart;
