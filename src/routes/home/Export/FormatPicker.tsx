import clsx from 'clsx';
import { useFormContext, useWatch } from 'react-hook-form';
import { EXPORT_FORMATS } from '~/hooks/useExportProject';
import { ExportFormatId } from '~/types/types';
import { ExportFormValues } from './exportFormSchema';

const DESCRIPTIONS: Record<ExportFormatId, string> = {
  ableton: 'Full project with samplers and real audio',
  wav: 'Real audio of each group, for any DAW',
  dawproject: 'Bitwig, Studio One, Cubase',
  midi: 'Opens in any DAW',
  reaper: 'Project with samples',
  xm: 'Tracker module',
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
            'flex cursor-pointer flex-col gap-1 rounded-box border p-3 text-left',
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
