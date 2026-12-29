export const BASE_URL = import.meta.env.BASE_URL;
export const HAS_FEEDBACK = !!import.meta.env.VITE_API_URL;
export const SOURCE_URL: string | undefined = import.meta.env.VITE_SOURCE_URL;

export const SKU_EP133 = 'TE032AS001';
export const SKU_EP1320 = 'TE032AS005';
export const SKU_EP40 = 'TE032AS006';

export const GROUPS = [
  {
    name: 'A',
    id: 'a',
  },
  {
    name: 'B',
    id: 'b',
  },
  {
    name: 'C',
    id: 'c',
  },
  {
    name: 'D',
    id: 'd',
  },
] as const;

export const PADS = ['9', '8', '7', '6', '5', '4', '3', '2', '1', '.', '0', 'E'];

export const PAD_DISPLAY_FROM_INDEX: Record<number, string> = {
  0: '7',
  1: '8',
  2: '9',
  3: '4',
  4: '5',
  5: '6',
  6: '1',
  7: '2',
  8: '3',
  9: '.',
  10: '0',
  11: 'E',
};

export const EFFECTS = {
  0: 'None',
  1: 'Delay',
  2: 'Reverb',
  3: 'Distortion',
  4: 'Chorus',
  5: 'Filter',
  6: 'Compressor',
};

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
