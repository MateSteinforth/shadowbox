import { useSetAtom } from 'jotai';
import { feedbackDialogAtom } from '~/atoms/feedbackDialog';
import AnimatedLogo from '~/components/AnimatedLogo';
import OfflineCard from '~/components/OfflineCard';
import { HAS_FEEDBACK } from '~/lib/constants';
import Inspirations from './Inspirations';

function AboutView() {
  const openFeedback = useSetAtom(feedbackDialogAtom);

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-3">
      <div className="flex items-center gap-4">
        <AnimatedLogo className="size-32" />
        <div>
          <h1 className="text-xl font-semibold">Shadowbox</h1>
          <p>
            Edit, play, back up and export projects of the EP-133 in your browser. Made by Mate
            Steinforth with Claude.
          </p>
        </div>
      </div>
      <p>
        This project is not affiliated with or officially authorized by Teenage Engineering. It is
        free software under the{' '}
        <a
          className="link"
          href="https://github.com/MateSteinforth/shadowbox/blob/main/LICENSE"
          target="_blank"
          rel="noopener noreferrer"
        >
          AGPL-3.0
        </a>{' '}
        and comes without any warranty.
      </p>
      <OfflineCard />
      <Inspirations />
      <div className="flex flex-wrap gap-2">
        {HAS_FEEDBACK && (
          <button type="button" className="btn btn-sm" onClick={() => openFeedback(true)}>
            Feedback
          </button>
        )}
        <a
          href="https://github.com/MateSteinforth/shadowbox"
          className="btn btn-sm"
          target="_blank"
          rel="noopener noreferrer"
        >
          GitHub
        </a>
      </div>
      <p className="text-sm opacity-70">
        Based on{' '}
        <a
          className="link"
          href="https://github.com/phones24/ep133-export-to-daw"
          target="_blank"
          rel="noopener noreferrer"
        >
          EP-133: Export To DAW
        </a>{' '}
        by phones24 (Randomware Audio), modified by Mate Steinforth since December 2026.
      </p>
    </div>
  );
}

export default AboutView;
