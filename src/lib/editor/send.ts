import {
  deviceBusyAtom,
  editorSessionAtom,
  exportBusyAtom,
  sendErrorAtom,
  sendStatusAtom,
} from '~/atoms/editor';
import { logDevice } from '~/lib/deviceLog';
import { store } from '~/lib/store';
import { showToast } from '~/lib/toast';
import queryClient from '../queryClient';
import { buildArchive, EditorBase, EditorDoc, loadEditorBase, validateArchive } from './doc';
import { mergeDocs, rebaseDoc } from './merge';
import { writeProject } from './save';

const sentArchives = new Map<string, Uint8Array>();

export function takeSentArchive(projectId: string) {
  const bytes = sentArchives.get(projectId);
  sentArchives.delete(projectId);
  return bytes;
}

export function buildValidArchive(base: EditorBase, doc: EditorDoc) {
  const bytes = buildArchive(base, doc);
  const problems = validateArchive(base, bytes, doc.sceneCount);
  if (problems.length > 0) {
    throw new Error(`Not saved. ${problems.slice(0, 3).join(' ')}`);
  }
  return bytes;
}

function getConflictName(name: string) {
  const [folder, group, pad] = name.split('/');
  if (folder === 'pads') {
    return `a pad of group ${group.toUpperCase()} (${pad})`;
  }
  return folder === 'patterns' ? `pattern ${group.toUpperCase()}` : 'the scene list';
}

export function discardChanges() {
  store.set(sendErrorAtom, null);
  store.set(editorSessionAtom, (session) =>
    session ? { ...session, doc: session.base.doc, past: [], future: [] } : session,
  );
}

export async function sendProject() {
  const session = store.get(editorSessionAtom);
  const isBlocked = store.get(deviceBusyAtom) || store.get(exportBusyAtom);
  if (!session || session.doc === session.base.doc || isBlocked) {
    return;
  }

  const { projectId, base, doc } = session;
  const setStatus = (status: string) => {
    if (store.get(sendStatusAtom) !== status) {
      logDevice(`sending project ${projectId}: ${status}`);
    }
    store.set(sendStatusAtom, status);
  };
  let written = { base, doc };

  try {
    setStatus('Checking project...');
    const stored = await writeProject({
      projectId: Number(projectId),
      data: buildValidArchive(base, doc),
      expected: base.bytes,
      isAutomatic: true,
      onProgress: setStatus,
      rebase: (current) => {
        const deviceBase = loadEditorBase(current);
        const merged = mergeDocs(base.doc, doc, deviceBase.doc);
        if (merged.conflicts.length > 0) {
          throw new Error(
            `Nothing was sent: ${getConflictName(merged.conflicts[0])} was also changed on the device. Reload the project to use the version of the device.`,
          );
        }
        written = { base: deviceBase, doc: merged.doc };
        return buildValidArchive(deviceBase, merged.doc);
      },
    });

    const nextBase = { ...loadEditorBase(stored), doc: written.doc };
    const isRebased = written.doc !== doc;
    store.set(editorSessionAtom, (current) => {
      if (current?.projectId !== projectId) {
        return current;
      }
      const update = (other: EditorDoc) => (isRebased ? rebaseDoc(doc, other, nextBase) : other);
      return {
        ...current,
        base: nextBase,
        doc: current.doc === doc ? written.doc : update(current.doc),
        past: current.past.map(update),
        future: current.future.map(update),
      };
    });
    store.set(sendErrorAtom, null);

    setStatus('Refreshing...');
    sentArchives.set(projectId, stored);
    await queryClient.refetchQueries({ queryKey: ['project', projectId] });
    queryClient.invalidateQueries({ queryKey: ['backups'] });
  } catch (error) {
    console.error(error);
    const message = error instanceof Error ? error.message : String(error);
    store.set(sendErrorAtom, message);
    showToast(message, 'error');
  } finally {
    sentArchives.delete(projectId);
    store.set(sendStatusAtom, null);
  }
}
