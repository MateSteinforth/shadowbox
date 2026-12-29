import clsx from 'clsx';
import { JSX } from 'preact';
import { useId } from 'preact/hooks';
import IconInfo from '../icons/info.svg?react';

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
    <label className={clsx('flex items-center gap-2 text-sm', className)} htmlFor={_id}>
      <input
        type="checkbox"
        id={_id}
        checked={checked}
        onChange={(e: JSX.TargetedEvent<HTMLInputElement>) => onChange(e.currentTarget.checked)}
        disabled={disabled}
        className={'checkbox checkbox-sm checkbox-primary'}
      />
      <span className={clsx('min-w-0', disabled && 'opacity-50')} title={title}>
        {title}
      </span>

      {helperText && (
        <span
          className="tooltip tooltip-left before:w-64 before:whitespace-normal sm:tooltip-top"
          data-tip={helperText}
        >
          <IconInfo className="w-4 h-4 opacity-50 cursor-help" />
        </span>
      )}
    </label>
  );
}

export default CheckBox;
