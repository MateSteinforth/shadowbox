import clsx from 'clsx';
import { useDrop } from 'react-dnd';
import { NativeTypes } from 'react-dnd-html5-backend';
import { PAD_DISPLAY_FROM_INDEX } from '~/lib/constants';
import { GROUP_BACKGROUNDS } from '~/lib/editor/colors';
import { Group } from '~/types/types';

export type PadTile = {
  name: string;
  isInMuteGroup: boolean;
  isMissing: boolean;
};

function PadTileButton({
  group,
  pad,
  tile,
  isPressed,
  onPress,
  onDropFiles,
}: {
  group: Group;
  pad: number;
  tile: PadTile;
  isPressed: boolean;
  onPress: (pad: number, isAdditive: boolean) => void;
  onDropFiles?: (pad: number, files: File[]) => void;
}) {
  const [{ isOver }, dropRef] = useDrop(
    () => ({
      accept: [NativeTypes.FILE],
      canDrop: () => !!onDropFiles,
      drop: (item: { files?: File[] }) => {
        onDropFiles?.(pad, item.files ?? []);
        return { isHandled: true };
      },
      collect: (monitor) => ({ isOver: monitor.isOver() && monitor.canDrop() }),
    }),
    [onDropFiles, pad],
  );

  return (
    <button
      ref={dropRef as any}
      type="button"
      aria-pressed={isPressed}
      aria-label={`Pad ${group.toUpperCase()} ${PAD_DISPLAY_FROM_INDEX[pad]} ${tile.name}`}
      disabled={tile.isMissing}
      className={clsx(
        'relative flex h-18 min-w-0 cursor-pointer flex-col justify-between overflow-hidden rounded-field border p-2 pl-3 text-left',
        isPressed || isOver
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
  );
}

export default PadTileButton;
