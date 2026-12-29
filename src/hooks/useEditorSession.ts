import { useQueryClient } from '@tanstack/react-query';
import { useAtomValue, useSetAtom } from 'jotai';
import { useEffect } from 'preact/hooks';
import {
  assignedSoundsAtom,
  editorSessionAtom,
  padSelectionAtom,
  patternSelectionAtom,
  soundLibraryAtom,
} from '~/atoms/editor';
import { projectIdAtom } from '~/atoms/project';
import { getPatternIndexes, loadEditorBase } from '~/lib/editor/doc';
import { store } from '~/lib/store';
import { showToast } from '~/lib/toast';
import useDevice from './useDevice';
import useProject from './useProject';
import { SOUND_NODES_KEY } from './useSoundLibrary';

function useEditorSession() {
  const projectId = useAtomValue(projectIdAtom);
  const { data } = useProject(projectId);
  const { device } = useDevice();
  const queryClient = useQueryClient();
  const setSession = useSetAtom(editorSessionAtom);
  const setAssignedSounds = useSetAtom(assignedSoundsAtom);
  const projectFile = data?.projectFile;

  useEffect(() => {
    if (!device) {
      store.set(soundLibraryAtom, {});
      queryClient.removeQueries({ queryKey: SOUND_NODES_KEY });
      queryClient.removeQueries({ queryKey: ['waveform'] });
    }
  }, [device]);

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

        const base = loadEditorBase(new Uint8Array(buffer));
        const isSameProject = store.get(editorSessionAtom)?.projectId === projectId;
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
