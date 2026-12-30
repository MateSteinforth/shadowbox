import { FunctionComponent } from 'preact';
import { IconName } from '~/components/Icon';
import { PATHS } from '~/lib/paths';
import AboutView from '../about/AboutView';
import LogView from '../about/LogView';
import ArrangeView from '../arrange/ArrangeView';
import BackupsView from '../backups/BackupsView';
import ExportView from '../Export/ExportView';
import GuideView from '../guide/GuideView';
import ChopView from '../kits/ChopView';
import KitBuilder from '../kits/KitBuilder';
import SamplesView from '../kits/SamplesView';
import MixerView from '../mixer/MixerView';
import PadsView from '../pads/PadsView';
import PatternsView from '../patterns/PatternsView';
import PlayView from '../play/PlayView';
import IntroPage from './IntroPage';

export type ViewSection = {
  path: string;
  label: string;
  description?: string;
  needsProject: boolean;
  isEditor: boolean;
  component: FunctionComponent;
};

export type AppView = {
  label: string;
  icon: IconName;
  path: string;
  sections: ViewSection[];
};

function createView(
  label: string,
  icon: IconName,
  path: string,
  component: FunctionComponent,
  { needsProject = false, isEditor = false } = {},
): AppView {
  return {
    label,
    icon,
    path,
    sections: [{ path, label, needsProject, isEditor, component }],
  };
}

const EDITOR = { needsProject: true, isEditor: true };

export const VIEWS: AppView[] = [
  createView('Start', 'home', PATHS.INTRO, IntroPage),
  {
    label: 'Pads',
    icon: 'pads',
    path: PATHS.PADS,
    sections: [
      {
        path: PATHS.PADS,
        label: 'Edit',
        description: 'Trim the sample of a pad and change how it plays.',
        needsProject: true,
        isEditor: false,
        component: PadsView,
      },
      {
        path: PATHS.PLAY,
        label: 'Play',
        description: 'Play the pads of your connected device live.',
        needsProject: false,
        isEditor: false,
        component: PlayView,
      },
      {
        path: PATHS.CHOP,
        label: 'Chop',
        description: 'Cut one sample into parts and spread them over the pads.',
        needsProject: false,
        isEditor: false,
        component: ChopView,
      },
      {
        path: PATHS.KITS,
        label: 'Kits',
        description: 'Fill 12 pads with your own files, slice loops and send them together.',
        needsProject: false,
        isEditor: false,
        component: KitBuilder,
      },
      {
        path: PATHS.SAMPLES,
        label: 'Samples',
        description: 'All samples stored on the device. Upload more or put them on pads.',
        needsProject: false,
        isEditor: false,
        component: SamplesView,
      },
    ],
  },
  createView('Song', 'arrange', PATHS.SONG, ArrangeView, EDITOR),
  createView('Patterns', 'patterns', PATHS.PATTERNS, PatternsView, EDITOR),
  createView('Mixer', 'mixer', PATHS.MIXER, MixerView, EDITOR),
  createView('Export', 'export', PATHS.EXPORT, ExportView, { needsProject: true }),
  createView('Backups', 'backups', PATHS.BACKUPS, BackupsView),
  createView('Guide', 'guide', PATHS.GUIDE, GuideView),
  {
    label: 'About',
    icon: 'about',
    path: PATHS.ABOUT,
    sections: [
      {
        path: PATHS.ABOUT,
        label: 'About',
        needsProject: false,
        isEditor: false,
        component: AboutView,
      },
      {
        path: PATHS.LOG,
        label: 'Device log',
        needsProject: false,
        isEditor: false,
        component: LogView,
      },
    ],
  },
];

export function findView(location: string) {
  const path = location.replace(/\/+$/, '') || PATHS.INTRO;
  for (const view of VIEWS) {
    const section = view.sections.find((item) => item.path === path);
    if (section) {
      return { view, section };
    }
  }
  const [view] = VIEWS;
  return { view, section: view.sections[0] };
}
