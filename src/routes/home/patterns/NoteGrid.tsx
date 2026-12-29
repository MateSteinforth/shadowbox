import clsx from 'clsx';
import { useEffect, useRef, useState } from 'preact/hooks';
import { EditorNote } from '~/lib/editor/patterns';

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
};

type ActiveDrag = NoteDrag & {
  id: number;
  startX: number;
  startY: number;
  hasMoved: boolean;
};

const DRAG_THRESHOLD = 5;
const RESIZE_WIDTH = 10;
const MIN_PIXELS_PER_TICK = 0.65;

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
  onAdd: (rowValue: number, tick: number) => void;
  onSelect: (id: number | null, isAdditive: boolean) => void;
  onDrag: (id: number, drag: NoteDrag) => void;
  onDelete: (id: number) => void;
}) {
  const [drag, setDrag] = useState<ActiveDrag | null>(null);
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

  const handleAreaClick = (event: MouseEvent) => {
    const box = areaRef.current?.getBoundingClientRect();
    if (!box || event.target !== areaRef.current) {
      return;
    }
    if (selected.size > 0) {
      onSelect(null, false);
      return;
    }
    const tick = Math.floor((event.clientX - box.left) / pixelsPerTick / gridTicks) * gridTicks;
    const row = rows[Math.floor((event.clientY - box.top) / rowHeight)];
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
    element.setPointerCapture(event.pointerId);
    setDrag({
      id: note.id,
      mode:
        box.width > RESIZE_WIDTH * 2 && event.clientX > box.right - RESIZE_WIDTH
          ? 'resize'
          : 'move',
      ticks: 0,
      rows: 0,
      startX: event.clientX,
      startY: event.clientY,
      hasMoved: false,
    });
  };

  const handlePointerMove = (event: PointerEvent) => {
    if (!drag || disabled) {
      return;
    }
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    const hasMoved = drag.hasMoved || Math.hypot(dx, dy) > DRAG_THRESHOLD;
    setDrag({
      ...drag,
      hasMoved,
      ticks: hasMoved ? Math.round(dx / pixelsPerTick / gridTicks) * gridTicks : 0,
      rows: hasMoved && drag.mode === 'move' ? Math.round(dy / rowHeight) : 0,
    });
  };

  const handlePointerUp = (event: PointerEvent) => {
    if (!drag) {
      return;
    }
    if (!drag.hasMoved) {
      onSelect(drag.id, event.shiftKey || event.metaKey || event.ctrlKey);
    } else if (drag.ticks !== 0 || drag.rows !== 0) {
      onDrag(drag.id, { mode: drag.mode, ticks: drag.ticks, rows: drag.rows });
    }
    setDrag(null);
  };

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
          {/* biome-ignore lint/a11y/noStaticElementInteractions: canvas-like editing surface */}
          <div
            ref={areaRef}
            data-testid="note-area"
            className="relative"
            style={{ width, height: rows.length * rowHeight }}
            onClick={handleAreaClick}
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
            {notes.map((note) => {
              const isSelected = selected.has(note.id);
              const isDragged =
                !!drag?.hasMoved && (drag.id === note.id || (isSelected && selected.has(drag.id)));
              const ticks = isDragged ? drag.ticks : 0;
              const isResize = isDragged && drag.mode === 'resize';
              const row = getRow(note) + (isDragged ? drag.rows : 0);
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
                  style={{
                    left: Math.max(0, note.tick + (isResize ? 0 : ticks)) * pixelsPerTick,
                    top: row * rowHeight + 2,
                    width: Math.max(6, (note.duration + (isResize ? ticks : 0)) * pixelsPerTick),
                    height: rowHeight - 5,
                    opacity: 0.45 + (note.velocity / 127) * 0.55,
                  }}
                  onPointerDown={(event) => handlePointerDown(event, note)}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={() => setDrag(null)}
                  onDblClick={() => onDelete(note.id)}
                />
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export default NoteGrid;
