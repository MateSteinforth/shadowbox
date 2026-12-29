import { ComponentChildren } from 'preact';
import Dialog from './Dialog';

function ConfirmDialog({
  title,
  confirmLabel,
  isDisabled = false,
  children,
  onConfirm,
  onClose,
}: {
  title: string;
  confirmLabel: string;
  isDisabled?: boolean;
  children: ComponentChildren;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog isOpen={true} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">{title}</h2>
        <div className="flex flex-col gap-3 text-sm">{children}</div>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-error" disabled={isDisabled} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </Dialog>
  );
}

export default ConfirmDialog;
