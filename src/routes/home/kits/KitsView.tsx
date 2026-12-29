import clsx from 'clsx';
import { useState } from 'preact/hooks';
import KitBuilder from './KitBuilder';
import SampleLibrary from './SampleLibrary';

const TABS = [
  { id: 'kit', label: 'Build a kit', component: KitBuilder },
  { id: 'library', label: 'Samples on device', component: SampleLibrary },
];

function KitsView() {
  const [activeTab, setActiveTab] = useState(TABS[0].id);
  const { component: Tab } = TABS.find(({ id }) => id === activeTab) ?? TABS[0];

  return (
    <div className="flex flex-col gap-4">
      <div className="join" role="tablist" aria-label="Kits">
        {TABS.map(({ id, label }) => (
          <button
            type="button"
            role="tab"
            key={id}
            aria-selected={id === activeTab}
            className={clsx('btn btn-sm join-item', id === activeTab && 'btn-neutral')}
            onClick={() => setActiveTab(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <Tab />
    </div>
  );
}

export default KitsView;
