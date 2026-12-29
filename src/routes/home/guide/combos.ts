export const MANUAL_URL = 'https://teenage.engineering/guides/ep-133';

export type Combo = {
  keys: string;
  action: string;
};

export type ComboSection = {
  title: string;
  path: string;
  combos: Combo[];
};

export const COMBO_SECTIONS: ComboSection[] = [
  {
    title: 'Projects, scenes and patterns',
    path: '/modes#8.3-main',
    combos: [
      { keys: 'Hold MAIN + pad 1-9', action: 'Change project' },
      { keys: 'Hold MAIN + minus / plus', action: 'Change scene' },
      { keys: 'Hold GROUP + minus / plus', action: 'Change pattern of that group' },
      { keys: 'SHIFT + GROUP A', action: 'Go to the next empty pattern' },
      { keys: 'SHIFT + GROUP B', action: 'Undo' },
      { keys: 'SHIFT + GROUP C', action: 'Copy the bar, press twice for the whole pattern' },
      { keys: 'SHIFT + GROUP D', action: 'Paste' },
      { keys: 'SHIFT + MAIN', action: 'Commit: copy the current scene to a new one' },
      { keys: 'SHIFT + minus / plus', action: 'Go to the previous or next bar' },
    ],
  },
  {
    title: 'Song mode',
    path: '/modes#8.3.1-song-mode',
    combos: [
      { keys: 'Hold MAIN + ENTER', action: 'Open the song list' },
      { keys: 'Minus / plus', action: 'Go to the previous or next song position' },
      { keys: 'SHIFT + minus / plus', action: 'Change the scene at this position' },
      { keys: 'SHIFT + GROUP A', action: 'Add a scene to the song list' },
      { keys: 'SHIFT + GROUP C', action: 'Cut the scene' },
      { keys: 'SHIFT + GROUP D', action: 'Insert the scene' },
      { keys: 'SHIFT + PLAY', action: 'Play the song from the start' },
    ],
  },
  {
    title: 'Sounds',
    path: '/modes#8.1-sound',
    combos: [
      { keys: 'Hold SOUND + number', action: 'Choose a sound by its number' },
      { keys: 'SHIFT + minus / plus', action: 'Jump 10 sounds in sound mode' },
      { keys: 'SHIFT + SOUND', action: 'Edit the sound: trim, envelope, time, MIDI, mute group' },
      { keys: 'Hold SHIFT + SOUND', action: 'Save the edits to the sound itself' },
      { keys: 'Hold ERASE + SOUND', action: 'Delete the sample from the device for good' },
    ],
  },
  {
    title: 'Sampling',
    path: '/functions#10.1-sample',
    combos: [
      { keys: 'SAMPLE, then hold a pad', action: 'Record a sample to that pad' },
      { keys: 'Minus / plus', action: 'Choose the source: mic, line in, resample or USB' },
      { keys: 'SHIFT + pad', action: 'Record hands-free, press SAMPLE to stop' },
      { keys: 'SHIFT + pad, then PLAY', action: 'Resample the length of the pattern' },
      { keys: 'SHIFT + SAMPLE', action: 'Chop a sample across pads' },
    ],
  },
  {
    title: 'Recording and steps',
    path: '/play-and-record',
    combos: [
      { keys: 'RECORD, then PLAY', action: 'Record with a count-in' },
      { keys: 'RECORD + PLAY', action: 'Record without a count-in' },
      { keys: 'RECORD, then minus / plus', action: 'Change the pattern length' },
      { keys: 'RECORD, then SHIFT + plus', action: 'Double the pattern with its notes' },
      { keys: 'Hold RECORD + pad', action: 'Put a note on the current step while stopped' },
      { keys: 'Hold SHIFT + pad, then minus / plus', action: 'Nudge the note' },
      { keys: 'Hold SHIFT + knob X / Y', action: 'Change velocity or length of the step' },
      { keys: 'Hold ERASE + pad', action: 'Erase the notes of that pad' },
      { keys: 'Hold ERASE + GROUP', action: 'Erase the pattern' },
      { keys: 'Hold ERASE + MAIN', action: 'Clear the scene' },
    ],
  },
  {
    title: 'Timing and tempo',
    path: '/functions#10.4-timing',
    combos: [
      { keys: 'Hold TIMING + pad', action: 'Note repeat' },
      { keys: 'TIMING, then SHIFT + pad', action: 'Keep note repeat running' },
      { keys: 'SHIFT + TIMING', action: 'Correct the timing of recorded notes' },
      { keys: 'Tap TEMPO', action: 'Tap tempo' },
      { keys: 'Hold TEMPO + number', action: 'Type the tempo' },
      { keys: 'MAIN + TEMPO', action: 'Change the time signature of the scene' },
      { keys: 'SAMPLE + TEMPO', action: 'Detect the tempo of incoming audio' },
      { keys: 'SHIFT + TEMPO', action: 'Loop' },
    ],
  },
  {
    title: 'Keys',
    path: '/play-and-record#9.3-keys',
    combos: [
      { keys: 'KEYS', action: 'Play the selected pad as notes' },
      { keys: 'Hold KEYS + minus / plus', action: 'Change octave' },
      { keys: 'Hold KEYS + knob X / Y', action: 'Change key or scale' },
    ],
  },
  {
    title: 'Fader and effects',
    path: '/effects',
    combos: [
      { keys: 'Hold FADER + pad', action: 'Choose what the fader controls' },
      { keys: 'Hold GROUP + fader', action: 'Change the project volume of the group' },
      { keys: 'Hold RECORD + fader', action: 'Record a fader movement' },
      { keys: 'SHIFT + FADER', action: 'Reset the faders of the group, press again to undo' },
      { keys: 'Hold ERASE + FADER', action: 'Erase recorded fader movements' },
      { keys: 'FX, then minus / plus', action: 'Choose the master effect' },
      { keys: 'Hold FX + pad', action: 'Punch-in effect' },
      { keys: 'Hold FX + GROUP', action: 'Solo a group while playing' },
      { keys: 'SHIFT + FX', action: 'Output compressor, press plus for sidechain' },
    ],
  },
  {
    title: 'Starting up',
    path: '/system#14.3-lock-mode',
    combos: [
      { keys: 'Hold MAIN while switching on', action: 'Lock mode: changes are lost at restart' },
      {
        keys: 'Hold SHIFT + ERASE while switching on',
        action: 'Format: erases all projects and samples',
      },
    ],
  },
];

export const SYSTEM_SECTIONS: ComboSection[] = [
  {
    title: 'MIDI',
    path: '/system',
    combos: [
      { keys: '100 / 101 / 102', action: 'MIDI clock off, in, out' },
      { keys: '110', action: 'Receive on all channels, send on channel 1' },
      { keys: '111 to 126', action: 'Use only MIDI channel 1 to 16' },
      { keys: '127', action: 'Only send for sounds with their own channel' },
      { keys: '130 / 131', action: 'MIDI thru off, on' },
      { keys: '140 / 141', action: 'Reset controllers at stop off, on' },
    ],
  },
  {
    title: 'Sync cable',
    path: '/system',
    combos: [
      { keys: '200 / 201 / 202', action: 'Sync in: 1/8, 1/16, 24 pulses' },
      { keys: '210 / 211 / 212', action: 'Sync out: 1/8, 1/16, 24 pulses' },
    ],
  },
  {
    title: 'Pads and knobs',
    path: '/system',
    combos: [
      { keys: '300 / 301 / 302', action: 'Velocity off, for soft playing, for hard playing' },
      { keys: '310 / 311', action: 'Hear sounds while choosing them on, off' },
      { keys: '320 / 321 / 322', action: 'LED brightness low, mid, high' },
      { keys: '330 / 331', action: 'Knobs and fader scale to, or catch, the stored value' },
    ],
  },
  {
    title: 'Sequencer',
    path: '/system',
    combos: [
      { keys: '400 / 401 / 402', action: 'Metronome always, when recording, at count-in' },
      { keys: '410 / 411 / 412', action: 'Change scene at once, at bar end, at pattern end' },
      { keys: '420 / 421', action: 'Song loop off, on' },
      { keys: '430 / 431', action: 'Play from the current bar, from the pattern start' },
    ],
  },
  {
    title: 'Sampling',
    path: '/system',
    combos: [
      { keys: '500 / 501 / 502', action: 'Recording quality low, mid, high' },
      { keys: '510 / 511', action: 'USB audio only for sampling, or also heard live' },
    ],
  },
];
