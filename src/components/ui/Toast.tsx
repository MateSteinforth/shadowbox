import clsx from 'clsx';
import { useAtom } from 'jotai';
import { useEffect, useRef } from 'preact/hooks';
import { removeToastAtom, type ToastMessage, toastsAtom } from '../../atoms/toast';
import Button from './Button';

const TOAST_DURATION = 5000;
const ERROR_DURATION = 15000;

function ToastItem({ toast, onRemove }: { toast: ToastMessage; onRemove: (id: string) => void }) {
  const toastRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (toastRef.current) {
      toastRef.current.showPopover();
    }
  }, [toast.id]);

  useEffect(() => {
    const timer = setTimeout(
      () => {
        onRemove(toast.id);
      },
      toast.severity === 'error' ? ERROR_DURATION : TOAST_DURATION,
    );

    return () => clearTimeout(timer);
  }, [toast.id, onRemove]);

  return (
    <div
      ref={toastRef}
      popover
      className="fixed inset-auto left-1/2 max-md:bottom-18 md:top-16 m-0 w-[min(32rem,calc(100vw-2rem))] -translate-x-1/2 bg-transparent"
    >
      <div
        className={clsx(
          'alert flex items-center gap-4 border border-line',
          toast.severity === 'error' ? 'alert-error' : 'alert-success',
        )}
      >
        <p className="flex-1">{toast.message}</p>
        <Button
          variant="ghost"
          size="sm"
          aria-label="Close"
          onClick={() => onRemove(toast.id)}
          className="ml-auto"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </Button>
      </div>
    </div>
  );
}

function Toast() {
  const [toasts] = useAtom(toastsAtom);
  const [, removeToast] = useAtom(removeToastAtom);

  return (
    <>
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onRemove={removeToast} />
      ))}
    </>
  );
}

export default Toast;
