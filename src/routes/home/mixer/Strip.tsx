import clsx from 'clsx';
import { ComponentChildren } from 'preact';

function Strip({
  title,
  label,
  headerClassName,
  children,
}: {
  title: string;
  label: string;
  headerClassName: string;
  children: ComponentChildren;
}) {
  return (
    <section
      className="flex min-w-24 flex-1 snap-start flex-col overflow-hidden rounded-field border border-base-300 bg-base-100"
      aria-label={label}
    >
      <h2 className={clsx('py-1.5 text-center text-sm font-semibold', headerClassName)}>{title}</h2>
      <div className="flex flex-1 flex-col gap-4 p-2 pb-3">{children}</div>
    </section>
  );
}

export default Strip;
