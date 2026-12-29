import clsx from 'clsx';
import { useState } from 'preact/hooks';
import { Link } from 'wouter-preact';
import Icon from '~/components/Icon';
import Dialog from '~/components/ui/Dialog';
import { VIEWS } from './views';

const PRIMARY_COUNT = 6;

function MobileDock({ activePath }: { activePath: string }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const primary = VIEWS.slice(0, PRIMARY_COUNT);
  const others = VIEWS.slice(PRIMARY_COUNT);
  const isOtherActive = others.some(({ path }) => path === activePath);

  return (
    <>
      <nav className="dock dock-sm static border-t border-base-300 md:hidden" aria-label="Main">
        {primary.map(({ path, label, icon }) => (
          <Link
            key={path}
            href={path}
            aria-current={path === activePath ? 'page' : undefined}
            className={clsx(path === activePath && 'dock-active text-primary')}
          >
            <Icon name={icon} />
            <span className="dock-label">{label}</span>
          </Link>
        ))}
        <button
          type="button"
          aria-haspopup="dialog"
          className={clsx(isOtherActive && 'dock-active text-primary')}
          onClick={() => setIsMenuOpen(true)}
        >
          <Icon name="more" />
          <span className="dock-label">More</span>
        </button>
      </nav>
      {isMenuOpen && (
        <Dialog isOpen={true} onClose={() => setIsMenuOpen(false)}>
          <nav className="grid grid-cols-1 gap-2" aria-label="More">
            {others.map(({ path, label, icon }) => (
              <Link
                key={path}
                href={path}
                aria-current={path === activePath ? 'page' : undefined}
                className={clsx('btn h-14 justify-start', path === activePath && 'text-primary')}
                onClick={() => setIsMenuOpen(false)}
              >
                <Icon name={icon} />
                {label}
              </Link>
            ))}
          </nav>
        </Dialog>
      )}
    </>
  );
}

export default MobileDock;
