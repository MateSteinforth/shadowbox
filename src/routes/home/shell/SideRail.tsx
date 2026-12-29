import clsx from 'clsx';
import { Link } from 'wouter-preact';
import Icon from '~/components/Icon';
import { VIEWS } from './views';

function SideRail({ activePath }: { activePath: string }) {
  return (
    <nav
      className="flex w-24 shrink-0 flex-col gap-1 overflow-y-auto border-r border-base-300 bg-base-100 p-2 max-md:hidden"
      aria-label="Main"
    >
      {VIEWS.map(({ path, label, icon }) => (
        <Link
          key={path}
          href={path}
          aria-current={path === activePath ? 'page' : undefined}
          className={clsx(
            'btn btn-ghost h-15 shrink-0 flex-col gap-1 px-0 text-xs font-medium',
            path === activePath && 'btn-active text-primary',
          )}
        >
          <Icon name={icon} />
          {label}
        </Link>
      ))}
    </nav>
  );
}

export default SideRail;
