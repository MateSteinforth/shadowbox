import { useAtom } from 'jotai';
import { padSelectionAtom } from '~/atoms/editor';
import useEditor from '~/hooks/useEditor';
import usePadDrop from '~/hooks/usePadDrop';
import usePadTiles from '~/hooks/usePadTiles';
import { getPadDisplayName } from '~/lib/utils';
import PadsLayout from '../pads/PadsLayout';
import SampleLibrary from './SampleLibrary';

function SamplesView() {
  const [{ group, pads }, setSelection] = useAtom(padSelectionAtom);
  const { session, canEdit } = useEditor();
  const getTiles = usePadTiles();
  const { onDropFiles, onDropSample } = usePadDrop();
  const [selected] = pads;
  const padName = canEdit ? getPadDisplayName(group, selected) : null;

  return (
    <PadsLayout
      tiles={getTiles(group)}
      pressed={(pad) => !!session && pad === selected}
      onPress={(pad) => setSelection({ group, pads: [pad] })}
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
      <SampleLibrary padName={padName} onPut={(node) => onDropSample(selected, node)} />
    </PadsLayout>
  );
}

export default SamplesView;
