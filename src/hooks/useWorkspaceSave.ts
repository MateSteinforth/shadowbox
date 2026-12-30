import { useAtomValue } from 'jotai';
import { useEffect } from 'preact/hooks';
import { workspaceOpenAtom } from '~/atoms/workspace';
import { saveWorkspace } from '~/lib/workspace/save';
import useEditor from './useEditor';

const SAVE_DELAY_MS = 400;

function useWorkspaceSave() {
  const isWorkspace = useAtomValue(workspaceOpenAtom);
  const { doc, isDirty } = useEditor();
  const shouldSave = isWorkspace && isDirty;

  useEffect(() => {
    if (!shouldSave) {
      return;
    }
    const timer = setTimeout(saveWorkspace, SAVE_DELAY_MS);

    return () => clearTimeout(timer);
  }, [shouldSave, doc]);
}

export default useWorkspaceSave;
