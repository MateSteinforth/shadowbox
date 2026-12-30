import { atom } from 'jotai';

export type InstallPrompt = Event & {
  prompt: () => Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

export const offlineReadyAtom = atom(false);
export const installPromptAtom = atom<InstallPrompt | null>(null);
export const storagePersistedAtom = atom(false);
