import clsx from 'clsx';
import { useAtomValue } from 'jotai';
import { useEffect, useRef, useState } from 'preact/hooks';
import { useLocation } from 'wouter-preact';
import { exportBusyAtom } from '~/atoms/editor';
import { projectIdAtom } from '~/atoms/project';
import OfflineInformer from '~/components/OfflineInformer';
import UpdateNotifier from '~/components/UpdateNotifier';
import Toast from '~/components/ui/Toast';
import { APP_STATES, useAppState } from '~/hooks/useAppState';
import useAutoSend from '~/hooks/useAutoSend';
import useDeviceCursor from '~/hooks/useDeviceCursor';
import useDroppedFile from '~/hooks/useDroppedFile';
import useEditor from '~/hooks/useEditor';
import useEditorSession from '~/hooks/useEditorSession';
import useKitStorage from '~/hooks/useKitStorage';
import useOpenDeviceProject from '~/hooks/useOpenDeviceProject';
import { usePageMeta } from '~/hooks/usePageMeta';
import usePlaybackDetection from '~/hooks/usePlaybackDetection';
import useProjectOnDevice from '~/hooks/useProjectOnDevice';
import useStarterWorkspace from '~/hooks/useStarterWorkspace';
import useWorkspaceSave from '~/hooks/useWorkspaceSave';
import { PATHS } from '~/lib/paths';
import ExportView from './Export/ExportView';
import FeedbackDialog from './FeedbackDialog';
import RiddimDialog from './RiddimDialog';
import DeviceFaultNotice from './shell/DeviceFaultNotice';
import MobileDock from './shell/MobileDock';
import ProjectPicker from './shell/ProjectPicker';
import SavingOverlay from './shell/SavingOverlay';
import SectionTabs from './shell/SectionTabs';
import SideRail from './shell/SideRail';
import TopBar from './shell/TopBar';
import { findView } from './shell/views';

function Home() {
  const [location] = useLocation();
  const isExportBusy = useAtomValue(exportBusyAtom);
  const projectId = useAtomValue(projectIdAtom);
  const { session, canEdit, savingStatus } = useEditor();
  const appState = useAppState();
  const { dropRef } = useDroppedFile();
  const current = findView(isExportBusy ? PATHS.EXPORT : location);
  const isExport = current.view.path === PATHS.EXPORT;
  const exportProjectId = useRef(projectId);
  if (!isExportBusy) {
    exportProjectId.current = projectId;
  }
  const [hasOpenedExport, setHasOpenedExport] = useState(isExport);

  useStarterWorkspace();
  useOpenDeviceProject();
  useEditorSession();
  useKitStorage();
  useDeviceCursor();
  useAutoSend();
  useWorkspaceSave();
  useProjectOnDevice();
  usePlaybackDetection();
  usePageMeta({
    title:
      current.view.path !== PATHS.INTRO
        ? `${current.section.label === current.view.label ? '' : `${current.section.label}: `}${current.view.label} | Shadowbox`
        : 'Shadowbox: edit and export EP-133 projects',
    description:
      'Edit songs, patterns and pads of your EP-133 and export projects to Ableton Live, DAWproject, REAPER or MIDI in your browser. No install; works with WebMIDI.',
    path: '/',
  });

  useEffect(() => {
    if (isExport) {
      setHasOpenedExport(true);
    }
  }, [isExport]);

  const hasProject = !!session && appState.includes(APP_STATES.CAN_DISPLAY_PROJECT);
  const View = current.section.component;
  const isReady = !current.section.needsProject || hasProject || isExportBusy;

  return (
    <div ref={dropRef as any} className="flex h-dvh flex-col">
      <UpdateNotifier />
      <OfflineInformer />
      <TopBar />
      <div className="flex min-h-0 flex-1">
        <SideRail activePath={current.view.path} />
        <main className="min-w-0 flex-1 overflow-y-auto p-4 md:px-5">
          <DeviceFaultNotice />
          {current.view.sections.length > 1 && (
            <SectionTabs view={current.view} activePath={current.section.path} />
          )}
          {!isReady && (
            <div className="mx-auto flex min-h-3/4 max-w-md flex-col justify-center">
              <ProjectPicker />
            </div>
          )}
          {isReady && current.section.isEditor && !canEdit && !savingStatus && (
            <div className="alert mb-4 py-2 text-sm">This project is view only.</div>
          )}
          {isReady && View && !isExport && <View key={current.section.path} />}
          {(hasOpenedExport || isExport) && (hasProject || isExportBusy) && (
            <div className={clsx(!isExport && 'hidden')}>
              <ExportView key={exportProjectId.current} />
            </div>
          )}
        </main>
      </div>
      <MobileDock activePath={current.view.path} />

      <SavingOverlay />
      <FeedbackDialog />
      <RiddimDialog />
      <Toast />
    </div>
  );
}

export default Home;
