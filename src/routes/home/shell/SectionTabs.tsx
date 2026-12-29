import clsx from 'clsx';
import { Link } from 'wouter-preact';
import { AppView } from './views';

function SectionTabs({ view, activePath }: { view: AppView; activePath: string }) {
  return (
    <nav className="join mb-4" aria-label={`${view.label} sections`}>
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
  );
}

export default SectionTabs;
