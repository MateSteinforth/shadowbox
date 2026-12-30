import { useAtomValue } from 'jotai';
import { useEffect, useRef } from 'preact/hooks';
import { editorSessionAtom, playbackSourceAtom, transportAtom } from '~/atoms/editor';
import { workspaceOpenAtom } from '~/atoms/workspace';
import { locatePlayback } from '~/lib/editor/playback';
import { store } from '~/lib/store';

export type PlaybackPosition = ReturnType<typeof locatePlayback>;

function PlaybackLine({
  getLeft,
}: {
  getLeft: (position: PlaybackPosition, ticks: number) => string | null;
}) {
  const transport = useAtomValue(transportAtom);
  const source = useAtomValue(playbackSourceAtom);
  const lineRef = useRef<HTMLDivElement>(null);
  const getLeftRef = useRef(getLeft);
  getLeftRef.current = getLeft;

  useEffect(() => {
    if (!transport) {
      return;
    }
    let frame = 0;
    const update = () => {
      const line = lineRef.current;
      const session = store.get(editorSessionAtom);
      const ticks = transport.getTicks();
      if (line && session) {
        const position =
          source && ticks !== null
            ? locatePlayback(
                store.get(workspaceOpenAtom) ? session.doc : session.base.doc,
                source,
                ticks,
              )
            : null;
        const left = ticks === null ? null : getLeftRef.current(position, ticks);
        line.hidden = left === null;
        line.style.left = left ?? '0';
      }
      frame = requestAnimationFrame(update);
    };
    update();

    return () => cancelAnimationFrame(frame);
  }, [transport, source]);

  if (!transport) {
    return null;
  }

  return (
    <div
      ref={lineRef}
      hidden
      data-testid="playback-line"
      className="pointer-events-none absolute inset-y-0 z-10 w-0.5 bg-accent"
    />
  );
}

export default PlaybackLine;
