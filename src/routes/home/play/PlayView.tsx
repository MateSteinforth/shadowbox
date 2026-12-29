import { useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { useAtomValue } from 'jotai';
import { useEffect, useRef, useState } from 'preact/hooks';
import { droppedBackupFileAtom } from '~/atoms/droppedProjectFile';
import { savingStatusAtom } from '~/atoms/editor';
import useDevice from '~/hooks/useDevice';
import useEditor from '~/hooks/useEditor';
import { getPad } from '~/lib/editor/doc';
import { decodePad } from '~/lib/editor/pads';
import { getActiveProject, loadProjectOnDevice } from '~/lib/editor/save';
import { CONTROLS, getPadNote, sendControl, sendNoteOff, sendNoteOn } from '~/lib/midi/live';
import { showToast } from '~/lib/toast';
import { Group } from '~/types/types';
import GroupTabs from '../GroupTabs';
import SettingSlider from '../pads/SettingSlider';
import EffectPad from './EffectPad';
import { PAD_KEYS } from './keyMap';
import PianoKeys from './PianoKeys';
import PlayPads from './PlayPads';
import TransportSection from './TransportSection';

const ACTIVE_PROJECT_KEY = ['active-project'];

function PlayView() {
  const { device } = useDevice();
  const droppedBackupFile = useAtomValue(droppedBackupFileAtom);
  const savingStatus = useAtomValue(savingStatusAtom);
  const { session, doc, sounds } = useEditor();
  const queryClient = useQueryClient();
  const [group, setGroup] = useState<Group>('a');
  const [isPiano, setIsPiano] = useState(false);
  const [velocity, setVelocity] = useState(100);
  const [vibrato, setVibrato] = useState(0);
  const [isSustained, setIsSustained] = useState(false);
  const [held, setHeld] = useState<Set<number>>(new Set());
  const heldRef = useRef<Set<number>>(new Set());
  const controlsRef = useRef({ isSustained, vibrato });
  controlsRef.current = { isSustained, vibrato };

  const isAvailable = !!device && !droppedBackupFile;
  const disabled = !isAvailable || !!savingStatus;
  const { data: activeProject } = useQuery({
    queryKey: [...ACTIVE_PROJECT_KEY, device?.serial],
    queryFn: getActiveProject,
    enabled: isAvailable && !savingStatus,
    staleTime: 0,
    gcTime: 0,
    networkMode: 'always',
    retry: false,
  });
  const openProject = Number(session?.projectId);
  const isOtherActive =
    isAvailable && !!activeProject && openProject <= 9 && openProject !== activeProject;

  const press = (note: number) => {
    if (disabled || heldRef.current.has(note)) {
      return;
    }
    sendNoteOn(note, velocity);
    heldRef.current = new Set(heldRef.current).add(note);
    setHeld(heldRef.current);
  };

  const release = (note: number) => {
    if (!heldRef.current.has(note)) {
      return;
    }
    sendNoteOff(note);
    heldRef.current = new Set([...heldRef.current].filter((other) => other !== note));
    setHeld(heldRef.current);
  };

  const releaseAll = () => {
    for (const note of heldRef.current) {
      sendNoteOff(note);
    }
    heldRef.current = new Set();
    setHeld(heldRef.current);
  };

  useEffect(
    () => () => {
      releaseAll();
      if (controlsRef.current.isSustained) {
        sendControl(CONTROLS.SUSTAIN, 0);
      }
      if (controlsRef.current.vibrato > 0) {
        sendControl(CONTROLS.VIBRATO, 0);
      }
    },
    [],
  );

  useEffect(() => {
    if (disabled) {
      releaseAll();
    }
  }, [disabled]);

  useEffect(() => {
    const pressedKeys = new Map<string, number>();
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      const isTyping = target.matches('input:not([type=range]):not([type=checkbox]), select');
      const pad = PAD_KEYS[event.code];
      if (
        pad === undefined ||
        isPiano ||
        isTyping ||
        event.repeat ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey
      ) {
        return;
      }
      event.preventDefault();
      const note = getPadNote(group, pad);
      pressedKeys.set(event.code, note);
      press(note);
    };
    const handleKeyUp = (event: KeyboardEvent) => {
      const note = pressedKeys.get(event.code);
      if (note !== undefined) {
        pressedKeys.delete(event.code);
        release(note);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', releaseAll);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', releaseAll);
      for (const note of pressedKeys.values()) {
        release(note);
      }
    };
  }, [group, isPiano, velocity, disabled]);

  const handleLoadProject = async () => {
    try {
      await loadProjectOnDevice(openProject);
    } catch (error) {
      console.error(error);
      showToast(error instanceof Error ? error.message : String(error), 'error');
    }
    await queryClient.invalidateQueries({ queryKey: ACTIVE_PROJECT_KEY });
  };

  const names = Array.from({ length: 12 }, (_, pad) => {
    const raw = doc && !isOtherActive ? getPad(doc, group, pad) : null;
    const soundId = raw ? decodePad(raw).soundId : 0;
    return soundId > 0 ? (sounds.get(soundId)?.meta.name ?? String(soundId)) : '';
  });

  return (
    <div className="flex flex-col gap-4">
      {!isAvailable && (
        <div className="alert py-2 text-sm">Connect your device to play it from here.</div>
      )}
      {isOtherActive && (
        <div className="alert flex flex-wrap py-2 text-sm">
          <span className="mr-auto">
            The device is on project {activeProject}, but project {openProject} is open here.
          </span>
          <button
            type="button"
            className="btn btn-sm"
            disabled={disabled}
            onClick={handleLoadProject}
          >
            Switch device to project {openProject}
          </button>
        </div>
      )}
      <TransportSection disabled={disabled} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
        <section className="card flex flex-col gap-3 border border-base-300 bg-base-100 p-3 md:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="join" role="tablist" aria-label="Play with">
              {['Pads', 'Keys'].map((label, index) => (
                <button
                  type="button"
                  role="tab"
                  key={label}
                  aria-selected={isPiano === (index === 1)}
                  className={clsx(
                    'btn btn-sm join-item',
                    isPiano === (index === 1) && 'btn-neutral',
                  )}
                  onClick={() => {
                    releaseAll();
                    setIsPiano(index === 1);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            {!isPiano && (
              <GroupTabs
                value={group}
                onChange={(next) => {
                  releaseAll();
                  setGroup(next);
                }}
              />
            )}
          </div>
          {isPiano ? (
            <PianoKeys held={held} disabled={disabled} onPress={press} onRelease={release} />
          ) : (
            <PlayPads
              group={group}
              names={names}
              held={held}
              disabled={disabled}
              onPress={press}
              onRelease={release}
            />
          )}
          <SettingSlider
            label="Velocity"
            value={velocity}
            min={1}
            max={127}
            isMixed={false}
            disabled={disabled}
            onChange={setVelocity}
          />
          {!isPiano && (
            <p className="text-sm opacity-70 max-md:hidden">
              Computer keys: 7 8 9, U I O, J K L, M , . or the number pad.
            </p>
          )}
        </section>
        <section className="card flex flex-col gap-3 border border-base-300 bg-base-100 p-3 md:p-4">
          <h2 className="font-semibold">Live effect</h2>
          <EffectPad disabled={disabled} />
          <SettingSlider
            label="Vibrato"
            value={vibrato}
            min={0}
            max={127}
            isMixed={false}
            disabled={disabled}
            onChange={(value) => {
              setVibrato(value);
              sendControl(CONTROLS.VIBRATO, value);
            }}
          />
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="toggle toggle-sm toggle-primary"
              checked={isSustained}
              disabled={disabled}
              onChange={(event) => {
                const isOn = event.currentTarget.checked;
                setIsSustained(isOn);
                sendControl(CONTROLS.SUSTAIN, isOn ? 127 : 0);
              }}
            />
            Sustain (pads in key or legato mode)
          </label>
          <p className="text-sm opacity-70">
            X and Y turn the knobs of the current effect. Nothing here is saved to your project.
          </p>
        </section>
      </div>
    </div>
  );
}

export default PlayView;
