import { useAtom } from 'jotai';
import { useState } from 'preact/hooks';
import { padSelectionAtom } from '~/atoms/editor';
import useEditor from '~/hooks/useEditor';
import useWaveform from '~/hooks/useWaveform';
import { GROUPS } from '~/lib/constants';
import { getPad } from '~/lib/editor/doc';
import {
  decodePad,
  getAssignmentChange,
  getPadFileName,
  PadSettings,
  patchPad,
} from '~/lib/editor/pads';
import { getFrameCount } from '~/lib/editor/samples';
import { noteNumberToName } from '~/lib/parsers';
import { getPadDisplayName } from '~/lib/utils';
import { Group } from '~/types/types';
import GroupTabs from '../GroupTabs';
import PadGrid from './PadGrid';
import { PadTile } from './PadTileButton';
import SamplePicker from './SamplePicker';
import SettingSlider from './SettingSlider';
import TrimEditor from './TrimEditor';

const PLAY_MODE_OPTIONS: { value: PadSettings['playMode']; label: string }[] = [
  { value: 'oneshot', label: 'One-shot' },
  { value: 'key', label: 'Key' },
  { value: 'legato', label: 'Legato' },
];
const STRETCH_OPTIONS: { value: PadSettings['stretch']; label: string }[] = [
  { value: 'off', label: 'Off' },
  { value: 'bpm', label: 'BPM' },
  { value: 'bars', label: 'Bars' },
  { value: 'rev', label: 'Reverse' },
];

function formatSigned(value: number) {
  const rounded = Math.round(value * 100) / 100;
  return rounded > 0 ? `+${rounded}` : String(rounded);
}

function formatPan(value: number) {
  if (value === 0) {
    return 'Center';
  }
  return `${Math.abs(value)} ${value < 0 ? 'L' : 'R'}`;
}

function PadsView() {
  const { doc, sounds, canEdit, apply } = useEditor();
  const [selection, setSelection] = useAtom(padSelectionAtom);
  const [isMultiSelect, setIsMultiSelect] = useState(false);
  const [isMuteMode, setIsMuteMode] = useState(false);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const { group } = selection;

  const records = doc
    ? selection.pads.flatMap((pad) => {
        const raw = getPad(doc, group, pad);
        return raw ? [decodePad(raw)] : [];
      })
    : [];
  const settings = records[0];
  const sound = records.length === 1 ? sounds.get(settings.soundId) : undefined;
  const { waveform, error, progress } = useWaveform(sound);

  if (!doc) {
    return null;
  }

  const getTiles = (tileGroup: Group): PadTile[] =>
    Array.from({ length: 12 }, (_, pad) => {
      const raw = getPad(doc, tileGroup, pad);
      if (!raw) {
        return { name: '', isInMuteGroup: false, isMissing: true };
      }
      const record = decodePad(raw);
      return {
        name: record.soundId
          ? (sounds.get(record.soundId)?.meta.name ?? `Sample ${record.soundId}`)
          : '',
        isInMuteGroup: record.isInMuteGroup,
        isMissing: false,
      };
    });

  const updatePads = (targetGroup: Group, pads: number[], change: Partial<PadSettings>) => {
    apply((current) => {
      const next = { ...current.pads };
      for (const pad of pads) {
        const name = getPadFileName(targetGroup, pad);
        if (next[name]) {
          next[name] = patchPad(next[name], change);
        }
      }
      return { ...current, pads: next };
    });
  };

  const change = (values: Partial<PadSettings>) => updatePads(group, selection.pads, values);
  const isMixed = (key: keyof PadSettings) => records.some((r) => r[key] !== settings[key]);

  const handlePress = (pad: number, isAdditive: boolean) => {
    if (!isMultiSelect && !isAdditive) {
      setSelection({ group, pads: [pad] });
      return;
    }
    const pads = selection.pads.includes(pad)
      ? selection.pads.filter((p) => p !== pad)
      : [...selection.pads, pad];
    if (pads.length > 0) {
      setSelection({ group, pads });
    }
  };

  const muteToggle = (
    <label className="flex cursor-pointer items-center gap-2 text-sm">
      <input
        type="checkbox"
        className="toggle toggle-sm toggle-primary"
        checked={isMuteMode}
        onChange={(event) => setIsMuteMode(event.currentTarget.checked)}
      />
      Edit mute group
    </label>
  );

  if (isMuteMode) {
    const allTiles = GROUPS.map(({ id, name }) => ({ id, name, tiles: getTiles(id) }));
    const members = allTiles.reduce(
      (sum, { tiles }) => sum + tiles.filter((tile) => tile.isInMuteGroup).length,
      0,
    );

    return (
      <div className="flex flex-col gap-4">
        <div className="flex min-h-8 flex-wrap items-center gap-4">
          {muteToggle}
          <span className="text-sm opacity-70">
            Tap pads to add or remove them. Pads in the mute group cut each other off. {members}{' '}
            {members === 1 ? 'pad' : 'pads'} in the group.
          </span>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {allTiles.map(({ id, name, tiles }) => (
            <section key={id} className="card border border-base-300 bg-base-100 p-3">
              <h2 className="mb-2 font-semibold">Group {name}</h2>
              <PadGrid
                group={id}
                tiles={tiles}
                pressed={(pad) => tiles[pad].isInMuteGroup}
                onPress={(pad) =>
                  updatePads(id, [pad], { isInMuteGroup: !tiles[pad].isInMuteGroup })
                }
              />
            </section>
          ))}
        </div>
      </div>
    );
  }

  const title =
    selection.pads.length === 1
      ? `Pad ${getPadDisplayName(group, selection.pads[0])}`
      : `${selection.pads.length} pads`;
  const frames = waveform?.peaks.length ?? 0;
  const trimStart = Math.min(settings?.trimStart ?? 0, frames);
  const trimEnd = Math.min(trimStart + (settings?.trimLength ?? 0), frames);

  return (
    <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[22rem_minmax(0,1fr)] lg:items-start">
      <section className="card border border-base-300 bg-base-100 p-3">
        <div className="mb-3">
          <GroupTabs value={group} onChange={(id) => setSelection({ group: id, pads: [0] })} />
        </div>
        <PadGrid
          group={group}
          tiles={getTiles(group)}
          pressed={(pad) => selection.pads.includes(pad)}
          onPress={handlePress}
        />
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="toggle toggle-sm toggle-primary"
              checked={isMultiSelect}
              onChange={(event) => {
                setIsMultiSelect(event.currentTarget.checked);
                if (!event.currentTarget.checked) {
                  setSelection({ group, pads: selection.pads.slice(0, 1) });
                }
              }}
            />
            Select several
          </label>
          {muteToggle}
        </div>
      </section>

      {settings ? (
        <div className="flex min-w-0 flex-col gap-4">
          <section className="card border border-base-300 bg-base-100 p-3 md:p-4">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <div className="mr-auto min-w-0">
                <h2 className="font-semibold">{title}</h2>
                <p className="truncate text-sm opacity-70">
                  {isMixed('soundId')
                    ? 'Different samples'
                    : settings.soundId
                      ? `${settings.soundId} · ${sounds.get(settings.soundId)?.meta.name ?? 'missing sample'}`
                      : 'No sample'}
                </p>
              </div>
              {canEdit && (
                <button type="button" className="btn btn-sm" onClick={() => setIsPickerOpen(true)}>
                  {settings.soundId ? 'Change sample' : 'Choose sample'}
                </button>
              )}
            </div>

            {records.length > 1 ? (
              <p className="text-sm opacity-70">Select a single pad to trim its sample.</p>
            ) : waveform && frames > 0 && sound ? (
              <TrimEditor
                key={`${group}-${selection.pads[0]}-${sound.id}`}
                waveform={waveform}
                sampleRate={sound.meta.samplerate || 46875}
                start={trimStart}
                end={trimEnd}
                disabled={!canEdit}
                onChange={(range) =>
                  change({ trimStart: range.start, trimLength: range.end - range.start })
                }
              />
            ) : error ? (
              <p className="text-sm text-error">The sample could not be loaded: {error.message}</p>
            ) : sound ? (
              <output className="flex h-40 flex-col items-center justify-center gap-2">
                <progress className="progress progress-primary w-48" value={progress} max={1} />
                <span className="text-sm opacity-70">Loading sample from the device...</span>
              </output>
            ) : (
              <p className="text-sm opacity-70">Nothing to trim.</p>
            )}
          </section>

          <section className="card grid gap-x-8 gap-y-4 border border-base-300 bg-base-100 p-3 md:p-4 xl:grid-cols-2">
            <SettingSlider
              label="Volume"
              value={settings.volume}
              min={0}
              max={200}
              isMixed={isMixed('volume')}
              disabled={!canEdit}
              format={(value) => `${value}%`}
              onChange={(volume) => change({ volume })}
            />
            <SettingSlider
              label="Pan"
              value={settings.pan}
              min={-16}
              max={16}
              isMixed={isMixed('pan')}
              disabled={!canEdit}
              format={formatPan}
              onChange={(pan) => change({ pan })}
            />
            <SettingSlider
              label="Pitch"
              value={settings.pitch}
              min={-12}
              max={12}
              isMixed={isMixed('pitch')}
              disabled={!canEdit}
              format={formatSigned}
              onChange={(pitch) => change({ pitch })}
            />
            <SettingSlider
              label="Attack"
              value={settings.attack}
              min={0}
              max={255}
              isMixed={isMixed('attack')}
              disabled={!canEdit}
              onChange={(attack) => change({ attack })}
            />
            <SettingSlider
              label="Release"
              value={settings.release}
              min={0}
              max={255}
              isMixed={isMixed('release')}
              disabled={!canEdit}
              format={(value) => (value === 255 ? 'Full' : String(value))}
              onChange={(release) => change({ release })}
            />
            <SettingSlider
              label="Root note"
              value={settings.rootNote}
              min={0}
              max={127}
              isMixed={isMixed('rootNote')}
              disabled={!canEdit}
              format={noteNumberToName}
              onChange={(rootNote) => change({ rootNote })}
            />
            <label className="flex items-center gap-3 text-sm">
              <span className="w-16 shrink-0">Play</span>
              <select
                className="select select-sm flex-1"
                aria-label="Play mode"
                disabled={!canEdit}
                value={isMixed('playMode') ? '' : settings.playMode}
                onChange={(event) =>
                  change({ playMode: event.currentTarget.value as PadSettings['playMode'] })
                }
              >
                {isMixed('playMode') && <option value="">Mixed</option>}
                {PLAY_MODE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-center gap-3 text-sm">
              <span className="w-16 shrink-0">Stretch</span>
              <select
                className="select select-sm min-w-0 flex-1"
                aria-label="Time stretch"
                disabled={!canEdit}
                value={isMixed('stretch') ? '' : settings.stretch}
                onChange={(event) =>
                  change({ stretch: event.currentTarget.value as PadSettings['stretch'] })
                }
              >
                {isMixed('stretch') && <option value="">Mixed</option>}
                {STRETCH_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              {settings.stretch === 'bpm' && (
                <input
                  type="number"
                  className="input input-sm w-20"
                  aria-label="Sample BPM"
                  min={20}
                  max={400}
                  step={0.1}
                  disabled={!canEdit}
                  value={Number(settings.bpm.toFixed(2))}
                  onChange={(event) => {
                    const bpm = Number(event.currentTarget.value);
                    if (bpm >= 20 && bpm <= 400) {
                      change({ bpm });
                    } else {
                      event.currentTarget.value = String(Number(settings.bpm.toFixed(2)));
                    }
                  }}
                />
              )}
            </div>
            <label className="flex cursor-pointer items-center gap-3 text-sm">
              <span className="w-16 shrink-0">Mute</span>
              <input
                type="checkbox"
                className="toggle toggle-sm toggle-primary"
                aria-label="In mute group"
                disabled={!canEdit}
                checked={records.every((record) => record.isInMuteGroup)}
                onChange={(event) => change({ isInMuteGroup: event.currentTarget.checked })}
              />
              <span className="opacity-70">In the mute group</span>
            </label>
          </section>
        </div>
      ) : (
        <p className="p-4 text-sm opacity-70">This pad has no data in the project.</p>
      )}

      {isPickerOpen && (
        <SamplePicker
          knownSounds={sounds}
          onClose={() => setIsPickerOpen(false)}
          onPick={(picked) => {
            change(getAssignmentChange(picked.id, picked.meta, getFrameCount(picked)));
            setIsPickerOpen(false);
          }}
        />
      )}
    </div>
  );
}

export default PadsView;
