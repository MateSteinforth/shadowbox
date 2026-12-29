import clsx from 'clsx';
import { useAtomValue } from 'jotai';
import { useEffect } from 'preact/hooks';
import { useFormContext, useWatch } from 'react-hook-form';
import { projectIdAtom } from '~/atoms/project';
import CheckboxField from '~/components/form/CheckboxField';
import SelectField from '~/components/form/SelectField';
import CheckBox from '~/components/ui/CheckBox';
import useCanRecordGroupAudio from '~/hooks/useCanRecordGroupAudio';
import useGroupAudioPasses from '~/hooks/useGroupAudioPasses';
import useProject from '~/hooks/useProject';
import { estimateStemsSeconds } from '~/lib/stems';
import { ExportFormValues } from './exportFormSchema';

const WAV_TEXT =
  'The device plays every scene once per group while this app records it over USB. Needs a connected EP-133 with OS 2.5 or newer.';

const PROJECT_SLOTS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

const TITLE = 'Record real audio of each group';
const HELPER_TEXT =
  'Adds one audio track per group, recorded over USB with effects. The MIDI tracks stay, but muted. Needs a connected EP-133 with OS 2.5 or newer.';

function GroupAudioOptions({ disabled }: { disabled: boolean }) {
  const { control, setValue } = useFormContext<ExportFormValues>();
  const recordGroupAudio = useWatch({ control, name: 'recordGroupAudio' });
  const isWav = useWatch({ control, name: 'format' }) === 'wav';
  const allScenes = useWatch({ control, name: 'allScenes' });
  const selectedScenes = useWatch({ control, name: 'selectedScenes' });
  const scratchProjectId = useWatch({ control, name: 'scratchProjectId' });
  const projectId = useAtomValue(projectIdAtom);
  const { data } = useProject(projectId);
  const canRecord = useCanRecordGroupAudio();

  const passes = useGroupAudioPasses(allScenes, selectedScenes);

  useEffect(() => {
    if (scratchProjectId === projectId) {
      setValue('scratchProjectId', '');
    }
  }, [scratchProjectId, projectId]);

  const minutes = Math.ceil(estimateStemsSeconds(passes, data?.settings.bpm || 120) / 60);

  return (
    <div className="flex flex-col gap-3">
      {isWav && (
        <div className="flex flex-col gap-1 text-sm">
          <h2 className="text-base font-semibold">Recording</h2>
          <p className="opacity-70">{WAV_TEXT}</p>
          {!canRecord && (
            <p className="text-error">Connect an EP-133 and choose one of its projects.</p>
          )}
        </div>
      )}
      {!isWav && canRecord && (
        <CheckboxField<ExportFormValues>
          name="recordGroupAudio"
          title={TITLE}
          disabled={disabled}
          helperText={HELPER_TEXT}
        />
      )}
      {!isWav && !canRecord && (
        <CheckBox
          checked={false}
          onChange={() => {}}
          title={TITLE}
          disabled={true}
          helperText={HELPER_TEXT}
        />
      )}

      {(isWav || recordGroupAudio) && canRecord && (
        <div className={clsx('flex flex-col gap-3 text-sm', !isWav && 'sm:ml-7')}>
          <ol className="flex list-decimal flex-col gap-1 pl-5">
            <li>Set MIDI clock to IN on the device: press SHIFT + ERASE, type 101, press ENTER.</li>
            <li>
              Choose an empty project slot. It is <strong>overwritten while recording</strong> and
              restored afterwards. Make a full backup first.
            </li>
          </ol>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <SelectField<ExportFormValues>
              name="scratchProjectId"
              disabled={disabled}
              className="w-60"
            >
              <option value="">Select slot to overwrite</option>
              {PROJECT_SLOTS.filter((slot) => slot !== projectId).map((slot) => (
                <option key={slot} value={slot}>
                  Project {slot}
                </option>
              ))}
            </SelectField>
            {!scratchProjectId && passes.length > 0 && (
              <p className="text-error">
                {isWav
                  ? 'Select a slot to export.'
                  : 'Select a slot to export, or untick this option to export without audio.'}
              </p>
            )}
            <p>
              {passes.length > 0
                ? `${passes.length} recordings in real time, about ${minutes} min.`
                : `The selected scenes have no notes to record${isWav ? '.' : ', so only MIDI is exported.'}`}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default GroupAudioOptions;
