import { atom } from 'jotai';
import { atomWithStorage } from 'jotai/utils';

export const workspaceOpenAtom = atomWithStorage('workspace-open', false, undefined, {
  getOnInit: true,
});
export const workspaceVersionAtom = atom(0);
export const workspaceSourceAtom = atom((get) =>
  get(workspaceOpenAtom) ? `workspace-${get(workspaceVersionAtom)}` : null,
);
export const deviceTransferAtom = atom(false);
