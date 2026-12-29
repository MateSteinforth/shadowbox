import { useState } from 'preact/hooks';

function SettingSlider({
  label,
  value,
  min,
  max,
  isMixed,
  mixedLabel = 'Mixed',
  disabled,
  format = String,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  isMixed: boolean;
  mixedLabel?: string;
  disabled: boolean;
  format?: (value: number) => string;
  onChange: (value: number) => void;
}) {
  const [draft, setDraft] = useState<number | null>(null);

  return (
    <label className="flex items-center gap-3 text-sm">
      <span className="w-16 shrink-0">{label}</span>
      <input
        type="range"
        className="range range-sm range-primary min-w-0 flex-1"
        aria-label={label}
        min={min}
        max={max}
        value={draft ?? value}
        disabled={disabled}
        onInput={(event) => setDraft(Number(event.currentTarget.value))}
        onChangeCapture={(event) => {
          const next = Number(event.currentTarget.value);
          setDraft(null);
          onChange(next);
        }}
      />
      <span className="w-14 shrink-0 text-right tabular-nums">
        {isMixed && draft === null ? mixedLabel : format(draft ?? value)}
      </span>
    </label>
  );
}

export default SettingSlider;
