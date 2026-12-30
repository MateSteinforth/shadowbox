import { useQueryClient } from '@tanstack/react-query';
import { useAtomValue, useSetAtom } from 'jotai';
import { useEffect } from 'preact/hooks';
import {
  assignedSoundsAtom,
  editorSessionAtom,
  padSelectionAtom,
  patternSelectionAtom,
  sendErrorAtom,
  soundLibraryAtom,
} from '~/atoms/editor';
import { projectIdAtom } from '~/atoms/project';
import { workspaceOpenAtom } from '~/atoms/workspace';
import { getPatternIndexes, isSameArchive, loadEditorBase } from '~/lib/editor/doc';
import { store } from '~/lib/store';
import { showToast } from '~/lib/toast';
import useDevice from './useDevice';
import useProject from './useProject';
import { SAMPLE_USAGE_KEY, SOUND_NODES_KEY } from './useSoundLibrary';

function useEditorSession() {
  const projectId = useAtomValue(projectIdAtom);
  const { data } = useProject(projectId);
  const { device } = useDevice();
  const isWorkspace = useAtomValue(workspaceOpenAtom);
  const queryClient = useQueryClient();
  const setSession = useSetAtom(editorSessionAtom);
  const setAssignedSounds = useSetAtom(assignedSoundsAtom);
  const projectFile = data?.projectFile;

  useEffect(() => {
    if (!device) {
      store.set(soundLibraryAtom, {});
      queryClient.removeQueries({ queryKey: SOUND_NODES_KEY });
      queryClient.removeQueries({ queryKey: SAMPLE_USAGE_KEY });
      queryClient.removeQueries({ queryKey: ['waveform'] });
    }
  }, [device, isWorkspace]);

  useEffect(() => {
    let isCancelled = false;

    if (!projectFile) {
      setSession(null);
      return;
    }

    projectFile
      .arrayBuffer()
      .then((buffer) => {
        if (isCancelled) {
          return;
        }

        const bytes = new Uint8Array(buffer);
        const current = store.get(editorSessionAtom);
        const isSameProject = current?.projectId === projectId;
        if (current && isSameProject && isSameArchive(bytes, current.base.bytes)) {
          return;
        }

        const base = loadEditorBase(bytes);
        store.set(sendErrorAtom, null);
        setSession({ projectId, base, doc: base.doc, past: [], future: [] });
        setAssignedSounds({});

        if (!isSameProject) {
          store.set(patternSelectionAtom, {
            group: 'a',
            index: getPatternIndexes(base.doc, 'a')[0] ?? 1,
            scene: 1,
          });
          store.set(padSelectionAtom, { group: 'a', pads: [0] });
        }
      })
      .catch((error) => {
        if (!isCancelled) {
          setSession(null);
          showToast(error instanceof Error ? error.message : String(error), 'error');
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [projectFile, projectId]);
}

export default useEditorSession;
