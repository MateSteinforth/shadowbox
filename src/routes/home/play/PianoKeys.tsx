import clsx from 'clsx';
import { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import Icon from '~/components/Icon';
import { CHORDS, Chord, getChordNotes } from './chords';

const WHITE_KEYS = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];
const BLACK_KEYS = [1, 3, null, 6, 8, 10, null, 13, 15];
const DEFAULT_OCTAVE = 4;
const MIN_OCTAVE = 0;
const MAX_OCTAVE = 8;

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
  const base = (octave + 1) * 12;

  const renderKey = (semitone: number, className: string, style?: { left: string }) => {
    const note = base + semitone;
    return (
      <button
        type="button"
        key={semitone}
        aria-label={`Note ${note}`}
        disabled={disabled}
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
      <fieldset className="grid grid-cols-6 gap-1" aria-label="Chord">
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
      <div className="relative flex h-48">
        {WHITE_KEYS.map((semitone) =>
          renderKey(
            semitone,
            'min-w-0 flex-1 rounded-b-field border border-neutral-400 bg-neutral-50',
          ),
        )}
        {BLACK_KEYS.map(
          (semitone, index) =>
            semitone !== null &&
            renderKey(
              semitone,
              'absolute top-0 h-28 w-[7%] -translate-x-1/2 rounded-b-field border border-neutral-900 bg-neutral-900',
              { left: `${((index + 1) / WHITE_KEYS.length) * 100}%` },
            ),
        )}
      </div>
      {hint(chord !== CHORDS[0])}
    </div>
  );
}

export default PianoKeys;
