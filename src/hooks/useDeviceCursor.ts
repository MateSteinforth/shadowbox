import { useQueryClient } from '@tanstack/react-query';
import { useAtomValue, useSetAtom } from 'jotai';
import { useEffect, useRef } from 'preact/hooks';
import {
  deviceBusyAtom,
  devicePadHitAtom,
  exportBusyAtom,
  litPadsAtom,
  PadPosition,
} from '~/atoms/editor';
import { logNote } from '~/lib/deviceLog';
import { wasGroupJustSelected, watchCursor } from '~/lib/midi/cursor';
import { getPadFromNote, getPadNote, wasNoteJustSent, watchNotes } from '~/lib/midi/live';
import { ACTIVE_PROJECT_KEY } from './useActiveProject';
import useDevice from './useDevice';

const LIT_MS = 180;

function useDeviceCursor() {
  const { device } = useDevice();
  const queryClient = useQueryClient();
  const setLitPads = useSetAtom(litPadsAtom);
  const setHit = useSetAtom(devicePadHitAtom);
  const isBusy = !!useAtomValue(deviceBusyAtom);
  const isExportBusy = useAtomValue(exportBusyAtom);
  const stateRef = useRef({ isIgnored: false });
  stateRef.current = {
    isIgnored: isBusy || isExportBusy,
  };

  useEffect(() => {
    if (!device) {
      return;
    }
    const timers = new Map<string, ReturnType<typeof setTimeout>>();
    let current: PadPosition | null = null;
    let hasPadEvents = false;

    const light = ({ group, pad }: PadPosition) => {
      const key = `${group}-${pad}`;
      clearTimeout(timers.get(key));
      setLitPads((lit) => new Set(lit).add(key));
      timers.set(
        key,
        setTimeout(() => {
          setLitPads((lit) => new Set([...lit].filter((other) => other !== key)));
        }, LIT_MS),
      );
    };

    const unwatchCursor = watchCursor(({ projectId, group, pad }) => {
      if (stateRef.current.isIgnored) {
        return;
      }
      if (!group) {
        queryClient.setQueriesData({ queryKey: ACTIVE_PROJECT_KEY }, projectId);
        return;
      }
      if (wasNoteJustSent()) {
        return;
      }
      if (pad === null) {
        if (wasGroupJustSelected(group)) {
          return;
        }
        setHit({ group, pad: null, isPlayed: false });
        return;
      }
      hasPadEvents = true;
      current = { group, pad };
      light(current);
      setHit({ ...current, isPlayed: true });
    });

    const unwatchNotes = watchNotes((note) => {
      logNote(note);
      if (stateRef.current.isIgnored) {
        return;
      }
      if (hasPadEvents) {
        if (current && getPadNote(current.group, current.pad) === note) {
          light(current);
          setHit({ ...current, isPlayed: true });
        }
        return;
      }
      const position = getPadFromNote(note);
      if (position) {
        light(position);
      }
    });

    return () => {
      unwatchCursor();
      unwatchNotes();
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      setLitPads(new Set());
      setHit(null);
    };
  }, [device]);
}

export default useDeviceCursor;
