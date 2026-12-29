import clsx from 'clsx';
import { JSX } from 'preact';

interface SelectProps extends Omit<JSX.SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
  children: any;
  className?: string;
  size?: 'sm' | 'md';
  variant?: 'primary' | 'secondary' | 'outlined' | 'tertiary' | 'ghost' | 'icon';
}

function Select({
  children,
  className = '',
  size = 'md',
  variant = 'primary',
  ...props
}: SelectProps) {
  return (
    <select
      className={clsx(
        'select',
        size === 'sm' && 'select-sm',
        variant === 'ghost' && 'select-ghost',
        className,
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export default Select;
