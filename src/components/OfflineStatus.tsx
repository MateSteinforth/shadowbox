import { useAtomValue } from 'jotai';
import { installPromptAtom, offlineReadyAtom } from '~/atoms/appStatus';
import Icon from '~/components/Icon';
import { installApp } from '~/lib/install';

function OfflineStatus() {
  const isOfflineReady = useAtomValue(offlineReadyAtom);
  const canInstall = !!useAtomValue(installPromptAtom);

  if (!isOfflineReady && !canInstall) {
    return null;
  }

  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      {isOfflineReady && (
        <span
          className="flex items-center gap-1"
          title="Shadowbox works without internet, also with your EP-133 connected"
        >
          <Icon name="check" className="size-4 shrink-0 text-success" />
          Available offline
        </span>
      )}
      {canInstall && (
        <button type="button" className="btn btn-sm" onClick={installApp}>
          Install app
        </button>
      )}
    </div>
  );
}

export default OfflineStatus;
