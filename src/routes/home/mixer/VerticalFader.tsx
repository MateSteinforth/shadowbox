import clsx from 'clsx';
import useDragValue from '~/hooks/useDragValue';

const TRAVEL = 176;
const MARKS = [0, 25, 50, 75, 100];

function VerticalFader({
  label,
  value,
  isDefault,
  disabled,
  fillClassName,
  onChange,
  onReset,
}: {
  label: string;
  value: number;
  isDefault: boolean;
  disabled: boolean;
  fillClassName: string;
  onChange: (value: number) => void;
  onReset: () => void;
}) {
  const { shown, isDragging, handlers } = useDragValue({
    value,
    min: 0,
    max: 100,
    travel: TRAVEL,
    disabled,
    onChange,
    onReset,
  });
  const text = isDefault && !isDragging ? 'Default' : `${shown}%`;

  return (
    <div className="flex flex-col items-center gap-3 text-xs">
      <div
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={label}
        aria-orientation="vertical"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={shown}
        aria-valuetext={text}
        aria-disabled={disabled}
        title="Drag up or down. Double-click to reset."
        className={clsx(
          'relative my-2 w-16 touch-none select-none rounded-field',
          disabled ? 'opacity-50' : 'cursor-ns-resize',
        )}
        style={{ height: TRAVEL }}
        {...handlers}
      >
        {MARKS.map((mark) => (
          <span
            key={mark}
            className="absolute inset-x-1 h-px bg-base-300"
            style={{ bottom: `${mark}%` }}
          />
        ))}
        <span className="absolute inset-y-0 left-1/2 w-2 -translate-x-1/2 overflow-hidden rounded-full bg-base-300">
          <span
            className={clsx('absolute inset-x-0 bottom-0', fillClassName)}
            style={{ height: `${shown}%` }}
          />
        </span>
        <span
          className="absolute left-1/2 flex h-5 w-10 -translate-x-1/2 translate-y-1/2 items-center rounded-sm border border-base-content/40 bg-base-100 px-1"
          style={{ bottom: `${shown}%` }}
        >
          <span className="h-0.5 w-full bg-base-content" />
        </span>
      </div>
      <span className={clsx('text-sm font-medium tabular-nums', isDefault && 'opacity-60')}>
        {text}
      </span>
    </div>
  );
}

export default VerticalFader;
