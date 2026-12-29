import { Kit } from './kit';

const DB_NAME = 'ep-kits';
const STORE = 'kits';
const DRAFT_KEY = 'draft';

function openDb() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDb();

  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const request = action(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

export async function loadKitDraft(): Promise<Kit | undefined> {
  const kit = await run<Kit | undefined>('readonly', (store) => store.get(DRAFT_KEY));
  return kit?.map((pad) => (pad ? { ...pad, gain: pad.gain ?? null, tune: pad.tune ?? 0 } : null));
}

export function saveKitDraft(kit: Kit) {
  return run('readwrite', (store) => store.put(kit, DRAFT_KEY));
}
