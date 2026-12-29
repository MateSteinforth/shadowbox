import { useAtomValue } from 'jotai';
import { savingStatusAtom } from '~/atoms/editor';
import Dialog from '~/components/ui/Dialog';

function SavingOverlay() {
  const status = useAtomValue(savingStatusAtom);

  if (!status) {
    return null;
  }

  return (
    <Dialog isOpen={true} onClose={() => {}} preventClose={true}>
      <output className="flex items-center gap-4">
        <span className="loading loading-spinner" />
        <div>
          <p className="font-medium">{status}</p>
          <p className="text-sm opacity-70">Keep the EP-133 connected and don't touch it.</p>
        </div>
      </output>
    </Dialog>
  );
}

export default SavingOverlay;
