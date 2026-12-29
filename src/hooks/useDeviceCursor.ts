import { useQueryClient } from '@tanstack/react-query';
import { useAtomValue, useSetAtom } from 'jotai';
import { useEffect, useRef } from 'preact/hooks';
import { useLocation } from 'wouter-preact';
import {
  deviceBusyAtom,
  devicePadHitAtom,
  exportBusyAtom,
  litPadsAtom,
  PadPosition,
} from '~/atoms/editor';
import { withDevice } from '~/lib/editor/deviceLock';
import { readCursor, wasGroupJustSelected, watchCursor } from '~/lib/midi/cursor';
import { getPadFromNote, getPadNote, wasNoteJustSent, watchNotes } from '~/lib/midi/live';
import { PATHS } from '~/lib/paths';
import { ACTIVE_PROJECT_KEY } from './useActiveProject';
import useDevice from './useDevice';

const LIT_MS = 180;
const EVENT_WAIT_MS = 150;
const MIN_READ_INTERVAL_MS = 1_000;

function useDeviceCursor() {
  const { device } = useDevice();
  const queryClient = useQueryClient();
  const [location] = useLocation();
  const setLitPads = useSetAtom(litPadsAtom);
  const setHit = useSetAtom(devicePadHitAtom);
  const isBusy = !!useAtomValue(deviceBusyAtom);
  const isExportBusy = useAtomValue(exportBusyAtom);
  const stateRef = useRef({ isIgnored: false, canRead: false });
  stateRef.current = {
    isIgnored: isBusy || isExportBusy,
    canRead: !isBusy && !isExportBusy && location.startsWith(PATHS.PADS),
  };

  useEffect(() => {
    if (!device) {
      return;
    }
    const timers = new Map<string, ReturnType<typeof setTimeout>>();
    let readTimer: ReturnType<typeof setTimeout> | null = null;
    let lastReadAt = Number.NEGATIVE_INFINITY;
    let current: PadPosition | null = null;
    let hasPadEvents = false;
    let canRead = true;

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

    const readFromDevice = async () => {
      readTimer = null;
      if (hasPadEvents || !canRead || !stateRef.current.canRead) {
        return;
      }
      lastReadAt = performance.now();
      try {
        const cursor = await withDevice(readCursor);
        if (!cursor?.group || cursor.pad === null || hasPadEvents || stateRef.current.isIgnored) {
          return;
        }
        const next = { group: cursor.group, pad: cursor.pad };
        if (current?.group !== next.group || current.pad !== next.pad) {
          current = next;
          setHit({ ...next, isPlayed: true });
        }
      } catch (error) {
        console.warn('The active pad could not be read:', error);
        canRead = false;
      }
    };

    const unwatchCursor = watchCursor(({ group, pad }) => {
      if (stateRef.current.isIgnored) {
        return;
      }
      if (!group) {
        queryClient.invalidateQueries({ queryKey: ACTIVE_PROJECT_KEY });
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
      if (canRead && readTimer === null) {
        const wait = lastReadAt + MIN_READ_INTERVAL_MS - performance.now();
        readTimer = setTimeout(readFromDevice, Math.max(EVENT_WAIT_MS, wait));
      }
    });

    return () => {
      unwatchCursor();
      unwatchNotes();
      if (readTimer !== null) {
        clearTimeout(readTimer);
      }
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      setLitPads(new Set());
      setHit(null);
    };
  }, [device]);
}

export default useDeviceCursor;
