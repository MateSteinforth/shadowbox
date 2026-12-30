import clsx from 'clsx';
import { useAtomValue } from 'jotai';
import { Link, useLocation } from 'wouter-preact';
import { projectIdAtom } from '~/atoms/project';
import { workspaceOpenAtom } from '~/atoms/workspace';
import AnimatedLogo from '~/components/AnimatedLogo';
import Icon, { IconName } from '~/components/Icon';
import OfflineCard from '~/components/OfflineCard';
import useDevice from '~/hooks/useDevice';
import { PATHS } from '~/lib/paths';
import DeviceCard from './DeviceCard';
import ProjectPicker from './ProjectPicker';
import WorkspaceCard from './WorkspaceCard';
import WorkspaceStart from './WorkspaceStart';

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
  const isWorkspace = useAtomValue(workspaceOpenAtom);
  const [, navigate] = useLocation();
  const projectId = useAtomValue(projectIdAtom);

  return (
    <div className="mx-auto flex min-h-full max-w-6xl flex-col justify-center gap-4">
      <header className="grid items-center gap-4 lg:grid-cols-2">
        <div className="flex items-center gap-4">
          <AnimatedLogo className="size-32" />
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Shadowbox</h1>
            <p className="text-sm opacity-70">
              Edit, play and export EP-133 projects in the browser. Works offline, with or without
              the device.
            </p>
          </div>
        </div>
        <OfflineCard />
      </header>

      <div className={clsx('grid gap-4', (device || isWorkspace) && 'lg:grid-cols-2')}>
        {isWorkspace ? <WorkspaceCard /> : <DeviceCard />}
        <section className="card justify-center gap-3 border border-line bg-base-100 p-4">
          <ProjectPicker onChoose={() => navigate(PATHS.PADS)} />
          {projectId && (
            <Link href={PATHS.PADS} className="btn btn-primary btn-sm self-center">
              Continue
            </Link>
          )}
        </section>
      </div>
      {device && (
        <section className="card border border-line bg-base-100 p-3 md:px-4">
          <WorkspaceStart isWide={true} />
        </section>
      )}

      <nav
        className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:[@media(max-height:690px)]:hidden"
        aria-label="Features"
      >
        {FEATURES.map(({ path, icon, title, text }) => (
          <Link
            key={path}
            href={path}
            className="card gap-1 border border-line bg-base-100 p-3 hover:border-primary"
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
          {isWorkspace
            ? 'Your workspace is saved in this browser. Nothing reaches a device until you press Send to EP-133.'
            : 'Your changes reach the device when you press Send now, or by themselves with Auto. Undo takes them back, and earlier versions are kept under Backups.'}
        </p>
        <Link href={PATHS.GUIDE} className="link">
          Guide
        </Link>
      </footer>
    </div>
  );
}

export default IntroPage;
