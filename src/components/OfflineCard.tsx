import clsx from 'clsx';
import { useAtomValue } from 'jotai';
import { installPromptAtom, offlineReadyAtom } from '~/atoms/appStatus';
import Icon from '~/components/Icon';
import { installApp, isInstalledApp } from '~/lib/install';

function OfflineCard({ className }: { className?: string }) {
  const isOfflineReady = useAtomValue(offlineReadyAtom);
  const canInstall = !!useAtomValue(installPromptAtom);

  if (!isOfflineReady && !canInstall) {
    return null;
  }

  return (
    <section
      className={clsx(
        'card flex-row flex-wrap items-center gap-x-4 gap-y-3 border border-line bg-base-100 p-3',
        className,
      )}
      aria-label="Offline use"
    >
      <div className="min-w-48 flex-1">
        <h2 className="flex items-center gap-2 font-semibold">
          {isOfflineReady && <Icon name="check" className="size-5 shrink-0 text-success" />}
          {isOfflineReady ? 'Works offline' : 'Install Shadowbox'}
        </h2>
        <p className="text-sm opacity-70">
          {isInstalledApp()
            ? 'You need no internet, also with your EP-133 connected.'
            : isOfflineReady
              ? 'Shadowbox is stored in this browser. You need no internet from now on, also with your EP-133 connected.'
              : 'Get its own window and icon, and use it without internet.'}
        </p>
      </div>
      {canInstall && (
        <button
          type="button"
          className="btn btn-primary btn-sm"
          title="Adds Shadowbox to your apps, with its own window and icon"
          onClick={installApp}
        >
          Install app
        </button>
      )}
    </section>
  );
}

export default OfflineCard;
