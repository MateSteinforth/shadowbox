import { starterWorkspaceAtom, workspaceOpenAtom } from '~/atoms/workspace';
import { createDatabase } from '~/lib/database';
import { isSameArchive, loadEditorBase } from '~/lib/editor/doc';
import { PakProject, PakSound } from '~/lib/editor/pak';
import { getBpm } from '~/lib/editor/projectSettings';
import { TESoundMetadata } from '~/lib/midi/types';
import { crc32 } from '~/lib/midi/utils';
import { requestPersistence } from '~/lib/persistence';
import { store } from '~/lib/store';
import { Sound } from '~/types/types';
import { completeProject, isEmptyProject } from './blank';
import { createStarterContent } from './starter';

export type StarterState = 'untouched' | 'used' | 'none';

type WorkspaceInfo = { createdAt: number; starter?: StarterState };

type StoredProject = { projectId: number; data: Uint8Array };

type StoredSound = Omit<PakSound, 'pcm'> & { size: number; crc: number };

const INFO_KEY = 'info';
const run = createDatabase('ep-workspace', 'items');

function getProjectKey(projectId: number) {
  return `project-${projectId}`;
}

function getSoundKey(slot: number) {
  return `sound-${String(slot).padStart(3, '0')}`;
}

function getPcmKey(slot: number) {
  return `pcm-${String(slot).padStart(3, '0')}`;
}

function getRange(prefix: string) {
  return IDBKeyRange.bound(prefix, `${prefix}~`);
}

export function isWorkspaceOpen() {
  return store.get(workspaceOpenAtom);
}

export async function getWorkspaceInfo() {
  return (await run<WorkspaceInfo | undefined>('readonly', (db) => db.get(INFO_KEY))) ?? null;
}

function writeSound(db: IDBObjectStore, { pcm, ...sound }: PakSound) {
  const stored: StoredSound = { ...sound, size: pcm.length, crc: crc32(pcm) };
  db.put(pcm, getPcmKey(sound.slot));
  return db.put(stored, getSoundKey(sound.slot));
}

export async function ensureWorkspace() {
  const info = await getWorkspaceInfo();
  if (info?.starter) {
    return;
  }
  const keyCount = await run<number>('readonly', (db) => db.count());
  const isEmpty = keyCount === (info ? 1 : 0);
  const content = isEmpty ? createStarterContent() : null;
  await run<IDBValidKey>('readwrite', (db) => {
    if (content) {
      db.put(content.project, getProjectKey(content.project.projectId));
      for (const sound of content.sounds) {
        writeSound(db, sound);
      }
    }
    return db.put(
      { createdAt: info?.createdAt ?? Date.now(), starter: content ? 'untouched' : 'none' },
      INFO_KEY,
    );
  });
}

async function keepStarterWorkspace() {
  if (store.get(starterWorkspaceAtom)) {
    store.set(workspaceOpenAtom, true);
    requestPersistence();
  }
  const info = await getWorkspaceInfo();
  if (info?.starter === 'untouched') {
    await run('readwrite', (db) => db.put({ ...info, starter: 'used' }, INFO_KEY));
  }
}

export async function createStarterWorkspace() {
  const { project, sounds } = createStarterContent();
  await createWorkspace([project], sounds, 'untouched');
}

export async function createWorkspace(
  projects: PakProject[],
  sounds: PakSound[],
  starter: StarterState = 'none',
) {
  await requestPersistence();
  await run<IDBValidKey>('readwrite', (db) => {
    db.clear();
    for (const project of projects) {
      if (!isEmptyProject(project.data)) {
        db.put(project, getProjectKey(project.projectId));
      }
    }
    for (const sound of sounds) {
      writeSound(db, sound);
    }
    return db.put({ createdAt: Date.now(), starter }, INFO_KEY);
  });
}

export function listWorkspaceProjects() {
  return run<StoredProject[]>('readonly', (db) => db.getAll(getRange('project-')));
}

function readStoredProject(projectId: number) {
  return run<StoredProject | undefined>('readonly', (db) => db.get(getProjectKey(projectId)));
}

export async function readWorkspaceProject(projectId: number) {
  return completeProject((await readStoredProject(projectId))?.data ?? null);
}

export async function writeWorkspaceProject(
  projectId: number,
  data: Uint8Array,
  expected: Uint8Array | null = null,
) {
  await keepStarterWorkspace();
  if (expected && !isSameArchive(expected, await readWorkspaceProject(projectId))) {
    throw new Error(
      'This project was changed in another tab. Your last change here was not saved. Reload the page to continue.',
    );
  }
  await run('readwrite', (db) => db.put({ projectId, data }, getProjectKey(projectId)));
}

export async function clearWorkspaceProject(projectId: number) {
  await keepStarterWorkspace();
  await run('readwrite', (db) => db.delete(getProjectKey(projectId)));
}

export function listStoredSounds() {
  return run<StoredSound[]>('readonly', (db) => db.getAll(getRange('sound-')));
}

export function toWorkspaceSound({
  slot,
  name,
  channels,
  sampleRate,
  settings,
  size,
  crc,
}: StoredSound): Sound {
  const meta: TESoundMetadata = {
    'sound.loopstart': -1,
    'sound.loopend': -1,
    'sound.amplitude': 100,
    'sound.playmode': 'oneshot',
    'sound.pan': 0,
    'sound.pitch': 0,
    'sound.rootnote': 60,
    'time.mode': 'off',
    'sound.bpm': 0,
    'envelope.attack': 0,
    'envelope.release': 255,
    ...settings,
    channels,
    samplerate: sampleRate,
    format: 's16',
    crc,
    name,
  };
  return {
    id: slot,
    meta,
    fileNode: {
      nodeId: slot,
      flags: 0,
      fileName: `/sounds/${String(slot).padStart(3, '0')}.pcm`,
      fileType: 'file',
      fileSize: size,
    },
  };
}

export async function readWorkspaceSound(slot: number) {
  const sound = await run<StoredSound | undefined>('readonly', (db) => db.get(getSoundKey(slot)));
  return sound ? toWorkspaceSound(sound) : null;
}

export async function readWorkspacePcm(slot: number) {
  const pcm = await run<Uint8Array | undefined>('readonly', (db) => db.get(getPcmKey(slot)));
  if (!pcm) {
    throw new Error(`Sample ${slot} is not in the workspace.`);
  }
  return pcm;
}

export async function writeWorkspaceSounds(sounds: PakSound[]) {
  const [first, ...others] = sounds;
  if (!first) {
    return;
  }
  await keepStarterWorkspace();
  await run<IDBValidKey>('readwrite', (db) => {
    for (const sound of others) {
      writeSound(db, sound);
    }
    return writeSound(db, first);
  });
}

export async function deleteWorkspaceSounds(slots: number[]) {
  await keepStarterWorkspace();
  await run('readwrite', (db) => {
    for (const slot of slots) {
      db.delete(getPcmKey(slot));
      db.delete(getSoundKey(slot));
    }
    return db.count();
  });
}

export async function readWorkspaceContent(): Promise<{
  projects: PakProject[];
  sounds: PakSound[];
}> {
  const projects = await listWorkspaceProjects();
  const sounds: PakSound[] = [];
  for (const { size: _size, crc: _crc, ...sound } of await listStoredSounds()) {
    sounds.push({ ...sound, pcm: await readWorkspacePcm(sound.slot) });
  }
  return { projects, sounds };
}

export async function loadWorkspaceOverview() {
  const info = await getWorkspaceInfo();
  if (!info) {
    return null;
  }
  const [projects, sounds] = await Promise.all([listWorkspaceProjects(), listStoredSounds()]);
  return {
    starter: info.starter ?? 'none',
    projects: projects.map(({ projectId, data }) => {
      const { doc } = loadEditorBase(data);
      return {
        projectId,
        bpm: doc.settings ? getBpm(doc.settings) : null,
        patterns: Object.keys(doc.patterns).length,
      };
    }),
    soundCount: sounds.length,
    usedBytes: sounds.reduce((sum, { size }) => sum + size, 0),
  };
}
