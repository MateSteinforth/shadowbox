import clsx from 'clsx';
import { useAtom, useAtomValue } from 'jotai';
import { silentDeviceAtom } from '~/atoms/deviceFault';
import { deviceBusyAtom } from '~/atoms/editor';
import { projectIdAtom } from '~/atoms/project';
import { APP_STATES, useAppState } from '~/hooks/useAppState';
import useDevice from '~/hooks/useDevice';
import useLeaveProject from '~/hooks/useLeaveProject';
import useProjectsList from '~/hooks/useProjectsList';
import WorkspaceStart from './WorkspaceStart';

function ProjectPicker({ onChoose }: { onChoose?: () => void }) {
  const [projectId, setProjectId] = useAtom(projectIdAtom);
  const leaveProject = useLeaveProject();
  const silentDevice = useAtomValue(silentDeviceAtom);
  const isBusy = !!useAtomValue(deviceBusyAtom);
  const appState = useAppState();
  const projects = useProjectsList();
  const { error } = useDevice();

  if (appState.includes(APP_STATES.LOADING)) {
    return (
      <output className="flex flex-col items-center gap-3">
        <span className="loading loading-spinner loading-lg" />
        <p>Loading project...</p>
      </output>
    );
  }

  if (projects.length > 0) {
    return (
      <div className="flex flex-col gap-3">
        <h2 className="text-center font-semibold">Choose a project</h2>
        <div className="grid grid-cols-3 gap-2">
          {projects.map((project) => (
            <button
              type="button"
              key={project.value}
              className={clsx(
                'btn h-12 min-w-0 px-2',
                project.value === projectId && 'border-primary! text-primary',
              )}
              disabled={isBusy}
              onClick={async () => {
                const isSame = project.value === projectId;
                if (isSame || (await leaveProject())) {
                  setProjectId(project.value);
                  onChoose?.();
                }
              }}
            >
              <span className={clsx('truncate', project.isEmpty && 'opacity-60')}>
                {project.label}
                {project.isEmpty && <span className="block text-xs font-normal">empty</span>}
              </span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <h2 className="text-lg font-semibold">Connect your EP-133</h2>
      <p className="text-balance">
        {error
          ? 'This browser cannot reach MIDI devices. Use Chrome or Edge on a computer or an Android phone, and allow MIDI access.'
          : silentDevice
            ? `${silentDevice} is plugged in but does not answer. Turn it off, unplug the USB cable, plug it in and turn it on again.`
            : 'Plug it in with a USB data cable and allow MIDI access when the browser asks.'}
      </p>
      <div className="divider my-0 w-full" />
      <WorkspaceStart />
    </div>
  );
}

export default ProjectPicker;
