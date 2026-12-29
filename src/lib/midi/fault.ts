import { deviceFaultAtom } from '~/atoms/deviceFault';
import { logDevice } from '../deviceLog';
import { store } from '../store';
import {
  MIDI_SYSEX_START,
  TE_MIDI_ID_0,
  TE_MIDI_ID_1,
  TE_MIDI_ID_2,
  TE_SYSEX_DEBUG,
} from './constants';

export class DeviceFaultError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DeviceFaultError';
  }
}

export function getDeviceFault() {
  return store.get(deviceFaultAtom);
}

export function blockDevice(reason: string) {
  if (getDeviceFault()) {
    return;
  }
  logDevice(`STOPPED: ${reason} Nothing more is sent until the device reconnects.`);
  store.set(deviceFaultAtom, reason);
}

export function clearDeviceFault() {
  store.set(deviceFaultAtom, null);
}

export function isDebugFrame(data: Uint8Array) {
  return (
    data[0] === MIDI_SYSEX_START &&
    data[1] === TE_MIDI_ID_0 &&
    data[2] === TE_MIDI_ID_1 &&
    data[3] === TE_MIDI_ID_2 &&
    data[5] === TE_SYSEX_DEBUG
  );
}
