import clsx from 'clsx';
import { useRef, useState } from 'preact/hooks';
import Icon from '~/components/Icon';
import { MAX_SONG_LENGTH } from '~/lib/editor/scenes';
import PlaybackLine from '../PlaybackLine';

const DRAG_THRESHOLD = 6;

export type SongScene = {
  number: number;
  name: string;
  bars: number;
};

type Drag = {
  from: number;
  to: number;
  startX: number;
  startY: number;
  isActive: boolean;
};

function moveItem(song: number[], from: number, to: number) {
  const result = [...song];
  const [item] = result.splice(from, 1);
  result.splice(to, 0, item);
  return result;
}

function SongStrip({
  song,
  scenes,
  summary,
  disabled,
  playingIndex,
  onChange,
}: {
  song: number[];
  scenes: SongScene[];
  summary: string;
  disabled: boolean;
  playingIndex: number | null;
  onChange: (song: number[]) => void;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const isFull = song.length >= MAX_SONG_LENGTH;
  const current = selected !== null && selected < song.length ? selected : null;
  const shown = drag?.isActive ? moveItem(song, drag.from, drag.to) : song;

  const move = (from: number, to: number) => {
    if (to < 0 || to >= song.length || from === to) {
      return;
    }
    onChange(moveItem(song, from, to));
    setSelected(to);
  };

  const findPosition = (x: number, y: number) => {
    const items = [...(listRef.current?.children ?? [])];
    const index = items.findIndex((item) => {
      const box = item.getBoundingClientRect();
      return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
    });
    return index >= 0 ? index : null;
  };

  const handlePointerDown = (event: PointerEvent, index: number) => {
    if (disabled || event.button !== 0) {
      return;
    }
    listRef.current?.setPointerCapture(event.pointerId);
    setDrag({
      from: index,
      to: index,
      startX: event.clientX,
      startY: event.clientY,
      isActive: false,
    });
  };

  const handlePointerMove = (event: PointerEvent) => {
    if (!drag) {
      return;
    }
    if (event.buttons === 0) {
      setDrag(null);
      return;
    }
    const distance = Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY);
    const isActive = drag.isActive || distance > DRAG_THRESHOLD;
    const to = isActive ? (findPosition(event.clientX, event.clientY) ?? drag.to) : drag.to;
    setDrag({ ...drag, to, isActive });
  };

  const handlePointerUp = () => {
    if (!drag) {
      return;
    }
    if (drag.isActive) {
      move(drag.from, drag.to);
    } else {
      setSelected(drag.from === current ? null : drag.from);
    }
    setDrag(null);
  };

  return (
    <section className="card border border-base-300 bg-base-100 p-3 md:p-4">
      <div className="mb-2 flex min-h-8 flex-wrap items-center gap-2">
        <h2 className="font-semibold">Song</h2>
        <p className="mr-auto text-sm opacity-70">{summary}</p>
        {current !== null && !disabled && (
          <div className="join">
            <button
              type="button"
              className="btn btn-sm btn-square join-item"
              aria-label="Move left"
              disabled={current === 0}
              onClick={() => move(current, current - 1)}
            >
              <Icon name="left" className="size-4" />
            </button>
            <button
              type="button"
              className="btn btn-sm btn-square join-item"
              aria-label="Move right"
              disabled={current === song.length - 1}
              onClick={() => move(current, current + 1)}
            >
              <Icon name="right" className="size-4" />
            </button>
            <button
              type="button"
              className="btn btn-sm join-item"
              disabled={isFull}
              onClick={() => {
                onChange(song.toSpliced(current + 1, 0, song[current]));
                setSelected(current + 1);
              }}
            >
              Repeat
            </button>
            <button
              type="button"
              className="btn btn-sm btn-square join-item"
              aria-label="Remove from song"
              disabled={song.length === 1}
              onClick={() => {
                onChange(song.toSpliced(current, 1));
                setSelected(null);
              }}
            >
              <Icon name="trash" className="size-4" />
            </button>
          </div>
        )}
      </div>

      <ol
        ref={listRef}
        className="flex flex-wrap gap-1.5"
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => setDrag(null)}
      >
        {shown.map((number, index) => {
          const scene = scenes[number - 1];
          const isDragged = drag?.isActive && drag.to === index;
          return (
            <li key={index}>
              <button
                type="button"
                aria-pressed={current === index}
                className={clsx(
                  'relative flex h-12 touch-none select-none flex-col justify-center rounded-field border px-3 text-left',
                  current === index && !drag?.isActive
                    ? 'border-primary bg-primary text-primary-content'
                    : 'border-base-300 bg-base-200',
                  isDragged && 'border-primary opacity-70',
                  playingIndex === index && 'overflow-hidden outline-2 outline-accent',
                )}
                style={{ minWidth: 52 + Math.min(scene?.bars ?? 1, 16) * 8 }}
                onPointerDown={(event) => handlePointerDown(event, index)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    setSelected(index === current ? null : index);
                  }
                }}
              >
                {playingIndex === index && (
                  <PlaybackLine
                    getLeft={(position) =>
                      position?.songIndex === index
                        ? `${(position.tick / position.length) * 100}%`
                        : null
                    }
                  />
                )}
                <span className="max-w-32 truncate text-sm font-medium leading-tight">
                  {scene?.name ?? `Scene ${number}`}
                </span>
                <span className="text-xs opacity-70">
                  {scene?.bars ?? 0} {scene?.bars === 1 ? 'bar' : 'bars'}
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      {!disabled && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-sm">
          <span className="mr-1 opacity-70">
            {current === null ? 'Add to the end:' : 'Insert after selection:'}
          </span>
          {scenes.map((scene) => (
            <button
              type="button"
              key={scene.number}
              className="btn btn-xs"
              disabled={isFull}
              onClick={() => {
                const position = current === null ? song.length : current + 1;
                onChange(song.toSpliced(position, 0, scene.number));
                if (current !== null) {
                  setSelected(position);
                }
              }}
            >
              <Icon name="plus" className="size-3" />
              {scene.number}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

export default SongStrip;
