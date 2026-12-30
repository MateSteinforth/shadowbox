import clsx from 'clsx';
import { GROUP_BACKGROUNDS } from '~/lib/editor/colors';
import {
  FADER_DEFAULT,
  FADER_PARAMETERS,
  FaderParameter,
  getFader,
  getFaderAssignment,
  setFader,
  setFaderAssignment,
} from '~/lib/editor/projectSettings';
import { Group } from '~/types/types';
import Knob from './Knob';
import Strip from './Strip';
import VerticalFader from './VerticalFader';

const LEVEL = 0;
const PITCH = 1;
const EFFECT = 5;
const PAN = 8;
const TUNE = 9;
const PITCH_RANGES: Record<number, number> = { [PITCH]: 5, [TUNE]: 12 };

function formatFader(parameter: number, percent: number) {
  if (parameter === PAN) {
    return percent === 50 ? 'Center' : `${Math.abs(percent - 50) * 2} ${percent < 50 ? 'L' : 'R'}`;
  }
  const range = PITCH_RANGES[parameter];
  if (range) {
    const semitones = ((percent - 50) / 50) * range;
    return `${semitones > 0 ? '+' : ''}${semitones.toFixed(1)} st`;
  }
  return `${percent}%`;
}

function GroupStrip({
  group,
  settings,
  isExpanded,
  disabled,
  onChange,
}: {
  group: Group;
  settings: Uint8Array;
  isExpanded: boolean;
  disabled: boolean;
  onChange: (change: (settings: Uint8Array) => Uint8Array) => void;
}) {
  const name = group.toUpperCase();
  const read = ({ id, resting }: FaderParameter) => {
    const value = getFader(settings, group, id);
    return { isDefault: value < 0, percent: Math.round((value < 0 ? resting : value) * 100) };
  };
  const write = (id: number, value: number) =>
    onChange((current) => setFader(current, group, id, value));

  const renderKnob = (parameter: FaderParameter) => {
    const { id, label } = parameter;
    const { isDefault, percent } = read(parameter);
    return (
      <Knob
        key={id}
        label={label}
        ariaLabel={`${label} of group ${name}`}
        value={percent}
        isBipolar={id === PAN || id in PITCH_RANGES}
        isDefault={isDefault}
        disabled={disabled}
        format={(value) => formatFader(id, value)}
        onChange={(value) => write(id, value / 100)}
        onReset={() => write(id, FADER_DEFAULT)}
      />
    );
  };

  const [levelParameter] = FADER_PARAMETERS;
  const level = read(levelParameter);
  const others = FADER_PARAMETERS.filter(({ id }) => ![LEVEL, EFFECT, PAN].includes(id));

  return (
    <Strip
      title={name}
      label={`Group ${name}`}
      headerClassName={clsx(GROUP_BACKGROUNDS[group], 'text-[#231f20]')}
    >
      {isExpanded && (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(3.25rem,1fr))] gap-x-1 gap-y-3 border-b border-base-300 pb-4">
          {others.map(renderKnob)}
        </div>
      )}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(3.25rem,1fr))] gap-x-1 gap-y-3">
        {FADER_PARAMETERS.filter(({ id }) => id === EFFECT || id === PAN).map(renderKnob)}
      </div>
      <div className="mt-auto flex flex-col gap-3">
        <VerticalFader
          label={`Level of group ${name}`}
          value={level.percent}
          isDefault={level.isDefault}
          disabled={disabled}
          fillClassName={GROUP_BACKGROUNDS[group]}
          onChange={(value) => write(LEVEL, value / 100)}
          onReset={() => write(LEVEL, FADER_DEFAULT)}
        />
        <label className="flex flex-col gap-1 text-xs">
          <span className="whitespace-nowrap text-center opacity-70">Fader controls</span>
          <select
            className="select select-sm w-full"
            aria-label={`Fader of group ${name}`}
            title="What the fader on the device changes for this group"
            disabled={disabled}
            value={String(getFaderAssignment(settings, group))}
            onChange={(event) => {
              const parameter = Number(event.currentTarget.value);
              onChange((current) => setFaderAssignment(current, group, parameter));
            }}
          >
            {FADER_PARAMETERS.map(({ id, label }) => (
              <option key={id} value={String(id)}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
    </Strip>
  );
}

export default GroupStrip;
