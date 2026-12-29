import { DeviceFaultError } from '../stems/deviceMonitor';

let queue: Promise<unknown> = Promise.resolve();
let isFaulted = false;

export function clearDeviceFault() {
  isFaulted = false;
}

export function blockDevice() {
  isFaulted = true;
}

export function withDevice<T>(task: () => Promise<T>): Promise<T> {
  const run = async () => {
    if (isFaulted) {
      throw new DeviceFaultError(
        'The device reported an error. Turn it off and on again before you continue.',
      );
    }
    try {
      return await task();
    } catch (error) {
      if (error instanceof DeviceFaultError) {
        blockDevice();
      }
      throw error;
    }
  };
  const result = queue.then(run, run);
  queue = result.catch(() => undefined);
  return result;
}
