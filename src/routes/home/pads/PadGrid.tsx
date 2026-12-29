import clsx from 'clsx';
import { PAD_DISPLAY_FROM_INDEX } from '~/lib/constants';
import { GROUP_BACKGROUNDS } from '~/lib/editor/colors';
import { Group } from '~/types/types';

export type PadTile = {
  name: string;
  isInMuteGroup: boolean;
  isMissing: boolean;
};

function PadGrid({
  group,
  tiles,
  pressed,
  onPress,
}: {
  group: Group;
  tiles: PadTile[];
  pressed: (pad: number) => boolean;
  onPress: (pad: number, isAdditive: boolean) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {tiles.map((tile, pad) => (
        <button
          type="button"
          key={pad}
          aria-pressed={pressed(pad)}
          aria-label={`Pad ${group.toUpperCase()} ${PAD_DISPLAY_FROM_INDEX[pad]} ${tile.name}`}
          disabled={tile.isMissing}
          className={clsx(
            'relative flex h-18 min-w-0 cursor-pointer flex-col justify-between overflow-hidden rounded-field border p-2 pl-3 text-left',
            pressed(pad)
              ? 'border-primary bg-primary/10 ring-1 ring-primary'
              : 'border-base-300 bg-base-200',
          )}
          onClick={(event) => onPress(pad, event.shiftKey || event.metaKey || event.ctrlKey)}
        >
          <span
            className={clsx(
              'absolute inset-y-0 left-0 w-1',
              tile.name ? GROUP_BACKGROUNDS[group] : 'bg-base-300',
            )}
          />
          <span className="flex w-full items-center justify-between text-sm font-semibold">
            {PAD_DISPLAY_FROM_INDEX[pad]}
            {tile.isInMuteGroup && (
              <span className="badge badge-xs badge-neutral font-normal">mute</span>
            )}
          </span>
          <span className="w-full truncate text-xs">{tile.name || 'Empty'}</span>
        </button>
      ))}
    </div>
  );
}

export default PadGrid;
