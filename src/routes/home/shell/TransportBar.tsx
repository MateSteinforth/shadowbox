import { useAtom, useAtomValue } from 'jotai';
import { useEffect, useRef, useState } from 'preact/hooks';
import { droppedBackupFileAtom } from '~/atoms/droppedProjectFile';
import {
  exportBusyAtom,
  savingStatusAtom,
  sendStatusAtom,
  switchingProjectAtom,
  transportAtom,
} from '~/atoms/editor';
import Icon from '~/components/Icon';
import useDevice from '~/hooks/useDevice';
import useEditor from '~/hooks/useEditor';
import { clampBpm, getBpm, MIN_BPM, setBpm } from '~/lib/editor/projectSettings';
import { createTransport, Transport, watchNotes } from '~/lib/midi/live';
import { showToast } from '~/lib/toast';
import TempoField from './TempoField';

const DEFAULT_BPM = 120;
const TAP_RESET_MS = 60_000 / MIN_BPM + 500;
const MAX_TAPS = 8;
const SILENCE_MS = 4_000;
const RESUME_MS = 3_000;
const CLOCK_HINT =
  'Play and tempo only work when the device follows the MIDI clock: press SHIFT + ERASE, type 101, press ENTER. Type 100 to switch it off again.';

function TransportBar() {
  const { device } = useDevice();
  const droppedBackupFile = useAtomValue(droppedBackupFileAtom);
  const { session, doc, canEdit, apply } = useEditor();
  const isSaving = !!useAtomValue(savingStatusAtom);
  const isExportBusy = useAtomValue(exportBusyAtom);
  const projectBpm = doc?.settings ? getBpm(doc.settings) : null;
  const [customBpm, setCustomBpm] = useState<number | null>(null);
  const [playingTransport, setPlayingTransport] = useAtom(transportAtom);
  const isPlaying = !!playingTransport;
  const sendStatus = useAtomValue(sendStatusAtom);
  const isSwitching = useAtomValue(switchingProjectAtom);
  const wasPlayingRef = useRef(false);
  const transportRef = useRef<Transport | null>(null);
  const tapsRef = useRef<number[]>([]);
  const tapTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const disabled = !device || isSaving || isExportBusy || !!sendStatus || isSwitching;
  const bpm = customBpm ?? projectBpm ?? DEFAULT_BPM;

  const dispose = () => {
    transportRef.current?.dispose();
    transportRef.current = null;
    setPlayingTransport(null);
  };

  useEffect(
    () => () => {
      dispose();
      clearTimeout(tapTimerRef.current);
    },
    [],
  );

  useEffect(() => {
    if (disabled) {
      wasPlayingRef.current = isPlaying && !!sendStatus;
      dispose();
      return;
    }
    if (!wasPlayingRef.current) {
      return;
    }
    wasPlayingRef.current = false;
    const timer = setTimeout(() => startRef.current(), RESUME_MS);

    return () => clearTimeout(timer);
  }, [disabled]);

  useEffect(() => {
    clearTimeout(tapTimerRef.current);
    tapsRef.current = [];
    setCustomBpm(null);
  }, [session?.projectId]);

  useEffect(() => {
    transportRef.current?.setBpm(bpm);
  }, [bpm]);

  useEffect(() => {
    if (!isPlaying) {
      return;
    }
    const timer = setTimeout(() => showToast(`Nothing playing? ${CLOCK_HINT}`, 'info'), SILENCE_MS);
    const unwatch = watchNotes(() => clearTimeout(timer));

    return () => {
      clearTimeout(timer);
      unwatch();
    };
  }, [isPlaying]);

  const changeBpm = (next: number) => {
    if (!canEdit || projectBpm === null) {
      setCustomBpm(next);
      return;
    }
    setCustomBpm(null);
    apply((current) => {
      const settings = current.settings && setBpm(current.settings, next);
      return settings === current.settings ? current : { ...current, settings };
    });
  };
  const changeBpmRef = useRef(changeBpm);
  changeBpmRef.current = changeBpm;

  const start = () => {
    transportRef.current ??= createTransport(bpm);
    transportRef.current.start();
    setPlayingTransport(transportRef.current);
  };
  const startRef = useRef(start);
  startRef.current = start;

  const toggle = () => {
    if (isPlaying) {
      transportRef.current?.stop();
      setPlayingTransport(null);
      return;
    }
    start();
  };

  const handleTap = () => {
    const now = performance.now();
    const last = tapsRef.current.at(-1);
    const taps = last !== undefined && now - last > TAP_RESET_MS ? [] : tapsRef.current;
    tapsRef.current = [...taps, now].slice(-MAX_TAPS);
    if (tapsRef.current.length < 2) {
      return;
    }
    const [first] = tapsRef.current;
    const next = clampBpm(Math.round((60_000 * (tapsRef.current.length - 1)) / (now - first)));
    setCustomBpm(next);
    clearTimeout(tapTimerRef.current);
    tapTimerRef.current = setTimeout(() => changeBpmRef.current(next), TAP_RESET_MS);
  };

  if (droppedBackupFile || (!device && !doc)) {
    return null;
  }

  return (
    <section
      className="flex items-center justify-center gap-2 max-md:order-last max-md:w-full max-md:border-t max-md:border-base-300 max-md:pt-1"
      aria-label="Transport"
    >
      <button
        type="button"
        className="btn btn-primary btn-sm btn-square"
        aria-label={isPlaying ? 'Stop' : 'Play'}
        title={isPlaying ? 'Stop' : 'Play the project that is active on the device'}
        disabled={disabled}
        onClick={toggle}
      >
        <Icon name={isPlaying ? 'stop' : 'play'} className="size-4" />
      </button>
      <TempoField
        value={bpm}
        disabled={isSaving || isExportBusy || (!device && !canEdit)}
        onChange={changeBpm}
      />
      <button
        type="button"
        className="btn btn-sm"
        title="Tap the tempo"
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
      <button
        type="button"
        className="btn btn-ghost btn-sm btn-square"
        aria-label="Help for play and tempo"
        title={CLOCK_HINT}
        onClick={() => showToast(CLOCK_HINT, 'info')}
      >
        ?
      </button>
    </section>
  );
}

export default TransportBar;
