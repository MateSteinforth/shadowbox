import { useAtomValue } from 'jotai';
import { workspaceOpenAtom } from '~/atoms/workspace';
import { saveWorkspace } from '~/lib/workspace/save';
import useEditor from './useEditor';

const DISCARD_MESSAGE = 'Some changes are not on the device yet. Discard them?';

function useLeaveProject() {
  const isWorkspace = useAtomValue(workspaceOpenAtom);
  const { isDirty } = useEditor();

  return async () => {
    if (!isDirty) {
      return true;
    }
    return isWorkspace ? saveWorkspace() : window.confirm(DISCARD_MESSAGE);
  };
}

export default useLeaveProject;
