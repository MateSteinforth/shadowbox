import { useAtomValue } from 'jotai';
import { installPromptAtom, offlineReadyAtom } from '~/atoms/appStatus';
import Icon from '~/components/Icon';
import { installApp, isInstalledApp } from '~/lib/install';

function OfflineCard() {
  const isOfflineReady = useAtomValue(offlineReadyAtom);
  const canInstall = !!useAtomValue(installPromptAtom);

  if (!isOfflineReady && !canInstall) {
    return null;
  }

  return (
    <section
      className="card flex-row flex-wrap items-center gap-x-4 gap-y-3 border border-line bg-base-100 p-3"
      aria-label="Offline use"
    >
      <div className="min-w-56 flex-1">
        <h2 className="flex items-center gap-2 font-semibold">
          {isOfflineReady && <Icon name="check" className="size-5 shrink-0 text-success" />}
          {isOfflineReady ? 'Available offline' : 'Install Shadowbox'}
        </h2>
        <p className="text-sm opacity-70">
          {isInstalledApp()
            ? 'Everything works without internet, also with your EP-133 connected.'
            : canInstall
              ? 'Install it to get its own window and icon. It works without internet, also with your EP-133 connected.'
              : 'Open this page without internet and everything still works, also with your EP-133 connected.'}
        </p>
      </div>
      {canInstall && (
        <button type="button" className="btn btn-primary btn-sm" onClick={installApp}>
          Install app
        </button>
      )}
    </section>
  );
}

export default OfflineCard;
