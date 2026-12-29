import useEditor from '~/hooks/useEditor';
import { GROUPS } from '~/lib/constants';
import { getBpm, setBpm } from '~/lib/editor/projectSettings';
import EffectSection from './EffectSection';
import GroupFaders from './GroupFaders';
import SidechainSection from './SidechainSection';
import TempoField from './TempoField';

function MixerView() {
  const { doc, canEdit, apply } = useEditor();
  if (!doc) {
    return null;
  }

  const { settings, effects } = doc;
  const changeSettings = (change: (settings: Uint8Array) => Uint8Array) => {
    apply((current) => {
      const next = current.settings && change(current.settings);
      return next === current.settings ? current : { ...current, settings: next };
    });
  };
  const changeEffects = (change: (effects: Uint8Array) => Uint8Array) => {
    apply((current) => {
      const next = current.effects && change(current.effects);
      return next === current.effects ? current : { ...current, effects: next };
    });
  };

  if (!settings && !effects) {
    return (
      <p className="py-10 text-center text-sm opacity-70">
        This project has no settings yet. Change its tempo or an effect on the device once, then
        reload it here.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {settings && (
        <TempoField
          value={getBpm(settings)}
          disabled={!canEdit}
          onChange={(bpm) => changeSettings((current) => setBpm(current, bpm))}
        />
      )}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
        {settings &&
          GROUPS.map(({ id }) => (
            <GroupFaders
              key={id}
              group={id}
              settings={settings}
              disabled={!canEdit}
              onChange={changeSettings}
            />
          ))}
        {effects && (
          <>
            <EffectSection effects={effects} disabled={!canEdit} onChange={changeEffects} />
            <SidechainSection effects={effects} disabled={!canEdit} onChange={changeEffects} />
          </>
        )}
      </div>
      {!effects && (
        <p className="text-sm opacity-70">
          This project has no effect settings yet. Change an effect on the device once, then reload
          it here.
        </p>
      )}
    </div>
  );
}

export default MixerView;
