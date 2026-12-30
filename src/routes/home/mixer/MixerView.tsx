import { useAtomValue } from 'jotai';
import { useState } from 'preact/hooks';
import { transportAtom } from '~/atoms/editor';
import { workspaceOpenAtom } from '~/atoms/workspace';
import useEditor from '~/hooks/useEditor';
import { GROUPS } from '~/lib/constants';
import EffectStrips from './EffectStrips';
import GroupStrip from './GroupStrip';
import SidechainSection from './SidechainSection';

function MixerView() {
  const [isExpanded, setIsExpanded] = useState(false);
  const isPlaying = !!useAtomValue(transportAtom);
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
  const isWorkspace = useAtomValue(workspaceOpenAtom);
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
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        {settings && (
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="toggle toggle-sm toggle-primary"
              checked={isExpanded}
              onChange={(event) => setIsExpanded(event.currentTarget.checked)}
            />
            Show all controls
          </label>
        )}
      </div>
      {isWorkspace && (
        <p className="text-sm opacity-70">
          In the preview you hear tempo and levels. Effects and the other controls only sound on the
          EP-133.
        </p>
      )}
      {isPlaying && !isWorkspace && (
        <p className="text-sm">
          While playing, only the tempo and the two effect knobs change the sound right away. The
          EP-133 cannot receive the other controls live. They need Send now, which interrupts
          playback for a few seconds.
        </p>
      )}
      <div className="flex snap-x gap-2 overflow-x-auto" data-testid="strips">
        {settings &&
          GROUPS.map(({ id }) => (
            <GroupStrip
              key={id}
              group={id}
              settings={settings}
              isExpanded={isExpanded}
              disabled={!canEdit}
              onChange={changeSettings}
            />
          ))}
        {effects && <EffectStrips effects={effects} disabled={!canEdit} onChange={changeEffects} />}
      </div>
      {effects && (
        <SidechainSection effects={effects} disabled={!canEdit} onChange={changeEffects} />
      )}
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
