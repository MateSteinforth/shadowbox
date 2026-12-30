import { useAtomValue } from 'jotai';
import { useEffect } from 'preact/hooks';
import { workspaceOpenAtom } from '~/atoms/workspace';
import { getPad } from '~/lib/editor/doc';
import { decodePad } from '~/lib/editor/pads';
import { getBpm } from '~/lib/editor/projectSettings';
import { getAudioContext, playPad, prepareSound, startAudio } from '~/lib/workspace/player';
import { getGroupLevel, prepareDoc, recordHit } from '~/lib/workspace/transport';
import { Group } from '~/types/types';
import useEditor from './useEditor';

const DEFAULT_BPM = 120;

function usePreviewPad() {
  const isWorkspace = useAtomValue(workspaceOpenAtom);
  const { doc, session } = useEditor();

  useEffect(() => {
    if (isWorkspace && doc) {
      prepareDoc(doc);
    }
  }, [isWorkspace, session?.projectId]);

  const play = (group: Group, pad: number, velocity: number, note?: number, isTap = false) => {
    const raw = doc ? getPad(doc, group, pad) : null;
    if (!isWorkspace || !doc || !raw) {
      return null;
    }
    const settings = decodePad(raw);
    const finishHit = recordHit(
      { group, pad, note: note ?? (settings.rootNote || 60), velocity },
      performance.now(),
    );
    if (isTap) {
      finishHit?.(null);
    }
    startAudio();
    const request = {
      group,
      pad,
      raw,
      note,
      velocity,
      level: getGroupLevel(doc, group),
      bpm: doc.settings ? getBpm(doc.settings) : DEFAULT_BPM,
    };
    const voice = prepareSound(settings.soundId).then(() => playPad(request));
    return {
      release: () => {
        finishHit?.(performance.now());
        voice.then((playing) => playing?.release(getAudioContext().currentTime));
      },
    };
  };

  return { isWorkspace, play };
}

export default usePreviewPad;
