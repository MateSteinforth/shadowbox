import clsx from 'clsx';
import { useAtomValue } from 'jotai';
import { Link, useLocation } from 'wouter-preact';
import { projectIdAtom } from '~/atoms/project';
import Icon, { IconName } from '~/components/Icon';
import Logo from '~/components/Logo';
import useDevice from '~/hooks/useDevice';
import { PATHS } from '~/lib/paths';
import DeviceCard from './DeviceCard';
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

function IntroPage() {
  const { device } = useDevice();
  const [, navigate] = useLocation();
  const projectId = useAtomValue(projectIdAtom);

  return (
    <div className="mx-auto flex min-h-full max-w-5xl flex-col justify-center gap-5">
      <header className="flex items-center gap-4 max-sm:justify-center">
        <Logo className="size-14 shrink-0" />
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Shadowbox</h1>
          <p className="text-sm opacity-70">
            Edit, play and export your EP-133 projects in the browser.
          </p>
        </div>
      </header>

      <div className={clsx('grid gap-4', device && 'lg:grid-cols-2')}>
        <DeviceCard />
        <section className="card justify-center gap-3 border border-base-300 bg-base-100 p-4">
          <ProjectPicker onChoose={() => navigate(PATHS.PADS)} />
          {projectId && (
            <Link href={PATHS.PADS} className="btn btn-primary btn-sm self-center">
              Continue
            </Link>
          )}
        </section>
      </div>

      <nav className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Features">
        {FEATURES.map(({ path, icon, title, text }) => (
          <Link
            key={path}
            href={path}
            className="card gap-1 border border-base-300 bg-base-100 p-3 hover:border-primary"
          >
            <span className="flex items-center gap-2 font-semibold">
              <Icon name={icon} className="size-5 shrink-0 text-primary" />
              {title}
            </span>
            <span className="text-sm opacity-70">{text}</span>
          </Link>
        ))}
      </nav>

      <footer className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
        <p className="min-w-60 flex-1 opacity-70">
          Project edits stay in this browser until you press Save. Sending or deleting samples and
          restoring backups changes the device right away.
        </p>
        <Link href={PATHS.GUIDE} className="link">
          Button guide
        </Link>
        <Link href={PATHS.FAQ} className="link">
          FAQ
        </Link>
      </footer>
    </div>
  );
}

export default IntroPage;
