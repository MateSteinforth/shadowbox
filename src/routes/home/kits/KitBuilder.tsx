import { useAtomValue, useSetAtom } from 'jotai';
import { useMemo, useRef, useState } from 'preact/hooks';
import { useLocation } from 'wouter-preact';
import { padGroupAtom, padSelectionAtom, savingStatusAtom } from '~/atoms/editor';
import { workspaceOpenAtom } from '~/atoms/workspace';
import Icon from '~/components/Icon';
import useEditor from '~/hooks/useEditor';
import useFollowDevice from '~/hooks/useFollowDevice';
import useKit from '~/hooks/useKit';
import useSendSamples from '~/hooks/useSendSamples';
import useSoundLibrary from '~/hooks/useSoundLibrary';
import {
  DEFAULT_FIRST_SLOT,
  getKitPadFrames,
  getKitPadSize,
  MAX_FRAMES,
  MAX_SLOT,
  MAX_STORAGE_BYTES,
  planSlots,
} from '~/lib/editor/kit';
import { formatBytes, getSoundIdFromNode } from '~/lib/editor/samples';
import { PATHS } from '~/lib/paths';
import PadsLayout from '../pads/PadsLayout';
import KitPadEditor from './KitPadEditor';
import KitTools from './KitTools';
import ReplaceWarning from './ReplaceWarning';

function KitBuilder() {
  const {
    kit,
    selected,
    setSelected,
    addFiles,
    updatePad,
    updateAll,
    placeSlices,
    removePad,
    swapPads,
    clear,
    setKit,
  } = useKit();
  const group = useAtomValue(padGroupAtom);
  const [firstSlot, setFirstSlot] = useState(DEFAULT_FIRST_SLOT);
  const [shouldSkipUsed, setShouldSkipUsed] = useState(true);
  const [shouldAssign, setShouldAssign] = useState(true);
  const [isWarningOpen, setIsWarningOpen] = useState(false);
  const [playRequest, setPlayRequest] = useState(0);
  const savingStatus = useAtomValue(savingStatusAtom);
  const isWorkspace = useAtomValue(workspaceOpenAtom);
  const { send } = useSendSamples();
  const setPadSelection = useSetAtom(padSelectionAtom);
  const [, navigate] = useLocation();
  const { session, canEdit } = useEditor();
  const { nodes, usedBytes, library, canWrite, error } = useSoundLibrary({
    shouldLoadNames: isWarningOpen,
  });
  const inputRef = useRef<HTMLInputElement>(null);

  useFollowDevice({
    onPlayed: (_group, index) => {
      setPlayRequest(0);
      setSelected(index);
    },
  });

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
  const isTooLong = filled.some((item) => getKitPadFrames(item) > MAX_FRAMES);
  const plannedSlots = plan.slots.filter((slot) => slot !== null);
  const willAssign = shouldAssign && canEdit;
  const canSend =
    canWrite &&
    !!nodes &&
    filled.length > 0 &&
    plan.isValid &&
    !isTooBig &&
    !isTooLong &&
    !savingStatus;

  const handleSend = async () => {
    setIsWarningOpen(false);
    const firstPad = kit.findIndex((item) => item !== null);
    const isSent = await send(
      kit,
      plan,
      willAssign ? { group, firstPad: 0 } : null,
      (soundsByIndex) =>
        setKit((current) =>
          current.map((item, index) => {
            const sound = soundsByIndex.get(index);
            return item && sound ? { ...item, sentSlot: sound.id } : item;
          }),
        ),
    );
    if (isSent && willAssign) {
      setPadSelection({ group, pads: [firstPad] });
      navigate(PATHS.PADS);
    }
  };

  const tiles = kit.map((item) => ({
    name: item?.name ?? '',
    isInMuteGroup: false,
    isMissing: false,
  }));

  return (
    <PadsLayout
      tiles={tiles}
      pressed={(index) => index === selected}
      onPress={(index) => {
        setSelected(index);
        if (kit[index]) {
          setPlayRequest(playRequest + 1);
        }
      }}
      onDropFiles={(index, files) => addFiles(files, index)}
      controls={
        <>
          <div className="flex flex-wrap gap-2">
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
          {filled.length > 0 && <KitTools kit={kit} updateAll={updateAll} />}
        </>
      }
    >
      <section className="card border border-base-300 bg-base-100 p-3 md:p-4">
        {pad ? (
          <KitPadEditor
            key={pad.id}
            pad={pad}
            index={selected}
            kit={kit}
            playRequest={playRequest}
            onChange={(change) => updatePad(selected, change)}
            onMove={(target) => swapPads(selected, target)}
            onRemove={() => removePad(selected)}
            onSlice={(slices) => {
              setPlayRequest(0);
              placeSlices(slices);
            }}
          />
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
            ? `Put them on group ${group.toUpperCase()} of project ${session.projectId}`
            : 'Put them on pads (choose a project at the top first)'}
        </label>
        {willAssign && (
          <p className="text-sm opacity-70">Pads that are empty in the kit stay as they are.</p>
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
                {newBytes > 0 ? `${formatBytes(newBytes)} to send` : 'already stored'}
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
            {formatBytes(usedBytes)} used. The EP-133 holds 64 or 128 MB, depending on the model.
          </p>
        )}
        {isTooBig && (
          <p className="text-sm text-error">
            This would go over {formatBytes(MAX_STORAGE_BYTES)}. Trim the kit or delete samples
            first.
          </p>
        )}
        {isTooLong && (
          <p className="text-sm text-error">
            A sample is too long after tuning. Trim it to less than 5 minutes.
          </p>
        )}
        {error && <p className="text-sm text-error">{error}</p>}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={!canSend}
            onClick={() => (plan.overwritten.length > 0 ? setIsWarningOpen(true) : handleSend())}
          >
            <Icon name="export" className="size-4" />
            {isWorkspace ? 'Store' : 'Send'} {filled.length}{' '}
            {filled.length === 1 ? 'sample' : 'samples'}
          </button>
          {!canWrite && (
            <span className="text-sm opacity-70">
              Connect an EP-133 or open a workspace on the Start page.
            </span>
          )}
          {canWrite && !nodes && !error && (
            <span className="text-sm opacity-70">Reading sample list...</span>
          )}
        </div>
      </section>

      {isWarningOpen && (
        <ReplaceWarning
          slots={plan.overwritten}
          library={library}
          isDelete={false}
          onConfirm={handleSend}
          onClose={() => setIsWarningOpen(false)}
        />
      )}
    </PadsLayout>
  );
}

export default KitBuilder;
