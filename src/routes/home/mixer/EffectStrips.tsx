import useActiveProject from '~/hooks/useActiveProject';
import useEditor from '~/hooks/useEditor';
import { EFFECTS } from '~/lib/constants';
import {
  EFFECT_CONTROLS,
  getEffects,
  setCompressor,
  setEffectControl,
  setEffectType,
} from '~/lib/editor/projectSettings';
import { CONTROLS, sendControl } from '~/lib/midi/live';
import Knob from './Knob';
import Strip from './Strip';

const MAX_CONTROL = 127;
const HEADER = 'bg-base-300';

function formatPercent(value: number) {
  return `${value}%`;
}

function EffectStrips({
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

  const { session } = useEditor();
  const { canPlayOnDevice } = useActiveProject();
  const deviceEffects = session?.base.doc.effects;
  const isLive = canPlayOnDevice && !!deviceEffects && getEffects(deviceEffects).type === type;

  const playLive = (control: number, value: number) => {
    if (isLive) {
      sendControl(control, Math.max(1, Math.round((value / 100) * MAX_CONTROL)));
    }
  };

  return (
    <>
      <Strip title="Effect" label="Master effect" headerClassName={HEADER}>
        <select
          className="select select-sm w-full"
          aria-label="Effect type"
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
        {type > 0 && (
          <>
            <Knob
              label={labelX}
              ariaLabel={`Effect ${labelX}`}
              value={Math.round(x * 100)}
              disabled={disabled}
              format={formatPercent}
              onDraft={(value) => playLive(CONTROLS.EFFECT_X, value)}
              onChange={(value) =>
                onChange((current) => setEffectControl(current, 'x', value / 100))
              }
            />
            <Knob
              label={labelY}
              ariaLabel={`Effect ${labelY}`}
              value={Math.round(y * 100)}
              disabled={disabled}
              format={formatPercent}
              onDraft={(value) => playLive(CONTROLS.EFFECT_Y, value)}
              onChange={(value) =>
                onChange((current) => setEffectControl(current, 'y', value / 100))
              }
            />
          </>
        )}
        <p className="mt-auto text-center text-xs opacity-70">
          One effect for all groups. FX send sets how much each group uses it.
        </p>
      </Strip>
      <Strip title="Master" label="Master" headerClassName={HEADER}>
        <p className="text-center text-xs opacity-70">Compressor</p>
        <Knob
          label="Drive"
          ariaLabel="Compressor Drive"
          value={Math.round(drive * 100)}
          disabled={disabled}
          format={formatPercent}
          onChange={(value) => onChange((current) => setCompressor(current, 'drive', value / 100))}
        />
        <Knob
          label="Speed"
          ariaLabel="Compressor Speed"
          value={Math.round(speed * 100)}
          disabled={disabled}
          format={formatPercent}
          onChange={(value) => onChange((current) => setCompressor(current, 'speed', value / 100))}
        />
      </Strip>
    </>
  );
}

export default EffectStrips;
