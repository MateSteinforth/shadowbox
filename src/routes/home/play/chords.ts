const MAX_NOTE = 127;

export const CHORDS = [
  { id: 'off', label: 'Note', name: 'Single notes', intervals: [0] },
  { id: 'major', label: 'Maj', name: 'Major', intervals: [0, 4, 7] },
  { id: 'minor', label: 'Min', name: 'Minor', intervals: [0, 3, 7] },
  { id: 'dominant7', label: '7', name: 'Dominant 7th', intervals: [0, 4, 7, 10] },
  { id: 'major7', label: 'Maj7', name: 'Major 7th', intervals: [0, 4, 7, 11] },
  { id: 'minor7', label: 'Min7', name: 'Minor 7th', intervals: [0, 3, 7, 10] },
  { id: 'minor9', label: 'Min9', name: 'Minor 9th', intervals: [0, 3, 7, 10, 14] },
  { id: 'sus2', label: 'Sus2', name: 'Suspended 2nd', intervals: [0, 2, 7] },
  { id: 'sus4', label: 'Sus4', name: 'Suspended 4th', intervals: [0, 5, 7] },
  { id: 'diminished', label: 'Dim', name: 'Diminished', intervals: [0, 3, 6] },
  { id: 'augmented', label: 'Aug', name: 'Augmented', intervals: [0, 4, 8] },
  { id: 'power', label: '5', name: 'Power chord', intervals: [0, 7, 12] },
];

export type Chord = (typeof CHORDS)[number];

export function getChordNotes(root: number, chord: Chord) {
  return chord.intervals.map((interval) => root + interval).filter((note) => note <= MAX_NOTE);
}
