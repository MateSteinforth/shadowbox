import { createContext } from 'preact';
import { TEDevice } from '../lib/midi/types';

const DeviceContext = createContext<{
  device: TEDevice | null;
  connectedDevice: TEDevice | null;
  error: Error | null;
}>({
  device: null,
  connectedDevice: null,
  error: null,
});

export default DeviceContext;
