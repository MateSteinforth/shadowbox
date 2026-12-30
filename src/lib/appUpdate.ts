import { registerSW } from 'virtual:pwa-register';
import { offlineReadyAtom } from '~/atoms/appStatus';
import { swUpdateAvailableAtom } from '~/atoms/swUpdate';
import { store } from './store';

let isRequested = false;
let isActivated = false;
let activate: () => Promise<void> = async () => {};

export function watchAppUpdate() {
  activate = registerSW({
    immediate: true,
    onNeedRefresh() {
      store.set(swUpdateAvailableAtom, true);
    },
    onNeedReload() {
      isActivated = true;
      if (isRequested) {
        window.location.reload();
      }
    },
    onOfflineReady() {
      store.set(offlineReadyAtom, true);
    },
    onRegisteredSW(_url, registration) {
      if (registration?.active) {
        store.set(offlineReadyAtom, true);
      }
    },
  });
}

export async function updateApp() {
  if (isActivated) {
    window.location.reload();
    return;
  }
  isRequested = true;
  await activate();
}
