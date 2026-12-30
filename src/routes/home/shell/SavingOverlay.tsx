import { useAtom, useAtomValue } from 'jotai';
import { cancelSavingAtom, savingStatusAtom } from '~/atoms/editor';
import { deviceTransferAtom, workspaceOpenAtom } from '~/atoms/workspace';
import Dialog from '~/components/ui/Dialog';

function SavingOverlay() {
  const status = useAtomValue(savingStatusAtom);
  const isWorkspace = useAtomValue(workspaceOpenAtom);
  const usesDevice = useAtomValue(deviceTransferAtom) || !isWorkspace;
  const [cancelSaving, setCancelSaving] = useAtom(cancelSavingAtom);

  if (!status) {
    return null;
  }

  return (
    <Dialog isOpen={true} onClose={() => {}} preventClose={true}>
      <div className="flex items-center gap-4">
        <span className="loading loading-spinner" />
        <output className="min-w-0 flex-1">
          <p className="font-medium tabular-nums">{status}</p>
          {usesDevice && (
            <p className="text-sm opacity-70">Keep the EP-133 connected and don't touch it.</p>
          )}
        </output>
        {cancelSaving && (
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              cancelSaving.cancel();
              setCancelSaving(null);
            }}
          >
            Cancel
          </button>
        )}
      </div>
    </Dialog>
  );
}

export default SavingOverlay;
