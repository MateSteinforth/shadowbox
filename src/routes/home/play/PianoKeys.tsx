import clsx from 'clsx';
import { useState } from 'preact/hooks';
import Icon from '~/components/Icon';

const WHITE_KEYS = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];
const BLACK_KEYS = [1, 3, null, 6, 8, 10, null, 13, 15];
const DEFAULT_OCTAVE = 4;
const MIN_OCTAVE = 0;
const MAX_OCTAVE = 8;

function PianoKeys({
  held,
  disabled,
  onPress,
  onRelease,
}: {
  held: Set<number>;
  disabled: boolean;
  onPress: (note: number) => void;
  onRelease: (note: number) => void;
}) {
  const [octave, setOctave] = useState(DEFAULT_OCTAVE);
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
          onPress(note);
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
      <p className="text-sm opacity-70">
        First select a pad on the device and press KEYS there. Then these keys play that pad as
        notes.
      </p>
    </div>
  );
}

export default PianoKeys;
