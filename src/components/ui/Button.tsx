import clsx from 'clsx';
import { JSX } from 'preact';
import { twMerge } from 'tailwind-merge';
import { Link } from 'wouter-preact';

interface ButtonProps extends JSX.HTMLAttributes<HTMLButtonElement> {
  children: any;
  size?: 'sm' | 'md' | 'xs';
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'outlined' | 'tertiary' | 'ghost' | 'icon';
  type?: 'button' | 'submit' | 'reset';
  to?: string;
  target?: string;
  rel?: string;
}

function Button({
  children,
  className = '',
  variant = 'primary',
  size = 'md',
  type = 'button',
  to,
  target,
  rel,
  disabled,
  ...props
}: ButtonProps) {
  const variantClasses = {
    primary: 'btn-primary',
    secondary: '',
    tertiary: 'btn-soft',
    outlined: 'btn-outline',
    ghost: 'btn-ghost',
    icon: 'btn-ghost btn-square',
  } as const;

  const sizeClasses = {
    xs: 'btn-xs',
    sm: 'btn-sm',
    md: '',
  } as const;

  const linkDisabledClasses = disabled ? 'btn-disabled' : '';

  const composed = twMerge(
    clsx('btn', variantClasses[variant], sizeClasses[size], linkDisabledClasses, className),
  );

  if (to) {
    return (
      <Link href={to} className={composed} target={target} rel={rel} aria-disabled={disabled}>
        {children}
      </Link>
    );
  }

  return (
    <button type={type} className={composed} disabled={disabled} {...props}>
      {children}
    </button>
  );
}

export default Button;
