import { useRef, useState } from 'preact/hooks';
import { CONTROLS, sendControl } from '~/lib/midi/live';

const MIN_VALUE = 1;
const MAX_VALUE = 127;
const KEY_STEP = 4;

type Position = {
  x: number;
  y: number;
};

function clamp(value: number) {
  return Math.min(MAX_VALUE, Math.max(MIN_VALUE, Math.round(value)));
}

function EffectPad({ disabled }: { disabled: boolean }) {
  const [position, setPosition] = useState<Position>({ x: 64, y: 64 });
  const sentRef = useRef<Position | null>(null);

  const move = (next: Position) => {
    const sent = sentRef.current;
    if (sent?.x !== next.x) {
      sendControl(CONTROLS.EFFECT_X, next.x);
    }
    if (sent?.y !== next.y) {
      sendControl(CONTROLS.EFFECT_Y, next.y);
    }
    sentRef.current = next;
    setPosition(next);
  };

  const moveTo = (event: PointerEvent, element: HTMLElement) => {
    const rect = element.getBoundingClientRect();
    move({
      x: clamp(((event.clientX - rect.left) / rect.width) * MAX_VALUE),
      y: clamp((1 - (event.clientY - rect.top) / rect.height) * MAX_VALUE),
    });
  };

  return (
    <button
      type="button"
      aria-label={`Effect X ${position.x}, Y ${position.y}. Use the arrow keys to change.`}
      disabled={disabled}
      className="relative h-40 w-full cursor-crosshair touch-none overflow-hidden rounded-field border border-base-300 bg-base-200 disabled:opacity-50"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        moveTo(event, event.currentTarget);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          moveTo(event, event.currentTarget);
        }
      }}
      onKeyDown={(event) => {
        const steps: Record<string, [number, number]> = {
          ArrowLeft: [-KEY_STEP, 0],
          ArrowRight: [KEY_STEP, 0],
          ArrowUp: [0, KEY_STEP],
          ArrowDown: [0, -KEY_STEP],
        };
        const step = steps[event.key];
        if (step) {
          event.preventDefault();
          move({ x: clamp(position.x + step[0]), y: clamp(position.y + step[1]) });
        }
      }}
    >
      <span className="absolute bottom-1 right-2 text-xs opacity-70">X {position.x}</span>
      <span className="absolute left-2 top-1 text-xs opacity-70">Y {position.y}</span>
      <span
        className="absolute size-5 -translate-x-1/2 translate-y-1/2 rounded-full bg-primary"
        style={{
          left: `${(position.x / MAX_VALUE) * 100}%`,
          bottom: `${(position.y / MAX_VALUE) * 100}%`,
        }}
      />
    </button>
  );
}

export default EffectPad;
