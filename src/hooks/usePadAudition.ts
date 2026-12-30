import { useEffect, useRef } from 'preact/hooks';
import { getPad } from '~/lib/editor/doc';
import { decodePad } from '~/lib/editor/pads';
import { DEVICE_SAMPLE_RATE } from '~/lib/editor/samples';
import { getPadNote, sendNoteOff, sendNoteOn } from '~/lib/midi/live';
import { Group } from '~/types/types';
import useActiveProject from './useActiveProject';
import useEditor from './useEditor';
import usePreviewPad from './usePreviewPad';

const VELOCITY = 100;
const MIN_NOTE_MS = 200;
const MAX_NOTE_MS = 3_000;

function usePadAudition() {
  const { session, doc } = useEditor();
  const preview = usePreviewPad();
  const { canPlayOnDevice } = useActiveProject();
  const stopRef = useRef<(() => void) | null>(null);

  const stop = () => {
    stopRef.current?.();
    stopRef.current = null;
  };

  useEffect(() => stop, []);

  const hasChanges = (group: Group, pad: number) => {
    const next = doc ? getPad(doc, group, pad) : null;
    const saved = session ? getPad(session.base.doc, group, pad) : null;
    return next !== saved && !(next && saved && next.every((byte, index) => byte === saved[index]));
  };

  const playOnDevice = (group: Group, pad: number) => {
    stop();
    if (preview.isWorkspace) {
      preview.play(group, pad, VELOCITY, undefined, true);
      return true;
    }
    const raw = doc ? getPad(doc, group, pad) : null;
    if (!canPlayOnDevice || !raw || hasChanges(group, pad)) {
      return false;
    }
    const { trimLength } = decodePad(raw);
    const note = getPadNote(group, pad);
    const duration = (trimLength / DEVICE_SAMPLE_RATE) * 1000;
    sendNoteOn(note, VELOCITY);
    const timer = setTimeout(stop, Math.min(MAX_NOTE_MS, Math.max(MIN_NOTE_MS, duration)));
    stopRef.current = () => {
      clearTimeout(timer);
      sendNoteOff(note);
    };
    return true;
  };

  return { hasChanges, playOnDevice, stop, canPlayOnDevice };
}

export default usePadAudition;
