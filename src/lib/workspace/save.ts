import { editorSessionAtom, sendErrorAtom } from '~/atoms/editor';
import { loadEditorBase } from '~/lib/editor/doc';
import { buildValidArchive } from '~/lib/editor/send';
import queryClient from '~/lib/queryClient';
import { store } from '~/lib/store';
import { showToast } from '~/lib/toast';
import { writeWorkspaceProject } from './storage';

export const WORKSPACE_KEY = ['workspace'];

let saving: Promise<boolean> = Promise.resolve(true);

async function runSave() {
  const session = store.get(editorSessionAtom);
  if (!session || session.doc === session.base.doc) {
    return true;
  }
  const { projectId, base, doc } = session;
  try {
    const data = buildValidArchive(base, doc);
    await writeWorkspaceProject(Number(projectId), data, base.bytes);
    const nextBase = { ...loadEditorBase(data), doc };
    store.set(editorSessionAtom, (current) =>
      current?.projectId === projectId ? { ...current, base: nextBase } : current,
    );
    store.set(sendErrorAtom, null);
    await queryClient.refetchQueries({ queryKey: ['project', projectId] });
    queryClient.invalidateQueries({ queryKey: WORKSPACE_KEY });
    return true;
  } catch (error) {
    console.error(error);
    const message = error instanceof Error ? error.message : String(error);
    store.set(sendErrorAtom, message);
    showToast(message, 'error');
    return false;
  }
}

export function saveWorkspace() {
  saving = saving.then(runSave, runSave);
  return saving;
}
