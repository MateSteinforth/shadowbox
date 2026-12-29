import { FunctionComponent } from 'preact';
import { IconName } from '~/components/Icon';
import AboutView from '../about/AboutView';
import ArrangeView from '../arrange/ArrangeView';
import BackupsView from '../backups/BackupsView';
import PadsView from '../pads/PadsView';
import PatternsView from '../patterns/PatternsView';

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
  {
    id: 'backups',
    label: 'Backups',
    icon: 'backups',
    needsProject: false,
    component: BackupsView,
  },
  { id: 'about', label: 'About', icon: 'about', needsProject: false, component: AboutView },
];
