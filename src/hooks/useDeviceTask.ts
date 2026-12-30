import { useSetAtom } from 'jotai';
import { cancelSavingAtom, savingStatusAtom } from '~/atoms/editor';
import { deviceTransferAtom } from '~/atoms/workspace';
import { showToast } from '~/lib/toast';
import { AbortError } from '~/lib/utils';

function useDeviceTask() {
  const setSavingStatus = useSetAtom(savingStatusAtom);
  const setTransfer = useSetAtom(deviceTransferAtom);
  const setCancel = useSetAtom(cancelSavingAtom);

  return async (
    status: string,
    action: (onProgress: (status: string) => void, signal: AbortSignal) => Promise<void>,
    { canCancel = false, usesDevice = true } = {},
  ) => {
    const controller = new AbortController();
    let wakeLock: WakeLockSentinel | null = null;
    try {
      setTransfer(usesDevice);
      setSavingStatus(status);
      if (canCancel) {
        setCancel({ cancel: () => controller.abort() });
      }
      wakeLock = (await navigator.wakeLock?.request('screen').catch(() => null)) ?? null;
      await action(setSavingStatus, controller.signal);
    } catch (error) {
      if (error instanceof AbortError) {
        showToast('Cancelled', 'info');
      } else {
        console.error(error);
        showToast(error instanceof Error ? error.message : String(error), 'error');
      }
    } finally {
      setSavingStatus(null);
      setTransfer(false);
      setCancel(null);
      await wakeLock?.release().catch(() => undefined);
    }
  };
}

export default useDeviceTask;
