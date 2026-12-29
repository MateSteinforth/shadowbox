import { useAtomValue } from 'jotai';
import { savingStatusAtom } from '~/atoms/editor';
import useActiveProject from '~/hooks/useActiveProject';

function DeviceProjectNotice() {
  const { activeProject, openProject, isOtherActive, switchDevice } = useActiveProject();
  const savingStatus = useAtomValue(savingStatusAtom);

  if (!isOtherActive) {
    return null;
  }

  return (
    <div className="alert flex flex-wrap py-2 text-sm">
      <span className="mr-auto">
        The device is on project {activeProject}, but project {openProject} is open here.
      </span>
      <button type="button" className="btn btn-sm" disabled={!!savingStatus} onClick={switchDevice}>
        Switch device to project {openProject}
      </button>
    </div>
  );
}

export default DeviceProjectNotice;
