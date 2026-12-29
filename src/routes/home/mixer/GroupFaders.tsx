import clsx from 'clsx';
import { useState } from 'preact/hooks';
import Icon from '~/components/Icon';
import { GROUP_BACKGROUNDS } from '~/lib/editor/colors';
import {
  FADER_DEFAULT,
  FADER_PARAMETERS,
  getFader,
  getFaderAssignment,
  setFader,
  setFaderAssignment,
} from '~/lib/editor/projectSettings';
import { Group } from '~/types/types';
import SettingSlider from '../pads/SettingSlider';

const MAIN_COUNT = 3;

function formatFader(parameter: number, percent: number) {
  if (parameter === 8) {
    const side = percent < 50 ? 'L' : 'R';
    return percent === 50 ? 'Center' : `${side} ${Math.abs(percent - 50) * 2}`;
  }
  if (parameter === 1 || parameter === 9) {
    const semitones = ((percent - 50) / 50) * (parameter === 1 ? 5 : 12);
    return `${semitones > 0 ? '+' : ''}${semitones.toFixed(1)} st`;
  }
  return `${percent}%`;
}

function GroupFaders({
  group,
  settings,
  disabled,
  onChange,
}: {
  group: Group;
  settings: Uint8Array;
  disabled: boolean;
  onChange: (change: (settings: Uint8Array) => Uint8Array) => void;
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const shown = isExpanded ? FADER_PARAMETERS : FADER_PARAMETERS.slice(0, MAIN_COUNT);

  return (
    <section
      className="card flex flex-col gap-3 border border-base-300 bg-base-100 p-3 md:p-4"
      aria-label={`Group ${group.toUpperCase()}`}
    >
      <div className="flex items-center gap-2">
        <span className={clsx('size-3 rounded-full', GROUP_BACKGROUNDS[group])} />
        <h2 className="mr-auto font-semibold">Group {group.toUpperCase()}</h2>
        <label className="flex items-center gap-2 text-sm">
          Fader
          <select
            className="select select-sm w-28"
            aria-label={`Fader of group ${group.toUpperCase()}`}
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
      {shown.map(({ id, label, resting }) => {
        const value = getFader(settings, group, id);
        const isDefault = value < 0;
        return (
          <div key={id} className="flex items-center gap-1">
            <div className="min-w-0 flex-1">
              <SettingSlider
                label={label}
                value={Math.round((isDefault ? resting : value) * 100)}
                min={0}
                max={100}
                isMixed={isDefault}
                mixedLabel="Default"
                disabled={disabled}
                format={(percent) => formatFader(id, percent)}
                onChange={(percent) =>
                  onChange((current) => setFader(current, group, id, percent / 100))
                }
              />
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-xs btn-square"
              aria-label={`Reset ${label} of group ${group.toUpperCase()}`}
              title="Reset to default"
              disabled={disabled || isDefault}
              onClick={() => onChange((current) => setFader(current, group, id, FADER_DEFAULT))}
            >
              <Icon name="undo" className="size-4" />
            </button>
          </div>
        );
      })}
      <button
        type="button"
        className="btn btn-sm mr-auto"
        aria-expanded={isExpanded}
        onClick={() => setIsExpanded(!isExpanded)}
      >
        {isExpanded ? 'Show less' : 'All 12 settings'}
      </button>
    </section>
  );
}

export default GroupFaders;
