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
import Knob from './Knob';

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
    <section
      className="flex flex-wrap items-start gap-x-10 gap-y-4 rounded-field border border-base-300 bg-base-100 p-3 md:px-4"
      aria-label="Sidechain"
    >
      <div className="max-w-60">
        <h2 className="font-semibold">Sidechain</h2>
        <p className="mt-1 text-sm opacity-70">
          The trigger pads turn the ducked groups down for a moment, like a kick under a bass.
        </p>
      </div>
      <div className="flex gap-4">
        {(['length', 'shape'] as const).map((control) => (
          <Knob
            key={control}
            label={control === 'length' ? 'Length' : 'Shape'}
            ariaLabel={`Sidechain ${control}`}
            value={Math.round(sidechain[control] * 100)}
            disabled={disabled}
            format={(value) => `${value}%`}
            onChange={(value) => onChange((current) => setSidechain(current, control, value / 100))}
          />
        ))}
      </div>
      <div className="flex flex-col gap-2 text-sm">
        <h3 className="opacity-70">Trigger pads</h3>
        <GroupTabs value={group} onChange={setGroup} />
        <div className="grid w-66 grid-cols-6 gap-1">
          {Array.from({ length: PAD_COUNT }, (_, pad) => {
            const isSource = (sidechain.routes[group].sources & (1 << pad)) !== 0;
            return (
              <button
                type="button"
                key={pad}
                aria-label={`Trigger ${group.toUpperCase()} ${PAD_DISPLAY_FROM_INDEX[pad]}`}
                aria-pressed={isSource}
                className={clsx('btn btn-sm px-0', isSource && 'btn-primary')}
                disabled={disabled}
                onClick={() => onChange((current) => toggleSidechainSource(current, group, pad))}
              >
                {PAD_DISPLAY_FROM_INDEX[pad]}
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex flex-col gap-2 text-sm">
        <h3 className="opacity-70">Ducked groups</h3>
        <div className="flex gap-2">
          {GROUPS.map(({ id, name }) => (
            <button
              type="button"
              key={id}
              aria-label={`Duck group ${name}`}
              aria-pressed={sidechain.routes[id].isDestination}
              className={clsx(
                'btn btn-sm w-11',
                sidechain.routes[id].isDestination && 'btn-primary',
              )}
              disabled={disabled}
              onClick={() => onChange((current) => toggleSidechainDestination(current, id))}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

export default SidechainSection;
