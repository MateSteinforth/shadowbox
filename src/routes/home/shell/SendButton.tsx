import clsx from 'clsx';
import { useAtomValue } from 'jotai';
import { autoSendAtom, sendErrorAtom, sendStatusAtom, transportAtom } from '~/atoms/editor';
import { workspaceOpenAtom } from '~/atoms/workspace';
import Icon from '~/components/Icon';
import useEditor from '~/hooks/useEditor';

function SendButton() {
  const { session, isDirty, canEdit, save } = useEditor();
  const status = useAtomValue(sendStatusAtom);
  const error = useAtomValue(sendErrorAtom);
  const isAutomatic = useAtomValue(autoSendAtom);
  const isWorkspace = useAtomValue(workspaceOpenAtom);
  const isPlaying = !!useAtomValue(transportAtom);

  if (!session || (!canEdit && !status)) {
    return null;
  }

  if (isWorkspace) {
    const label = error && isDirty ? 'Not saved' : isDirty ? 'Saving' : 'Saved';
    return (
      <button
        type="button"
        className={clsx('btn btn-sm max-sm:btn-square sm:w-28', error && isDirty && 'btn-error')}
        aria-label={label}
        title={isDirty ? (error ?? 'Saving in this browser...') : 'Saved in this browser.'}
        disabled={!isDirty}
        onClick={() => save()}
      >
        <Icon name="check" className="size-4" />
        <span className="max-sm:hidden">{label}</span>
      </button>
    );
  }

  if (status) {
    return (
      <output
        className="btn btn-sm pointer-events-none max-sm:btn-square sm:w-28"
        aria-label="Sending"
        title={status}
      >
        <span className="loading loading-spinner loading-xs" />
        <span className="max-sm:hidden">Sending</span>
      </output>
    );
  }

  const label = error && isDirty ? 'Not sent' : isDirty ? 'Send now' : 'On device';
  const hint = isPlaying
    ? 'Press to send your changes now, which interrupts playback for a few seconds.'
    : isAutomatic
      ? 'Your changes are sent automatically in a moment.'
      : 'Press to send your changes to the device. Undo works afterwards, too.';

  return (
    <button
      type="button"
      className={clsx(
        'btn btn-sm max-sm:btn-square sm:w-28',
        isDirty && (error ? 'btn-error' : 'btn-primary'),
      )}
      aria-label={label}
      title={isDirty ? (error ?? hint) : 'Everything is on the device.'}
      disabled={!isDirty}
      onClick={() => save()}
    >
      <Icon name={isDirty ? 'export' : 'check'} className="size-4" />
      <span className="max-sm:hidden">{label}</span>
    </button>
  );
}

export default SendButton;
