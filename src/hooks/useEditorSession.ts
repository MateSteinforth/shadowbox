import { useAtomValue, useSetAtom } from 'jotai';
import { useEffect } from 'preact/hooks';
import {
  assignedSoundsAtom,
  editorSessionAtom,
  padSelectionAtom,
  patternSelectionAtom,
} from '~/atoms/editor';
import { projectIdAtom } from '~/atoms/project';
import { getPatternIndexes, loadEditorBase } from '~/lib/editor/doc';
import { store } from '~/lib/store';
import { showToast } from '~/lib/toast';
import useProject from './useProject';

function useEditorSession() {
  const projectId = useAtomValue(projectIdAtom);
  const { data } = useProject(projectId);
  const setSession = useSetAtom(editorSessionAtom);
  const setAssignedSounds = useSetAtom(assignedSoundsAtom);
  const projectFile = data?.projectFile;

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
