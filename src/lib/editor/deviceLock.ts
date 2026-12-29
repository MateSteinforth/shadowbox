import { DeviceFaultError, getDeviceFault } from '../midi/fault';

const LOCK_NAME = 'ep133-device';

let queue: Promise<unknown> = Promise.resolve();

export function withDevice<T>(task: () => Promise<T>): Promise<T> {
  const run = async (): Promise<T> => {
    const fault = getDeviceFault();
    if (fault) {
      throw new DeviceFaultError(fault);
    }
    if (!navigator.locks) {
      return task();
    }
    return (await navigator.locks.request(LOCK_NAME, () => task())) as T;
  };
  const result = queue.then(run, run);
  queue = result.catch(() => undefined);
  return result;
}
