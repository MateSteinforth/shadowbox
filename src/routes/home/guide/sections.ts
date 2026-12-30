import { IconName } from '~/components/Icon';
import { PATHS } from '~/lib/paths';

export type AppSection = {
  path: string;
  icon: IconName;
  title: string;
  text: string;
};

export const APP_SECTIONS: AppSection[] = [
  {
    path: PATHS.INTRO,
    icon: 'home',
    title: 'Start: Workspace',
    text: 'Work without the device: nine projects with samples in this browser. Start empty, open a backup file or copy your EP-133, then send projects to it when you want.',
  },
  {
    path: PATHS.PADS,
    icon: 'pads',
    title: 'Pads: Edit',
    text: 'Trim the sample of a pad, set volume, pitch, envelope and play mode, and choose which pads mute each other.',
  },
  {
    path: PATHS.PLAY,
    icon: 'pads',
    title: 'Pads: Play',
    text: 'Play the connected device, or a preview of your workspace, from the screen or your keyboard, with chords and the live effect. Start, stop and tempo are in the bar at the top of every page.',
  },
  {
    path: PATHS.CHOP,
    icon: 'pads',
    title: 'Pads: Chop',
    text: 'Cut a loop from the device or your computer at its hits or into equal parts, move the cuts, and put the parts on up to 12 pads that cut each other off.',
  },
  {
    path: PATHS.KITS,
    icon: 'pads',
    title: 'Pads: Kits',
    text: 'Put your own audio files on 12 pads, slice loops, tune them and send the whole kit.',
  },
  {
    path: PATHS.SAMPLES,
    icon: 'pads',
    title: 'Pads: Samples',
    text: 'See every sample on the device, upload many files at once, and download or delete samples.',
  },
  {
    path: PATHS.SONG,
    icon: 'arrange',
    title: 'Song',
    text: 'Put scenes in order and choose which pattern each group plays in a scene.',
  },
  {
    path: PATHS.PATTERNS,
    icon: 'patterns',
    title: 'Patterns',
    text: 'Add, move, copy and delete notes, and change their velocity, pitch and length.',
  },
  {
    path: PATHS.MIXER,
    icon: 'mixer',
    title: 'Mixer',
    text: 'Set the level and sound of each group, the master effect, compressor and sidechain.',
  },
  {
    path: PATHS.EXPORT,
    icon: 'export',
    title: 'Export',
    text: 'Take a project to Ableton Live, Bitwig, REAPER and others, with real recordings of each group.',
  },
  {
    path: PATHS.BACKUPS,
    icon: 'backups',
    title: 'Backups',
    text: 'Save one project or the whole device with its samples, and restore it later.',
  },
];
