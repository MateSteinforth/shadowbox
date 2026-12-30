import { useAtomValue } from 'jotai';
import { useEffect } from 'preact/hooks';
import {
  autoSendAtom,
  deviceBusyAtom,
  exportBusyAtom,
  sendErrorAtom,
  transportAtom,
} from '~/atoms/editor';
import { workspaceOpenAtom } from '~/atoms/workspace';
import { sendProject } from '~/lib/editor/send';
import { getMsSinceLastSentNote, watchNotes } from '~/lib/midi/live';
import useEditor from './useEditor';

const SEND_DELAY_MS = 2_000;
const QUIET_MS = 4_000;

function useAutoSend() {
  const { doc, isDirty, canEdit } = useEditor();
  const isBusy = !!useAtomValue(deviceBusyAtom);
  const isExportBusy = useAtomValue(exportBusyAtom);
  const isPlaying = !!useAtomValue(transportAtom);
  const hasError = !!useAtomValue(sendErrorAtom);
  const isWorkspace = useAtomValue(workspaceOpenAtom);
  const isAutomatic = useAtomValue(autoSendAtom) && !isWorkspace;
  const canSend =
    isAutomatic && isDirty && canEdit && !isBusy && !isExportBusy && !isPlaying && !hasError;

  useEffect(() => {
    if (!canSend) {
      return;
    }
    let lastNoteAt = Number.NEGATIVE_INFINITY;
    let timer: ReturnType<typeof setTimeout>;
    const run = () => {
      const quietFor = Math.min(performance.now() - lastNoteAt, getMsSinceLastSentNote());
      if (quietFor < QUIET_MS) {
        timer = setTimeout(run, QUIET_MS - quietFor);
        return;
      }
      sendProject();
    };
    timer = setTimeout(run, SEND_DELAY_MS);
    const unwatch = watchNotes(() => {
      lastNoteAt = performance.now();
    });

    return () => {
      clearTimeout(timer);
      unwatch();
    };
  }, [canSend, doc]);
}

export default useAutoSend;
