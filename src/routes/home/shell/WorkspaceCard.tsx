import { useAtomValue, useSetAtom } from 'jotai';
import { useRef, useState } from 'preact/hooks';
import { Link } from 'wouter-preact';
import { storagePersistedAtom } from '~/atoms/appStatus';
import { deviceBusyAtom, playRequestAtom, transportAtom } from '~/atoms/editor';
import { projectIdAtom } from '~/atoms/project';
import Icon from '~/components/Icon';
import useConnectHint from '~/hooks/useConnectHint';
import useDevice from '~/hooks/useDevice';
import useDeviceTask from '~/hooks/useDeviceTask';
import useOpenFile from '~/hooks/useOpenFile';
import useWorkspace from '~/hooks/useWorkspace';
import { SKU_EP133 } from '~/lib/constants';
import { createPak } from '~/lib/editor/pak';
import { formatBytes } from '~/lib/editor/samples';
import { PATHS } from '~/lib/paths';
import { showToast } from '~/lib/toast';
import { saveFile } from '~/lib/utils';
import { saveWorkspace } from '~/lib/workspace/save';
import { readWorkspaceContent } from '~/lib/workspace/storage';
import { prepareTransfer, TransferPlan } from '~/lib/workspace/transfer';
import SendWorkspaceDialog from './SendWorkspaceDialog';

const PAK_VERSION = '2.5.1';

function WorkspaceCard() {
  const { connectedDevice } = useDevice();
  const { overview, hasContent, isStarter, close, startEmpty, startWithBeat } = useWorkspace();
  const requestPlay = useSetAtom(playRequestAtom);
  const starter = overview?.starter ?? 'none';
  const isNew = starter === 'untouched';
  const connectHint = useConnectHint();
  const projectId = Number(useAtomValue(projectIdAtom));
  const isBusy = !!useAtomValue(deviceBusyAtom);
  const isPlaying = !!useAtomValue(transportAtom);
  const [plan, setPlan] = useState<TransferPlan | null>(null);
  const isPersisted = useAtomValue(storagePersistedAtom);
  const inputRef = useRef<HTMLInputElement>(null);
  const openFile = useOpenFile();
  const runTask = useDeviceTask();
  const canSend = connectedDevice?.sku === SKU_EP133 && hasContent;

  const handleDownload = () =>
    runTask(
      'Packing file...',
      async (onProgress) => {
        if (!(await saveWorkspace())) {
          return;
        }
        const { projects, sounds } = await readWorkspaceContent();
        const version = connectedDevice?.metadata.os_version || PAK_VERSION;
        const blob = await createPak(projects, sounds, version, (percent) =>
          onProgress(`Packing file: ${Math.floor(percent)}%`),
        );
        saveFile(blob, `shadowbox-workspace-${new Date().toISOString().slice(0, 10)}.pak`);
        showToast(
          `Saved ${projects.length} projects and ${sounds.length} samples as a file`,
          'info',
        );
      },
      { usesDevice: false },
    );

  const handleSend = () =>
    runTask('Comparing with the device...', async () => {
      if (await saveWorkspace()) {
        setPlan(await prepareTransfer());
      }
    });

  const stats = [
    { label: 'Projects', value: overview?.projects.length ?? 0 },
    { label: 'Samples', value: overview?.soundCount ?? 0 },
    { label: 'Size', value: overview?.usedBytes ? formatBytes(overview.usedBytes) : '0 KB' },
  ];

  return (
    <section
      className="card w-full gap-4 border border-line bg-base-100 p-4"
      aria-label="Workspace"
    >
      <div className="flex items-center gap-3">
        <h2 className="font-semibold">Your workspace</h2>
        {(connectedDevice || !isStarter) && (
          <button
            type="button"
            className="btn btn-sm ml-auto"
            disabled={isBusy || isPlaying}
            onClick={close}
          >
            {connectedDevice ? 'Switch to the EP-133' : 'Close'}
          </button>
        )}
      </div>
      {hasContent && !isNew && (
        <dl className="grid grid-cols-3 gap-3">
          {stats.map(({ label, value }) => (
            <div key={label} className="flex min-w-0 flex-col-reverse">
              <dt className="text-sm opacity-70">{label}</dt>
              <dd className="text-xl font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <p className="text-sm opacity-70">
        {isNew
          ? 'A starter kit and a beat are ready in project 1, no device needed. Play it, change it, or put your own sounds on the pads. Everything is saved in this browser.'
          : !hasContent
            ? 'You can start right away, without a device. Drop your own sounds on the pads, chop a loop or open a backup file. Everything is saved in this browser.'
            : isPersisted
              ? 'Changes are saved in this browser by themselves and never touch your EP-133. They stay until you clear the website data. Download a file now and then as a backup.'
              : 'Changes are saved in this browser by themselves and never touch your EP-133. The browser can delete its data when space runs low, so download a file now and then.'}
      </p>
      <div className="flex flex-wrap gap-2">
        {isNew ? (
          <>
            {projectId === 1 && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => requestPlay((count) => count + 1)}
              >
                <Icon name={isPlaying ? 'stop' : 'play'} className="size-4" />
                {isPlaying ? 'Stop the beat' : 'Play the beat'}
              </button>
            )}
            <Link href={PATHS.CHOP} className="btn btn-sm">
              Chop a loop
            </Link>
          </>
        ) : hasContent ? (
          <>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={!canSend || isBusy || isPlaying}
              title={connectedDevice ? undefined : 'Connect an EP-133 to send your work to it'}
              onClick={handleSend}
            >
              Send to EP-133
            </button>
            <button type="button" className="btn btn-sm" disabled={isBusy} onClick={handleDownload}>
              Download .pak
            </button>
          </>
        ) : (
          <>
            <Link href={PATHS.PADS} className="btn btn-primary btn-sm">
              Add sounds
            </Link>
            <button type="button" className="btn btn-sm" disabled={isBusy} onClick={startWithBeat}>
              Load starter beat
            </button>
            <Link href={PATHS.CHOP} className="btn btn-sm">
              Chop a loop
            </Link>
          </>
        )}
        <button
          type="button"
          className="btn btn-sm"
          disabled={isBusy || isPlaying}
          onClick={() => inputRef.current?.click()}
        >
          Open file
        </button>
        {starter === 'none' && hasContent && (
          <button
            type="button"
            className="btn btn-sm"
            disabled={isBusy || isPlaying}
            title="Replace everything in this workspace with the starter kit and beat"
            onClick={startWithBeat}
          >
            New workspace
          </button>
        )}
        {starter !== 'none' && hasContent && (
          <button
            type="button"
            className="btn btn-sm"
            disabled={isBusy || isPlaying}
            title="Remove the starter kit and beat and begin with nine empty projects"
            onClick={startEmpty}
          >
            Start empty
          </button>
        )}
        <input
          ref={inputRef}
          type="file"
          accept=".pak,.ppak,.tar"
          className="hidden"
          data-testid="workspace-file"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (file) {
              openFile(file);
            }
          }}
        />
      </div>
      {!connectedDevice && (
        <p className="text-sm opacity-70">
          {connectHint ??
            (isStarter
              ? 'Have an EP-133? Plug it in by USB and allow MIDI access when the browser asks.'
              : 'Connect an EP-133 to send your work to it.')}
        </p>
      )}
      {plan && (
        <SendWorkspaceDialog
          plan={plan}
          initialProject={projectId || plan.projects[0]?.projectId || 0}
          onClose={() => setPlan(null)}
        />
      )}
    </section>
  );
}

export default WorkspaceCard;
