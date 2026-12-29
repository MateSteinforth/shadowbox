import clsx from 'clsx';
import { useState } from 'preact/hooks';
import Icon from '~/components/Icon';
import Dialog from '~/components/ui/Dialog';
import { VIEWS } from './views';

const PRIMARY_COUNT = 5;

function MobileDock({
  activeView,
  onChange,
}: {
  activeView: string;
  onChange: (id: string) => void;
}) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const primary = VIEWS.slice(0, PRIMARY_COUNT);
  const others = VIEWS.slice(PRIMARY_COUNT);
  const isOtherActive = others.some(({ id }) => id === activeView);

  return (
    <>
      <nav className="dock dock-sm static border-t border-base-300 md:hidden">
        {primary.map(({ id, label, icon }) => (
          <button
            type="button"
            key={id}
            aria-current={id === activeView ? 'page' : undefined}
            className={clsx(id === activeView && 'dock-active text-primary')}
            onClick={() => onChange(id)}
          >
            <Icon name={icon} />
            <span className="dock-label">{label}</span>
          </button>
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
          <nav className="grid grid-cols-2 gap-2" aria-label="More">
            {others.map(({ id, label, icon }) => (
              <button
                type="button"
                key={id}
                aria-current={id === activeView ? 'page' : undefined}
                className={clsx('btn h-14 justify-start', id === activeView && 'text-primary')}
                onClick={() => {
                  setIsMenuOpen(false);
                  onChange(id);
                }}
              >
                <Icon name={icon} />
                {label}
              </button>
            ))}
          </nav>
        </Dialog>
      )}
    </>
  );
}

export default MobileDock;
