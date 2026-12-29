import { useEffect, useState } from 'preact/hooks';
import { watchNotes } from '~/lib/midi/live';
import useDevice from './useDevice';

const MIN_LIT_MS = 180;

function usePlayedNotes() {
  const { device } = useDevice();
  const [notes, setNotes] = useState<Set<number>>(new Set());

  useEffect(() => {
    if (!device) {
      return;
    }
    const timers = new Map<number, ReturnType<typeof setTimeout>>();
    const unwatch = watchNotes((note) => {
      clearTimeout(timers.get(note));
      setNotes((current) => new Set(current).add(note));
      timers.set(
        note,
        setTimeout(() => {
          setNotes((current) => new Set([...current].filter((other) => other !== note)));
        }, MIN_LIT_MS),
      );
    });

    return () => {
      unwatch();
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      setNotes(new Set());
    };
  }, [device]);

  return notes;
}

export default usePlayedNotes;
