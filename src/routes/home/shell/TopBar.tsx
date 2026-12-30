import { useAtom, useAtomValue } from 'jotai';
import { JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import { Link } from 'wouter-preact';
import { autoSendAtom, deviceBusyAtom, exportBusyAtom } from '~/atoms/editor';
import { projectIdAtom } from '~/atoms/project';
import { workspaceOpenAtom } from '~/atoms/workspace';
import Icon from '~/components/Icon';
import Logo from '~/components/Logo';
import Select from '~/components/ui/Select';
import { APP_STATES, useAppState } from '~/hooks/useAppState';
import useEditor from '~/hooks/useEditor';
import useLeaveProject from '~/hooks/useLeaveProject';
import useProject from '~/hooks/useProject';
import useProjectsList from '~/hooks/useProjectsList';
import { discardChanges } from '~/lib/editor/send';
import { forgetSoundMetadata } from '~/lib/midi/fs';
import { PATHS } from '~/lib/paths';
import SendButton from './SendButton';
import TransportBar from './TransportBar';

function TopBar() {
  const [projectId, setProjectId] = useAtom(projectIdAtom);
  const { refetch } = useProject(projectId);
  const appState = useAppState();
  const projects = useProjectsList();
  const { isDirty, canUndo, canRedo, undo, redo } = useEditor();
  const [isAutomatic, setIsAutomatic] = useAtom(autoSendAtom);
  const deviceBusy = useAtomValue(deviceBusyAtom);
  const isExportBusy = useAtomValue(exportBusyAtom);
  const isLocked = !!deviceBusy || isExportBusy;

  useEffect(() => {
    if (!isDirty && !deviceBusy) {
      return;
    }

    const handleBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty, deviceBusy]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      const isTyping = target.matches('input:not([type=range]), textarea, select');
      if (isTyping || !(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'z') {
        return;
      }
      event.preventDefault();
      if (event.shiftKey) {
        redo();
      } else {
        undo();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo, redo]);

  const leaveProject = useLeaveProject();
  const isWorkspace = useAtomValue(workspaceOpenAtom);

  const handleProjectChange = async (event: JSX.TargetedEvent<HTMLSelectElement>) => {
    const select = event.currentTarget;
    const { value } = select;
    if (await leaveProject()) {
      setProjectId(value);
    } else {
      select.value = projectId;
    }
  };

  return (
    <header className="flex items-center max-md:flex-wrap gap-1 border-b border-base-300 bg-base-100 px-2 py-1 sm:gap-2 sm:px-4">
      <Link
        href={PATHS.INTRO}
        className="btn btn-ghost h-10 px-1 sm:mr-2 sm:px-2"
        aria-label="Shadowbox start page"
      >
        <Logo className="size-9" />
        <span className="font-semibold max-lg:hidden">Shadowbox</span>
      </Link>
      <Select
        value={projectId}
        onChange={handleProjectChange}
        name="project"
        aria-label="Project"
        size="sm"
        className="w-32 sm:w-44"
        disabled={!appState.includes(APP_STATES.CAN_SELECT_PROJECT) || isLocked}
      >
        <option value="">Project...</option>
        {projects.map((project) => (
          <option key={project.value} value={project.value}>
            {project.isEmpty ? `${project.label} (empty)` : project.label}
          </option>
        ))}
      </Select>
      {isWorkspace ? (
        <Link
          href={PATHS.INTRO}
          className="badge badge-primary badge-soft badge-sm"
          title="You are working in this browser, not on the device"
        >
          Workspace
        </Link>
      ) : (
        <button
          type="button"
          className="btn btn-ghost btn-sm btn-square"
          aria-label="Reload project from device"
          title="Reload project from device"
          disabled={!appState.includes(APP_STATES.CAN_RELOAD_PROJECT) || isLocked}
          onClick={async () => {
            if (await leaveProject()) {
              discardChanges();
              forgetSoundMetadata();
              refetch();
            }
          }}
        >
          <Icon name="reload" className="size-4" />
        </button>
      )}

      <TransportBar />

      <div className="ml-auto flex items-center gap-1 sm:gap-2">
        <button
          type="button"
          className="btn btn-ghost btn-sm btn-square"
          aria-label="Undo"
          title="Undo"
          disabled={!canUndo}
          onClick={undo}
        >
          <Icon name="undo" />
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm btn-square"
          aria-label="Redo"
          title="Redo"
          disabled={!canRedo}
          onClick={redo}
        >
          <Icon name="redo" />
        </button>
        {!isWorkspace && (
          <label
            className="flex cursor-pointer items-center gap-1.5 text-sm max-md:hidden"
            title="Send every change to the device by itself. It waits while the device is playing."
          >
            <input
              type="checkbox"
              className="toggle toggle-xs toggle-primary"
              checked={isAutomatic}
              onChange={(event) => setIsAutomatic(event.currentTarget.checked)}
            />
            Auto
          </label>
        )}
        <SendButton />
      </div>
    </header>
  );
}

export default TopBar;
