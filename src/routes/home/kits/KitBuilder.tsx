import { useAtom, useSetAtom } from 'jotai';
import { useMemo, useRef, useState } from 'preact/hooks';
import { useLocation } from 'wouter-preact';
import {
  assignedSoundsAtom,
  kitGroupAtom,
  padSelectionAtom,
  savingStatusAtom,
} from '~/atoms/editor';
import Icon from '~/components/Icon';
import useEditor from '~/hooks/useEditor';
import useKit from '~/hooks/useKit';
import useSoundLibrary from '~/hooks/useSoundLibrary';
import { PAD_DISPLAY_FROM_INDEX } from '~/lib/constants';
import {
  cleanName,
  DEFAULT_FIRST_SLOT,
  encodePcm,
  getKitPadChannels,
  getKitPadSize,
  KIT_SAMPLE_RATE,
  KIT_SIZE,
  MAX_NAME_LENGTH,
  MAX_SLOT,
  MAX_STORAGE_BYTES,
  planSlots,
} from '~/lib/editor/kit';
import { decodePad, getAssignmentChange, getPadFileName, patchPad } from '~/lib/editor/pads';
import { formatBytes, getFrameCount, getSoundIdFromNode } from '~/lib/editor/samples';
import { SampleUpload, uploadSamples } from '~/lib/editor/soundWriter';
import { PATHS } from '~/lib/paths';
import { DeviceFaultError } from '~/lib/stems/deviceMonitor';
import { showToast } from '~/lib/toast';
import { Sound } from '~/types/types';
import GroupTabs from '../GroupTabs';
import PadGrid from '../pads/PadGrid';
import TrimEditor from '../pads/TrimEditor';
import ReplaceWarning from './ReplaceWarning';

function KitBuilder() {
  const { kit, selected, setSelected, addFiles, updatePad, removePad, swapPads, clear, setKit } =
    useKit();
  const [group, setGroup] = useAtom(kitGroupAtom);
  const [firstSlot, setFirstSlot] = useState(DEFAULT_FIRST_SLOT);
  const [shouldSkipUsed, setShouldSkipUsed] = useState(true);
  const [shouldAssign, setShouldAssign] = useState(true);
  const [isWarningOpen, setIsWarningOpen] = useState(false);
  const [playRequest, setPlayRequest] = useState(0);
  const [savingStatus, setSavingStatus] = useAtom(savingStatusAtom);
  const setAssignedSounds = useSetAtom(assignedSoundsAtom);
  const setPadSelection = useSetAtom(padSelectionAtom);
  const [, navigate] = useLocation();
  const { session, canEdit, apply } = useEditor();
  const { nodes, usedBytes, library, canWrite, applyChanges, error } = useSoundLibrary({
    shouldLoadNames: isWarningOpen,
  });
  const inputRef = useRef<HTMLInputElement>(null);

  const pad = kit[selected];
  const filled = kit.filter((item) => item !== null);
  const usedSizes = useMemo(
    () => new Map((nodes ?? []).map((node) => [getSoundIdFromNode(node), node.fileSize])),
    [nodes],
  );
  const plan = planSlots({ kit, firstSlot, shouldSkipUsed, usedSizes });
  const newBytes = kit.reduce(
    (sum, item, index) => sum + (item && plan.reused[index] === null ? getKitPadSize(item) : 0),
    0,
  );
  const overwrittenBytes = plan.overwritten.reduce(
    (sum, slot) => sum + (usedSizes.get(slot) ?? 0),
    0,
  );
  const isTooBig = newBytes > 0 && usedBytes - overwrittenBytes + newBytes > MAX_STORAGE_BYTES;
  const plannedSlots = plan.slots.filter((slot) => slot !== null);
  const willAssign = shouldAssign && canEdit;
  const canSend =
    canWrite && !!nodes && filled.length > 0 && plan.isValid && !isTooBig && !savingStatus;

  const assignSounds = (soundsByPad: Map<number, Sound>) => {
    apply((current) => {
      const pads = { ...current.pads };
      for (const [index, sound] of soundsByPad) {
        const name = getPadFileName(group, index);
        if (pads[name]) {
          pads[name] = patchPad(
            pads[name],
            getAssignmentChange(sound.id, sound.meta, getFrameCount(sound)),
          );
        }
      }
      return { ...current, pads };
    });
  };

  const fixTrims = (sounds: Sound[]) => {
    const lengths = new Map(sounds.map((sound) => [sound.id, getFrameCount(sound)]));
    apply((current) => {
      const pads = { ...current.pads };
      let hasChanges = false;
      for (const [name, raw] of Object.entries(pads)) {
        const { soundId, trimStart, trimLength } = decodePad(raw);
        const frames = lengths.get(soundId);
        if (frames !== undefined && trimStart + trimLength > frames) {
          pads[name] = patchPad(raw, { trimStart: 0, trimLength: frames });
          hasChanges = true;
        }
      }
      return hasChanges ? { ...current, pads } : current;
    });
  };

  const send = async () => {
    setIsWarningOpen(false);
    const padIndexes: number[] = [];
    const uploads: SampleUpload[] = [];
    kit.forEach((item, index) => {
      const slot = plan.slots[index];
      if (!item || slot === null) {
        return;
      }
      const channels = getKitPadChannels(item);
      padIndexes.push(index);
      uploads.push({
        slot,
        name: item.name.trim() || 'sample',
        pcm: encodePcm(channels, item.start, item.end),
        channels: channels.length,
        sampleRate: KIT_SAMPLE_RATE,
        canOverwrite: plan.overwritten.includes(slot),
        isAlreadySent: plan.reused[index] !== null,
      });
    });

    try {
      setSavingStatus('Checking device...');
      const { sounds, error: uploadError } = await uploadSamples(uploads, setSavingStatus);
      const soundsByPad = new Map(sounds.map((sound, index) => [padIndexes[index], sound]));

      setKit((current) =>
        current.map((item, index) => {
          const sound = soundsByPad.get(index);
          return item && sound ? { ...item, sentSlot: sound.id } : item;
        }),
      );
      setAssignedSounds((current) => ({
        ...current,
        ...Object.fromEntries(sounds.map((sound) => [sound.id, sound])),
      }));
      if (uploadError instanceof DeviceFaultError) {
        showToast(uploadError.message, 'error');
        return;
      }
      await applyChanges(sounds, plan.overwritten);

      if (canEdit && plan.overwritten.length > 0) {
        fixTrims(sounds);
      }

      if (willAssign && sounds.length > 0) {
        assignSounds(soundsByPad);
      }
      if (uploadError) {
        console.error(uploadError);
        showToast(
          `${sounds.length} of ${uploads.length} samples were sent. ${uploadError.message}`,
          'error',
        );
        return;
      }

      showToast(
        willAssign
          ? 'The samples are on the device. Press Save to put them on the pads.'
          : 'The samples are on the device.',
        'info',
      );
      if (willAssign) {
        setPadSelection({ group, pads: [padIndexes[0]] });
        navigate(PATHS.PADS);
      }
    } finally {
      setSavingStatus(null);
    }
  };

  const tiles = kit.map((item) => ({
    name: item?.name ?? '',
    isInMuteGroup: false,
    isMissing: false,
  }));

  return (
    <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[22rem_minmax(0,1fr)] lg:items-start">
      <section className="card border border-base-300 bg-base-100 p-3">
        <PadGrid
          group={group}
          tiles={tiles}
          pressed={(index) => index === selected}
          onPress={(index) => {
            setSelected(index);
            if (kit[index]) {
              setPlayRequest(playRequest + 1);
            }
          }}
          onDropFiles={(index, files) => addFiles(files, index)}
        />
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => inputRef.current?.click()}
          >
            <Icon name="plus" className="size-4" />
            Add files
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={filled.length === 0}
            onClick={() => {
              if (window.confirm('Remove all sounds from this kit?')) {
                clear();
              }
            }}
          >
            Clear kit
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="audio/*,.wav,.mp3,.m4a,.flac,.ogg"
            multiple
            className="hidden"
            data-testid="kit-files"
            onChange={(event) => {
              const files = [...(event.currentTarget.files ?? [])];
              event.currentTarget.value = '';
              if (files.length > 0) {
                addFiles(files, kit[selected] ? null : selected);
              }
            }}
          />
        </div>
      </section>

      <div className="flex min-w-0 flex-col gap-4">
        <section className="card border border-base-300 bg-base-100 p-3 md:p-4">
          {pad ? (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                <input
                  className="input input-sm w-52"
                  aria-label="Sample name"
                  maxLength={MAX_NAME_LENGTH}
                  key={`${pad.id}-${pad.name}`}
                  defaultValue={pad.name}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.currentTarget.blur();
                    }
                  }}
                  onBlur={(event) => {
                    const name = cleanName(event.currentTarget.value).trim() || pad.name;
                    event.currentTarget.value = name;
                    if (name !== pad.name) {
                      updatePad(selected, { name });
                    }
                  }}
                />
                <label className="flex items-center gap-2">
                  Pad
                  <select
                    className="select select-sm w-18"
                    aria-label="Move to pad"
                    value={String(selected)}
                    onChange={(event) => swapPads(selected, Number(event.currentTarget.value))}
                  >
                    {Array.from({ length: KIT_SIZE }, (_, index) => (
                      <option key={index} value={String(index)}>
                        {PAD_DISPLAY_FROM_INDEX[index]}
                      </option>
                    ))}
                  </select>
                </label>
                {pad.waveform.channels.length > 1 && (
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      className="toggle toggle-sm toggle-primary"
                      checked={pad.isStereo}
                      onChange={(event) =>
                        updatePad(selected, { isStereo: event.currentTarget.checked })
                      }
                    />
                    Stereo
                  </label>
                )}
                <span className="opacity-70">{formatBytes(getKitPadSize(pad))}</span>
                <button
                  type="button"
                  className="btn btn-sm btn-square ml-auto"
                  aria-label="Remove from kit"
                  title="Remove from kit"
                  onClick={() => removePad(selected)}
                >
                  <Icon name="trash" className="size-4" />
                </button>
              </div>
              <TrimEditor
                key={pad.id}
                waveform={pad.waveform}
                sampleRate={KIT_SAMPLE_RATE}
                start={pad.start}
                end={pad.end}
                disabled={false}
                playRequest={playRequest}
                onChange={(range) => updatePad(selected, range)}
              />
            </div>
          ) : (
            <p className="py-6 text-center text-sm opacity-70">
              Drop audio files onto the pads, or use Add files. Only the part you trim to is sent to
              the device.
            </p>
          )}
        </section>

        <section className="card flex flex-col gap-3 border border-base-300 bg-base-100 p-3 md:p-4">
          <h2 className="font-semibold">Send to device</h2>
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="toggle toggle-sm toggle-primary"
              checked={willAssign}
              disabled={!canEdit}
              onChange={(event) => setShouldAssign(event.currentTarget.checked)}
            />
            {session && canEdit
              ? `Put them on the pads of project ${session.projectId}`
              : 'Put them on pads (choose a project at the top first)'}
          </label>
          {willAssign && (
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <GroupTabs value={group} onChange={setGroup} />
              <span className="opacity-70">Pads that are empty in the kit stay as they are.</span>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <label className="flex items-center gap-2">
              First sample slot
              <input
                type="number"
                className="input input-sm w-20 tabular-nums"
                min={1}
                max={MAX_SLOT}
                defaultValue={firstSlot}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.currentTarget.blur();
                  }
                }}
                onBlur={(event) => {
                  const value = Math.round(Number(event.currentTarget.value));
                  const slot = value >= 1 && value <= MAX_SLOT ? value : firstSlot;
                  event.currentTarget.value = String(slot);
                  setFirstSlot(slot);
                }}
              />
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                className="toggle toggle-sm toggle-primary"
                checked={shouldSkipUsed}
                onChange={(event) => setShouldSkipUsed(event.currentTarget.checked)}
              />
              Skip used slots
            </label>
          </div>
          {nodes && filled.length > 0 && (
            <p className="text-sm">
              {plan.isValid ? (
                <>
                  Slots {plannedSlots.join(', ')} ·{' '}
                  {newBytes > 0 ? `${formatBytes(newBytes)} to send` : 'already on the device'}
                  {plan.overwritten.length > 0 && (
                    <span className="text-error">
                      {' '}
                      · overwrites {plan.overwritten.length}{' '}
                      {plan.overwritten.length === 1 ? 'sample' : 'samples'}
                    </span>
                  )}
                </>
              ) : (
                <span className="text-error">
                  Not enough slots after {firstSlot}. Choose a lower first slot.
                </span>
              )}
            </p>
          )}
          {nodes && (
            <p className="text-sm opacity-70">
              {formatBytes(usedBytes)} used on the device. The EP-133 holds 64 or 128 MB, depending
              on the model.
            </p>
          )}
          {isTooBig && (
            <p className="text-sm text-error">
              This would go over {formatBytes(MAX_STORAGE_BYTES)}. Trim the kit or delete samples
              first.
            </p>
          )}
          {error && <p className="text-sm text-error">{error}</p>}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={!canSend}
              onClick={() => (plan.overwritten.length > 0 ? setIsWarningOpen(true) : send())}
            >
              <Icon name="export" className="size-4" />
              Send {filled.length} {filled.length === 1 ? 'sample' : 'samples'}
            </button>
            {!canWrite && <span className="text-sm opacity-70">Connect an EP-133 to send.</span>}
            {canWrite && !nodes && !error && (
              <span className="text-sm opacity-70">Reading sample list...</span>
            )}
          </div>
        </section>
      </div>

      {isWarningOpen && (
        <ReplaceWarning
          slots={plan.overwritten}
          library={library}
          isDelete={false}
          onConfirm={send}
          onClose={() => setIsWarningOpen(false)}
        />
      )}
    </div>
  );
}

export default KitBuilder;
