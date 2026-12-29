import { clampBpm, MAX_BPM, MIN_BPM } from '~/lib/editor/projectSettings';

function TempoField({
  value,
  disabled,
  onChange,
}: {
  value: number;
  disabled: boolean;
  onChange: (bpm: number) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input
        key={value}
        type="number"
        aria-label="Tempo"
        className="input input-sm w-20 tabular-nums"
        min={MIN_BPM}
        max={MAX_BPM}
        step="any"
        disabled={disabled}
        defaultValue={value}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.currentTarget.blur();
          }
        }}
        onBlur={(event) => {
          const next = Number(event.currentTarget.value);
          const bpm = next > 0 ? clampBpm(next) : value;
          event.currentTarget.value = String(bpm);
          if (bpm !== value) {
            onChange(bpm);
          }
        }}
      />
      BPM
    </label>
  );
}

export default TempoField;
