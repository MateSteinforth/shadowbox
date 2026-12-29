import { useAtom } from 'jotai';
import { useRef } from 'preact/hooks';
import { projectIdAtom } from '~/atoms/project';
import { APP_STATES, useAppState } from '~/hooks/useAppState';
import useDevice from '~/hooks/useDevice';
import useProjectsList from '~/hooks/useProjectsList';

function EmptyState({ onOpenFile }: { onOpenFile: (file: File) => void }) {
  const [, setProjectId] = useAtom(projectIdAtom);
  const appState = useAppState();
  const projects = useProjectsList();
  const { error } = useDevice();
  const inputRef = useRef<HTMLInputElement>(null);

  if (appState.includes(APP_STATES.LOADING)) {
    return (
      <output className="flex h-full flex-col items-center justify-center gap-3">
        <span className="loading loading-spinner loading-lg" />
        <p>Loading project...</p>
      </output>
    );
  }

  if (projects.length > 0) {
    return (
      <div className="mx-auto flex h-full max-w-md flex-col justify-center gap-4">
        <h1 className="text-center text-xl font-semibold">Choose a project</h1>
        <div className="grid grid-cols-3 gap-2">
          {projects.map((project) => (
            <button
              type="button"
              key={project.value}
              className="btn h-16 border-base-300 bg-base-100"
              onClick={() => setProjectId(project.value)}
            >
              <span className="truncate">{project.label}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex h-full max-w-md flex-col items-center justify-center gap-4 text-center">
      <h1 className="text-xl font-semibold">Connect your EP-133</h1>
      <p>
        {error
          ? 'This browser cannot reach MIDI devices. Use Chrome or Edge on a computer or an Android phone, and allow MIDI access.'
          : 'Plug it in with a USB data cable and allow MIDI access when the browser asks.'}
      </p>
      <p className="text-sm opacity-70">
        Without a device you can open a .pak or .ppak backup to view and export it.
      </p>
      <button type="button" className="btn" onClick={() => inputRef.current?.click()}>
        Open backup file
      </button>
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (file) {
            onOpenFile(file);
          }
        }}
      />
    </div>
  );
}

export default EmptyState;
