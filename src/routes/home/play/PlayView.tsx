import { useAtom, useAtomValue } from 'jotai';
import { useEffect, useRef, useState } from 'preact/hooks';
import { padSelectionAtom, savingStatusAtom } from '~/atoms/editor';
import useActiveProject from '~/hooks/useActiveProject';
import useEditor from '~/hooks/useEditor';
import useFollowDevice from '~/hooks/useFollowDevice';
import usePadDrop from '~/hooks/usePadDrop';
import usePadTiles, { UNKNOWN_TILES } from '~/hooks/usePadTiles';
import { EditorDoc, getPad } from '~/lib/editor/doc';
import { decodePad, getPadFileName, patchPad } from '~/lib/editor/pads';
import { CONTROLS, getPadNote, sendControl, sendNoteOff, sendNoteOn } from '~/lib/midi/live';
import { getPadDisplayName } from '~/lib/utils';
import DeviceProjectNotice from '../pads/DeviceProjectNotice';
import PadsLayout from '../pads/PadsLayout';
import SettingSlider from '../pads/SettingSlider';
import EffectPad from './EffectPad';
import { PAD_KEYS } from './keyMap';
import PianoKeys from './PianoKeys';

function PlayView() {
  const savingStatus = useAtomValue(savingStatusAtom);
  const { session, doc, canEdit, apply, save } = useEditor();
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
  const disabled = !isAvailable || !!savingStatus;
  useFollowDevice();

  const updateHeld = (next: Map<string, number[]>) => {
    heldRef.current = next;
    setHeld(new Set([...next.values()].flat()));
  };

  const press = (source: string, notes: number[]) => {
    if (disabled || heldRef.current.has(source)) {
      return;
    }
    const sounding = new Set([...heldRef.current.values()].flat());
    for (const note of notes) {
      if (!sounding.has(note)) {
        sendNoteOn(note, velocity);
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
        sendNoteOff(note);
      }
    }
    updateHeld(next);
  };

  const releaseAll = () => {
    for (const note of new Set([...heldRef.current.values()].flat())) {
      sendNoteOff(note);
    }
    updateHeld(new Map());
  };

  const pressPad = (pad: number) => {
    const note = getPadNote(group, pad);
    setPadSelection({ group, pads: [pad] });
    press(`pad-${note}`, [note]);
  };
  const releasePad = (note: number) => release(`pad-${note}`);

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
      const note = getPadNote(group, pad);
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
    if (isChord && canEdit && playMode === 'key' && savedPlayMode !== 'key') {
      return (
        <div className="flex items-center gap-3 text-sm">
          <p className="flex-1">
            Pad {keysPadName} is now in key mode. Save it to the device to hear chords, then press
            KEYS there.
          </p>
          <button type="button" className="btn btn-primary btn-sm" onClick={save}>
            Save
          </button>
        </div>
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
      pressed={(pad) => held.has(getPadNote(group, pad))}
      disabled={disabled}
      onHold={pressPad}
      onRelease={(pad) => releasePad(getPadNote(group, pad))}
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
      {!isAvailable && (
        <div className="alert py-2 text-sm">Connect your device to play it from here.</div>
      )}
      <DeviceProjectNotice />
      <section className="card flex flex-col gap-3 border border-base-300 bg-base-100 p-3 md:p-4">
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
      <section className="card flex flex-col gap-3 border border-base-300 bg-base-100 p-3 md:p-4">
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
