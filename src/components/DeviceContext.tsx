import { createContext } from 'preact';
import { TEDevice } from '../lib/midi/types';

const DeviceContext = createContext<{
  device: TEDevice | null;
  connectedDevice: TEDevice | null;
  error: Error | null;
  isSearching: boolean;
}>({
  device: null,
  connectedDevice: null,
  error: null,
  isSearching: false,
});

export default DeviceContext;
