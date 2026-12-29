import { useAtomValue, useSetAtom } from 'jotai';
import { useEffect, useRef } from 'preact/hooks';
import { editorSessionAtom, playbackSourceAtom, transportAtom } from '~/atoms/editor';
import { detectPlayback, ObservedNote, PlaybackSource } from '~/lib/editor/playback';
import { watchNotes } from '~/lib/midi/live';
import { store } from '~/lib/store';

const MAX_NOTES = 24;
const DETECT_INTERVAL_MS = 200;

function usePlaybackDetection() {
  const transport = useAtomValue(transportAtom);
  const setSource = useSetAtom(playbackSourceAtom);
  const lastSourceRef = useRef<PlaybackSource | null>(null);

  useEffect(() => {
    if (!transport) {
      return;
    }
    let observed: ObservedNote[] = [];
    let timer: ReturnType<typeof setTimeout> | null = null;

    const detect = () => {
      timer = null;
      const session = store.get(editorSessionAtom);
      const source = session && detectPlayback(session.base.doc, observed, lastSourceRef.current);
      if (source) {
        lastSourceRef.current = source;
      }
      if (observed.length >= MAX_NOTES || source) {
        setSource(source);
      }
    };

    const unwatch = watchNotes((note) => {
      const ticks = transport.getTicks();
      if (ticks === null) {
        return;
      }
      observed = [...observed, { note, ticks }].slice(-MAX_NOTES);
      timer ??= setTimeout(detect, DETECT_INTERVAL_MS);
    });

    return () => {
      unwatch();
      if (timer !== null) {
        clearTimeout(timer);
      }
      setSource(null);
    };
  }, [transport]);
}

export default usePlaybackDetection;
