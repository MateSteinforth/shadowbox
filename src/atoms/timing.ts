import { atom } from 'jotai';
import { atomWithStorage } from 'jotai/utils';

const OPTIONS = { getOnInit: true };

export const timingStrengthAtom = atomWithStorage('timing-strength', 100, undefined, OPTIONS);
export const swingAtom = atomWithStorage('timing-swing', 50, undefined, OPTIONS);
export const isRecordingAtom = atom(false);
export const recordGridAtom = atomWithStorage('record-grid', 24, undefined, OPTIONS);
export const recordClickAtom = atomWithStorage('record-click', true, undefined, OPTIONS);
export const countInAtom = atomWithStorage('record-count-in', true, undefined, OPTIONS);
