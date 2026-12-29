import { JSX } from 'preact';
import { useRef, useState } from 'preact/hooks';

const FINE_FACTOR = 0.2;
const PAGE_STEP = 10;

function useDragValue({
  value,
  min,
  max,
  travel,
  disabled,
  onChange,
  onReset,
  onDraft,
}: {
  value: number;
  min: number;
  max: number;
  travel: number;
  disabled: boolean;
  onChange: (value: number) => void;
  onReset?: () => void;
  onDraft?: (value: number) => void;
}) {
  const [draft, setDraft] = useState<number | null>(null);
  const dragRef = useRef<{ y: number; exact: number } | null>(null);
  const clamp = (next: number) => Math.min(max, Math.max(min, next));

  const finish = (shouldCommit: boolean) => {
    const drag = dragRef.current;
    dragRef.current = null;
    setDraft(null);
    if (drag && shouldCommit && Math.round(drag.exact) !== value) {
      onChange(Math.round(drag.exact));
    }
  };

  const steps: Record<string, number> = {
    ArrowUp: 1,
    ArrowRight: 1,
    ArrowDown: -1,
    ArrowLeft: -1,
    PageUp: PAGE_STEP,
    PageDown: -PAGE_STEP,
    Home: min - max,
    End: max - min,
  };

  const handlers = {
    onPointerDown: (event: JSX.TargetedPointerEvent<HTMLElement>) => {
      if (disabled || event.button !== 0) {
        return;
      }
      event.currentTarget.setPointerCapture(event.pointerId);
      dragRef.current = { y: event.clientY, exact: value };
    },
    onPointerMove: (event: JSX.TargetedPointerEvent<HTMLElement>) => {
      const drag = dragRef.current;
      if (!drag) {
        return;
      }
      if (event.buttons === 0) {
        finish(true);
        return;
      }
      const speed = event.shiftKey ? FINE_FACTOR : 1;
      const change = ((drag.y - event.clientY) / travel) * (max - min) * speed;
      dragRef.current = { y: event.clientY, exact: clamp(drag.exact + change) };
      const next = Math.round(dragRef.current.exact);
      setDraft(next);
      if (next !== draft) {
        onDraft?.(next);
      }
    },
    onPointerUp: () => finish(true),
    onPointerCancel: () => finish(false),
    onDblClick: () => {
      if (!disabled) {
        onReset?.();
      }
    },
    onKeyDown: (event: JSX.TargetedKeyboardEvent<HTMLElement>) => {
      if (disabled) {
        return;
      }
      if ((event.key === 'Delete' || event.key === 'Backspace') && onReset) {
        event.preventDefault();
        onReset();
        return;
      }
      const step = steps[event.key];
      if (step === undefined) {
        return;
      }
      event.preventDefault();
      const next = clamp(value + step);
      if (next !== value) {
        onDraft?.(next);
        onChange(next);
      }
    },
  };

  return { shown: draft ?? value, isDragging: draft !== null, handlers };
}

export default useDragValue;
