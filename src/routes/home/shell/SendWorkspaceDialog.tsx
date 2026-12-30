import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'preact/hooks';
import ConfirmDialog from '~/components/ui/ConfirmDialog';
import useDeviceTask from '~/hooks/useDeviceTask';
import { MAX_STORAGE_BYTES } from '~/lib/editor/kit';
import { formatBytes } from '~/lib/editor/samples';
import { showToast } from '~/lib/toast';
import { runTransfer, selectTransfer, TransferPlan } from '~/lib/workspace/transfer';

const MAX_LISTED = 40;

function SendWorkspaceDialog({
  plan,
  initialProject,
  onClose,
}: {
  plan: TransferPlan;
  initialProject: number;
  onClose: () => void;
}) {
  const [projectIds, setProjectIds] = useState(
    () =>
      new Set(
        plan.projects.map(({ projectId }) => projectId).filter((id) => id === initialProject),
      ),
  );
  const [withAll, setWithAll] = useState(false);
  const runTask = useDeviceTask();
  const queryClient = useQueryClient();
  const selected = selectTransfer(plan, projectIds, withAll);
  const { projects, sounds, replaced, affectedProjects, missing } = selected;
  const isEmpty = projects.length === 0 && sounds.length === 0;
  const kept = [...plan.deviceSamples]
    .filter(([slot]) => !sounds.some((sound) => sound.slot === slot))
    .reduce((sum, [, { size }]) => sum + size, 0);
  const total = kept + sounds.reduce((sum, { pcm }) => sum + pcm.length, 0);
  const isTooBig = total > MAX_STORAGE_BYTES;

  const toggleProject = (projectId: number) => {
    const next = new Set(projectIds);
    if (!next.delete(projectId)) {
      next.add(projectId);
    }
    setProjectIds(next);
  };

  const handleSend = () => {
    onClose();
    runTask('Checking device...', async (onProgress) => {
      await runTransfer(projects, sounds, onProgress);
      await queryClient.invalidateQueries({ queryKey: ['backups'] });
      await queryClient.invalidateQueries({ queryKey: ['device-overview'] });
      showToast('Everything you chose is on the EP-133.', 'info');
    });
  };

  return (
    <ConfirmDialog
      title="Send to the EP-133"
      confirmLabel="Send and replace"
      isDisabled={isEmpty || isTooBig}
      onConfirm={handleSend}
      onClose={onClose}
    >
      {plan.projects.length === 0 && <p>Your workspace has no projects yet, only samples.</p>}
      {plan.projects.length > 0 && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2">Which projects should be replaced on the device?</legend>
          <div className="grid grid-cols-3 gap-2">
            {plan.projects.map(({ projectId }) => (
              <label key={projectId} className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  className="checkbox checkbox-sm checkbox-primary"
                  checked={projectIds.has(projectId)}
                  onChange={() => toggleProject(projectId)}
                />
                Project {projectId}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <label className="flex cursor-pointer items-center gap-2">
        <input
          type="checkbox"
          className="checkbox checkbox-sm checkbox-primary"
          checked={withAll}
          onChange={(event) => setWithAll(event.currentTarget.checked)}
        />
        Also send samples that these projects do not use
      </label>
      <p>
        {projects.length} {projects.length === 1 ? 'project' : 'projects'} and {sounds.length}{' '}
        {sounds.length === 1 ? 'sample' : 'samples'} (
        {formatBytes(sounds.reduce((sum, { pcm }) => sum + pcm.length, 0))})
      </p>
      {replaced.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-error">
            {replaced.length} {replaced.length === 1 ? 'sample' : 'samples'} on the device will be
            overwritten with a different sound. This cannot be undone without a full backup.
          </p>
          <ul className="max-h-40 overflow-y-auto rounded-field border border-base-300">
            {replaced.slice(0, MAX_LISTED).map(({ slot, name }) => (
              <li key={slot} className="border-b border-base-300 px-3 py-1 last:border-b-0">
                {slot}: {plan.deviceSamples.get(slot)?.name || 'sample'} becomes {name}
              </li>
            ))}
            {replaced.length > MAX_LISTED && (
              <li className="px-3 py-1">and {replaced.length - MAX_LISTED} more</li>
            )}
          </ul>
          {affectedProjects.length > 0 && (
            <p className="text-error">
              They are also used by project {affectedProjects.join(', ')} on the device, which will
              then sound different.
            </p>
          )}
          {plan.unreadable.length > 0 && (
            <p className="text-error">
              Could not check project {plan.unreadable.join(', ')}, so it may use them, too.
            </p>
          )}
        </div>
      )}
      {missing.length > 0 && (
        <p className="text-error">
          These projects use samples that are not in your workspace: {missing.join(', ')}. The
          device plays its own samples with these numbers.
        </p>
      )}
      {isTooBig && (
        <p className="text-error">This does not fit on the device. Send fewer samples.</p>
      )}
      <p className="opacity-70">
        The old version of each project is kept on the Backups page. Stop the device before you
        send.
      </p>
    </ConfirmDialog>
  );
}

export default SendWorkspaceDialog;
