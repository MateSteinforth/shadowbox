import { useQuery } from '@tanstack/react-query';
import ConfirmDialog from '~/components/ui/ConfirmDialog';
import { SAMPLE_USAGE_KEY } from '~/hooks/useSoundLibrary';
import { findUsage } from '~/lib/editor/sampleStore';
import { SampleUse } from '~/lib/editor/soundWriter';
import { getPadDisplayName } from '~/lib/utils';
import { Sound } from '~/types/types';

const MAX_SHOWN_PADS = 4;

function formatUses(uses: SampleUse[]) {
  const shown = uses
    .slice(0, MAX_SHOWN_PADS)
    .map((use) => `project ${use.projectId} (${getPadDisplayName(use.group, use.pad)})`)
    .join(', ');
  const rest = uses.length - MAX_SHOWN_PADS;
  return rest > 0 ? `${shown} and ${rest} more` : shown;
}

function ReplaceWarning({
  slots,
  library,
  isDelete,
  onConfirm,
  onClose,
}: {
  slots: number[];
  library: Record<number, Sound>;
  isDelete: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const { data: usage, error } = useQuery({
    queryKey: SAMPLE_USAGE_KEY,
    queryFn: findUsage,
    staleTime: 0,
    gcTime: 0,
    networkMode: 'always',
    refetchOnWindowFocus: false,
    retry: false,
  });
  const noun = slots.length === 1 ? 'sample' : 'samples';
  const usedCount = slots.filter((slot) => usage?.uses.has(slot)).length;

  return (
    <ConfirmDialog
      title={`${isDelete ? 'Delete' : 'Overwrite'} ${slots.length} ${noun}?`}
      confirmLabel={isDelete ? 'Delete' : 'Overwrite'}
      isDisabled={!usage && !error}
      onConfirm={onConfirm}
      onClose={onClose}
    >
      <p>
        {isDelete
          ? 'This removes them for all projects.'
          : 'The old samples are lost, and every project that uses these slots plays the new ones.'}{' '}
        It cannot be undone. Only a whole-device backup contains samples.
      </p>
      <ul className="max-h-60 overflow-y-auto rounded-field border border-base-300">
        {slots.map((slot) => {
          const uses = usage?.uses.get(slot);
          return (
            <li key={slot} className="border-b border-base-300 px-3 py-2 last:border-b-0">
              <span className="font-medium">
                {slot} {library[slot]?.meta.name ?? ''}
              </span>
              {uses && <span className="block text-error">Used in {formatUses(uses)}</span>}
            </li>
          );
        })}
      </ul>
      {!usage && !error && (
        <output className="flex items-center gap-2">
          <span className="loading loading-spinner loading-sm" />
          Checking which projects use them...
        </output>
      )}
      {usage && usedCount === 0 && usage.unreadable.length === 0 && (
        <p>No saved project uses them.</p>
      )}
      {usage && usage.unreadable.length > 0 && (
        <p className="text-error">
          Could not check project {usage.unreadable.join(', ')}, so it may use them.
        </p>
      )}
      {error && (
        <p className="text-error">Could not check which projects use them: {error.message}</p>
      )}
    </ConfirmDialog>
  );
}

export default ReplaceWarning;
