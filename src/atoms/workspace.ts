import { atom } from 'jotai';
import { atomWithStorage, createJSONStorage } from 'jotai/utils';

const tabStorage = {
  ...createJSONStorage<boolean>(() => window.localStorage),
  subscribe: undefined,
};

const chosenWorkspaceAtom = atomWithStorage('workspace-open', false, tabStorage, {
  getOnInit: true,
});
export const starterWorkspaceAtom = atom(false);
export const workspaceOpenAtom = atom(
  (get) => get(chosenWorkspaceAtom) || get(starterWorkspaceAtom),
  (_get, set, isOpen: boolean) => {
    set(chosenWorkspaceAtom, isOpen);
    set(starterWorkspaceAtom, false);
  },
);
export const workspaceVersionAtom = atom(0);
export const workspaceSourceAtom = atom((get) =>
  get(workspaceOpenAtom) ? `workspace-${get(workspaceVersionAtom)}` : null,
);
export const deviceTransferAtom = atom(false);
