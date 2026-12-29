import clsx from 'clsx';
import { useDrag } from 'react-dnd';
import Icon from '~/components/Icon';
import { formatBytes, getSoundIdFromNode, SAMPLE_DRAG_TYPE } from '~/lib/editor/samples';
import { TEFileNode } from '~/lib/midi/types';
import { calculateSoundLength } from '~/lib/utils';
import { Sound } from '~/types/types';

function SampleRow({
  node,
  sound,
  padName,
  isChecked,
  isActive,
  isLoading,
  disabled,
  onCheck,
  onPut,
  onListen,
  onDownload,
}: {
  node: TEFileNode;
  sound: Sound | undefined;
  padName: string | null;
  isChecked: boolean;
  isActive: boolean;
  isLoading: boolean;
  disabled: boolean;
  onCheck: ((isChecked: boolean) => void) | null;
  onPut: () => void;
  onListen: () => void;
  onDownload: () => void;
}) {
  const id = getSoundIdFromNode(node);
  const canPut = padName !== null;
  const [{ isDragging }, dragRef] = useDrag(
    () => ({
      type: SAMPLE_DRAG_TYPE,
      item: { node },
      canDrag: canPut,
      collect: (monitor) => ({ isDragging: monitor.isDragging() }),
    }),
    [node, canPut],
  );

  return (
    <li
      ref={dragRef as any}
      className={clsx(
        'flex items-center gap-2 px-3 py-1.5 text-sm',
        canPut && 'cursor-grab',
        isDragging && 'opacity-50',
      )}
    >
      {onCheck && (
        <input
          type="checkbox"
          className="checkbox checkbox-sm checkbox-primary"
          aria-label={`Select sample ${id}`}
          checked={isChecked}
          onChange={(event) => onCheck(event.currentTarget.checked)}
        />
      )}
      <span className="w-8 shrink-0 text-right tabular-nums opacity-70">{id}</span>
      <span className="min-w-0 flex-1 truncate">{sound?.meta.name ?? '...'}</span>
      <span className="shrink-0 tabular-nums opacity-70 max-sm:hidden">
        {sound ? `${calculateSoundLength(sound).toFixed(2)} s` : ''}
      </span>
      <span className="w-16 shrink-0 text-right tabular-nums opacity-70 max-sm:hidden">
        {formatBytes(node.fileSize)}
      </span>
      {canPut && (
        <button
          type="button"
          className="btn btn-ghost btn-sm btn-square"
          aria-label={`Put sample ${id} on pad ${padName}`}
          title={`Put on pad ${padName}`}
          onClick={onPut}
        >
          <Icon name="plus" className="size-4" />
        </button>
      )}
      <button
        type="button"
        className="btn btn-ghost btn-sm btn-square"
        aria-label={`${isActive ? 'Stop' : 'Listen to'} sample ${id}`}
        disabled={!sound || disabled}
        onClick={onListen}
      >
        {isLoading ? (
          <span className="loading loading-spinner loading-xs" />
        ) : (
          <Icon name={isActive ? 'stop' : 'play'} className="size-4" />
        )}
      </button>
      <button
        type="button"
        className="btn btn-ghost btn-sm btn-square"
        aria-label={`Download sample ${id}`}
        title="Download as WAV"
        disabled={!sound || disabled}
        onClick={onDownload}
      >
        <Icon name="save" className="size-4" />
      </button>
    </li>
  );
}

export default SampleRow;
