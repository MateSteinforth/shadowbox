import { requestPersistence } from '~/lib/persistence';

const DB_NAME = 'ep-backups';
const STORE = 'backups';
const MAX_BACKUPS = 40;
const RECENT_MS = 10 * 60_000;

export type ProjectBackup = {
  id: number;
  projectId: number;
  createdAt: number;
  data: Uint8Array;
};

function openDb() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function runTransaction<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
) {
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

export async function listBackups() {
  const backups = await runTransaction<ProjectBackup[]>('readonly', (store) => store.getAll());
  return backups.sort((a, b) => b.createdAt - a.createdAt);
}

export async function deleteBackup(id: number) {
  await runTransaction('readwrite', (store) => store.delete(id));
}

export async function addBackup(projectId: number, data: Uint8Array) {
  await requestPersistence();
  const id = (await runTransaction('readwrite', (store) =>
    store.add({ projectId, createdAt: Date.now(), data: data.slice() }),
  )) as number;

  const stored = await runTransaction<ProjectBackup>('readonly', (store) => store.get(id));
  if (!stored || stored.data.length !== data.length) {
    throw new Error('The backup could not be stored. Nothing was written to the device.');
  }

  const backups = await listBackups();
  for (const backup of backups.slice(MAX_BACKUPS)) {
    await deleteBackup(backup.id);
  }

  return stored;
}

export async function dropRecentBackup(backup: ProjectBackup) {
  const backups = await listBackups();
  const hasRecent = backups.some(
    ({ id, projectId, createdAt }) =>
      id !== backup.id &&
      projectId === backup.projectId &&
      createdAt <= backup.createdAt &&
      backup.createdAt - createdAt < RECENT_MS,
  );
  if (hasRecent) {
    await deleteBackup(backup.id);
  }
}

export function downloadBackup(backup: ProjectBackup) {
  const url = URL.createObjectURL(
    new Blob([new Uint8Array(backup.data)], { type: 'application/x-tar' }),
  );
  const date = new Date(backup.createdAt).toISOString().slice(0, 16).replace(/[T:]/g, '-');
  const link = document.createElement('a');
  link.href = url;
  link.download = `ep133-project-${String(backup.projectId).padStart(2, '0')}-${date}.tar`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
