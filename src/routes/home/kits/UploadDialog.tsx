import { useAtomValue } from 'jotai';
import { useEffect, useState } from 'preact/hooks';
import { savingStatusAtom } from '~/atoms/editor';
import Icon from '~/components/Icon';
import Dialog from '~/components/ui/Dialog';
import useSendSamples from '~/hooks/useSendSamples';
import {
  createKitPad,
  DEFAULT_FIRST_SLOT,
  getKitPadSize,
  KIT_SAMPLE_RATE,
  KitPad,
  MAX_SLOT,
  MAX_STORAGE_BYTES,
  planSlots,
} from '~/lib/editor/kit';
import { formatBytes, getSoundIdFromNode } from '~/lib/editor/samples';
import { TEFileNode } from '~/lib/midi/types';
import { Sound } from '~/types/types';
import ReplaceWarning from './ReplaceWarning';

function UploadDialog({
  files,
  nodes,
  library,
  usedBytes,
  onClose,
}: {
  files: File[];
  nodes: TEFileNode[];
  library: Record<number, Sound>;
  usedBytes: number;
  onClose: () => void;
}) {
  const [samples, setSamples] = useState<KitPad[]>([]);
  const [readCount, setReadCount] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);
  const [firstSlot, setFirstSlot] = useState(DEFAULT_FIRST_SLOT);
  const [shouldSkipUsed, setShouldSkipUsed] = useState(true);
  const [isWarningOpen, setIsWarningOpen] = useState(false);
  const savingStatus = useAtomValue(savingStatusAtom);
  const { send } = useSendSamples();

  useEffect(() => {
    let isCancelled = false;
    const read = async () => {
      for (const file of files) {
        try {
          const sample = await createKitPad(file);
          if (isCancelled) {
            return;
          }
          setSamples((current) => [...current, sample]);
        } catch (error) {
          if (isCancelled) {
            return;
          }
          const message = error instanceof Error ? error.message : String(error);
          setErrors((current) => [...current, message]);
        }
        setReadCount((current) => current + 1);
      }
    };
    read();

    return () => {
      isCancelled = true;
    };
  }, [files]);

  const usedSizes = new Map(nodes.map((node) => [getSoundIdFromNode(node), node.fileSize]));
  const plan = planSlots({ kit: samples, firstSlot, shouldSkipUsed, usedSizes });
  const newBytes = samples.reduce(
    (sum, sample, index) => sum + (plan.reused[index] === null ? getKitPadSize(sample) : 0),
    0,
  );
  const freedBytes = plan.overwritten.reduce((sum, slot) => sum + (usedSizes.get(slot) ?? 0), 0);
  const isTooBig = usedBytes - freedBytes + newBytes > MAX_STORAGE_BYTES;
  const isReading = readCount < files.length;
  const overwritten = new Set(plan.overwritten);

  const handleSend = async () => {
    setIsWarningOpen(false);
    const isSent = await send(samples, plan, null, (soundsByIndex) =>
      setSamples((current) =>
        current.map((sample, index) => ({
          ...sample,
          sentSlot: soundsByIndex.get(index)?.id ?? sample.sentSlot,
        })),
      ),
    );
    if (isSent) {
      onClose();
    }
  };

  if (savingStatus) {
    return null;
  }

  if (isWarningOpen) {
    return (
      <ReplaceWarning
        slots={plan.overwritten}
        library={library}
        isDelete={false}
        onConfirm={handleSend}
        onClose={() => setIsWarningOpen(false)}
      />
    );
  }

  return (
    <Dialog isOpen={true} onClose={onClose}>
      <div className="flex flex-col gap-3 text-sm">
        <h2 className="text-lg font-semibold">Upload to the device</h2>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <label className="flex items-center gap-2">
            First slot
            <input
              type="number"
              className="input input-sm w-20 tabular-nums"
              aria-label="First slot"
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
        <ul
          className="max-h-[45dvh] divide-y divide-base-300 overflow-y-auto rounded-field border border-base-300"
          aria-label="Files to upload"
        >
          {samples.map((sample, index) => {
            const slot = plan.slots[index];
            return (
              <li key={sample.id} className="flex items-center gap-3 px-3 py-1">
                <span className="w-8 shrink-0 text-right font-medium tabular-nums">
                  {slot !== null && slot <= MAX_SLOT ? slot : '–'}
                </span>
                <span className="min-w-0 flex-1 truncate">
                  {sample.name}
                  {slot !== null && overwritten.has(slot) && (
                    <span className="block truncate text-error">
                      overwrites {library[slot]?.meta.name ?? 'a sample'}
                    </span>
                  )}
                </span>
                <span className="shrink-0 tabular-nums opacity-70">
                  {((sample.end - sample.start) / KIT_SAMPLE_RATE).toFixed(2)} s
                </span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm btn-square"
                  aria-label={`Do not upload ${sample.name}`}
                  onClick={() => setSamples((current) => current.filter((item) => item !== sample))}
                >
                  <Icon name="minus" className="size-4" />
                </button>
              </li>
            );
          })}
        </ul>
        {isReading && (
          <output className="opacity-70">
            Reading files: {readCount} of {files.length}
          </output>
        )}
        {errors.map((error) => (
          <p key={error} className="text-error">
            {error}
          </p>
        ))}
        {!plan.isValid && (
          <p className="text-error">
            Not enough slots after {firstSlot}. Choose a lower first slot.
          </p>
        )}
        {isTooBig && (
          <p className="text-error">
            This would go over {formatBytes(MAX_STORAGE_BYTES)}. Remove some files first.
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-auto opacity-70">{formatBytes(newBytes)} to send</span>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={samples.length === 0 || isReading || !plan.isValid || isTooBig}
            onClick={() => (plan.overwritten.length > 0 ? setIsWarningOpen(true) : handleSend())}
          >
            Upload {samples.length} {samples.length === 1 ? 'sample' : 'samples'}
          </button>
        </div>
      </div>
    </Dialog>
  );
}

export default UploadDialog;
