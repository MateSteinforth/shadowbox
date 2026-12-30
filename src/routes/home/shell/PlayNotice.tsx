import { useAtom } from 'jotai';
import { Link } from 'wouter-preact';
import { playNoticeAtom } from '~/atoms/devicePlay';
import Icon from '~/components/Icon';
import { PATHS } from '~/lib/paths';

const TITLES = {
  silent: 'Your EP-133 is not following Play yet',
  empty: 'This project has no notes yet',
  help: 'Play the EP-133 from here',
};

function PlayNotice({ canRetry, onRetry }: { canRetry: boolean; onRetry: () => void }) {
  const [notice, setNotice] = useAtom(playNoticeAtom);

  if (!notice) {
    return null;
  }

  return (
    <section
      className="card absolute top-full left-0 z-30 mt-2 w-[min(22rem,calc(100vw-1rem))] gap-3 border border-line bg-base-100 p-4 text-left text-sm shadow-lg max-md:left-1/2 max-md:-translate-x-1/2"
      aria-label="Help with Play"
      aria-live="polite"
    >
      <div className="flex items-start gap-2">
        <h2 className="flex-1 font-semibold">{TITLES[notice]}</h2>
        <button
          type="button"
          className="btn btn-ghost btn-xs btn-square"
          aria-label="Close"
          onClick={() => setNotice(null)}
        >
          <Icon name="close" className="size-4" />
        </button>
      </div>
      {notice === 'empty' ? (
        <p>
          Record something on the device, or add notes on the{' '}
          <Link href={PATHS.PATTERNS} className="link" onClick={() => setNotice(null)}>
            Patterns
          </Link>{' '}
          page.
        </p>
      ) : (
        <>
          <p>Set its MIDI clock to IN. You only need to do this once, on the device:</p>
          <ol className="flex list-decimal flex-col gap-1 pl-5">
            <li>
              Press <b>SHIFT + ERASE</b>
            </li>
            <li>
              Type <b>101</b>
            </li>
            <li>
              Press <b>ENTER</b>
            </li>
          </ol>
          {notice === 'silent' ? (
            <>
              <button
                type="button"
                className="btn btn-primary btn-sm self-start"
                disabled={!canRetry}
                onClick={onRetry}
              >
                Try again
              </button>
              <p className="opacity-70">
                Already done? Then the pattern that is open on the device may be empty.
              </p>
            </>
          ) : (
            <p className="opacity-70">
              Play and tempo then control the device. Type 100 instead of 101 to switch it off.
            </p>
          )}
        </>
      )}
    </section>
  );
}

export default PlayNotice;
