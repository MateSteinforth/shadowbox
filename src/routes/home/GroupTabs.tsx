import clsx from 'clsx';
import { GROUPS } from '~/lib/constants';
import { GROUP_BACKGROUNDS } from '~/lib/editor/colors';
import { Group } from '~/types/types';

function GroupTabs({ value, onChange }: { value: Group; onChange: (group: Group) => void }) {
  return (
    <div className="join" role="tablist" aria-label="Group">
      {GROUPS.map(({ id, name }) => (
        <button
          type="button"
          role="tab"
          key={id}
          aria-selected={id === value}
          className={clsx('btn btn-sm join-item w-11', id === value && 'btn-neutral')}
          onClick={() => onChange(id)}
        >
          <span className={clsx('size-2 rounded-full', GROUP_BACKGROUNDS[id])} />
          {name}
        </button>
      ))}
    </div>
  );
}

export default GroupTabs;
