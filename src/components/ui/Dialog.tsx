import clsx from 'clsx';
import { useEffect, useRef } from 'preact/hooks';

interface DialogProps {
  isOpen: boolean;
  onClose: () => void;
  children: any;
  className?: string;
  containerClassName?: string;
  preventClose?: boolean;
}

function Dialog({
  isOpen,
  onClose,
  children,
  className = '',
  containerClassName = '',
  preventClose = false,
}: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) {
      return;
    }

    if (isOpen) {
      dialog.showModal();
    } else {
      dialog.close();
    }
  }, [isOpen]);

  const handleCancel = (event: Event) => {
    if (preventClose) {
      event.preventDefault();
    }
  };

  const handleClose = () => {
    if (preventClose) {
      dialogRef.current?.showModal();
      return;
    }

    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      className={clsx(
        'fixed inset-0 m-auto h-fit w-[calc(100vw-1.5rem)] max-w-lg overflow-visible rounded-box bg-transparent text-base-content outline-none backdrop:bg-black/40',
        className,
      )}
      onCancel={handleCancel}
      onClose={handleClose}
    >
      <div
        className={clsx(
          'max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-box border border-base-300 bg-base-100 p-4 sm:p-6',
          containerClassName,
        )}
      >
        {children}
      </div>
    </dialog>
  );
}

export default Dialog;
