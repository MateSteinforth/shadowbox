import { useAtom, useAtomValue } from 'jotai';
import { useCallback, useMemo } from 'preact/hooks';
import { droppedBackupFileAtom } from '~/atoms/droppedProjectFile';
import { assignedSoundsAtom, editorSessionAtom, savingStatusAtom } from '~/atoms/editor';
import { workspaceOpenAtom } from '~/atoms/workspace';
import { DROPPED_FILE_ID, SKU_EP133 } from '~/lib/constants';
import { EditorDoc } from '~/lib/editor/doc';
import { sendProject } from '~/lib/editor/send';
import { showToast } from '~/lib/toast';
import { saveWorkspace } from '~/lib/workspace/save';
import { Sound } from '~/types/types';
import useDevice from './useDevice';
import useProject from './useProject';

const MAX_HISTORY = 100;

function useEditor() {
  const [session, setSession] = useAtom(editorSessionAtom);
  const savingStatus = useAtomValue(savingStatusAtom);
  const assignedSounds = useAtomValue(assignedSoundsAtom);
  const droppedBackupFile = useAtomValue(droppedBackupFileAtom);
  const { device } = useDevice();
  const { data } = useProject(session?.projectId);

  const isDeviceProject = !droppedBackupFile && session?.projectId !== DROPPED_FILE_ID;
  const isWorkspace = useAtomValue(workspaceOpenAtom);
  const isEditable = isWorkspace || (device?.sku === SKU_EP133 && isDeviceProject);
  const canEdit = !!session && isEditable && !savingStatus;
  const isDirty = !!session && session.doc !== session.base.doc;

  const sounds = useMemo(() => {
    const result = new Map<number, Sound>();
    for (const sound of [...(data?.sounds ?? []), ...Object.values(assignedSounds)]) {
      result.set(sound.id, sound);
    }
    return result;
  }, [data?.sounds, assignedSounds]);

  const apply = useCallback(
    (change: (doc: EditorDoc) => EditorDoc) => {
      if (!canEdit) {
        showToast('This project is view only.', 'info');
        return;
      }

      setSession((current) => {
        if (!current) {
          return current;
        }
        const doc = change(current.doc);
        if (doc === current.doc) {
          return current;
        }
        return {
          ...current,
          doc,
          past: [...current.past, current.doc].slice(-MAX_HISTORY),
          future: [],
        };
      });
    },
    [canEdit, setSession],
  );

  const undo = useCallback(() => {
    setSession((current) => {
      const previous = current?.past.at(-1);
      if (!current || !previous) {
        return current;
      }
      return {
        ...current,
        doc: previous,
        past: current.past.slice(0, -1),
        future: [current.doc, ...current.future],
      };
    });
  }, [setSession]);

  const redo = useCallback(() => {
    setSession((current) => {
      const [next, ...future] = current?.future ?? [];
      if (!current || !next) {
        return current;
      }
      return { ...current, doc: next, past: [...current.past, current.doc], future };
    });
  }, [setSession]);

  return {
    session,
    doc: session?.doc ?? null,
    sounds,
    canEdit,
    isDirty,
    canUndo: (session?.past.length ?? 0) > 0 && !savingStatus,
    canRedo: (session?.future.length ?? 0) > 0 && !savingStatus,
    savingStatus,
    apply,
    undo,
    redo,
    save: isWorkspace ? saveWorkspace : sendProject,
  };
}

export default useEditor;
