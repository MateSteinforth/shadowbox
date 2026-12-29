import clsx from 'clsx';
import { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import Icon from '~/components/Icon';
import { CHORDS, Chord, getChordNotes } from './chords';

const WHITE_STEPS = [0, 2, 4, 5, 7, 9, 11];
const MAX_NOTE = 127;
const MIN_KEY_WIDTH = 30;
const NARROW_KEYS = 10;
const WIDE_SIZES = [29, 22, 15];
const DEFAULT_OCTAVE = 4;
const MIN_OCTAVE = 0;
const MAX_OCTAVE = 8;

function getWhiteKeys(count: number) {
  return Array.from(
    { length: count },
    (_, index) => Math.floor(index / 7) * 12 + WHITE_STEPS[index % 7],
  );
}

function PianoKeys({
  held,
  disabled,
  hint,
  onChord,
  onPress,
  onRelease,
}: {
  held: Set<number>;
  disabled: boolean;
  hint: (isChord: boolean) => ComponentChildren;
  onChord: () => void;
  onPress: (root: number, notes: number[]) => void;
  onRelease: (root: number) => void;
}) {
  const [octave, setOctave] = useState(DEFAULT_OCTAVE);
  const [chord, setChord] = useState<Chord>(CHORDS[0]);
  const [width, setWidth] = useState(0);
  const keysRef = useRef<HTMLDivElement>(null);
  const wideSize = WIDE_SIZES.find((count) => width / count >= MIN_KEY_WIDTH);
  const whiteKeys = getWhiteKeys(wideSize ?? NARROW_KEYS);
  const base = (octave + (wideSize ? 0 : 1)) * 12;

  useEffect(() => {
    const element = keysRef.current;
    if (!element) {
      return;
    }
    const observer = new ResizeObserver(() => setWidth(element.clientWidth));
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  const renderKey = (
    semitone: number,
    className: string,
    style?: { left: string; width: string },
  ) => {
    const note = base + semitone;
    return (
      <button
        type="button"
        key={semitone}
        aria-label={`Note ${note}`}
        disabled={disabled || note > MAX_NOTE}
        style={style}
        className={clsx(className, 'touch-none select-none', held.has(note) && 'bg-primary!')}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          onPress(note, getChordNotes(note, chord));
        }}
        onPointerUp={() => onRelease(note)}
        onPointerCancel={() => onRelease(note)}
        onContextMenu={(event) => event.preventDefault()}
      />
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2 text-sm">
        <h2 className="mr-auto text-base font-semibold">Keys</h2>
        <button
          type="button"
          className="btn btn-sm btn-square"
          aria-label="Octave down"
          disabled={octave <= MIN_OCTAVE || held.size > 0}
          onClick={() => setOctave(octave - 1)}
        >
          <Icon name="minus" className="size-4" />
        </button>
        Octave {octave}
        <button
          type="button"
          className="btn btn-sm btn-square"
          aria-label="Octave up"
          disabled={octave >= MAX_OCTAVE || held.size > 0}
          onClick={() => setOctave(octave + 1)}
        >
          <Icon name="plus" className="size-4" />
        </button>
      </div>
      <fieldset className="grid grid-cols-6 gap-1 md:grid-cols-12" aria-label="Chord">
        {CHORDS.map((item) => (
          <button
            type="button"
            key={item.id}
            aria-label={item.name}
            aria-pressed={item === chord}
            title={item.name}
            className={clsx('btn btn-sm px-0', item === chord && 'btn-primary')}
            disabled={disabled}
            onClick={() => {
              setChord(item);
              if (item !== CHORDS[0]) {
                onChord();
              }
            }}
          >
            {item.label}
          </button>
        ))}
      </fieldset>
      <div ref={keysRef} className="relative flex h-40">
        {whiteKeys.map((semitone) =>
          renderKey(
            semitone,
            'min-w-0 flex-1 rounded-b-field border border-neutral-400 bg-neutral-50',
          ),
        )}
        {whiteKeys.slice(0, -1).map(
          (semitone, index) =>
            whiteKeys[index + 1] - semitone === 2 &&
            renderKey(
              semitone + 1,
              'absolute top-0 h-24 -translate-x-1/2 rounded-b-field border border-neutral-900 bg-neutral-900',
              {
                left: `${((index + 1) / whiteKeys.length) * 100}%`,
                width: `${65 / whiteKeys.length}%`,
              },
            ),
        )}
      </div>
      {hint(chord !== CHORDS[0])}
    </div>
  );
}

export default PianoKeys;
