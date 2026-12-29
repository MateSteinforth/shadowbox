import { atom } from 'jotai';
import { EditorBase, EditorDoc } from '~/lib/editor/doc';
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

export const editorSessionAtom = atom<EditorSession | null>(null);
export const savingStatusAtom = atom<string | null>(null);
export const assignedSoundsAtom = atom<Record<number, Sound>>({});
export const soundLibraryAtom = atom<Record<number, Sound>>({});
export const activeViewAtom = atom<string>('arrange');
export const patternSelectionAtom = atom<PatternSelection>({ group: 'a', index: 1, scene: 1 });
export const padSelectionAtom = atom<PadSelection>({ group: 'a', pads: [0] });
