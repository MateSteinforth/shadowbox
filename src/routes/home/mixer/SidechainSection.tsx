import clsx from 'clsx';
import { useState } from 'preact/hooks';
import { GROUPS, PAD_DISPLAY_FROM_INDEX } from '~/lib/constants';
import {
  getEffects,
  setSidechain,
  toggleSidechainDestination,
  toggleSidechainSource,
} from '~/lib/editor/projectSettings';
import { Group } from '~/types/types';
import GroupTabs from '../GroupTabs';
import SettingSlider from '../pads/SettingSlider';

const PAD_COUNT = 12;

function SidechainSection({
  effects,
  disabled,
  onChange,
}: {
  effects: Uint8Array;
  disabled: boolean;
  onChange: (change: (effects: Uint8Array) => Uint8Array) => void;
}) {
  const [group, setGroup] = useState<Group>('a');
  const { sidechain } = getEffects(effects);
  if (!sidechain) {
    return null;
  }

  return (
    <section className="card flex flex-col gap-3 border border-base-300 bg-base-100 p-3 md:p-4">
      <h2 className="font-semibold">Sidechain</h2>
      {(['length', 'shape'] as const).map((control) => (
        <SettingSlider
          key={control}
          label={control === 'length' ? 'Length' : 'Shape'}
          value={Math.round(sidechain[control] * 100)}
          min={0}
          max={100}
          isMixed={false}
          disabled={disabled}
          format={(percent) => `${percent}%`}
          onChange={(percent) =>
            onChange((current) => setSidechain(current, control, percent / 100))
          }
        />
      ))}
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="w-16">Ducks</span>
        {GROUPS.map(({ id, name }) => (
          <button
            type="button"
            key={id}
            aria-label={`Duck group ${name}`}
            aria-pressed={sidechain.routes[id].isDestination}
            className={clsx('btn btn-sm w-11', sidechain.routes[id].isDestination && 'btn-primary')}
            disabled={disabled}
            onClick={() => onChange((current) => toggleSidechainDestination(current, id))}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="w-16">Triggers</span>
        <GroupTabs value={group} onChange={setGroup} />
      </div>
      <div className="grid w-40 grid-cols-3 gap-1">
        {Array.from({ length: PAD_COUNT }, (_, pad) => {
          const isSource = (sidechain.routes[group].sources & (1 << pad)) !== 0;
          return (
            <button
              type="button"
              key={pad}
              aria-label={`Trigger ${group.toUpperCase()} ${PAD_DISPLAY_FROM_INDEX[pad]}`}
              aria-pressed={isSource}
              className={clsx('btn btn-sm', isSource && 'btn-primary')}
              disabled={disabled}
              onClick={() => onChange((current) => toggleSidechainSource(current, group, pad))}
            >
              {PAD_DISPLAY_FROM_INDEX[pad]}
            </button>
          );
        })}
      </div>
    </section>
  );
}

export default SidechainSection;
