import clsx from 'clsx';
import { useAtom, useAtomValue } from 'jotai';
import { useState } from 'preact/hooks';
import { deviceBusyAtom, exportBusyAtom, transportAtom } from '~/atoms/editor';
import { swUpdateAvailableAtom } from '~/atoms/swUpdate';
import Icon from '~/components/Icon';
import useEditor from '~/hooks/useEditor';
import { updateApp } from '~/lib/appUpdate';

function UpdateNotifier({ className }: { className?: string }) {
  const [updateAvailable, setUpdateAvailable] = useAtom(swUpdateAvailableAtom);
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
        ? 'There is a newer Shadowbox. Send your changes first, then update.'
        : 'There is a newer Shadowbox. Updating reloads the page and keeps your work.'}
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
      <button
        type="button"
        className="btn btn-ghost btn-xs btn-square"
        aria-label="Close"
        title="Close. The update is installed the next time you open Shadowbox."
        onClick={() => setUpdateAvailable(false)}
      >
        <Icon name="close" className="size-4" />
      </button>
    </div>
  );
}

export default UpdateNotifier;
