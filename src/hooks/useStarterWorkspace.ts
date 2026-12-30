import { useEffect, useRef } from 'preact/hooks';
import {
  deviceBusyAtom,
  editorSessionAtom,
  exportBusyAtom,
  savingStatusAtom,
  transportAtom,
} from '~/atoms/editor';
import { starterWorkspaceAtom, workspaceOpenAtom } from '~/atoms/workspace';
import { store } from '~/lib/store';
import { showToast } from '~/lib/toast';
import useDevice from './useDevice';
import useWorkspace from './useWorkspace';

function isStarterUnused() {
  const session = store.get(editorSessionAtom);
  const isBusy =
    !!store.get(deviceBusyAtom) ||
    store.get(exportBusyAtom) ||
    !!store.get(savingStatusAtom) ||
    !!store.get(transportAtom);
  return (
    store.get(starterWorkspaceAtom) && !isBusy && (!session || session.doc === session.base.doc)
  );
}

function useStarterWorkspace() {
  const { connectedDevice, isSearching } = useDevice();
  const { openStarter, close } = useWorkspace();
  const hasStarted = useRef(false);
  const isStarterSession = useRef(false);
  const deviceRef = useRef(connectedDevice);
  deviceRef.current = connectedDevice;

  useEffect(() => {
    if (hasStarted.current || (isSearching && !store.get(workspaceOpenAtom))) {
      return;
    }
    hasStarted.current = true;
    if (!connectedDevice || store.get(workspaceOpenAtom)) {
      openStarter(() => !deviceRef.current)
        .then(() => {
          isStarterSession.current = store.get(starterWorkspaceAtom);
        })
        .catch(console.error);
    }
  }, [isSearching, connectedDevice]);

  useEffect(() => {
    if (!connectedDevice || !store.get(workspaceOpenAtom)) {
      return;
    }
    if (isStarterUnused()) {
      close();
    } else if (isStarterSession.current) {
      showToast(
        'EP-133 connected. Your workspace stays open. Switch to the device on the Start page.',
        'info',
      );
    }
  }, [connectedDevice]);
}

export default useStarterWorkspace;
