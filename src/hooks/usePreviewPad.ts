import { useAtomValue } from 'jotai';
import { useEffect } from 'preact/hooks';
import { workspaceOpenAtom } from '~/atoms/workspace';
import { getPad } from '~/lib/editor/doc';
import { decodePad } from '~/lib/editor/pads';
import { getBpm } from '~/lib/editor/projectSettings';
import { playPad, prepareSound, startAudio } from '~/lib/workspace/player';
import { getGroupLevel, prepareDoc } from '~/lib/workspace/transport';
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

  const play = async (group: Group, pad: number, velocity: number, note?: number) => {
    const raw = doc ? getPad(doc, group, pad) : null;
    if (!isWorkspace || !doc || !raw) {
      return null;
    }
    startAudio();
    await prepareSound(decodePad(raw).soundId);
    return playPad({
      group,
      pad,
      raw,
      note,
      velocity,
      level: getGroupLevel(doc, group),
      bpm: doc.settings ? getBpm(doc.settings) : DEFAULT_BPM,
    });
  };

  return { isWorkspace, play };
}

export default usePreviewPad;
