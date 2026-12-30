import { InstallPrompt, installPromptAtom } from '~/atoms/appStatus';
import { checkPersistence, requestPersistence } from './persistence';
import { store } from './store';

export function isInstalledApp() {
  return window.matchMedia('(display-mode: standalone)').matches;
}

export function watchInstall() {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    store.set(installPromptAtom, event as InstallPrompt);
  });
  window.addEventListener('appinstalled', () => {
    store.set(installPromptAtom, null);
    requestPersistence();
  });
  if (isInstalledApp()) {
    requestPersistence();
  } else {
    checkPersistence();
  }
}

export async function installApp() {
  const event = store.get(installPromptAtom);
  if (!event) {
    return;
  }
  store.set(installPromptAtom, null);
  await event.prompt();
}
