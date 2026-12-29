import { FunctionComponent } from 'preact';
import { IconName } from '~/components/Icon';
import AboutView from '../about/AboutView';
import ArrangeView from '../arrange/ArrangeView';
import BackupsView from '../backups/BackupsView';
import GuideView from '../guide/GuideView';
import KitsView from '../kits/KitsView';
import MixerView from '../mixer/MixerView';
import PadsView from '../pads/PadsView';
import PatternsView from '../patterns/PatternsView';
import PlayView from '../play/PlayView';

export type AppView = {
  id: string;
  label: string;
  icon: IconName;
  needsProject: boolean;
  component: FunctionComponent;
};

export const VIEWS: AppView[] = [
  {
    id: 'arrange',
    label: 'Song',
    icon: 'arrange',
    needsProject: true,
    component: ArrangeView,
  },
  {
    id: 'patterns',
    label: 'Patterns',
    icon: 'patterns',
    needsProject: true,
    component: PatternsView,
  },
  { id: 'pads', label: 'Pads', icon: 'pads', needsProject: true, component: PadsView },
  { id: 'mixer', label: 'Mixer', icon: 'mixer', needsProject: true, component: MixerView },
  { id: 'play', label: 'Play', icon: 'live', needsProject: false, component: PlayView },
  { id: 'kits', label: 'Kits', icon: 'kits', needsProject: false, component: KitsView },
  {
    id: 'backups',
    label: 'Backups',
    icon: 'backups',
    needsProject: false,
    component: BackupsView,
  },
  { id: 'guide', label: 'Guide', icon: 'guide', needsProject: false, component: GuideView },
  { id: 'about', label: 'About', icon: 'about', needsProject: false, component: AboutView },
];
