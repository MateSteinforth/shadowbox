import { atom } from 'jotai';
import { atomWithStorage } from 'jotai/utils';
import { Chop } from '~/lib/editor/chop';
import { EditorBase, EditorDoc } from '~/lib/editor/doc';
import { EMPTY_KIT, Kit } from '~/lib/editor/kit';
import { PlaybackSource } from '~/lib/editor/playback';
import type { Transport } from '~/lib/midi/live';
import { Group, Sound } from '~/types/types';

export type EditorSession = {
  projectId: string;
  base: EditorBase;
  doc: EditorDoc;
  past: EditorDoc[];
  future: EditorDoc[];
};

export type PatternSelection = {
  group: Group;
  index: number;
  scene: number;
};

export type PadSelection = {
  group: Group;
  pads: number[];
};

export type PadPosition = {
  group: Group;
  pad: number;
};

export type DevicePadHit = {
  group: Group;
  pad: number | null;
  isPlayed: boolean;
};

export const litPadsAtom = atom<Set<string>>(new Set<string>());
export const devicePadHitAtom = atom<DevicePadHit | null>(null);
export const editorSessionAtom = atom<EditorSession | null>(null);
export const savingStatusAtom = atom<string | null>(null);
export const sendStatusAtom = atom<string | null>(null);
export const sendErrorAtom = atom<string | null>(null);
export const switchingProjectAtom = atom(false);
export const deviceBusyAtom = atom(
  (get) =>
    get(savingStatusAtom) ??
    get(sendStatusAtom) ??
    (get(switchingProjectAtom) ? 'Switching project...' : null),
);
export const autoSendAtom = atomWithStorage('auto-send', false, undefined, { getOnInit: true });
export const transportAtom = atom<Transport | null>(null);
export const playbackSourceAtom = atom<PlaybackSource | null>(null);
export const cancelSavingAtom = atom<{ cancel: () => void } | null>(null);
export const assignedSoundsAtom = atom<Record<number, Sound>>({});
export const soundLibraryAtom = atom<Record<number, Sound>>({});
export const chopAtom = atom<Chop | null>(null);
export const playRequestAtom = atom(0);
export const exportBusyAtom = atom(false);
export const patternSelectionAtom = atom<PatternSelection>({ group: 'a', index: 1, scene: 1 });
export const padSelectionAtom = atom<PadSelection>({ group: 'a', pads: [0] });
export const kitAtom = atom<Kit>(EMPTY_KIT);
export const kitSelectionAtom = atom<number>(0);
export const padGroupAtom = atom(
  (get) => get(padSelectionAtom).group,
  (_get, set, group: Group) => set(padSelectionAtom, { group, pads: [0] }),
);
