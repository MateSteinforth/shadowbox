import clsx from 'clsx';
import { useAtom } from 'jotai';
import { activeViewAtom } from '~/atoms/editor';
import Icon from '~/components/Icon';
import OfflineInformer from '~/components/OfflineInformer';
import UpdateNotifier from '~/components/UpdateNotifier';
import Toast from '~/components/ui/Toast';
import { APP_STATES, useAppState } from '~/hooks/useAppState';
import useDroppedFile from '~/hooks/useDroppedFile';
import useEditor from '~/hooks/useEditor';
import useEditorSession from '~/hooks/useEditorSession';
import { usePageMeta } from '~/hooks/usePageMeta';
import FeedbackDialog from './FeedbackDialog';
import RiddimDialog from './RiddimDialog';
import EmptyState from './shell/EmptyState';
import SavingOverlay from './shell/SavingOverlay';
import TopBar from './shell/TopBar';
import { VIEWS } from './shell/views';

function Home() {
  usePageMeta({
    title: 'Shadowbox: edit and export EP-133 projects',
    description:
      'Edit songs, patterns and pads of your EP-133 and export projects to Ableton Live, DAWproject, REAPER or MIDI in your browser. No install; works with WebMIDI.',
    path: '/',
  });
  useEditorSession();
  const [activeView, setActiveView] = useAtom(activeViewAtom);
  const { session, canEdit, savingStatus } = useEditor();
  const appState = useAppState();
  const { dropRef, openFile } = useDroppedFile();

  const view = VIEWS.find(({ id }) => id === activeView) ?? VIEWS[0];
  const isReady =
    !view.needsProject || (!!session && appState.includes(APP_STATES.CAN_DISPLAY_PROJECT));
  const View = view.component;

  return (
    <div ref={dropRef as any} className="flex h-dvh flex-col">
      <UpdateNotifier />
      <OfflineInformer />
      <TopBar />
      <div className="flex min-h-0 flex-1">
        <nav className="flex w-20 shrink-0 flex-col gap-1 border-r border-base-300 bg-base-100 p-2 max-md:hidden">
          {VIEWS.map(({ id, label, icon }) => (
            <button
              type="button"
              key={id}
              aria-current={id === view.id ? 'page' : undefined}
              className={clsx(
                'btn btn-ghost h-14 flex-col gap-1 px-0 text-xs font-medium',
                id === view.id && 'btn-active text-primary',
              )}
              onClick={() => setActiveView(id)}
            >
              <Icon name={icon} />
              {label}
            </button>
          ))}
        </nav>
        <main className="min-w-0 flex-1 overflow-y-auto p-3 md:p-4">
          {isReady ? (
            <>
              {view.needsProject && !canEdit && !savingStatus && (
                <div className="alert mb-3 py-2 text-sm">
                  View only. Connect an EP-133 to edit its projects.
                </div>
              )}
              <View />
            </>
          ) : (
            <EmptyState onOpenFile={openFile} />
          )}
        </main>
      </div>
      <nav className="dock dock-sm static border-t border-base-300 md:hidden">
        {VIEWS.map(({ id, label, icon }) => (
          <button
            type="button"
            key={id}
            aria-current={id === view.id ? 'page' : undefined}
            className={clsx(id === view.id && 'dock-active text-primary')}
            onClick={() => setActiveView(id)}
          >
            <Icon name={icon} />
            <span className="dock-label">{label}</span>
          </button>
        ))}
      </nav>

      <SavingOverlay />
      <FeedbackDialog />
      <RiddimDialog />
      <Toast />
    </div>
  );
}

export default Home;
