import { zodResolver } from '@hookform/resolvers/zod';
import { useAtomValue, useSetAtom } from 'jotai';
import { useEffect } from 'preact/hooks';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import { exportBusyAtom } from '~/atoms/editor';
import { feedbackDialogAtom } from '~/atoms/feedbackDialog';
import { projectIdAtom } from '~/atoms/project';
import InputField from '~/components/form/InputField';
import Button from '~/components/ui/Button';
import Dialog from '~/components/ui/Dialog';
import useCanRecordGroupAudio from '~/hooks/useCanRecordGroupAudio';
import useEditor from '~/hooks/useEditor';
import useExportProject, { EXPORT_FORMATS } from '~/hooks/useExportProject';
import useGroupAudioPasses from '~/hooks/useGroupAudioPasses';
import { usePersistedFormValues } from '~/hooks/usePersistedFormValues';
import { GroupAudioError } from '~/hooks/useStemRecorder';
import { HAS_FEEDBACK } from '~/lib/constants';
import { ExportFormatId } from '~/types/types';
import ExportOptions from './ExportOptions';
import ExportResult from './ExportResult';
import ExportScenes from './ExportScenes';
import {
  AUDIO_FORMATS,
  ExportFormValues,
  exportFormSchema,
  PERSISTED_FIELDS,
} from './exportFormSchema';
import FormatPicker from './FormatPicker';
import GroupAudioOptions from './GroupAudioOptions';

const INVALID_FILENAME_CHARS = /[<>:"/\\|?*]/g;

function sanitizeFileName(value: string): string {
  return value.replace(INVALID_FILENAME_CHARS, '');
}

const NOTES: Record<ExportFormatId, string> = {
  ableton: `The exported project will not sound exactly like the device. Record the real audio below if you want that.`,
  wav: `Real recordings of the device with effects, one WAV file per group. They all start at zero and have the same length, so you can drop them into any DAW and they line up.`,
  dawproject: `DAWproject cannot store samplers, so you have to load the samples in your DAW yourself.`,
  midi: `Only notes, plus the samples as separate files. You have to load the samples in your DAW yourself.`,
  reaper: `The samples are loaded with basic sampler settings.`,
  xm: `Samples are embedded as mono 16-bit FastTracker 2 instruments. Timing is quantized to XM ticks. Time-stretching, filters and send effects are not supported.`,
};

const GROUP_AUDIO_NOTE = `The audio tracks are real recordings of the device, so they sound like it. Each group is recorded separately, so effects that react to the full mix, like the compressor, can differ slightly. The muted MIDI tracks only approximate the sound.`;

const CARD = 'card gap-4 border border-base-300 bg-base-100 p-4 md:p-5';

function ExportView() {
  const { isDirty, canEdit, save, savingStatus } = useEditor();
  const setExportBusy = useSetAtom(exportBusyAtom);
  const projectId = useAtomValue(projectIdAtom);

  const form = useForm<ExportFormValues>({
    resolver: zodResolver(exportFormSchema),
    defaultValues: {
      format: EXPORT_FORMATS[0].value,
      projectName: `Project${projectId}`,
      includeArchivedSamples: true,
      exportAllPadsWithSamples: false,
      clips: false,
      groupTracks: true,
      drumRackGroupA: false,
      drumRackGroupB: false,
      drumRackGroupC: false,
      drumRackGroupD: false,
      sendEffects: true,
      allScenes: true,
      selectedScenes: [],
      recordGroupAudio: true,
      scratchProjectId: '',
    },
  });

  usePersistedFormValues(form, PERSISTED_FIELDS, exportFormSchema);

  const format = useWatch({ control: form.control, name: 'format' });
  const projectName = useWatch({ control: form.control, name: 'projectName' });
  const allScenes = useWatch({ control: form.control, name: 'allScenes' });
  const selectedScenes = useWatch({ control: form.control, name: 'selectedScenes' });
  const trimmedName = (projectName ?? '').trim();
  const recordGroupAudio = useWatch({ control: form.control, name: 'recordGroupAudio' });
  const scratchProjectId = useWatch({ control: form.control, name: 'scratchProjectId' });
  const canRecordGroupAudio = useCanRecordGroupAudio();
  const groupAudioPasses = useGroupAudioPasses(allScenes, selectedScenes);
  const willRecord =
    (format === 'wav' || (format === 'ableton' && recordGroupAudio)) &&
    canRecordGroupAudio &&
    groupAudioPasses.length > 0;
  const needsScratchProject = willRecord && (!scratchProjectId || scratchProjectId === projectId);

  const {
    startExport,
    cancelExport,
    isPending,
    pendingStatus,
    percentage,
    reset,
    result,
    error,
    sampleReport,
    groupAudio,
  } = useExportProject();
  const isDeviceLocked = groupAudio.isBusy || groupAudio.unrestoredProjectId !== null;
  const canExport =
    (allScenes || (selectedScenes?.length ?? 0) > 0) &&
    trimmedName.length > 0 &&
    !needsScratchProject &&
    (format !== 'wav' || willRecord) &&
    !isDeviceLocked &&
    !isDirty &&
    !savingStatus;
  const openFeedbackDialog = useSetAtom(feedbackDialogAtom);

  const handleExport = form.handleSubmit(async (values) => {
    await startExport({
      ...values,
      recordGroupAudio: willRecord,
      projectName: values.projectName.trim(),
    });
  });

  useEffect(() => {
    reset();
  }, [format]);

  useEffect(() => {
    setExportBusy(isPending || isDeviceLocked);
  }, [isPending, isDeviceLocked]);

  useEffect(() => () => setExportBusy(false), []);

  return (
    <FormProvider {...form}>
      <div className="mx-auto flex max-w-5xl flex-col gap-5">
        <h1 className="text-xl font-semibold">Export project</h1>
        <FormatPicker disabled={isPending} />
        <p className="max-w-3xl text-sm opacity-70">
          {willRecord && format === 'ableton' ? GROUP_AUDIO_NOTE : NOTES[format]}
        </p>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
          <div className="flex min-w-0 flex-col gap-5">
            {AUDIO_FORMATS.includes(format) && (
              <section className={CARD} aria-label="Real audio">
                <GroupAudioOptions disabled={isPending} />
              </section>
            )}
            {format !== 'wav' && (
              <section className={CARD}>
                <h2 className="font-semibold">Options</h2>
                <ExportOptions disabled={isPending} />
              </section>
            )}
          </div>

          <div className="flex min-w-0 flex-col gap-5">
            <section className={CARD}>
              <InputField
                label="Name"
                name="projectName"
                disabled={isPending}
                className="w-full"
                placeholder="Enter project name"
                transform={sanitizeFileName}
              />
              <ExportScenes disabled={isPending} />
              {isDirty && (
                <div className="flex flex-col gap-2 text-sm">
                  <p>You have unsaved changes. Save them first, so the export includes them.</p>
                  <button
                    type="button"
                    className="btn btn-sm self-start"
                    disabled={!canEdit}
                    onClick={save}
                  >
                    Save to device
                  </button>
                </div>
              )}
              <Button onClick={handleExport} disabled={isPending || !canExport} className="w-full">
                Export
              </Button>
            </section>

            {result && percentage >= 100 && (
              <div className={CARD}>
                <ExportResult result={result} sampleReport={sampleReport} />
              </div>
            )}

            {groupAudio.warnings.length > 0 && (
              <div className="alert alert-warning flex flex-col items-start gap-2 text-sm">
                {groupAudio.warnings.map((warning) => (
                  <p key={warning}>{warning}</p>
                ))}
              </div>
            )}

            {groupAudio.unrestoredProjectId !== null && (
              <div className="alert alert-warning flex flex-col items-start gap-3 text-sm">
                <p>
                  Project {groupAudio.unrestoredProjectId} still holds the temporary copy. Restore
                  it before you do anything else. If the device is stuck, turn it off and on first.
                </p>
                <Button size="sm" onClick={groupAudio.restore} disabled={groupAudio.isBusy}>
                  {groupAudio.isBusy ? 'Restoring...' : 'Restore slot'}
                </Button>
              </div>
            )}

            {error && (
              <div className={`${CARD} border-error text-sm`} role="alert">
                <h2 className="font-semibold">The export failed</h2>
                <p>
                  {error instanceof GroupAudioError
                    ? error.message
                    : 'Something went wrong. Please try again, or try another format.'}
                </p>
                {HAS_FEEDBACK && (
                  <Button
                    size="sm"
                    variant="secondary"
                    className="self-start"
                    onClick={() => openFeedbackDialog(true)}
                  >
                    Submit error report
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {isPending && (
        <Dialog isOpen={true} onClose={() => {}} preventClose={true}>
          <div className="flex flex-col gap-4">
            <h2 className="text-lg font-semibold">Exporting {trimmedName}</h2>
            <progress className="progress progress-primary w-full" value={percentage} max={100} />
            <output className="min-h-5 text-sm">{pendingStatus}</output>
            {willRecord && (
              <p className="text-sm opacity-70">
                Keep the EP-133 connected and don't touch it while it plays.
              </p>
            )}
            <Button variant="secondary" className="self-end" onClick={cancelExport}>
              Cancel
            </Button>
          </div>
        </Dialog>
      )}
    </FormProvider>
  );
}

export default ExportView;
