import clsx from 'clsx';
import { useAtom } from 'jotai';
import { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { projectIdAtom } from '~/atoms/project';
import Icon from '~/components/Icon';
import Select from '~/components/ui/Select';
import { APP_STATES, useAppState } from '~/hooks/useAppState';
import useEditor from '~/hooks/useEditor';
import useProject from '~/hooks/useProject';
import useProjectsList from '~/hooks/useProjectsList';
import ExportProjectDialog from '../Export/ExportProjectDialog';

const DISCARD_MESSAGE = 'You have unsaved changes. Discard them?';

function TopBar() {
  const [projectId, setProjectId] = useAtom(projectIdAtom);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const { refetch } = useProject(projectId);
  const appState = useAppState();
  const projects = useProjectsList();
  const { isDirty, canEdit, canUndo, canRedo, undo, redo, save, savingStatus } = useEditor();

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
    <header className="flex items-center gap-1 border-b border-base-300 bg-base-100 px-2 py-2 sm:gap-2 sm:px-4">
      <Select
        value={projectId}
        onChange={handleProjectChange}
        name="project"
        aria-label="Project"
        size="sm"
        className="w-32 sm:w-44"
        disabled={!appState.includes(APP_STATES.CAN_SELECT_PROJECT) || !!savingStatus}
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
        disabled={!appState.includes(APP_STATES.CAN_RELOAD_PROJECT) || !!savingStatus}
        onClick={() => {
          if (confirmDiscard()) {
            refetch();
          }
        }}
      >
        <Icon name="reload" className="size-4" />
      </button>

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
        <button
          type="button"
          className="btn btn-sm max-sm:btn-square"
          aria-label="Export"
          title={isDirty ? 'Save your changes first' : 'Export'}
          disabled={!appState.includes(APP_STATES.CAN_EXPORT_PROJECT) || isDirty || !!savingStatus}
          onClick={() => setIsExportOpen(true)}
        >
          <Icon name="export" className="size-4" />
          <span className="max-sm:hidden">Export</span>
        </button>
      </div>

      {isExportOpen && <ExportProjectDialog open={true} onOpenChange={setIsExportOpen} />}
    </header>
  );
}

export default TopBar;
