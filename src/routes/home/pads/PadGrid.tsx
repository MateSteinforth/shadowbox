import { Group } from '~/types/types';
import PadTileButton, { PadTile } from './PadTileButton';

function PadGrid({
  group,
  tiles,
  pressed,
  onPress,
  onDropFiles,
}: {
  group: Group;
  tiles: PadTile[];
  pressed: (pad: number) => boolean;
  onPress: (pad: number, isAdditive: boolean) => void;
  onDropFiles?: (pad: number, files: File[]) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {tiles.map((tile, pad) => (
        <PadTileButton
          key={pad}
          group={group}
          pad={pad}
          tile={tile}
          isPressed={pressed(pad)}
          onPress={onPress}
          onDropFiles={onDropFiles}
        />
      ))}
    </div>
  );
}

export default PadGrid;
