import { useAtomValue } from 'jotai';
import { Link, useLocation } from 'wouter-preact';
import { projectIdAtom } from '~/atoms/project';
import Icon, { IconName } from '~/components/Icon';
import useDevice from '~/hooks/useDevice';
import { BASE_URL } from '~/lib/constants';
import { PATHS } from '~/lib/paths';
import ProjectPicker from './ProjectPicker';

const FEATURES: { path: string; icon: IconName; title: string; text: string }[] = [
  {
    path: PATHS.PADS,
    icon: 'pads',
    title: 'Pads',
    text: 'Trim samples, play live and build kits from your own files.',
  },
  {
    path: PATHS.SONG,
    icon: 'arrange',
    title: 'Song and patterns',
    text: 'Arrange scenes and edit every note.',
  },
  {
    path: PATHS.MIXER,
    icon: 'mixer',
    title: 'Mixer',
    text: 'Set tempo, levels, effects and sidechain.',
  },
  {
    path: PATHS.EXPORT,
    icon: 'export',
    title: 'Export',
    text: 'Take projects to Ableton Live, REAPER, MIDI and more.',
  },
];

function IntroPage({ onOpenFile }: { onOpenFile: (file: File) => void }) {
  const [, navigate] = useLocation();
  const { device } = useDevice();
  const projectId = useAtomValue(projectIdAtom);

  return (
    <main className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex min-h-full max-w-4xl flex-col items-center justify-center gap-10 px-5 py-10">
        <header className="flex flex-col items-center gap-3 text-center">
          <img src={`${BASE_URL}android-icon-192x192.png`} alt="" className="size-24 rounded-box" />
          <h1 className="text-4xl font-semibold tracking-tight">Shadowbox</h1>
          <p className="max-w-md text-balance opacity-70">
            Edit, play and export your <span className="whitespace-nowrap">EP-133</span> projects,
            right in the browser.
          </p>
        </header>

        <section className="flex w-full max-w-md flex-col gap-4">
          {device && (
            <p className="flex items-center justify-center gap-2 text-sm">
              <span className="size-2 rounded-full bg-success" />
              Device connected
            </p>
          )}
          <ProjectPicker onOpenFile={onOpenFile} onChoose={() => navigate(PATHS.PADS)} />
          {projectId && (
            <Link href={PATHS.PADS} className="btn btn-primary self-center">
              Continue
            </Link>
          )}
        </section>

        <nav className="grid w-full gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Features">
          {FEATURES.map(({ path, icon, title, text }) => (
            <Link
              key={path}
              href={path}
              className="card gap-2 border border-base-300 bg-base-100 p-4 hover:border-primary"
            >
              <Icon name={icon} className="size-6 text-primary" />
              <span className="font-semibold">{title}</span>
              <span className="text-sm opacity-70">{text}</span>
            </Link>
          ))}
        </nav>

        <p className="max-w-xl text-balance text-center text-sm opacity-70">
          Project edits stay in this browser until you press Save. Sending or deleting samples and
          restoring backups changes the device right away.
        </p>

        <footer className="flex gap-6 text-sm">
          <Link href={PATHS.GUIDE} className="link">
            Button guide
          </Link>
          <Link href={PATHS.FAQ} className="link">
            FAQ
          </Link>
          <Link href={PATHS.ABOUT} className="link">
            About
          </Link>
        </footer>
      </div>
    </main>
  );
}

export default IntroPage;
