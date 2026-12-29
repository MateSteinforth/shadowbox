import { EFFECTS } from '~/lib/constants';
import {
  EFFECT_CONTROLS,
  getEffects,
  setCompressor,
  setEffectControl,
  setEffectType,
} from '~/lib/editor/projectSettings';
import SettingSlider from '../pads/SettingSlider';

function EffectSection({
  effects,
  disabled,
  onChange,
}: {
  effects: Uint8Array;
  disabled: boolean;
  onChange: (change: (effects: Uint8Array) => Uint8Array) => void;
}) {
  const { type, x, y, drive, speed } = getEffects(effects);
  const [labelX, labelY] = EFFECT_CONTROLS[type] ?? EFFECT_CONTROLS[0];
  const slider = (
    label: string,
    value: number,
    change: (current: Uint8Array, next: number) => Uint8Array,
  ) => (
    <SettingSlider
      label={label}
      value={Math.round(value * 100)}
      min={0}
      max={100}
      isMixed={false}
      disabled={disabled}
      format={(percent) => `${percent}%`}
      onChange={(percent) => onChange((current) => change(current, percent / 100))}
    />
  );

  return (
    <>
      <section className="card flex flex-col gap-3 border border-base-300 bg-base-100 p-3 md:p-4">
        <div className="flex items-center gap-2">
          <h2 className="mr-auto font-semibold">Master effect</h2>
          <select
            className="select select-sm w-36"
            aria-label="Master effect"
            disabled={disabled}
            value={String(type)}
            onChange={(event) => {
              const next = Number(event.currentTarget.value);
              onChange((current) => setEffectType(current, next));
            }}
          >
            {Object.entries(EFFECTS).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </div>
        {type > 0 && (
          <>
            {slider(labelX, x, (current, next) => setEffectControl(current, 'x', next))}
            {slider(labelY, y, (current, next) => setEffectControl(current, 'y', next))}
          </>
        )}
        <p className="text-sm opacity-70">You only hear it on groups with Effect turned up.</p>
      </section>
      <section className="card flex flex-col gap-3 border border-base-300 bg-base-100 p-3 md:p-4">
        <h2 className="font-semibold">Output compressor</h2>
        {slider('Drive', drive, (current, next) => setCompressor(current, 'drive', next))}
        {slider('Speed', speed, (current, next) => setCompressor(current, 'speed', next))}
      </section>
    </>
  );
}

export default EffectSection;
