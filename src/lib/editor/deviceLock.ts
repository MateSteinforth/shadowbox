import { DeviceFaultError, getDeviceFault } from '../midi/fault';
import { waitForFlood } from '../midi/flood';
import { waitForOtherApps } from '../midi/others';

const LOCK_NAME = 'ep133-device';

let queue: Promise<unknown> = Promise.resolve();

async function runAlone<T>(task: () => Promise<T>) {
  await waitForOtherApps();
  await waitForFlood();
  return task();
}

export function withDevice<T>(task: () => Promise<T>): Promise<T> {
  const run = async (): Promise<T> => {
    const fault = getDeviceFault();
    if (fault) {
      throw new DeviceFaultError(fault);
    }
    if (!navigator.locks) {
      return runAlone(task);
    }
    return (await navigator.locks.request(LOCK_NAME, () => runAlone(task))) as T;
  };
  const result = queue.then(run, run);
  queue = result.catch(() => undefined);
  return result;
}

export function holdDevice() {
  return new Promise<() => void>((resolve, reject) => {
    withDevice(
      () =>
        new Promise<void>((release) => {
          resolve(release);
        }),
    ).catch(reject);
  });
}
