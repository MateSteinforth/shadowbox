import { useAtom, useAtomValue } from 'jotai';
import { useEffect, useState } from 'preact/hooks';
import { deviceSkuAtom } from '~/atoms/deviceSku';
import { workspaceOpenAtom } from '~/atoms/workspace';
import { SKU_EP133 } from '~/lib/constants';
import { initDevice } from '../lib/midi';
import { TEDevice } from '../lib/midi/types';
import DeviceContext from './DeviceContext';

const MAX_SEARCH_MS = 2_500;

async function hasMidiPermission() {
  try {
    const name = 'midi' as PermissionName;
    const status = await navigator.permissions.query({ name, sysex: true } as PermissionDescriptor);
    return status.state === 'granted';
  } catch {
    return false;
  }
}

function DeviceProvider({ children }: { children: preact.ComponentChildren }) {
  const isWorkspace = useAtomValue(workspaceOpenAtom);
  const [device, setDevice] = useState<TEDevice | null>(null);
  const [deviceError, setDeviceError] = useState<Error | null>(null);
  const [isSearching, setIsSearching] = useState(true);
  const [, setDeviceSku] = useAtom(deviceSkuAtom);

  useEffect(() => {
    const stopSearching = () => setIsSearching(false);
    const timer = setTimeout(stopSearching, MAX_SEARCH_MS);
    hasMidiPermission().then((isGranted) => {
      if (!isGranted) {
        stopSearching();
      }
    });

    initDevice({
      onDeviceFound: (deviceInfo) => {
        console.log('Device found:', deviceInfo);
        setDevice(deviceInfo);
        setDeviceSku(deviceInfo.sku);
      },
      onDeviceLost: () => {
        console.log('Device lost');
        setDevice(null);
        setDeviceSku(SKU_EP133);
      },
      onNoMidiAccess: (error) => {
        console.error('No MIDI access:', error);
        setDeviceError(error);
      },
    }).finally(stopSearching);

    return () => clearTimeout(timer);
  }, []);

  return (
    <DeviceContext.Provider
      value={{
        device: isWorkspace ? null : device,
        connectedDevice: device,
        error: deviceError,
        isSearching,
      }}
    >
      {children}
    </DeviceContext.Provider>
  );
}

export default DeviceProvider;
