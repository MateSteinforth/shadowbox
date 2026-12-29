import { useAtomValue } from 'jotai';
import { useEffect, useState } from 'preact/hooks';
import { editorSessionAtom, playbackSourceAtom, transportAtom } from '~/atoms/editor';
import { locatePlayback } from '~/lib/editor/playback';
import { store } from '~/lib/store';

const UPDATE_MS = 60;

type PlayingSection = { scene: number; songIndex: number | null };

function usePlayingSection() {
  const transport = useAtomValue(transportAtom);
  const source = useAtomValue(playbackSourceAtom);
  const [section, setSection] = useState<PlayingSection | null>(null);

  useEffect(() => {
    if (!transport || !source) {
      setSection(null);
      return;
    }
    const update = () => {
      const session = store.get(editorSessionAtom);
      const ticks = transport.getTicks();
      const at = session && ticks !== null ? locatePlayback(session.base.doc, source, ticks) : null;
      setSection((current) => {
        const isSame =
          current?.scene === at?.scene.number &&
          (current?.songIndex ?? null) === (at?.songIndex ?? null);
        return isSame ? current : at && { scene: at.scene.number, songIndex: at.songIndex };
      });
    };
    update();
    const timer = setInterval(update, UPDATE_MS);

    return () => clearInterval(timer);
  }, [transport, source]);

  return section;
}

export default usePlayingSection;
