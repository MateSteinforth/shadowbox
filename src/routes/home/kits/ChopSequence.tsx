import clsx from 'clsx';
import { useEffect, useRef } from 'preact/hooks';
import Icon from '~/components/Icon';
import {
  ChopStep,
  LOOP_BARS,
  reverseSteps,
  shuffleSteps,
  stutterStep,
} from '~/lib/editor/chopSequence';

const MIN_STUTTER_TICKS = 12;

function ChopSequence({
  steps,
  length,
  bars,
  bpm,
  loopTempo,
  isTight,
  selected,
  isPlaying,
  getProgress,
  onPlay,
  onStop,
  onBars,
  onTight,
  onSelect,
  onSteps,
  onReset,
}: {
  steps: ChopStep[];
  length: number;
  bars: number;
  bpm: number;
  loopTempo: number;
  isTight: boolean;
  selected: number | null;
  isPlaying: boolean;
  getProgress: () => number | null;
  onPlay: () => void;
  onStop: () => void;
  onBars: (bars: number) => void;
  onTight: (isTight: boolean) => void;
  onSelect: (index: number | null) => void;
  onSteps: (steps: ChopStep[]) => void;
  onReset: () => void;
}) {
  const lineRef = useRef<HTMLSpanElement>(null);
  const getProgressRef = useRef(getProgress);
  getProgressRef.current = getProgress;
  const step = selected === null ? undefined : steps[selected];

  useEffect(() => {
    if (!isPlaying) {
      return;
    }
    let frame = 0;
    const update = () => {
      const progress = getProgressRef.current();
      if (lineRef.current) {
        lineRef.current.hidden = progress === null;
        lineRef.current.style.left = `${(progress ?? 0) * 100}%`;
      }
      frame = requestAnimationFrame(update);
    };
    update();

    return () => cancelAnimationFrame(frame);
  }, [isPlaying]);

  return (
    <section
      className="card gap-3 border border-line bg-base-100 p-3 text-sm md:p-4"
      aria-label="In time"
    >
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <button
          type="button"
          className={clsx('btn btn-sm w-36', !isPlaying && 'btn-neutral')}
          onClick={isPlaying ? onStop : onPlay}
        >
          <Icon name={isPlaying ? 'stop' : 'play'} className="size-4" />
          {isPlaying ? 'Stop loop' : 'Hear in time'}
        </button>
        <label className="flex items-center gap-2">
          The loop is
          <select
            className="select select-sm w-24"
            aria-label="Length of the loop"
            value={String(bars)}
            onChange={(event) => onBars(Number(event.currentTarget.value))}
          >
            {LOOP_BARS.map((value) => (
              <option key={value} value={String(value)}>
                {value} {value === 1 ? 'bar' : 'bars'}
              </option>
            ))}
          </select>
        </label>
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            className="toggle toggle-sm toggle-primary"
            checked={isTight}
            onChange={(event) => onTight(event.currentTarget.checked)}
          />
          Quantize to 1/16
        </label>
        <span className="opacity-70">
          {Math.round(loopTempo)} BPM, plays at {Math.round(bpm * 100) / 100}
        </span>
      </div>
      <div className="relative flex h-12 border border-line" data-testid="chop-steps">
        {steps.map(({ tick, duration, chop }, index) => (
          <button
            type="button"
            key={tick}
            aria-label={`Step ${index + 1}, ${chop === null ? 'silent' : `chop ${chop + 1}`}`}
            aria-pressed={index === selected}
            className={clsx(
              'min-w-0 cursor-pointer overflow-hidden border-line text-center font-semibold not-last:border-r',
              index === selected
                ? 'bg-primary text-primary-content'
                : chop === null
                  ? 'bg-base-200'
                  : 'bg-base-100 hover:bg-base-200',
            )}
            style={{ width: `${(duration / length) * 100}%` }}
            onClick={() => onSelect(index === selected ? null : index)}
          >
            {chop === null ? '' : chop + 1}
          </button>
        ))}
        {isPlaying && (
          <span
            ref={lineRef}
            hidden
            className="pointer-events-none absolute inset-y-0 w-0.5 bg-accent"
          />
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="join">
          <button type="button" className="btn btn-sm join-item" onClick={onReset}>
            Original
          </button>
          <button
            type="button"
            className="btn btn-sm join-item"
            onClick={() => onSteps(shuffleSteps(steps))}
          >
            Shuffle
          </button>
          <button
            type="button"
            className="btn btn-sm join-item"
            onClick={() => onSteps(reverseSteps(steps))}
          >
            Backwards
          </button>
        </div>
        {step && selected !== null ? (
          <>
            <button
              type="button"
              className="btn btn-sm"
              title="Play this chop twice in the same time"
              disabled={step.duration < MIN_STUTTER_TICKS}
              onClick={() => onSteps(stutterStep(steps, selected))}
            >
              Repeat
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onSteps(steps.with(selected, { ...step, chop: null }))}
            >
              Silence
            </button>
            <span className="opacity-70">Tap a pad to put its chop on step {selected + 1}.</span>
          </>
        ) : (
          <span className="opacity-70">Click a step to change it.</span>
        )}
      </div>
    </section>
  );
}

export default ChopSequence;
