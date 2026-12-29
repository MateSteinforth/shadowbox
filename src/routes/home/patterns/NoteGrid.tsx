import clsx from 'clsx';
import { useEffect, useRef, useState } from 'preact/hooks';
import { EditorNote } from '~/lib/editor/patterns';
import PlaybackLine, { PlaybackPosition } from '../PlaybackLine';

export type GridRow = {
  value: number;
  label: string;
  hint?: string;
  isShaded?: boolean;
};

export type NoteDrag = {
  mode: 'move' | 'resize';
  ticks: number;
  rows: number;
  isCopy: boolean;
};

type ActiveDrag = NoteDrag & {
  id: number;
  startX: number;
  startY: number;
  startTime: number;
  hasMoved: boolean;
};

type Marquee = {
  startX: number;
  startY: number;
  x: number;
  y: number;
  isActive: boolean;
  isAdditive: boolean;
};

const DRAG_THRESHOLD = 5;
const LONG_PRESS_MS = 500;
const RESIZE_WIDTH = 10;
const MIN_PIXELS_PER_TICK = 0.65;

function clampDelta(delta: number, min: number, max: number) {
  return Math.min(Math.max(0, max), Math.max(Math.min(0, min), delta));
}

function isAdditiveEvent(event: PointerEvent) {
  return event.shiftKey || event.metaKey || event.ctrlKey;
}

function NoteGrid({
  rows,
  rowHeight,
  notes,
  selected,
  getRow,
  length,
  ticksPerBar,
  gridTicks,
  zoom,
  color,
  disabled,
  isSelecting,
  getPlayTick,
  onAdd,
  onSelect,
  onDrag,
  onDelete,
}: {
  rows: GridRow[];
  rowHeight: number;
  notes: EditorNote[];
  selected: Set<number>;
  getRow: (note: EditorNote) => number;
  length: number;
  ticksPerBar: number;
  gridTicks: number;
  zoom: number;
  color: string;
  disabled: boolean;
  isSelecting: boolean;
  getPlayTick: (position: PlaybackPosition, ticks: number) => number | null;
  onAdd: (rowValue: number, tick: number) => void;
  onSelect: (ids: Set<number>) => void;
  onDrag: (id: number, drag: NoteDrag) => void;
  onDelete: (id: number) => void;
}) {
  const [drag, setDrag] = useState<ActiveDrag | null>(null);
  const [marquee, setMarquee] = useState<Marquee | null>(null);
  const areaRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);
  const [visibleWidth, setVisibleWidth] = useState(0);
  const fitted = Math.max(MIN_PIXELS_PER_TICK, visibleWidth / length);
  const pixelsPerTick = fitted * zoom;
  const width = length * pixelsPerTick;
  const bars = Math.round(length / ticksPerBar);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) {
      return;
    }
    const observer = new ResizeObserver(() => {
      setVisibleWidth(element.clientWidth - (labelsRef.current?.offsetWidth ?? 0));
    });
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = scrollRef.current;
    const first = notes[0];
    if (element && first && rows.length > 12) {
      element.scrollTop = getRow(first) * rowHeight - element.clientHeight / 2;
    }
  }, [rows.length]);

  const getAreaPoint = (event: PointerEvent) => {
    const box = areaRef.current?.getBoundingClientRect();
    return { x: event.clientX - (box?.left ?? 0), y: event.clientY - (box?.top ?? 0) };
  };

  const toggleSelected = (id: number) => {
    const next = new Set(selected);
    if (!next.delete(id)) {
      next.add(id);
    }
    onSelect(next);
  };

  const getMarqueeIds = ({ startX, startY, x, y, isActive, isAdditive }: Marquee) => {
    const ids = new Set(isAdditive ? selected : []);
    if (!isActive) {
      return ids;
    }
    const from = Math.min(startX, x) / pixelsPerTick;
    const to = Math.max(startX, x) / pixelsPerTick;
    const firstRow = Math.floor(Math.min(startY, y) / rowHeight);
    const lastRow = Math.floor(Math.max(startY, y) / rowHeight);
    for (const note of notes) {
      const row = getRow(note);
      if (
        note.tick < to &&
        note.tick + note.duration > from &&
        row >= firstRow &&
        row <= lastRow &&
        row >= 0 &&
        row < rows.length
      ) {
        ids.add(note.id);
      }
    }
    return ids;
  };

  const handleAreaDown = (event: PointerEvent) => {
    if (event.button !== 0 || event.target !== event.currentTarget) {
      return;
    }
    if (event.pointerType !== 'touch' || isSelecting) {
      areaRef.current?.setPointerCapture(event.pointerId);
    }
    const { x, y } = getAreaPoint(event);
    setMarquee({
      startX: x,
      startY: y,
      x,
      y,
      isActive: false,
      isAdditive: isAdditiveEvent(event),
    });
  };

  const handleAreaMove = (event: PointerEvent) => {
    if (marquee && event.buttons === 0) {
      setMarquee(null);
      return;
    }
    if (!marquee || disabled || (event.pointerType === 'touch' && !isSelecting)) {
      return;
    }
    const { x, y } = getAreaPoint(event);
    const distance = Math.hypot(x - marquee.startX, y - marquee.startY);
    setMarquee({ ...marquee, x, y, isActive: marquee.isActive || distance > DRAG_THRESHOLD });
  };

  const handleAreaUp = () => {
    if (!marquee) {
      return;
    }
    setMarquee(null);
    if (marquee.isActive) {
      onSelect(getMarqueeIds(marquee));
      return;
    }
    if (selected.size > 0 || isSelecting) {
      onSelect(new Set());
      return;
    }
    const tick = Math.floor(marquee.startX / pixelsPerTick / gridTicks) * gridTicks;
    const row = rows[Math.floor(marquee.startY / rowHeight)];
    if (row && tick >= 0 && tick < length) {
      onAdd(row.value, tick);
    }
  };

  const handlePointerDown = (event: PointerEvent, note: EditorNote) => {
    if (event.button !== 0) {
      return;
    }
    const element = event.currentTarget as HTMLElement;
    const box = element.getBoundingClientRect();
    const isAtEdge = box.width > RESIZE_WIDTH * 2 && event.clientX > box.right - RESIZE_WIDTH;
    element.setPointerCapture(event.pointerId);
    setDrag({
      id: note.id,
      mode: isAtEdge && !event.altKey ? 'resize' : 'move',
      ticks: 0,
      rows: 0,
      isCopy: false,
      startX: event.clientX,
      startY: event.clientY,
      startTime: event.timeStamp,
      hasMoved: false,
    });
  };

  const isInDrag = (id: number) =>
    !!drag && (drag.id === id || (selected.has(id) && selected.has(drag.id)));

  const handlePointerMove = (event: PointerEvent) => {
    if (drag && event.buttons === 0) {
      setDrag(null);
      return;
    }
    if (!drag || disabled) {
      return;
    }
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.hasMoved && Math.hypot(dx, dy) <= DRAG_THRESHOLD) {
      return;
    }
    const ticks = Math.round(dx / pixelsPerTick / gridTicks) * gridTicks;
    if (drag.mode === 'resize') {
      setDrag({ ...drag, hasMoved: true, ticks });
      return;
    }
    const dragged = notes.filter((note) => isInDrag(note.id));
    const noteTicks = dragged.map((note) => note.tick);
    const noteRows = dragged.map(getRow);
    setDrag({
      ...drag,
      hasMoved: true,
      isCopy: event.altKey,
      ticks: clampDelta(
        ticks,
        -Math.floor(Math.min(...noteTicks) / gridTicks) * gridTicks,
        Math.floor((length - 1 - Math.max(...noteTicks)) / gridTicks) * gridTicks,
      ),
      rows: clampDelta(
        Math.round(dy / rowHeight),
        -Math.min(...noteRows),
        rows.length - 1 - Math.max(...noteRows),
      ),
    });
  };

  const handlePointerUp = (event: PointerEvent) => {
    if (!drag) {
      return;
    }
    setDrag(null);
    if (drag.hasMoved) {
      if (drag.ticks !== 0 || drag.rows !== 0) {
        const isCopy = drag.mode === 'move' && event.altKey;
        onDrag(drag.id, { mode: drag.mode, ticks: drag.ticks, rows: drag.rows, isCopy });
      }
      return;
    }
    if (disabled) {
      return;
    }
    const isLongPress = event.timeStamp - drag.startTime > LONG_PRESS_MS;
    if (isSelecting || isLongPress || isAdditiveEvent(event)) {
      toggleSelected(drag.id);
    } else {
      onDelete(drag.id);
    }
  };

  const getNoteStyle = (note: EditorNote, ticks: number, rowOffset: number, extra: number) => ({
    left: Math.max(0, note.tick + ticks) * pixelsPerTick,
    top: (getRow(note) + rowOffset) * rowHeight + 2,
    width: Math.max(6, (note.duration + extra) * pixelsPerTick),
    height: rowHeight - 5,
    opacity: 0.45 + (note.velocity / 127) * 0.55,
  });

  const shownSelection = marquee?.isActive ? getMarqueeIds(marquee) : selected;

  return (
    <div
      ref={scrollRef}
      className="max-h-[calc(100dvh-19rem)] min-h-72 overflow-auto rounded-box border border-base-300 bg-base-100"
    >
      <div className="flex w-max">
        <div
          ref={labelsRef}
          className="sticky left-0 z-20 w-24 shrink-0 border-r border-base-300 bg-base-100 sm:w-40"
        >
          <div className="sticky top-0 z-10 h-6 border-b border-base-300 bg-base-100" />
          {rows.map((row) => (
            <div
              key={row.value}
              className={clsx(
                'flex items-center gap-2 overflow-hidden border-b border-base-300 px-2 text-xs',
                row.isShaded && 'bg-base-200',
              )}
              style={{ height: rowHeight }}
            >
              <span className="shrink-0 font-semibold">{row.label}</span>
              {row.hint && <span className="truncate opacity-70">{row.hint}</span>}
            </div>
          ))}
        </div>
        <div>
          <div
            className="sticky top-0 z-10 h-6 border-b border-base-300 bg-base-100"
            style={{ width }}
          >
            {Array.from({ length: bars }, (_, bar) => (
              <span
                key={bar}
                className="absolute top-1 pl-1 text-xs opacity-70"
                style={{ left: bar * ticksPerBar * pixelsPerTick }}
              >
                {bar + 1}
              </span>
            ))}
          </div>
          <div
            ref={areaRef}
            data-testid="note-area"
            className={clsx('relative', isSelecting && 'touch-none')}
            style={{ width, height: rows.length * rowHeight }}
            onPointerDown={handleAreaDown}
            onPointerMove={handleAreaMove}
            onPointerUp={handleAreaUp}
            onPointerCancel={() => setMarquee(null)}
          >
            <svg
              className="pointer-events-none absolute inset-0 text-base-content"
              width={width}
              height={rows.length * rowHeight}
              aria-hidden="true"
            >
              {rows.map(
                (row, index) =>
                  row.isShaded && (
                    <rect
                      key={row.value}
                      y={index * rowHeight}
                      width={width}
                      height={rowHeight}
                      fill="currentColor"
                      opacity={0.04}
                    />
                  ),
              )}
              <path
                d={rows.map((_, index) => `M0 ${(index + 1) * rowHeight - 0.5}H${width}`).join('')}
                stroke="currentColor"
                opacity={0.1}
              />
              <path
                d={Array.from(
                  { length: Math.ceil(length / gridTicks) },
                  (_, i) => `M${i * gridTicks * pixelsPerTick + 0.5} 0V${rows.length * rowHeight}`,
                ).join('')}
                stroke="currentColor"
                opacity={0.08}
              />
              <path
                d={Array.from(
                  { length: Math.ceil(length / 96) },
                  (_, i) => `M${i * 96 * pixelsPerTick + 0.5} 0V${rows.length * rowHeight}`,
                ).join('')}
                stroke="currentColor"
                opacity={0.15}
              />
              <path
                d={Array.from(
                  { length: bars },
                  (_, i) =>
                    `M${i * ticksPerBar * pixelsPerTick + 0.5} 0V${rows.length * rowHeight}`,
                ).join('')}
                stroke="currentColor"
                opacity={0.4}
              />
            </svg>
            <PlaybackLine
              getLeft={(position, ticks) => {
                const tick = getPlayTick(position, ticks);
                return tick === null ? null : `${tick * pixelsPerTick}px`;
              }}
            />
            {notes.map((note) => {
              const isSelected = shownSelection.has(note.id);
              const isDragged = !!drag?.hasMoved && !drag.isCopy && isInDrag(note.id);
              const isResize = isDragged && drag.mode === 'resize';
              const isMove = isDragged && !isResize;
              const rowOffset = isMove ? drag.rows : 0;
              const row = getRow(note) + rowOffset;
              if (row < 0 || row >= rows.length) {
                return null;
              }
              return (
                <button
                  type="button"
                  key={note.id}
                  data-note={note.id}
                  aria-label={`Note at ${note.tick}`}
                  aria-pressed={isSelected}
                  className={clsx(
                    'absolute touch-none rounded-[3px] border',
                    color,
                    isSelected
                      ? 'z-1 border-base-content ring-2 ring-base-content'
                      : 'border-base-100',
                    disabled ? 'cursor-default' : 'cursor-grab',
                  )}
                  style={getNoteStyle(
                    note,
                    isMove ? drag.ticks : 0,
                    rowOffset,
                    isResize ? drag.ticks : 0,
                  )}
                  onPointerDown={(event) => handlePointerDown(event, note)}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={() => setDrag(null)}
                >
                  {!disabled && note.duration * pixelsPerTick > RESIZE_WIDTH * 2 && (
                    <span className="absolute inset-y-0 right-0 w-2.5 cursor-ew-resize" />
                  )}
                </button>
              );
            })}
            {drag?.hasMoved &&
              drag.isCopy &&
              notes
                .filter((note) => isInDrag(note.id))
                .map((note) => (
                  <span
                    key={note.id}
                    data-copy={note.id}
                    className={clsx(
                      'pointer-events-none absolute z-2 rounded-[3px] border border-base-content',
                      color,
                    )}
                    style={getNoteStyle(note, drag.ticks, drag.rows, 0)}
                  />
                ))}
            {marquee?.isActive && (
              <span
                data-testid="marquee"
                className="pointer-events-none absolute z-3 border border-primary bg-primary/15"
                style={{
                  left: Math.min(marquee.startX, marquee.x),
                  top: Math.min(marquee.startY, marquee.y),
                  width: Math.abs(marquee.x - marquee.startX),
                  height: Math.abs(marquee.y - marquee.startY),
                }}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default NoteGrid;
