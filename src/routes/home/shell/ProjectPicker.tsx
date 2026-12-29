import clsx from 'clsx';
import { useAtom, useAtomValue } from 'jotai';
import { useRef } from 'preact/hooks';
import { silentDeviceAtom } from '~/atoms/deviceFault';
import { deviceBusyAtom } from '~/atoms/editor';
import { projectIdAtom } from '~/atoms/project';
import { APP_STATES, useAppState } from '~/hooks/useAppState';
import useDevice from '~/hooks/useDevice';
import useEditor from '~/hooks/useEditor';
import useOpenFile from '~/hooks/useOpenFile';
import useProjectsList from '~/hooks/useProjectsList';

const DISCARD_MESSAGE = 'Some changes are not on the device yet. Discard them?';

function ProjectPicker({ onChoose }: { onChoose?: () => void }) {
  const openFile = useOpenFile();
  const [projectId, setProjectId] = useAtom(projectIdAtom);
  const { isDirty } = useEditor();
  const silentDevice = useAtomValue(silentDeviceAtom);
  const isBusy = !!useAtomValue(deviceBusyAtom);
  const appState = useAppState();
  const projects = useProjectsList();
  const { error } = useDevice();
  const inputRef = useRef<HTMLInputElement>(null);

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
              onClick={() => {
                const isSame = project.value === projectId;
                if (isSame || !isDirty || window.confirm(DISCARD_MESSAGE)) {
                  setProjectId(project.value);
                  onChoose?.();
                }
              }}
            >
              <span className="truncate">{project.label}</span>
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
      <button type="button" className="btn mt-1" onClick={() => inputRef.current?.click()}>
        Open backup file
      </button>
      <p className="text-balance text-sm opacity-70">
        Without a device you can view and export projects from a .pak or .ppak file.
      </p>
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (file) {
            openFile(file);
          }
        }}
      />
    </div>
  );
}

export default ProjectPicker;
