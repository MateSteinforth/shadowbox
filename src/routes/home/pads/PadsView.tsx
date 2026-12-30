import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { Fragment } from 'preact';
import { useState } from 'preact/hooks';
import { useLocation } from 'wouter-preact';
import { chopAtom, padSelectionAtom, transportAtom } from '~/atoms/editor';
import { workspaceOpenAtom } from '~/atoms/workspace';
import useActiveProject from '~/hooks/useActiveProject';
import useEditor from '~/hooks/useEditor';
import useFollowDevice from '~/hooks/useFollowDevice';
import usePadAudition from '~/hooks/usePadAudition';
import usePadDrop from '~/hooks/usePadDrop';
import usePadTiles from '~/hooks/usePadTiles';
import { PlayheadRequest } from '~/hooks/usePlayhead';
import useWaveform from '~/hooks/useWaveform';
import { GROUPS, PAD_DISPLAY_FROM_INDEX } from '~/lib/constants';
import { createChop } from '~/lib/editor/chop';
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
import { PATHS } from '~/lib/paths';
import { getPadDisplayName } from '~/lib/utils';
import { Group } from '~/types/types';
import DeviceProjectNotice from './DeviceProjectNotice';
import PadsLayout from './PadsLayout';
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
  const { isOtherActive } = useActiveProject();
  const { session, doc, sounds, canEdit, savingStatus, apply } = useEditor();
  const [selection, setSelection] = useAtom(padSelectionAtom);
  const [isMultiSelect, setIsMultiSelect] = useState(false);
  const [isMuteMode, setIsMuteMode] = useState(false);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const { group } = selection;
  const getTiles = usePadTiles();
  const padDrop = usePadDrop();
  const { hasChanges, playOnDevice, canPlayOnDevice } = usePadAudition();
  const isWorkspace = useAtomValue(workspaceOpenAtom);
  const isPlaying = !!useAtomValue(transportAtom) && !isWorkspace;
  const setChop = useSetAtom(chopAtom);
  const [, navigate] = useLocation();
  const [playRequest, setPlayRequest] = useState({ key: '', count: 0 });
  const [playhead, setPlayhead] = useState<PlayheadRequest | null>(null);

  const getAuditionKey = (pad: number) => {
    const raw = doc ? getPad(doc, group, pad) : null;
    return `${group}-${pad}-${raw ? decodePad(raw).soundId : 0}`;
  };

  const showPlayhead = (playedGroup: Group, pad: number) => {
    const playedDoc = isWorkspace ? doc : session?.base.doc;
    const saved = playedDoc ? getPad(playedDoc, playedGroup, pad) : null;
    const current = doc ? getPad(doc, playedGroup, pad) : null;
    const pads = saved && current ? { saved: decodePad(saved), current: decodePad(current) } : null;
    const isPredictable =
      !isOtherActive &&
      pads?.saved.soundId === pads?.current.soundId &&
      pads?.saved.stretch === 'off' &&
      (pads.saved.playMode === 'oneshot' || pads.saved.release === 255);
    setPlayhead(
      pads && isPredictable
        ? {
            from: pads.saved.trimStart,
            to: pads.saved.trimStart + pads.saved.trimLength,
            speed: 2 ** (pads.saved.pitch / 12),
          }
        : null,
    );
  };

  const audition = (pad: number) => {
    if (playOnDevice(group, pad)) {
      setPlayRequest({ key: '', count: 0 });
      showPlayhead(group, pad);
      return;
    }
    setPlayhead(null);
    setPlayRequest((current) => ({ key: getAuditionKey(pad), count: current.count + 1 }));
  };

  useFollowDevice({ isEnabled: !isMultiSelect && !isMuteMode, onPlayed: showPlayhead });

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
      audition(pad);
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

  const tiles = getTiles(group);

  if (isMuteMode) {
    const members = GROUPS.map(({ id, name }) => ({
      name,
      pads: getTiles(id).flatMap((tile, pad) =>
        tile.isInMuteGroup ? [PAD_DISPLAY_FROM_INDEX[pad]] : [],
      ),
    }));

    return (
      <PadsLayout
        tiles={tiles}
        pressed={(pad) => tiles[pad].isInMuteGroup}
        onPress={(pad) => updatePads(group, [pad], { isInMuteGroup: !tiles[pad].isInMuteGroup })}
        controls={muteToggle}
      >
        <section className="card gap-3 border border-line bg-base-100 p-3 text-sm">
          <h2 className="font-semibold">Mute group</h2>
          <p className="opacity-70">
            Tap pads to add or remove them. Pads in the mute group cut each other off, also across
            groups A to D.
          </p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            {members.map(({ name, pads }) => (
              <Fragment key={name}>
                <dt className="font-medium">{name}</dt>
                <dd className="opacity-70">{pads.length > 0 ? pads.join('  ') : 'None'}</dd>
              </Fragment>
            ))}
          </dl>
        </section>
      </PadsLayout>
    );
  }

  const title =
    selection.pads.length === 1
      ? `Pad ${getPadDisplayName(group, selection.pads[0])}`
      : `${selection.pads.length} pads`;
  const soundSource = isWorkspace
    ? 'Tap plays a preview'
    : canPlayOnDevice && !hasChanges(group, selection.pads[0])
      ? 'Tap plays on the device'
      : canEdit && hasChanges(group, selection.pads[0])
        ? 'Not sent yet: tap plays the trim in the browser'
        : 'Tap plays in the browser';
  const frames = waveform?.peaks.length ?? 0;
  const trimStart = Math.min(settings?.trimStart ?? 0, frames);
  const trimEnd = Math.min(trimStart + (settings?.trimLength ?? 0), frames);

  return (
    <PadsLayout
      tiles={tiles}
      pressed={(pad) => selection.pads.includes(pad)}
      onPress={handlePress}
      onDropFiles={padDrop.onDropFiles}
      controls={
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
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
      }
    >
      <DeviceProjectNotice />
      {!canEdit && !savingStatus && (
        <div className="alert py-2 text-sm">This project is view only.</div>
      )}
      {settings ? (
        <>
          <section className="card border border-line bg-base-100 p-3">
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
              {records.length === 1 && settings.soundId > 0 && (
                <span className="text-sm opacity-70">{soundSource}</span>
              )}
              {sound && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setChop(createChop({ type: 'device', sound }, trimStart, trimEnd));
                    navigate(PATHS.CHOP);
                  }}
                >
                  Chop
                </button>
              )}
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
                playRequest={
                  playRequest.key === getAuditionKey(selection.pads[0]) ? playRequest.count : 0
                }
                playhead={playhead}
                onChange={(range) =>
                  change({ trimStart: range.start, trimLength: range.end - range.start })
                }
              />
            ) : error ? (
              <p className="text-sm text-error">The sample could not be loaded: {error.message}</p>
            ) : sound ? (
              <output className="flex h-40 flex-col items-center justify-center gap-2">
                <progress className="progress progress-primary w-48" value={progress} max={1} />
                <span className="text-sm opacity-70">
                  {isPlaying
                    ? 'The sample loads when you press Stop.'
                    : 'Loading sample from the device...'}
                </span>
              </output>
            ) : (
              <div className="flex flex-col items-center gap-3 py-8 text-center">
                <p className="text-sm opacity-70">
                  This pad is empty.{canEdit && ' Drop an audio file on it, or choose one.'}
                </p>
                {canEdit && (
                  <label className="btn btn-primary btn-sm">
                    Add audio file
                    <input
                      type="file"
                      accept="audio/*,.wav,.mp3,.m4a,.flac,.ogg"
                      multiple
                      className="hidden"
                      data-testid="pad-files"
                      onChange={(event) => {
                        const files = [...(event.currentTarget.files ?? [])];
                        event.currentTarget.value = '';
                        if (files.length > 0) {
                          padDrop.onDropFiles(selection.pads[0], files);
                        }
                      }}
                    />
                  </label>
                )}
              </div>
            )}
          </section>

          <section className="card grid gap-x-8 gap-y-4 border border-line bg-base-100 p-3 xl:grid-cols-2">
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
        </>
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
    </PadsLayout>
  );
}

export default PadsView;
