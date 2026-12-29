import clsx from 'clsx';
import useDragValue from '~/hooks/useDragValue';

const TRAVEL = 160;
const CENTER = 22;
const RADIUS = 17;
const START_ANGLE = -135;
const SWEEP = 270;

function getPoint(angle: number, radius: number) {
  const radians = ((angle - 90) * Math.PI) / 180;
  return [CENTER + radius * Math.cos(radians), CENTER + radius * Math.sin(radians)];
}

function getArc(from: number, to: number) {
  const [start, end] = from < to ? [from, to] : [to, from];
  const [x1, y1] = getPoint(start, RADIUS);
  const [x2, y2] = getPoint(end, RADIUS);
  return `M${x1} ${y1}A${RADIUS} ${RADIUS} 0 ${end - start > 180 ? 1 : 0} 1 ${x2} ${y2}`;
}

function Knob({
  label,
  ariaLabel = label,
  value,
  isBipolar = false,
  isDefault = false,
  disabled,
  format,
  onChange,
  onReset,
  onDraft,
}: {
  label: string;
  ariaLabel?: string;
  value: number;
  isBipolar?: boolean;
  isDefault?: boolean;
  disabled: boolean;
  format: (value: number) => string;
  onChange: (value: number) => void;
  onReset?: () => void;
  onDraft?: (value: number) => void;
}) {
  const { shown, isDragging, handlers } = useDragValue({
    value,
    min: 0,
    max: 100,
    travel: TRAVEL,
    disabled,
    onChange,
    onReset,
    onDraft,
  });
  const angle = START_ANGLE + (shown / 100) * SWEEP;
  const origin = isBipolar ? 0 : START_ANGLE;
  const [x1, y1] = getPoint(angle, 6);
  const [x2, y2] = getPoint(angle, 13);
  const text = isDefault && !isDragging ? 'Default' : format(shown);

  return (
    <div className="flex min-w-0 flex-col items-center text-xs">
      <span className="whitespace-nowrap tracking-tight opacity-70">{label}</span>
      <div
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={shown}
        aria-valuetext={text}
        aria-disabled={disabled}
        title={onReset ? 'Drag up or down. Double-click to reset.' : 'Drag up or down.'}
        className={clsx(
          'touch-none select-none rounded-full',
          disabled ? 'opacity-50' : 'cursor-ns-resize',
        )}
        {...handlers}
      >
        <svg viewBox="0 0 44 40" className="h-10 w-11" fill="none" aria-hidden="true">
          <path
            d={getArc(START_ANGLE, START_ANGLE + SWEEP)}
            className="stroke-base-300"
            strokeWidth={3.5}
          />
          {Math.abs(angle - origin) > 1 && (
            <path
              d={getArc(origin, angle)}
              className={isDefault && !isDragging ? 'stroke-base-content/40' : 'stroke-primary'}
              strokeWidth={3.5}
            />
          )}
          <path
            d={`M${x1} ${y1}L${x2} ${y2}`}
            className="stroke-base-content"
            strokeWidth={2.5}
            strokeLinecap="round"
          />
        </svg>
      </div>
      <span className={clsx('whitespace-nowrap tabular-nums', isDefault && 'opacity-60')}>
        {text}
      </span>
    </div>
  );
}

export default Knob;
