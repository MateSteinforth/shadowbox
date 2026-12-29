import { getPad } from '~/lib/editor/doc';
import { decodePad } from '~/lib/editor/pads';
import { PadTile } from '~/routes/home/pads/PadTileButton';
import { Group } from '~/types/types';
import useEditor from './useEditor';

const PAD_COUNT = 12;

export const UNKNOWN_TILES: PadTile[] = Array.from({ length: PAD_COUNT }, () => ({
  name: '',
  placeholder: '',
  isInMuteGroup: false,
  isMissing: false,
}));

function usePadTiles() {
  const { doc, sounds } = useEditor();

  return (group: Group): PadTile[] => {
    if (!doc) {
      return UNKNOWN_TILES;
    }
    return Array.from({ length: PAD_COUNT }, (_, pad) => {
      const raw = getPad(doc, group, pad);
      if (!raw) {
        return { name: '', isInMuteGroup: false, isMissing: true };
      }
      const { soundId, isInMuteGroup } = decodePad(raw);
      return {
        name: soundId ? (sounds.get(soundId)?.meta.name ?? `Sample ${soundId}`) : '',
        isInMuteGroup,
        isMissing: false,
      };
    });
  };
}

export default usePadTiles;
