import clsx from 'clsx';
import { useFormContext, useWatch } from 'react-hook-form';
import { ExportFormValues } from './exportFormSchema';

const FIELDS = [
  { name: 'drumRackGroupA', label: 'A' },
  { name: 'drumRackGroupB', label: 'B' },
  { name: 'drumRackGroupC', label: 'C' },
  { name: 'drumRackGroupD', label: 'D' },
] as const;

function GroupToggles({
  title,
  helperText,
  disabled,
}: {
  title: string;
  helperText: string;
  disabled: boolean;
}) {
  const { control, setValue } = useFormContext<ExportFormValues>();
  const values = useWatch({ control, name: FIELDS.map(({ name }) => name) });

  return (
    <fieldset className="flex flex-col gap-2 text-sm">
      <legend className="font-medium">{title}</legend>
      <div className="flex gap-2">
        {FIELDS.map(({ name, label }, index) => (
          <button
            type="button"
            key={name}
            aria-pressed={!!values[index]}
            aria-label={`${title}: group ${label}`}
            className={clsx('btn btn-sm w-11', values[index] && 'btn-primary')}
            disabled={disabled}
            onClick={() => setValue(name, !values[index], { shouldDirty: true })}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="opacity-70">{helperText}</p>
    </fieldset>
  );
}

export default GroupToggles;
