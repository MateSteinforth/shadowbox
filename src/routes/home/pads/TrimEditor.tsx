import clsx from 'clsx';
import { useEffect, useRef, useState } from 'preact/hooks';
import Icon from '~/components/Icon';
import usePlayhead, { PlayheadRequest } from '~/hooks/usePlayhead';
import useSamplePlayer from '~/hooks/useSamplePlayer';
import { MIN_CHOP_FRAMES } from '~/lib/editor/chop';
import { Waveform } from '~/lib/editor/samples';

const ZOOM_LEVELS = [1, 2, 4, 8, 16, 32, 64];
const HEIGHT = 160;
const MIN_FRAMES = 64;

type Handle = 'start' | 'end';

type Range = {
  start: number;
  end: number;
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function TrimEditor({
  waveform,
  sampleRate,
  start,
  end,
  disabled,
  playRequest = 0,
  playhead = null,
  gain = 1,
  markers = [],
  playRange = null,
  render,
  onChange,
  onMarkersChange,
  onPlayed,
}: {
  waveform: Waveform;
  sampleRate: number;
  start: number;
  end: number;
  disabled: boolean;
  playRequest?: number;
  playhead?: PlayheadRequest | null;
  gain?: number;
  markers?: number[];
  playRange?: (Range & { count: number }) | null;
  render?: (range: Range) => Float32Array<ArrayBuffer>[];
  onChange: (range: Range) => void;
  onMarkersChange?: (markers: number[]) => void;
  onPlayed?: (range: Range) => void;
}) {
  const [markerDraft, setMarkerDraft] = useState<number[] | null>(null);
  const [zoom, setZoom] = useState(0);
  const [draft, setDraft] = useState<Range | null>(null);
  const [activeHandle, setActiveHandle] = useState<Handle>('start');
  const [width, setWidth] = useState(0);
  const [scrollLeft, setScrollLeft] = useState(0);
  const dragRef = useRef<{ handle: Handle; range: Range } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const samples = waveform.peaks;
  const { position, isPlaying, play, stop } = useSamplePlayer();
  const devicePosition = usePlayhead(playhead, sampleRate);
  const playedRef = useRef({ start: 0, speed: 1 });
  const range = draft ?? { start, end };
  const shownMarkers = markerDraft ?? markers;
  const frames = samples.length;
  const minFrames = Math.min(MIN_FRAMES, frames);
  const contentWidth = Math.max(1, width * ZOOM_LEVELS[zoom]);
  const framesPerPixel = frames / contentWidth;

  const listen = ({ start: from, end: to }: Range) => {
    if (!render) {
      playedRef.current = { start: 0, speed: 1 };
      play(waveform, sampleRate, from, to);
      return;
    }
    const channels = render({ start: from, end: to });
    const length = channels[0].length;
    playedRef.current = { start: from, speed: (to - from) / length };
    play({ peaks: channels[0], channels }, sampleRate, 0, length);
  };

  useEffect(() => {
    if (playRequest > 0) {
      listen({ start, end });
    }
  }, [playRequest]);

  useEffect(() => {
    if (playRange) {
      listen(playRange);
    }
  }, [playRange]);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) {
      return;
    }
    const observer = new ResizeObserver(() => setWidth(element.clientWidth));
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = scrollRef.current;
    if (element && width > 0) {
      element.scrollLeft = range[activeHandle] / framesPerPixel - width / 2;
      setScrollLeft(element.scrollLeft);
    }
  }, [zoom, width]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context || width === 0) {
      return;
    }

    const ratio = window.devicePixelRatio || 1;
    canvas.width = width * ratio;
    canvas.height = HEIGHT * ratio;
    context.scale(ratio, ratio);
    context.fillStyle = getComputedStyle(canvas).color;

    for (let x = 0; x < width; x++) {
      const from = Math.floor((scrollLeft + x) * framesPerPixel);
      const to = Math.min(
        frames,
        Math.max(from + 1, Math.floor((scrollLeft + x + 1) * framesPerPixel)),
      );
      const step = Math.max(1, Math.floor((to - from) / 200));
      let low = 0;
      let high = 0;
      for (let i = from; i < to; i += step) {
        low = Math.min(low, samples[i]);
        high = Math.max(high, samples[i]);
      }
      low = Math.max(-1, low * gain);
      high = Math.min(1, high * gain);
      const top = (HEIGHT / 2) * (1 - high);
      context.fillRect(x, top, 1, Math.max(1, ((high - low) * HEIGHT) / 2));
    }
  }, [samples, width, scrollLeft, framesPerPixel, gain]);

  const moveHandle = (handle: Handle, frame: number): Range =>
    handle === 'start'
      ? { start: Math.round(clamp(frame, 0, range.end - minFrames)), end: range.end }
      : { start: range.start, end: Math.round(clamp(frame, range.start + minFrames, frames)) };

  const getFrame = (event: MouseEvent) => {
    const element = scrollRef.current;
    const left = element?.getBoundingClientRect().left ?? 0;
    return (event.clientX - left + (element?.scrollLeft ?? 0)) * framesPerPixel;
  };

  const commit = (next: Range) => {
    setDraft(null);
    stop();
    if (next.start !== start || next.end !== end) {
      onChange(next);
    }
  };

  const finishDrag = () => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (drag) {
      commit(drag.range);
    }
  };

  const renderHandle = (handle: Handle) => (
    <div
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={handle === 'start' ? 'Trim start' : 'Trim end'}
      aria-valuemin={0}
      aria-valuemax={frames}
      aria-valuenow={range[handle]}
      aria-disabled={disabled}
      className={clsx(
        'absolute inset-y-0 z-1 w-8 touch-none outline-offset-[-2px]',
        handle === 'start' ? '' : '-translate-x-full',
        disabled ? 'pointer-events-none' : 'cursor-ew-resize',
      )}
      style={{ left: range[handle] / framesPerPixel }}
      onPointerDown={(event) => {
        if (event.button !== 0) {
          return;
        }
        event.preventDefault();
        event.currentTarget.focus();
        event.currentTarget.setPointerCapture(event.pointerId);
        dragRef.current = { handle, range };
        setActiveHandle(handle);
        setDraft(range);
      }}
      onPointerMove={(event) => {
        if (dragRef.current?.handle !== handle) {
          return;
        }
        if (event.buttons === 0) {
          finishDrag();
          return;
        }
        const next = moveHandle(handle, getFrame(event));
        dragRef.current = { handle, range: next };
        setDraft(next);
      }}
      onPointerUp={finishDrag}
      onLostPointerCapture={finishDrag}
      onPointerCancel={() => {
        dragRef.current = null;
        setDraft(null);
      }}
      onKeyDown={(event) => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
          return;
        }
        event.preventDefault();
        const step = Math.max(1, Math.round(framesPerPixel)) * (event.shiftKey ? 10 : 1);
        setActiveHandle(handle);
        commit(moveHandle(handle, range[handle] + (event.key === 'ArrowLeft' ? -step : step)));
      }}
    >
      <span
        className={clsx(
          'absolute inset-y-0 w-0.5 bg-primary',
          handle === 'start' ? 'left-0' : 'right-0',
        )}
      />
      <span
        className={clsx(
          'absolute top-1/2 flex h-10 w-4 -translate-y-1/2 items-center justify-center bg-primary text-primary-content',
          handle === 'start' ? 'left-0 rounded-r-field' : 'right-0 rounded-l-field',
        )}
      >
        <span className="h-4 w-0.5 bg-current" />
      </span>
    </div>
  );

  const getMarkerLimits = (index: number) => ({
    min: (markers[index - 1] ?? range.start) + (index > 0 ? MIN_CHOP_FRAMES : 0),
    max: (markers[index + 1] ?? range.end) - MIN_CHOP_FRAMES,
  });

  const moveMarker = (index: number, frame: number) => {
    const { min, max } = getMarkerLimits(index);
    return markers.with(index, Math.round(clamp(frame, min, Math.max(min, max))));
  };

  const finishMarkers = () => {
    if (markerDraft) {
      onMarkersChange?.(markerDraft);
    }
    setMarkerDraft(null);
  };

  const removeMarker = (index: number) => {
    if (index > 0) {
      setMarkerDraft(null);
      onMarkersChange?.(markers.filter((_, other) => other !== index));
    }
  };

  const renderMarker = (marker: number, index: number) => (
    <div
      key={index}
      role="slider"
      tabIndex={disabled || index === 0 ? -1 : 0}
      aria-label={`Cut ${index + 1}`}
      aria-valuemin={0}
      aria-valuemax={frames}
      aria-valuenow={marker}
      aria-disabled={disabled || index === 0}
      className={clsx(
        'absolute top-0 z-1 flex h-full w-6 touch-none flex-col items-start',
        index === 0 || disabled ? 'pointer-events-none' : 'cursor-ew-resize',
      )}
      style={{ left: marker / framesPerPixel }}
      onPointerDown={(event) => {
        if (event.button !== 0) {
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        event.currentTarget.focus();
        event.currentTarget.setPointerCapture(event.pointerId);
        setMarkerDraft(markers);
      }}
      onPointerMove={(event) => {
        if (markerDraft && event.buttons !== 0) {
          setMarkerDraft(moveMarker(index, getFrame(event)));
        }
      }}
      onPointerUp={finishMarkers}
      onLostPointerCapture={finishMarkers}
      onPointerCancel={() => setMarkerDraft(null)}
      onDblClick={(event) => {
        event.stopPropagation();
        removeMarker(index);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Delete' || event.key === 'Backspace') {
          event.preventDefault();
          removeMarker(index);
          return;
        }
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
          return;
        }
        event.preventDefault();
        const step = Math.max(1, Math.round(framesPerPixel)) * (event.shiftKey ? 10 : 1);
        onMarkersChange?.(moveMarker(index, marker + (event.key === 'ArrowLeft' ? -step : step)));
      }}
    >
      <span className="absolute inset-y-0 left-0 w-0.5 bg-secondary" />
      <span className="z-1 min-w-5 bg-secondary px-1 text-center text-xs text-secondary-content">
        {index + 1}
      </span>
    </div>
  );

  const playAt = (frame: number) => {
    const index = markers.findLastIndex((marker) => marker <= frame);
    if (index < 0 || frame > range.end) {
      return;
    }
    const played = { start: markers[index], end: markers[index + 1] ?? range.end };
    listen(played);
    onPlayed?.(played);
  };

  const renderTime = (handle: Handle, label: string) => (
    <label className="flex items-center gap-2">
      {label}
      <input
        type="number"
        className="input input-sm w-24 tabular-nums"
        min={0}
        max={(frames / sampleRate).toFixed(3)}
        step={0.001}
        disabled={disabled}
        value={(range[handle] / sampleRate).toFixed(3)}
        onChange={(event) => {
          const seconds = Number(event.currentTarget.value);
          if (Number.isFinite(seconds) && event.currentTarget.value !== '') {
            setActiveHandle(handle);
            commit(moveHandle(handle, seconds * sampleRate));
          }
        }}
      />
      s
    </label>
  );

  return (
    <div className="flex flex-col gap-2">
      <div
        ref={scrollRef}
        className="overflow-x-auto overflow-y-hidden rounded-field border border-base-300 bg-base-200"
        onScroll={(event) => setScrollLeft(event.currentTarget.scrollLeft)}
      >
        {/* biome-ignore lint/a11y/noStaticElementInteractions: the cuts inside have their own keyboard controls */}
        <div
          className="relative"
          style={{ width: contentWidth, height: HEIGHT }}
          onClick={(event) => {
            if (onMarkersChange && !(event.target as Element).closest('[role=slider]')) {
              playAt(getFrame(event));
            }
          }}
          onDblClick={(event) => {
            if (onMarkersChange && !disabled) {
              onMarkersChange([...markers, Math.round(getFrame(event))]);
            }
          }}
        >
          <canvas
            ref={canvasRef}
            className="sticky left-0 block text-base-content"
            style={{ width, height: HEIGHT }}
          />
          <div
            className="pointer-events-none absolute inset-y-0 left-0 bg-base-200/75"
            style={{ width: range.start / framesPerPixel }}
          />
          <div
            className="pointer-events-none absolute inset-y-0 right-0 bg-base-200/75"
            style={{ width: Math.max(0, frames - range.end) / framesPerPixel }}
          />
          {onMarkersChange && shownMarkers.map(renderMarker)}
          {(onMarkersChange ? [] : markers).map((marker, index) => (
            <div
              key={marker}
              className="pointer-events-none absolute inset-y-0 border-l border-dashed border-secondary"
              style={{ left: marker / framesPerPixel }}
            >
              <span className="bg-secondary px-1 text-xs text-secondary-content">{index + 1}</span>
            </div>
          ))}
          {position === null && devicePosition !== null && (
            <div
              data-testid="device-playhead"
              className="pointer-events-none absolute inset-y-0 w-0.5 bg-accent"
              style={{ left: devicePosition / framesPerPixel }}
            />
          )}
          {position !== null && (
            <div
              className="pointer-events-none absolute inset-y-0 w-0.5 bg-accent"
              style={{
                left:
                  (playedRef.current.start + position * playedRef.current.speed) / framesPerPixel,
              }}
            />
          )}
          {renderHandle('start')}
          {renderHandle('end')}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <button
          type="button"
          className="btn btn-sm w-24"
          onClick={() => (isPlaying ? stop() : listen(range))}
        >
          <Icon name={isPlaying ? 'stop' : 'play'} className="size-4" />
          {isPlaying ? 'Stop' : 'Listen'}
        </button>
        {renderTime('start', 'Start')}
        {renderTime('end', 'End')}
        <span className="opacity-70 tabular-nums">
          {((range.end - range.start) / sampleRate).toFixed(3)} s long
        </span>
        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            className="btn btn-sm"
            disabled={disabled || (start === 0 && end === frames)}
            onClick={() => commit({ start: 0, end: frames })}
          >
            Reset
          </button>
          <div className="join">
            <button
              type="button"
              className="btn btn-sm btn-square join-item"
              aria-label="Zoom out"
              disabled={zoom === 0}
              onClick={() => setZoom(zoom - 1)}
            >
              <Icon name="minus" className="size-4" />
            </button>
            <span className="join-item flex items-center border-y border-base-300 bg-base-100 px-2">
              Zoom
            </span>
            <button
              type="button"
              className="btn btn-sm btn-square join-item"
              aria-label="Zoom in"
              disabled={zoom === ZOOM_LEVELS.length - 1}
              onClick={() => setZoom(zoom + 1)}
            >
              <Icon name="plus" className="size-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default TrimEditor;
