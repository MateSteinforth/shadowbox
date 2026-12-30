import { useAtomValue, useSetAtom } from 'jotai';
import { assignedSoundsAtom, autoSendAtom, savingStatusAtom } from '~/atoms/editor';
import { workspaceOpenAtom } from '~/atoms/workspace';
import { EditorDoc } from '~/lib/editor/doc';
import {
  cleanName,
  encodePcm,
  getKitPadChannelCount,
  KIT_SAMPLE_RATE,
  Kit,
  planSlots,
  renderKitPad,
} from '~/lib/editor/kit';
import {
  decodePad,
  getAssignmentChange,
  getPadFileName,
  PadSettings,
  patchPad,
} from '~/lib/editor/pads';
import { storeSamples } from '~/lib/editor/sampleStore';
import { getFrameCount } from '~/lib/editor/samples';
import { SampleUpload } from '~/lib/editor/soundWriter';
import { DeviceFaultError } from '~/lib/stems/deviceMonitor';
import { showToast } from '~/lib/toast';
import { Group, Sound } from '~/types/types';
import useEditor from './useEditor';
import useSoundLibrary from './useSoundLibrary';

type PadTarget = {
  group: Group;
  firstPad: number;
};

function useSendSamples() {
  const { canEdit, apply } = useEditor();
  const { applyChanges } = useSoundLibrary({ shouldLoadNames: false });
  const isWorkspace = useAtomValue(workspaceOpenAtom);
  const isAutomatic = useAtomValue(autoSendAtom);
  const setSavingStatus = useSetAtom(savingStatusAtom);
  const setAssignedSounds = useSetAtom(assignedSoundsAtom);

  const assign = (
    group: Group,
    soundsByPad: Map<number, Sound>,
    getChange = (sound: Sound, _pad: number): Partial<PadSettings> =>
      getAssignmentChange(sound.id, sound.meta, getFrameCount(sound)),
    finish = (doc: EditorDoc) => doc,
  ) => {
    const sounds = [...soundsByPad.values()];
    setAssignedSounds((current) => ({
      ...current,
      ...Object.fromEntries(sounds.map((sound) => [sound.id, sound])),
    }));
    apply((current) => {
      const pads = { ...current.pads };
      for (const [index, sound] of soundsByPad) {
        const name = getPadFileName(group, index);
        if (pads[name]) {
          pads[name] = patchPad(pads[name], getChange(sound, index));
        }
      }
      return finish({ ...current, pads });
    });
  };

  const fixTrims = (sounds: Sound[]) => {
    const lengths = new Map(sounds.map((sound) => [sound.id, getFrameCount(sound)]));
    apply((current) => {
      const pads = { ...current.pads };
      let hasChanges = false;
      for (const [name, raw] of Object.entries(pads)) {
        const { soundId, trimStart, trimLength } = decodePad(raw);
        const frames = lengths.get(soundId);
        if (frames !== undefined && trimStart + trimLength > frames) {
          pads[name] = patchPad(raw, { trimStart: 0, trimLength: frames });
          hasChanges = true;
        }
      }
      return hasChanges ? { ...current, pads } : current;
    });
  };

  const send = async (
    kit: Kit,
    plan: ReturnType<typeof planSlots>,
    target: PadTarget | null,
    onStored: (soundsByIndex: Map<number, Sound>) => void = () => {},
  ) => {
    const indexes: number[] = [];
    const uploads: SampleUpload[] = [];
    kit.forEach((item, index) => {
      const slot = plan.slots[index];
      if (!item || slot === null) {
        return;
      }
      indexes.push(index);
      uploads.push({
        slot,
        name: cleanName(item.name.trim()) || 'sample',
        pcm: encodePcm(renderKitPad(item)),
        channels: getKitPadChannelCount(item),
        sampleRate: KIT_SAMPLE_RATE,
        canOverwrite: plan.overwritten.includes(slot),
        isAlreadySent: plan.reused[index] !== null,
      });
    });

    try {
      setSavingStatus(isWorkspace ? 'Saving samples...' : 'Checking device...');
      const { sounds, error } = await storeSamples(uploads, setSavingStatus);
      onStored(new Map(sounds.map((sound, index) => [indexes[index], sound])));
      setAssignedSounds((current) => ({
        ...current,
        ...Object.fromEntries(sounds.map((sound) => [sound.id, sound])),
      }));
      if (error instanceof DeviceFaultError) {
        showToast(error.message, 'error');
        return false;
      }
      await applyChanges(sounds, plan.overwritten);

      if (canEdit && plan.overwritten.length > 0) {
        fixTrims(sounds);
      }
      if (target && sounds.length > 0) {
        assign(
          target.group,
          new Map(sounds.map((sound, index) => [target.firstPad + indexes[index], sound])),
        );
      }
      if (error) {
        console.error(error);
        showToast(
          `${sounds.length} of ${uploads.length} samples were stored. ${error.message}`,
          'error',
        );
        return false;
      }

      const subject = uploads.length === 1 ? 'The sample is' : 'The samples are';
      const place = isWorkspace ? 'in your workspace' : 'on the device';
      showToast(
        target && !isWorkspace
          ? `${subject} on the device. ${isAutomatic ? 'The pads follow in a moment.' : 'Press Send now to update the pads, too.'}`
          : `${subject} ${place}.`,
        'info',
      );
      return true;
    } finally {
      setSavingStatus(null);
    }
  };

  return { send, assign };
}

export default useSendSamples;
