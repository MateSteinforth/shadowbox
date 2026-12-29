import clsx from 'clsx';
import { useDrop } from 'react-dnd';
import { NativeTypes } from 'react-dnd-html5-backend';
import { PAD_DISPLAY_FROM_INDEX } from '~/lib/constants';
import { GROUP_BACKGROUNDS } from '~/lib/editor/colors';
import { SAMPLE_DRAG_TYPE } from '~/lib/editor/samples';
import { TEFileNode } from '~/lib/midi/types';
import { Group } from '~/types/types';

export type PadTile = {
  name: string;
  placeholder?: string;
  isInMuteGroup: boolean;
  isMissing: boolean;
  isKeysPad?: boolean;
};

type DropItem = {
  files?: File[];
  node?: TEFileNode;
};

function PadTileButton({
  group,
  pad,
  tile,
  isPressed,
  isLit,
  disabled = false,
  onPress,
  onHold,
  onRelease,
  onDropFiles,
  onDropSample,
}: {
  group: Group;
  pad: number;
  tile: PadTile;
  isPressed: boolean;
  isLit: boolean;
  disabled?: boolean;
  onPress?: (pad: number, isAdditive: boolean) => void;
  onHold?: (pad: number) => void;
  onRelease?: (pad: number) => void;
  onDropFiles?: (pad: number, files: File[]) => void;
  onDropSample?: (pad: number, node: TEFileNode) => void;
}) {
  const [{ isOver }, dropRef] = useDrop(
    () => ({
      accept: [NativeTypes.FILE, SAMPLE_DRAG_TYPE],
      canDrop: (_item: DropItem, monitor) =>
        monitor.getItemType() === SAMPLE_DRAG_TYPE ? !!onDropSample : !!onDropFiles,
      drop: (item: DropItem, monitor) => {
        if (monitor.getItemType() !== SAMPLE_DRAG_TYPE) {
          onDropFiles?.(pad, item.files ?? []);
        } else if (item.node) {
          onDropSample?.(pad, item.node);
        }
        return { isHandled: true };
      },
      collect: (monitor) => ({ isOver: monitor.isOver() && monitor.canDrop() }),
    }),
    [onDropFiles, onDropSample, pad],
  );

  return (
    <button
      ref={dropRef as any}
      type="button"
      aria-pressed={isPressed}
      data-lit={isLit}
      aria-label={`Pad ${group.toUpperCase()} ${PAD_DISPLAY_FROM_INDEX[pad]} ${tile.name}`}
      disabled={disabled || tile.isMissing}
      className={clsx(
        'relative flex h-24 min-w-0 cursor-pointer flex-col justify-between overflow-hidden rounded-field border p-2 pl-3 text-left',
        isPressed || isOver
          ? clsx('border-primary ring-1 ring-primary', !isLit && 'bg-primary/10')
          : clsx('border-base-300', !isLit && 'bg-base-200'),
        isLit && `${GROUP_BACKGROUNDS[group]} text-white`,
        onHold && 'touch-none select-none',
      )}
      onClick={(event) => onPress?.(pad, event.shiftKey || event.metaKey || event.ctrlKey)}
      onPointerDown={(event) => {
        if (onHold) {
          event.currentTarget.setPointerCapture(event.pointerId);
          onHold(pad);
        }
      }}
      onPointerUp={() => onRelease?.(pad)}
      onPointerCancel={() => onRelease?.(pad)}
      onContextMenu={(event) => {
        if (onHold) {
          event.preventDefault();
        }
      }}
    >
      <span
        className={clsx(
          'absolute inset-y-0 left-0 w-1',
          tile.name ? GROUP_BACKGROUNDS[group] : 'bg-base-300',
        )}
      />
      <span className="flex w-full items-center justify-between text-base font-semibold">
        {PAD_DISPLAY_FROM_INDEX[pad]}
        <span className="flex gap-1">
          {tile.isKeysPad && <span className="badge badge-xs badge-primary font-normal">keys</span>}
          {tile.isInMuteGroup && (
            <span className="badge badge-xs badge-neutral font-normal">mute</span>
          )}
        </span>
      </span>
      <span className="w-full truncate text-sm">{tile.name || (tile.placeholder ?? 'Empty')}</span>
    </button>
  );
}

export default PadTileButton;
