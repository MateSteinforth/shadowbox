import { useSetAtom } from 'jotai';
import { Link } from 'wouter-preact';
import { feedbackDialogAtom } from '~/atoms/feedbackDialog';
import { BASE_URL, HAS_FEEDBACK, SOURCE_URL } from '~/lib/constants';
import Donate from '../Donate';
import Inspirations from './Inspirations';

function AboutView() {
  const openFeedback = useSetAtom(feedbackDialogAtom);

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <h1 className="text-xl font-semibold">Shadowbox</h1>
      <p>
        Edit and export projects of the EP-133 in your browser. Based on{' '}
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
      <p>
        This project is not affiliated with or officially authorized by Teenage Engineering. It is
        free software under the{' '}
        {SOURCE_URL ? (
          <a className="link" href={`${BASE_URL}LICENSE.txt`}>
            AGPL-3.0
          </a>
        ) : (
          'AGPL-3.0'
        )}{' '}
        and comes without any warranty.
      </p>
      <Inspirations />
      <div className="flex flex-wrap gap-2">
        <Link href="/faq" className="btn btn-sm">
          FAQ
        </Link>
        {SOURCE_URL && (
          <a href={SOURCE_URL} className="btn btn-sm">
            Source code
          </a>
        )}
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
        <Donate className="btn btn-sm" />
      </div>
    </div>
  );
}

export default AboutView;
