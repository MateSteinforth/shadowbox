import clsx from 'clsx';
import { useAtom, useAtomValue } from 'jotai';
import { ComponentChildren } from 'preact';
import { litPadsAtom, padGroupAtom } from '~/atoms/editor';
import useActiveProject from '~/hooks/useActiveProject';
import { selectGroupOnDevice } from '~/lib/midi/cursor';
import { TEFileNode } from '~/lib/midi/types';
import { Group } from '~/types/types';
import GroupTabs from '../GroupTabs';
import PadGrid from './PadGrid';
import { PadTile } from './PadTileButton';

function PadsLayout({
  tiles,
  pressed,
  controls,
  children,
  isSticky = false,
  ...padEvents
}: {
  tiles: PadTile[];
  pressed: (pad: number) => boolean;
  controls?: ComponentChildren;
  children: ComponentChildren;
  isSticky?: boolean;
  disabled?: boolean;
  onPress?: (pad: number, isAdditive: boolean) => void;
  onHold?: (pad: number) => void;
  onRelease?: (pad: number) => void;
  onDropFiles?: (pad: number, files: File[]) => void;
  onDropSample?: (pad: number, node: TEFileNode) => void;
}) {
  const [group, setGroup] = useAtom(padGroupAtom);
  const litPads = useAtomValue(litPadsAtom);

  const { canPlayOnDevice, openProject } = useActiveProject();

  const selectGroup = (next: Group) => {
    setGroup(next);
    if (canPlayOnDevice && next !== group) {
      selectGroupOnDevice(openProject, next).catch((error) => {
        console.warn('The group could not be selected on the device:', error);
      });
    }
  };

  return (
    <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[26rem_minmax(0,1fr)] lg:items-start">
      <section
        className={clsx(
          'card border border-base-300 bg-base-100 p-3',
          isSticky && 'lg:sticky lg:top-0',
        )}
        aria-label="Pads"
      >
        <div className="mb-3">
          <GroupTabs value={group} onChange={selectGroup} />
        </div>
        <PadGrid
          group={group}
          tiles={tiles}
          pressed={pressed}
          lit={(pad) => litPads.has(`${group}-${pad}`)}
          {...padEvents}
        />
        {controls && <div className="mt-3">{controls}</div>}
      </section>
      <div className="flex min-w-0 flex-col gap-4">{children}</div>
    </div>
  );
}

export default PadsLayout;
