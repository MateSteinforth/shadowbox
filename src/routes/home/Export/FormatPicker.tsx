import clsx from 'clsx';
import { useFormContext, useWatch } from 'react-hook-form';
import { EXPORT_FORMATS } from '~/hooks/useExportProject';
import { ExportFormatId } from '~/types/types';
import { ExportFormValues } from './exportFormSchema';

const DESCRIPTIONS: Record<ExportFormatId, string> = {
  ableton: 'Project with real audio',
  wav: 'Real audio for any DAW',
  dawproject: 'Bitwig, Studio One...',
  midi: 'Opens in any DAW',
  reaper: 'Project with samples',
  xm: 'Tracker module (.xm)',
};

function FormatPicker({ disabled }: { disabled: boolean }) {
  const { control, setValue } = useFormContext<ExportFormValues>();
  const format = useWatch({ control, name: 'format' });

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
      {EXPORT_FORMATS.map(({ name, value }) => (
        <button
          type="button"
          key={value}
          aria-pressed={value === format}
          disabled={disabled}
          className={clsx(
            'flex cursor-pointer flex-col rounded-box border px-3 py-2 text-left',
            value === format
              ? 'border-primary bg-primary/10 ring-1 ring-primary'
              : 'border-base-300 bg-base-100 hover:border-primary',
          )}
          onClick={() => setValue('format', value, { shouldDirty: true })}
        >
          <span className="font-semibold">{name}</span>
          <span className="text-sm opacity-70">{DESCRIPTIONS[value]}</span>
        </button>
      ))}
    </div>
  );
}

export default FormatPicker;
