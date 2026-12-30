import { getDeviceInputPort } from '../midi/device';
import { DeviceFaultError, isDebugFrame } from '../midi/fault';

const NOTE_ON = 0x90;
const LISTEN_MS = 1_200;

export { DeviceFaultError };

export function createDeviceMonitor() {
  const input = getDeviceInputPort();
  let noteCount = 0;
  let fault: string | null = null;

  if (!input) {
    throw new Error('EP-133 is not connected.');
  }

  const handleMessage = (event: MIDIMessageEvent) => {
    const { data } = event;
    if (!data || data.length === 0) {
      return;
    }

    if ((data[0] & 0xf0) === NOTE_ON && data[2] > 0) {
      noteCount += 1;
    }

    if (isDebugFrame(data)) {
      fault = new TextDecoder().decode(data.subarray(6, data.length - 1)).trim();
    }
  };

  input.addEventListener('midimessage', handleMessage);

  return {
    resetNotes: () => {
      noteCount = 0;
    },
    getNoteCount: () => noteCount,
    hasFault: () => fault !== null,
    assertHealthy: () => {
      if (fault !== null) {
        throw new DeviceFaultError(`The device reported an internal error (${fault}).`);
      }
    },
    dispose: () => {
      input.removeEventListener('midimessage', handleMessage);
    },
  };
}

export type DeviceMonitor = ReturnType<typeof createDeviceMonitor>;

export async function checkDeviceIsIdle(monitor: DeviceMonitor) {
  monitor.resetNotes();
  await new Promise((resolve) => setTimeout(resolve, LISTEN_MS));
  monitor.assertHealthy();
  if (monitor.getNoteCount() > 0) {
    throw new Error('The EP-133 is playing, so nothing was sent. Stop it and try again.');
  }
}
