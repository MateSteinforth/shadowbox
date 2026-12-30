import clsx from 'clsx';
import { Link } from 'wouter-preact';
import { AppView } from './views';

function SectionTabs({ view, activePath }: { view: AppView; activePath: string }) {
  const active = view.sections.find(({ path }) => path === activePath);

  return (
    <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
      <nav className="join" aria-label={`${view.label} sections`}>
        {view.sections.map(({ path, label }) => (
          <Link
            key={path}
            href={path}
            aria-current={path === activePath ? 'page' : undefined}
            className={clsx('btn btn-sm join-item sm:px-5', path === activePath && 'btn-neutral')}
          >
            {label}
          </Link>
        ))}
      </nav>
      {active?.description && <p className="text-sm opacity-70">{active.description}</p>}
    </div>
  );
}

export default SectionTabs;
