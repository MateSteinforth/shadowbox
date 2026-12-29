import { useAtom } from 'jotai';
import { useCallback } from 'preact/hooks';
import { kitAtom, kitSelectionAtom } from '~/atoms/editor';
import { createKitPad, EMPTY_KIT, isAudioFile, KitPad } from '~/lib/editor/kit';
import { store } from '~/lib/store';
import { showToast } from '~/lib/toast';

function useKit() {
  const [kit, setKit] = useAtom(kitAtom);
  const [selected, setSelected] = useAtom(kitSelectionAtom);

  const addFiles = useCallback(
    async (files: File[], firstPad: number | null) => {
      const audioFiles = files.filter(isAudioFile);
      if (audioFiles.length === 0) {
        showToast('No audio files found', 'error');
        return;
      }

      let isFirst = true;
      const errors: string[] = [];
      let skipped = 0;
      for (const file of audioFiles) {
        const current = store.get(kitAtom);
        const target =
          isFirst && firstPad !== null
            ? firstPad
            : current.findIndex((pad, index) => pad === null && index >= (firstPad ?? 0));
        if (target < 0) {
          skipped += 1;
          continue;
        }

        try {
          const pad = await createKitPad(file);
          setKit((latest) => latest.with(target, pad));
          if (isFirst) {
            setSelected(target);
          }
          isFirst = false;
        } catch (error) {
          errors.push(error instanceof Error ? error.message : String(error));
        }
      }

      if (skipped > 0) {
        errors.push(
          `${skipped} ${skipped === 1 ? 'file' : 'files'} skipped because no pad was free.`,
        );
      }
      if (errors.length > 0) {
        showToast(errors.slice(0, 3).join(' '), 'error');
      }
    },
    [setKit, setSelected],
  );

  const updatePad = (index: number, change: Partial<KitPad>) => {
    setKit((current) => {
      const pad = current[index];
      return pad ? current.with(index, { ...pad, sentSlot: null, ...change }) : current;
    });
  };

  const updateAll = (getChange: (pad: KitPad) => Partial<KitPad> | null) => {
    setKit((current) =>
      current.map((pad) => {
        const change = pad && getChange(pad);
        return pad && change ? { ...pad, sentSlot: null, ...change } : pad;
      }),
    );
  };

  const placeSlices = (slices: KitPad[]) => {
    setKit((current) => current.map((pad, index) => slices[index] ?? pad));
    setSelected(0);
  };

  const removePad = (index: number) => setKit((current) => current.with(index, null));

  const swapPads = (from: number, to: number) => {
    setKit((current) => current.with(from, current[to]).with(to, current[from]));
    setSelected(to);
  };

  const clear = () => setKit(EMPTY_KIT.slice());

  return {
    kit,
    selected,
    setSelected,
    addFiles,
    updatePad,
    updateAll,
    placeSlices,
    removePad,
    swapPads,
    clear,
    setKit,
  };
}

export default useKit;
