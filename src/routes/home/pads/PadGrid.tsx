import { TEFileNode } from '~/lib/midi/types';
import { Group } from '~/types/types';
import PadTileButton, { PadTile } from './PadTileButton';

function PadGrid({
  tiles,
  pressed,
  lit,
  ...tileProps
}: {
  group: Group;
  tiles: PadTile[];
  pressed: (pad: number) => boolean;
  lit: (pad: number) => boolean;
  disabled?: boolean;
  onPress?: (pad: number, isAdditive: boolean) => void;
  onHold?: (pad: number) => void;
  onRelease?: (pad: number) => void;
  onDropFiles?: (pad: number, files: File[]) => void;
  onDropSample?: (pad: number, node: TEFileNode) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {tiles.map((tile, pad) => (
        <PadTileButton
          key={pad}
          pad={pad}
          tile={tile}
          isPressed={pressed(pad)}
          isLit={lit(pad)}
          {...tileProps}
        />
      ))}
    </div>
  );
}

export default PadGrid;
