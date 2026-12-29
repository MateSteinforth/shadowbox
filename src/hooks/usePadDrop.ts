import { useAtom, useAtomValue } from 'jotai';
import { padSelectionAtom, savingStatusAtom } from '~/atoms/editor';
import {
  createKitPad,
  DEFAULT_FIRST_SLOT,
  getKitPadSize,
  isAudioFile,
  KIT_SIZE,
  KitPad,
  MAX_STORAGE_BYTES,
  planSlots,
} from '~/lib/editor/kit';
import { getSoundIdFromNode, loadSound } from '~/lib/editor/samples';
import { TEFileNode } from '~/lib/midi/types';
import { showToast } from '~/lib/toast';
import { getPadDisplayName } from '~/lib/utils';
import useEditor from './useEditor';
import useOpenFile from './useOpenFile';
import useSendSamples from './useSendSamples';
import useSoundLibrary from './useSoundLibrary';

function usePadDrop() {
  const [{ group }, setSelection] = useAtom(padSelectionAtom);
  const savingStatus = useAtomValue(savingStatusAtom);
  const { session, canEdit } = useEditor();
  const { nodes, library, usedBytes, canWrite } = useSoundLibrary({ shouldLoadNames: false });
  const { send, assign } = useSendSamples();
  const openFile = useOpenFile();

  const checkEditable = () => {
    if (!session) {
      showToast('Choose a project at the top first.', 'error');
      return false;
    }
    if (!canEdit && !savingStatus) {
      showToast('This project is view only. Connect an EP-133 to edit it.', 'error');
    }
    return canEdit;
  };

  const storeFiles = async (pad: number, files: File[]) => {
    const [firstFile] = files;
    const audioFiles = files.filter(isAudioFile);
    if (audioFiles.length === 0) {
      if (firstFile) {
        await openFile(firstFile);
      }
      return;
    }
    if (!checkEditable()) {
      return;
    }
    if (!canWrite || !nodes) {
      throw new Error('The sample list is still loading. Try again in a moment.');
    }

    const room = KIT_SIZE - pad;
    const samples: KitPad[] = [];
    for (const file of audioFiles.slice(0, room)) {
      samples.push(await createKitPad(file));
    }

    const usedSizes = new Map(nodes.map((node) => [getSoundIdFromNode(node), node.fileSize]));
    const getPlan = (firstSlot: number) =>
      planSlots({ kit: samples, firstSlot, shouldSkipUsed: true, usedSizes });
    const preferred = getPlan(DEFAULT_FIRST_SLOT);
    const plan = preferred.isValid ? preferred : getPlan(1);
    const size = samples.reduce((sum, sample) => sum + getKitPadSize(sample), 0);
    if (!plan.isValid || usedBytes + size > MAX_STORAGE_BYTES) {
      throw new Error('The device has no room for this. Delete some samples first.');
    }

    setSelection({ group, pads: [pad] });
    const isSent = await send(samples, plan, { group, firstPad: pad });
    const skipped = audioFiles.length - samples.length;
    if (isSent && skipped > 0) {
      showToast(`${skipped} ${skipped === 1 ? 'file' : 'files'} skipped, no pad left.`, 'error');
    }
  };

  const putSample = async (pad: number, node: TEFileNode) => {
    if (!checkEditable()) {
      return;
    }
    const sound = library[getSoundIdFromNode(node)] ?? (await loadSound(node));
    assign(group, new Map([[pad, sound]]));
    setSelection({ group, pads: [pad] });
    showToast(
      `${sound.meta.name} is on pad ${getPadDisplayName(group, pad)}. Press Save to keep it.`,
      'info',
    );
  };

  const run = (action: Promise<void>) =>
    action.catch((error) => {
      console.error(error);
      showToast(error instanceof Error ? error.message : String(error), 'error');
    });

  return {
    onDropFiles: (pad: number, files: File[]) => run(storeFiles(pad, files)),
    onDropSample: (pad: number, node: TEFileNode) => run(putSample(pad, node)),
  };
}

export default usePadDrop;
