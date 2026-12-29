import { useQueryClient } from '@tanstack/react-query';
import { useAtom } from 'jotai';
import { useRef } from 'preact/hooks';
import { padSelectionAtom } from '~/atoms/editor';
import useEditor from '~/hooks/useEditor';
import useFollowDevice from '~/hooks/useFollowDevice';
import usePadAudition from '~/hooks/usePadAudition';
import usePadDrop from '~/hooks/usePadDrop';
import usePadTiles from '~/hooks/usePadTiles';
import useSamplePlayer from '~/hooks/useSamplePlayer';
import { getWaveformQuery } from '~/hooks/useWaveform';
import { getPad } from '~/lib/editor/doc';
import { decodePad } from '~/lib/editor/pads';
import { DEVICE_SAMPLE_RATE } from '~/lib/editor/samples';
import { showToast } from '~/lib/toast';
import { getPadDisplayName } from '~/lib/utils';
import DeviceProjectNotice from '../pads/DeviceProjectNotice';
import PadsLayout from '../pads/PadsLayout';
import SampleLibrary from './SampleLibrary';

function SamplesView() {
  const [{ group, pads }, setSelection] = useAtom(padSelectionAtom);
  const { session, doc, sounds, canEdit } = useEditor();
  const queryClient = useQueryClient();
  const { playOnDevice } = usePadAudition();
  const { play, stop } = useSamplePlayer();
  const requestRef = useRef(0);
  const getTiles = usePadTiles();
  const { onDropFiles, onDropSample } = usePadDrop();
  const [selected] = pads;
  const padName = canEdit ? getPadDisplayName(group, selected) : null;

  useFollowDevice({ onPlayed: stop });

  const audition = async (pad: number) => {
    requestRef.current += 1;
    const request = requestRef.current;
    stop();
    if (playOnDevice(group, pad)) {
      return;
    }
    const raw = doc ? getPad(doc, group, pad) : null;
    const settings = raw ? decodePad(raw) : null;
    const sound = settings ? sounds.get(settings.soundId) : undefined;
    if (!settings || !sound) {
      return;
    }
    try {
      const waveform = await queryClient.fetchQuery(getWaveformQuery(sound, () => {}));
      if (waveform && request === requestRef.current) {
        const end = Math.min(settings.trimStart + settings.trimLength, waveform.peaks.length);
        await play(
          waveform,
          sound.meta.samplerate || DEVICE_SAMPLE_RATE,
          Math.min(settings.trimStart, end),
          end,
        );
      }
    } catch (error) {
      showToast(error instanceof Error ? error.message : String(error), 'error');
    }
  };

  return (
    <PadsLayout
      tiles={getTiles(group)}
      pressed={(pad) => !!session && pad === selected}
      onPress={(pad) => {
        setSelection({ group, pads: [pad] });
        audition(pad);
      }}
      onDropFiles={onDropFiles}
      onDropSample={onDropSample}
      isSticky={true}
      controls={
        <p className="text-sm opacity-70">
          {session
            ? `Drag a sample onto a pad, or press + to put it on pad ${getPadDisplayName(group, selected)}. Audio files from your computer work too.`
            : 'Choose a project at the top to put samples on its pads.'}
        </p>
      }
    >
      <DeviceProjectNotice />
      <SampleLibrary padName={padName} onPut={(node) => onDropSample(selected, node)} />
    </PadsLayout>
  );
}

export default SamplesView;
