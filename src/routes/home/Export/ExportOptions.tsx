import { useAtomValue } from 'jotai';
import { useMemo } from 'preact/hooks';
import { useFormContext, useWatch } from 'react-hook-form';
import { projectIdAtom } from '~/atoms/project';
import CheckboxField from '~/components/form/CheckboxField';
import useProject from '~/hooks/useProject';
import { hasMultipleNoteVariations } from '~/lib/utils';
import { ExportFormValues } from './exportFormSchema';
import GroupToggles from './GroupToggles';

const ALL_PADS_TEXT = 'Also pads that no pattern uses.';
const MERGE_TITLE = 'Merge the pads of a group into one track';
const MERGE_TEXT = 'Good for drums. Not for pads that play different notes.';
const GROUP_TRACKS_TEXT = 'Grouped by A, B, C and D, like on the device.';

function ExportOptions({ disabled = false }: { disabled?: boolean }) {
  const { control } = useFormContext<ExportFormValues>();
  const format = useWatch({ control, name: 'format' });
  const includeArchivedSamples = useWatch({ control, name: 'includeArchivedSamples' });
  const drumRackGroupA = useWatch({ control, name: 'drumRackGroupA' });
  const drumRackGroupB = useWatch({ control, name: 'drumRackGroupB' });
  const drumRackGroupC = useWatch({ control, name: 'drumRackGroupC' });
  const drumRackGroupD = useWatch({ control, name: 'drumRackGroupD' });

  const projectId = useAtomValue(projectIdAtom);
  const { data: projectData } = useProject(projectId);

  const flattenedGroups = useMemo(() => {
    if (format === 'reaper' || format === 'xm') {
      return [];
    }

    const scenes = projectData?.scenes ?? [];
    return (
      [
        ['a', drumRackGroupA],
        ['b', drumRackGroupB],
        ['c', drumRackGroupC],
        ['d', drumRackGroupD],
      ] as const
    )
      .filter(([group, isMerged]) => isMerged && hasMultipleNoteVariations(group, scenes))
      .map(([group]) => group.toUpperCase());
  }, [format, drumRackGroupA, drumRackGroupB, drumRackGroupC, drumRackGroupD, projectData]);

  return (
    <div className="grid min-w-0 gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
      {format !== 'xm' && (
        <CheckboxField
          name="includeArchivedSamples"
          title="Include samples"
          disabled={disabled}
          helperText={
            format === 'ableton'
              ? 'As WAV files, already loaded into a sampler on each track.'
              : 'As separate WAV files.'
          }
        />
      )}
      <CheckboxField
        name="exportAllPadsWithSamples"
        title="Include unused pads"
        disabled={disabled || (format !== 'xm' && !includeArchivedSamples)}
        helperText={ALL_PADS_TEXT}
      />
      {format === 'dawproject' && (
        <CheckboxField name="clips" title="Export with clips" disabled={disabled} />
      )}
      {format === 'ableton' && (
        <CheckboxField
          name="clips"
          title="Session clips"
          disabled={disabled}
          helperText="Puts scenes in the Session View instead of the Arrangement."
        />
      )}
      {(format === 'ableton' || format === 'reaper') && (
        <CheckboxField
          name="groupTracks"
          title="Group tracks"
          disabled={disabled}
          helperText={GROUP_TRACKS_TEXT}
        />
      )}
      {format === 'ableton' && (
        <CheckboxField
          name="sendEffects"
          title="Send effects"
          disabled={disabled}
          helperText="Adds a return track with the effect of the project."
        />
      )}
      {format === 'ableton' && (
        <GroupToggles
          title="Use a Drum Rack for these groups"
          helperText={MERGE_TEXT}
          disabled={disabled || !includeArchivedSamples}
        />
      )}
      {(format === 'dawproject' || format === 'midi') && (
        <GroupToggles title={MERGE_TITLE} helperText={MERGE_TEXT} disabled={disabled} />
      )}

      {flattenedGroups.length > 0 && (
        <div className="alert alert-warning block text-sm sm:col-span-2 lg:col-span-3">
          Group {flattenedGroups.join(', ')} plays pads at different pitches. Merged into one track,
          all of these notes get the same pitch.
        </div>
      )}
    </div>
  );
}

export default ExportOptions;
