import clsx from 'clsx';
import { useAtom, useAtomValue } from 'jotai';
import { JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import { Link } from 'wouter-preact';
import { exportBusyAtom } from '~/atoms/editor';
import { projectIdAtom } from '~/atoms/project';
import Icon from '~/components/Icon';
import Logo from '~/components/Logo';
import Select from '~/components/ui/Select';
import { APP_STATES, useAppState } from '~/hooks/useAppState';
import useEditor from '~/hooks/useEditor';
import useProject from '~/hooks/useProject';
import useProjectsList from '~/hooks/useProjectsList';
import { PATHS } from '~/lib/paths';
import TransportBar from './TransportBar';

const DISCARD_MESSAGE = 'You have unsaved changes. Discard them?';

function TopBar() {
  const [projectId, setProjectId] = useAtom(projectIdAtom);
  const { refetch } = useProject(projectId);
  const appState = useAppState();
  const projects = useProjectsList();
  const { isDirty, canEdit, canUndo, canRedo, undo, redo, save, savingStatus } = useEditor();
  const isExportBusy = useAtomValue(exportBusyAtom);
  const isLocked = !!savingStatus || isExportBusy;

  useEffect(() => {
    if (!isDirty && !savingStatus) {
      return;
    }

    const handleBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty, savingStatus]);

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

  const confirmDiscard = () => !isDirty || window.confirm(DISCARD_MESSAGE);

  const handleProjectChange = (event: JSX.TargetedEvent<HTMLSelectElement>) => {
    const { value } = event.currentTarget;
    if (confirmDiscard()) {
      setProjectId(value);
    } else {
      event.currentTarget.value = projectId;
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
            {project.label}
          </option>
        ))}
      </Select>
      <button
        type="button"
        className="btn btn-ghost btn-sm btn-square"
        aria-label="Reload project from device"
        title="Reload project from device"
        disabled={!appState.includes(APP_STATES.CAN_RELOAD_PROJECT) || isLocked}
        onClick={() => {
          if (confirmDiscard()) {
            refetch();
          }
        }}
      >
        <Icon name="reload" className="size-4" />
      </button>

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
        <button
          type="button"
          className={clsx('btn btn-sm', isDirty && 'btn-primary')}
          disabled={!isDirty || !canEdit}
          onClick={save}
        >
          <Icon name="save" className="size-4" />
          Save
        </button>
      </div>
    </header>
  );
}

export default TopBar;
