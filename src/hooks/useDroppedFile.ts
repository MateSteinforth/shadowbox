import type { DropTargetMonitor } from 'react-dnd';
import { useDrop } from 'react-dnd';
import { NativeTypes } from 'react-dnd-html5-backend';
import { useLocation } from 'wouter-preact';
import { isAudioFile } from '~/lib/editor/kit';
import { PATHS } from '~/lib/paths';
import useKit from './useKit';
import useOpenFile from './useOpenFile';

function useDroppedFile() {
  const [, navigate] = useLocation();
  const { addFiles } = useKit();
  const openFile = useOpenFile();

  const [{ isOver }, dropRef] = useDrop(
    () => ({
      accept: [NativeTypes.FILE],
      drop: async (_item: unknown, monitor: DropTargetMonitor) => {
        if (monitor.didDrop()) {
          return;
        }
        const item = monitor.getItem() as { files?: File[] };
        const file = item?.files?.[0];
        if (file && isAudioFile(file)) {
          navigate(PATHS.KITS);
          await addFiles(item.files ?? [], null);
          return;
        }
        if (file) {
          await openFile(file);
        }
      },
      collect: (monitor: DropTargetMonitor) => ({
        isOver: monitor.isOver(),
      }),
    }),
    [addFiles, navigate, openFile],
  );

  return { dropRef, isOver };
}

export default useDroppedFile;
