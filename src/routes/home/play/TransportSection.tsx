import { useAtomValue } from 'jotai';
import { useEffect, useRef, useState } from 'preact/hooks';
import { savingStatusAtom } from '~/atoms/editor';
import Icon from '~/components/Icon';
import useEditor from '~/hooks/useEditor';
import { clampBpm, getBpm, MIN_BPM, setBpm } from '~/lib/editor/projectSettings';
import { createTransport, Transport } from '~/lib/midi/live';
import TempoField from '../mixer/TempoField';

const DEFAULT_BPM = 120;
const TAP_RESET_MS = 60_000 / MIN_BPM + 500;
const MAX_TAPS = 8;

function TransportSection({ disabled }: { disabled: boolean }) {
  const { doc, canEdit, apply } = useEditor();
  const savingStatus = useAtomValue(savingStatusAtom);
  const projectBpm = doc?.settings ? getBpm(doc.settings) : null;
  const [customBpm, setCustomBpm] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const transportRef = useRef<Transport | null>(null);
  const tapsRef = useRef<number[]>([]);
  const bpm = customBpm ?? projectBpm ?? DEFAULT_BPM;

  const dispose = () => {
    transportRef.current?.dispose();
    transportRef.current = null;
    setIsPlaying(false);
  };

  useEffect(() => dispose, []);

  useEffect(() => {
    if (disabled || savingStatus) {
      dispose();
    }
  }, [disabled, savingStatus]);

  useEffect(() => {
    transportRef.current?.setBpm(bpm);
  }, [bpm]);

  const toggle = () => {
    if (isPlaying) {
      transportRef.current?.stop();
      setIsPlaying(false);
      return;
    }
    transportRef.current ??= createTransport(bpm);
    transportRef.current.start();
    setIsPlaying(true);
  };

  const handleTap = () => {
    const now = performance.now();
    const last = tapsRef.current.at(-1);
    const taps = last !== undefined && now - last > TAP_RESET_MS ? [] : tapsRef.current;
    tapsRef.current = [...taps, now].slice(-MAX_TAPS);
    const [first] = tapsRef.current;
    if (tapsRef.current.length > 1) {
      setCustomBpm(clampBpm(Math.round((60_000 * (tapsRef.current.length - 1)) / (now - first))));
    }
  };

  return (
    <section className="card flex flex-col gap-3 border border-base-300 bg-base-100 p-3 md:p-4">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="btn btn-primary btn-sm w-24"
          disabled={disabled}
          onClick={toggle}
        >
          <Icon name={isPlaying ? 'stop' : 'play'} className="size-4" />
          {isPlaying ? 'Stop' : 'Play'}
        </button>
        <TempoField value={bpm} disabled={disabled} onChange={setCustomBpm} />
        <button
          type="button"
          className="btn btn-sm"
          disabled={disabled}
          onPointerDown={handleTap}
          onKeyDown={(event) => {
            if (!event.repeat && (event.key === 'Enter' || event.key === ' ')) {
              handleTap();
            }
          }}
        >
          Tap
        </button>
        {canEdit && projectBpm !== null && bpm !== projectBpm && (
          <button
            type="button"
            className="btn btn-sm"
            onClick={() =>
              apply((current) =>
                current.settings
                  ? { ...current, settings: setBpm(current.settings, bpm) }
                  : current,
              )
            }
          >
            Use in project
          </button>
        )}
      </div>
      <p className="text-sm opacity-70">
        Play and tempo only work when the device follows the MIDI clock: press SHIFT + ERASE, type
        101, press ENTER. Type 100 to switch it off again.
      </p>
    </section>
  );
}

export default TransportSection;
