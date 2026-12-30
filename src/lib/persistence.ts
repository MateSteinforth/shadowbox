import { storagePersistedAtom } from '~/atoms/appStatus';
import { store } from './store';

export async function checkPersistence() {
  const isPersisted = (await navigator.storage?.persisted?.().catch(() => false)) ?? false;
  store.set(storagePersistedAtom, isPersisted);
  return isPersisted;
}

export async function requestPersistence() {
  if (await checkPersistence()) {
    return;
  }
  const isPersisted = (await navigator.storage?.persist?.().catch(() => false)) ?? false;
  store.set(storagePersistedAtom, isPersisted);
}
