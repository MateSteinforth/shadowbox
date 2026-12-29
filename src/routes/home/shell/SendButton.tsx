import clsx from 'clsx';
import { useAtomValue } from 'jotai';
import { sendErrorAtom, sendStatusAtom, transportAtom } from '~/atoms/editor';
import Icon from '~/components/Icon';
import useEditor from '~/hooks/useEditor';

function SendButton() {
  const { session, isDirty, canEdit, save } = useEditor();
  const status = useAtomValue(sendStatusAtom);
  const error = useAtomValue(sendErrorAtom);
  const isPlaying = !!useAtomValue(transportAtom);

  if (!session || (!canEdit && !status)) {
    return null;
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
    ? 'Your changes are sent when you stop. Press to send them now, which interrupts playback for a few seconds.'
    : 'Your changes are sent automatically in a moment.';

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
      onClick={save}
    >
      <Icon name={isDirty ? 'export' : 'check'} className="size-4" />
      <span className="max-sm:hidden">{label}</span>
    </button>
  );
}

export default SendButton;
