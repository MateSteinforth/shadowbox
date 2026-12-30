import { useAtom, useAtomValue } from 'jotai';
import { useEffect, useRef, useState } from 'preact/hooks';
import { deviceBusyAtom, padSelectionAtom } from '~/atoms/editor';
import useActiveProject from '~/hooks/useActiveProject';
import useEditor from '~/hooks/useEditor';
import useFollowDevice from '~/hooks/useFollowDevice';
import useMidiKeyboard from '~/hooks/useMidiKeyboard';
import usePadDrop from '~/hooks/usePadDrop';
import usePadTiles, { UNKNOWN_TILES } from '~/hooks/usePadTiles';
import usePreviewPad from '~/hooks/usePreviewPad';
import { EditorDoc, getPad } from '~/lib/editor/doc';
import { decodePad, getPadFileName, patchPad } from '~/lib/editor/pads';
import {
  CONTROLS,
  getPadFromNote,
  getPadNote,
  sendControl,
  sendNoteOff,
  sendNoteOn,
} from '~/lib/midi/live';
import { getPadDisplayName } from '~/lib/utils';
import DeviceProjectNotice from '../pads/DeviceProjectNotice';
import PadsLayout from '../pads/PadsLayout';
import SettingSlider from '../pads/SettingSlider';
import EffectPad from './EffectPad';
import { PAD_KEYS } from './keyMap';
import PianoKeys from './PianoKeys';
import RecordSettings from './RecordSettings';

const PREVIEW_PAD_OFFSET = 1_000;

function PlayView() {
  const deviceBusy = useAtomValue(deviceBusyAtom);
  const { session, doc, canEdit, apply } = useEditor();
  const [{ group, pads }, setPadSelection] = useAtom(padSelectionAtom);
  const keysPad = pads[0] ?? 0;
  const getTiles = usePadTiles();
  const { onDropFiles } = usePadDrop();
  const [velocity, setVelocity] = useState(100);
  const [vibrato, setVibrato] = useState(0);
  const [isSustained, setIsSustained] = useState(false);
  const [held, setHeld] = useState<Set<number>>(new Set());
  const heldRef = useRef<Map<string, number[]>>(new Map());
  const controlsRef = useRef({ isSustained, vibrato });
  controlsRef.current = { isSustained, vibrato };

  const { isAvailable, isOtherActive } = useActiveProject();
  const { isWorkspace, play } = usePreviewPad();
  const voicesRef = useRef<Map<number, ReturnType<typeof play>>>(new Map());
  const disabled = !(isWorkspace ? doc : isAvailable) || !!deviceBusy;
  const getHeldNote = (pad: number) =>
    getPadNote(group, pad) + (isWorkspace ? PREVIEW_PAD_OFFSET : 0);

  const startNote = (note: number, noteVelocity = velocity) => {
    if (!isWorkspace) {
      sendNoteOn(note, noteVelocity);
      return;
    }
    const position = getPadFromNote(note - PREVIEW_PAD_OFFSET);
    voicesRef.current.set(
      note,
      position
        ? play(position.group, position.pad, noteVelocity)
        : play(group, keysPad, noteVelocity, note),
    );
  };

  const stopNote = (note: number) => {
    if (!isWorkspace) {
      sendNoteOff(note);
      return;
    }
    voicesRef.current.get(note)?.release();
    voicesRef.current.delete(note);
  };
  useFollowDevice();

  const updateHeld = (next: Map<string, number[]>) => {
    heldRef.current = next;
    setHeld(new Set([...next.values()].flat()));
  };

  const press = (source: string, notes: number[], noteVelocity = velocity) => {
    if (disabled || heldRef.current.has(source)) {
      return;
    }
    const sounding = new Set([...heldRef.current.values()].flat());
    for (const note of notes) {
      if (!sounding.has(note)) {
        startNote(note, noteVelocity);
      }
    }
    updateHeld(new Map(heldRef.current).set(source, notes));
  };

  const release = (source: string) => {
    const notes = heldRef.current.get(source);
    if (!notes) {
      return;
    }
    const next = new Map(heldRef.current);
    next.delete(source);
    const sounding = new Set([...next.values()].flat());
    for (const note of notes) {
      if (!sounding.has(note)) {
        stopNote(note);
      }
    }
    updateHeld(next);
  };

  const releaseAll = () => {
    for (const note of new Set([...heldRef.current.values()].flat())) {
      stopNote(note);
    }
    updateHeld(new Map());
  };

  const pressPad = (pad: number) => {
    const note = getHeldNote(pad);
    setPadSelection({ group, pads: [pad] });
    press(`pad-${note}`, [note]);
  };
  const releasePad = (note: number) => release(`pad-${note}`);

  useMidiKeyboard({
    isEnabled: isWorkspace,
    onPress: ({ note, velocity: noteVelocity, isDevice, source }) => {
      if (isDevice) {
        press(source, [note + PREVIEW_PAD_OFFSET], noteVelocity);
      } else {
        press(source, [note], noteVelocity);
      }
    },
    onRelease: release,
  });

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
    releaseAll();
  }, [disabled, group]);

  useEffect(() => {
    const pressedKeys = new Map<string, number>();
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      const isTyping = target.matches('input:not([type=range]):not([type=checkbox]), select');
      const pad = PAD_KEYS[event.code];
      if (
        pad === undefined ||
        isTyping ||
        event.repeat ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey
      ) {
        return;
      }
      event.preventDefault();
      const note = getHeldNote(pad);
      pressedKeys.set(event.code, note);
      pressPad(pad);
    };
    const handleKeyUp = (event: KeyboardEvent) => {
      const note = pressedKeys.get(event.code);
      if (note !== undefined) {
        pressedKeys.delete(event.code);
        releasePad(note);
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
        releasePad(note);
      }
    };
  }, [group, velocity, disabled]);

  const isKnown = !!doc && !isOtherActive;
  const keysPadName = getPadDisplayName(group, keysPad);
  const getPlayMode = (source: EditorDoc | undefined) => {
    const raw = source ? getPad(source, group, keysPad) : null;
    return raw ? decodePad(raw).playMode : null;
  };
  const playMode = isKnown ? getPlayMode(doc) : null;
  const savedPlayMode = isKnown ? getPlayMode(session?.base.doc) : null;

  const setKeyMode = () => {
    if (!canEdit || playMode === null || playMode === 'key') {
      return;
    }
    apply((current) => {
      const name = getPadFileName(group, keysPad);
      const raw = current.pads[name];
      return raw
        ? { ...current, pads: { ...current.pads, [name]: patchPad(raw, { playMode: 'key' }) } }
        : current;
    });
  };

  const renderKeysHint = (isChord: boolean) => {
    if (isWorkspace) {
      return (
        <p className="text-sm opacity-70">
          Plays pad {keysPadName}. Hit another pad to change it. A chord switches the pad to key
          mode.
        </p>
      );
    }
    if (isChord && canEdit && playMode === 'key' && savedPlayMode !== 'key') {
      return (
        <p className="text-sm">
          Pad {keysPadName} is now in key mode. Press Send now to hear chords, then press KEYS on
          the device.
        </p>
      );
    }
    if (isChord && canEdit && playMode !== null && playMode !== 'key') {
      return (
        <div className="flex items-center gap-3 text-sm">
          <p className="flex-1">
            Pad {keysPadName} is not in key mode, so it plays only one note of a chord.
          </p>
          <button type="button" className="btn btn-sm" onClick={setKeyMode}>
            Use key mode
          </button>
        </div>
      );
    }
    return (
      <p className="text-sm opacity-70">
        Select pad {keysPadName} on the device and press KEYS there to play it as notes.
        {playMode === null
          ? ' Chords only sound on pads in key mode.'
          : ' Hit another pad to change it. A chord switches the pad to key mode.'}
      </p>
    );
  };

  return (
    <PadsLayout
      tiles={(isKnown ? getTiles(group) : UNKNOWN_TILES).map((tile, pad) => ({
        ...tile,
        isKeysPad: pad === keysPad,
      }))}
      pressed={(pad) => held.has(getHeldNote(pad))}
      disabled={disabled}
      onHold={pressPad}
      onRelease={(pad) => releasePad(getHeldNote(pad))}
      onDropFiles={onDropFiles}
      controls={
        <div className="flex flex-col gap-3">
          <SettingSlider
            label="Velocity"
            value={velocity}
            min={1}
            max={127}
            isMixed={false}
            disabled={disabled}
            onChange={setVelocity}
          />
          <p className="text-sm opacity-70 max-md:hidden">
            Computer keys: 7 8 9, U I O, J K L, M , . or the number pad.
          </p>
        </div>
      }
    >
      {disabled && !deviceBusy && (
        <div className="alert py-2 text-sm">
          {isWorkspace
            ? 'Choose a project to play its pads.'
            : 'Connect your EP-133 to play it from here, or open a workspace on the Start page.'}
        </div>
      )}
      {isWorkspace && (
        <p className="text-sm opacity-70">
          This is a preview in the browser. Effects and time stretching sound different on the
          EP-133.
        </p>
      )}
      <DeviceProjectNotice />
      {isWorkspace && <RecordSettings group={group} />}
      {!isWorkspace && (
        <section className="card flex flex-col gap-3 border border-line bg-base-100 p-3 md:p-4">
          <h2 className="font-semibold">Live effect</h2>
          <div className="grid gap-x-6 gap-y-3 md:grid-cols-2 md:items-center">
            <EffectPad disabled={disabled} />
            <div className="flex flex-col gap-3">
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
            </div>
          </div>
        </section>
      )}
      <section className="card flex flex-col gap-3 border border-line bg-base-100 p-3 md:p-4">
        <PianoKeys
          held={held}
          disabled={disabled}
          hint={renderKeysHint}
          onChord={setKeyMode}
          onPress={(root, notes) => press(`key-${root}`, notes)}
          onRelease={(root) => release(`key-${root}`)}
        />
      </section>
    </PadsLayout>
  );
}

export default PlayView;
