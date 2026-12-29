import clsx from 'clsx';
import { JSX } from 'preact';
import { useId } from 'preact/hooks';

function CheckBox({
  checked,
  onChange,
  title,
  helperText,
  disabled,
  className,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  title: string;
  helperText?: string;
  disabled: boolean;
  className?: string;
}) {
  const _id = useId();

  return (
    <label className={clsx('flex items-start gap-3 text-sm', className)} htmlFor={_id}>
      <input
        type="checkbox"
        id={_id}
        checked={checked}
        onChange={(e: JSX.TargetedEvent<HTMLInputElement>) => onChange(e.currentTarget.checked)}
        disabled={disabled}
        className={'checkbox checkbox-sm checkbox-primary'}
      />
      <span className={clsx('flex min-w-0 flex-col gap-0.5', disabled && 'opacity-50')}>
        <span className="font-medium">{title}</span>
        {helperText && <span className="opacity-70">{helperText}</span>}
      </span>
    </label>
  );
}

export default CheckBox;
