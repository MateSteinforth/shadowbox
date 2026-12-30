export const PATHS = {
  INTRO: '/',
  PADS: '/pads',
  PLAY: '/pads/play',
  CHOP: '/pads/chop',
  KITS: '/pads/kits',
  SAMPLES: '/pads/samples',
  SONG: '/song',
  PATTERNS: '/patterns',
  MIXER: '/mixer',
  EXPORT: '/export',
  BACKUPS: '/backups',
  GUIDE: '/guide',
  ABOUT: '/about',
  LOG: '/about/log',
  FAQ: '/faq',
} as const;

export function isAppPath(location: string) {
  const path = location.replace(/\/+$/, '') || PATHS.INTRO;
  return Object.values(PATHS).some((known) => known === path);
}
