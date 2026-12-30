import { useAtomValue } from 'jotai';
import { silentDeviceAtom } from '~/atoms/deviceFault';
import useDevice from './useDevice';

function useConnectHint() {
  const { error } = useDevice();
  const silentDevice = useAtomValue(silentDeviceAtom);

  if (error) {
    return 'This browser cannot reach MIDI devices. Use Chrome or Edge on a computer or an Android phone, and allow MIDI access.';
  }
  if (silentDevice) {
    return `${silentDevice} is plugged in but does not answer. Turn it off, unplug the USB cable, plug it in and turn it on again.`;
  }
  return null;
}

export default useConnectHint;
