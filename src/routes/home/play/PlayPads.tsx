import clsx from 'clsx';
import { PAD_DISPLAY_FROM_INDEX } from '~/lib/constants';
import { GROUP_BACKGROUNDS } from '~/lib/editor/colors';
import { getPadNote } from '~/lib/midi/live';
import { Group } from '~/types/types';

function PlayPads({
  group,
  names,
  held,
  disabled,
  onPress,
  onRelease,
}: {
  group: Group;
  names: string[];
  held: Set<number>;
  disabled: boolean;
  onPress: (note: number) => void;
  onRelease: (note: number) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {names.map((name, pad) => {
        const note = getPadNote(group, pad);
        const isHeld = held.has(note);
        return (
          <button
            type="button"
            key={pad}
            aria-label={`Play ${group.toUpperCase()} ${PAD_DISPLAY_FROM_INDEX[pad]} ${name}`}
            disabled={disabled}
            className={clsx(
              'relative flex h-20 min-w-0 touch-none select-none flex-col justify-between overflow-hidden rounded-field border p-2 pl-3 text-left disabled:opacity-50',
              isHeld ? 'border-primary bg-primary/30' : 'border-base-300 bg-base-200',
            )}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              onPress(note);
            }}
            onPointerUp={() => onRelease(note)}
            onPointerCancel={() => onRelease(note)}
            onContextMenu={(event) => event.preventDefault()}
          >
            <span className={clsx('absolute inset-y-0 left-0 w-1', GROUP_BACKGROUNDS[group])} />
            <span className="text-sm font-semibold">{PAD_DISPLAY_FROM_INDEX[pad]}</span>
            <span className="w-full truncate text-xs">{name}</span>
          </button>
        );
      })}
    </div>
  );
}

export default PlayPads;
