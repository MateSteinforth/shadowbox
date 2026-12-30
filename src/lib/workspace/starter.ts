import { GROUPS } from '~/lib/constants';
import { buildArchive, loadEditorBase } from '~/lib/editor/doc';
import { encodePcm, KIT_SAMPLE_RATE } from '~/lib/editor/kit';
import { getPadFileName, PadSettings, patchPad } from '~/lib/editor/pads';
import { PakProject, PakSound } from '~/lib/editor/pak';
import { addNotes, getPatternName } from '~/lib/editor/patterns';
import { setBpm } from '~/lib/editor/projectSettings';
import { Group } from '~/types/types';
import { completeProject } from './blank';

type Render = (time: number, noise: () => number) => number;

type StarterSound = {
  name: string;
  group: Group;
  pad: number;
  seconds: number;
  peak: number;
  padSettings?: Partial<PadSettings>;
  render: Render;
};

type Step = { pad: number; step: number; velocity: number; steps?: number; transpose?: number };

const FIRST_SLOT = 900;
const BPM = 88;
const BARS = 2;
const TICKS_PER_BAR = 384;
const TICKS_PER_STEP = 24;
const SWING_TICKS = 6;
const ROOT_NOTE = 60;
const TAU = 2 * Math.PI;
const FADE_FRAMES = 200;
const BASS_FREQUENCY = 65.406;
const CHORD_FREQUENCIES = [130.81, 311.13, 392, 466.16, 587.33];

function createNoise() {
  let seed = 133;
  return () => {
    seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
    return seed / 1_073_741_824 - 1;
  };
}

function createHighNoise(): Render {
  let last = 0;
  let lastHigh = 0;
  return (_time, noise) => {
    const value = noise();
    const high = value - last;
    const result = high - lastHigh;
    last = value;
    lastHigh = high;
    return result / 4;
  };
}

function createBandNoise(frequency: number, width: number): Render {
  let low = 0;
  let band = 0;
  const speed = 2 * Math.sin((Math.PI * frequency) / KIT_SAMPLE_RATE);
  return (_time, noise) => {
    low += speed * band;
    band += speed * (noise() - low - width * band);
    return band;
  };
}

function renderHat(decay: number): Render {
  const high = createHighNoise();
  return (time, noise) => high(time, noise) * Math.exp(-time / decay);
}

function renderSnare(): Render {
  const body = createBandNoise(3_200, 1.2);
  return (time, noise) =>
    body(time, noise) * Math.exp(-time / 0.075) * 0.8 +
    Math.sin(TAU * (185 * time + 2 * (1 - Math.exp(-time * 40)))) * Math.exp(-time / 0.06) * 0.7;
}

function renderClap(): Render {
  const body = createBandNoise(1_500, 0.6);
  return (time, noise) => {
    const burst = time < 0.033 ? Math.exp(-(time % 0.011) / 0.004) : 0;
    const tail = time >= 0.033 ? Math.exp(-(time - 0.033) / 0.07) : 0;
    return body(time, noise) * (burst + tail);
  };
}

function renderKeys(time: number) {
  return CHORD_FREQUENCIES.reduce((sum, frequency, index) => {
    const tine = Math.sin(TAU * frequency * 2 * time) * Math.exp(-time / 0.25) * 0.9;
    const tone = Math.sin(TAU * frequency * time + tine);
    return sum + tone * Math.exp(-time / (1.1 - index * 0.1)) * (index === 0 ? 0.8 : 0.6);
  }, 0);
}

function getStarterSounds(): StarterSound[] {
  return [
    {
      name: 'kick',
      group: 'a',
      pad: 0,
      seconds: 0.5,
      peak: 0.95,
      render: (time) =>
        Math.tanh(
          1.6 *
            Math.sin(TAU * (47 * time + 3.4 * (1 - Math.exp(-time * 32)))) *
            Math.exp(-time / 0.15),
        ),
    },
    { name: 'snare', group: 'a', pad: 1, seconds: 0.4, peak: 0.8, render: renderSnare() },
    {
      name: 'hat',
      group: 'a',
      pad: 2,
      seconds: 0.12,
      peak: 0.4,
      padSettings: { isInMuteGroup: true },
      render: renderHat(0.022),
    },
    {
      name: 'open hat',
      group: 'a',
      pad: 3,
      seconds: 0.45,
      peak: 0.36,
      padSettings: { isInMuteGroup: true },
      render: renderHat(0.13),
    },
    { name: 'clap', group: 'a', pad: 4, seconds: 0.35, peak: 0.7, render: renderClap() },
    {
      name: 'rim',
      group: 'a',
      pad: 5,
      seconds: 0.1,
      peak: 0.6,
      render: (time) =>
        (Math.sin(TAU * 1_720 * time) + 0.6 * Math.sin(TAU * 820 * time)) * Math.exp(-time / 0.012),
    },
    {
      name: 'bass',
      group: 'b',
      pad: 0,
      seconds: 1.6,
      peak: 0.6,
      padSettings: { playMode: 'key', release: 40 },
      render: (time) =>
        Math.tanh(
          1.5 *
            (Math.sin(TAU * BASS_FREQUENCY * time) +
              0.35 * Math.sin(TAU * BASS_FREQUENCY * 2 * time) * Math.exp(-time / 0.2)),
        ) *
        Math.min(1, time / 0.004) *
        Math.exp(-time / 0.9),
    },
    {
      name: 'keys',
      group: 'c',
      pad: 0,
      seconds: 2.4,
      peak: 0.38,
      padSettings: { playMode: 'key', release: 90 },
      render: (time) => renderKeys(time) * Math.min(1, time / 0.003),
    },
  ];
}

function renderSound({ seconds, peak, render }: StarterSound) {
  const noise = createNoise();
  const frames = Math.round(seconds * KIT_SAMPLE_RATE);
  const data = Float32Array.from({ length: frames }, (_, frame) => {
    const fade = Math.min(1, (frames - 1 - frame) / FADE_FRAMES);
    return render(frame / KIT_SAMPLE_RATE, noise) * fade;
  });
  const loudest = data.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
  return data.map((value) => (value * peak) / loudest);
}

const HATS = Array.from({ length: 15 }, (_, index) => ({
  pad: 2,
  step: index * 2,
  velocity: index % 2 === 0 ? 104 : 72,
}));

const BEAT: Record<Group, Step[]> = {
  a: [
    ...[0, 7, 10, 16, 19, 26].map((step) => ({ pad: 0, step, velocity: step % 16 ? 104 : 122 })),
    ...[4, 12, 20, 28].map((step) => ({ pad: 1, step, velocity: 118 })),
    ...HATS,
    { pad: 2, step: 15, velocity: 50 },
    { pad: 5, step: 23, velocity: 60 },
    { pad: 3, step: 30, velocity: 92 },
  ],
  b: [
    { pad: 0, step: 0, steps: 5, velocity: 112 },
    { pad: 0, step: 7, steps: 2, velocity: 96 },
    { pad: 0, step: 10, steps: 4, velocity: 106, transpose: 3 },
    { pad: 0, step: 16, steps: 3, velocity: 112, transpose: 5 },
    { pad: 0, step: 19, steps: 5, velocity: 100, transpose: 5 },
    { pad: 0, step: 26, steps: 3, velocity: 106, transpose: 3 },
    { pad: 0, step: 30, steps: 2, velocity: 96, transpose: -2 },
  ],
  c: [
    { pad: 0, step: 0, steps: 12, velocity: 96 },
    { pad: 0, step: 16, steps: 12, velocity: 92, transpose: 5 },
  ],
  d: [],
};

function getTick(step: number) {
  return step * TICKS_PER_STEP + (step % 2 === 1 ? SWING_TICKS : 0);
}

export function createStarterContent(): { project: PakProject; sounds: PakSound[] } {
  const base = loadEditorBase(completeProject(null));
  const { doc } = base;
  const pads = { ...doc.pads };
  const patterns = { ...doc.patterns };

  const sounds = getStarterSounds().map((sound, index) => {
    const slot = FIRST_SLOT + index;
    const samples = renderSound(sound);
    const fileName = getPadFileName(sound.group, sound.pad);
    pads[fileName] = patchPad(pads[fileName], {
      soundId: slot,
      trimStart: 0,
      trimLength: samples.length,
      bpm: BPM,
      ...sound.padSettings,
    });
    return {
      slot,
      name: sound.name,
      pcm: encodePcm([samples]),
      channels: 1,
      sampleRate: KIT_SAMPLE_RATE,
      settings: {
        'sound.playmode': sound.padSettings?.playMode ?? 'oneshot',
        'sound.rootnote': ROOT_NOTE,
      },
    };
  });

  for (const { id } of GROUPS) {
    const name = getPatternName(id, 1);
    const notes = BEAT[id].map(({ pad, step, velocity, steps = 1, transpose = 0 }) => ({
      pad,
      tick: getTick(step),
      note: ROOT_NOTE + transpose,
      velocity,
      duration: steps * TICKS_PER_STEP,
    }));
    const empty = { ...patterns[name], bars: BARS, events: [] };
    patterns[name] = addNotes(empty, notes, {
      length: BARS * TICKS_PER_BAR,
      bar: TICKS_PER_BAR,
    }).pattern;
  }

  const settings = doc.settings && setBpm(doc.settings, BPM);
  const data = buildArchive(base, { ...doc, pads, patterns, settings });
  return { project: { projectId: 1, data }, sounds };
}
