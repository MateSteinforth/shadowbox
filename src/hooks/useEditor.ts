import { useQueryClient } from '@tanstack/react-query';
import { useAtom, useAtomValue } from 'jotai';
import { useCallback, useMemo } from 'preact/hooks';
import { droppedBackupFileAtom } from '~/atoms/droppedProjectFile';
import { assignedSoundsAtom, editorSessionAtom, savingStatusAtom } from '~/atoms/editor';
import { SKU_EP133 } from '~/lib/constants';
import { buildArchive, EditorDoc, validateArchive } from '~/lib/editor/doc';
import { writeProject } from '~/lib/editor/save';
import { store } from '~/lib/store';
import { showToast } from '~/lib/toast';
import { Sound } from '~/types/types';
import useDevice from './useDevice';
import { DROPPED_FILE_ID } from './useDroppedFile';
import useProject from './useProject';

const MAX_HISTORY = 100;

function useEditor() {
  const [session, setSession] = useAtom(editorSessionAtom);
  const [savingStatus, setSavingStatus] = useAtom(savingStatusAtom);
  const assignedSounds = useAtomValue(assignedSoundsAtom);
  const droppedBackupFile = useAtomValue(droppedBackupFileAtom);
  const { device } = useDevice();
  const { data } = useProject(session?.projectId);
  const queryClient = useQueryClient();

  const isDeviceProject = !droppedBackupFile && session?.projectId !== DROPPED_FILE_ID;
  const canEdit = !!session && device?.sku === SKU_EP133 && isDeviceProject && !savingStatus;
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
        showToast('This project is view only. Connect an EP-133 to edit it.', 'info');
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

  const save = async () => {
    if (!session || !canEdit || store.get(savingStatusAtom)) {
      return;
    }

    try {
      setSavingStatus('Checking project...');
      const bytes = buildArchive(session.base, session.doc);
      const problems = validateArchive(session.base, bytes, session.doc.sceneCount);
      if (problems.length > 0) {
        throw new Error(`Not saved. ${problems.slice(0, 3).join(' ')}`);
      }

      await writeProject({
        projectId: Number(session.projectId),
        data: bytes,
        expected: session.base.bytes,
        onProgress: setSavingStatus,
      });
      setSavingStatus('Reloading project...');
      await queryClient.refetchQueries({ queryKey: ['project', session.projectId] });
      showToast('Saved to the device', 'info');
    } catch (error) {
      console.error(error);
      showToast(error instanceof Error ? error.message : String(error), 'error');
    } finally {
      setSavingStatus(null);
    }
  };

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
    save,
  };
}

export default useEditor;
