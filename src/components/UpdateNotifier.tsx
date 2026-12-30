import clsx from 'clsx';
import { useAtomValue } from 'jotai';
import { useState } from 'preact/hooks';
import { deviceBusyAtom, exportBusyAtom, transportAtom } from '~/atoms/editor';
import { swUpdateAvailableAtom } from '~/atoms/swUpdate';
import useEditor from '~/hooks/useEditor';
import { updateApp } from '~/lib/appUpdate';

function UpdateNotifier({ className }: { className?: string }) {
  const updateAvailable = useAtomValue(swUpdateAvailableAtom);
  const deviceBusy = useAtomValue(deviceBusyAtom);
  const isExportBusy = useAtomValue(exportBusyAtom);
  const isPlaying = !!useAtomValue(transportAtom);
  const { isDirty } = useEditor();
  const [isUpdating, setIsUpdating] = useState(false);
  const isBusy = !!deviceBusy || isExportBusy || isPlaying;

  if (!updateAvailable) {
    return null;
  }

  return (
    <div
      className={clsx(
        'flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-info px-4 py-1 text-center text-info-content text-sm',
        className,
      )}
    >
      {isDirty && !isBusy
        ? 'A new version is ready. Save or send your changes first.'
        : 'A new version is ready.'}
      <button
        type="button"
        className="btn btn-xs"
        disabled={isBusy || isDirty || isUpdating}
        onClick={() => {
          setIsUpdating(true);
          updateApp();
        }}
      >
        Update
      </button>
    </div>
  );
}

export default UpdateNotifier;
