import { atom } from 'jotai';
import { atomWithStorage } from 'jotai/utils';

export type PlayNotice = 'silent' | 'empty' | 'help';

export const playNoticeAtom = atom<PlayNotice | null>(null);
export const hasDevicePlayedAtom = atomWithStorage('device-has-played', false, undefined, {
  getOnInit: true,
});
