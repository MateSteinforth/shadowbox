import { decodePad, PadSettings } from '~/lib/editor/pads';
import { decodeWaveform } from '~/lib/editor/samples';
import { timeStretchBars } from '~/lib/parsers';
import { Group } from '~/types/types';
import { readWorkspacePcm, readWorkspaceSound } from './storage';

export type PlayRequest = {
  group: Group;
  pad: number;
  raw: Uint8Array;
  note?: number;
  velocity: number;
  at?: number;
  duration?: number;
  level: number;
  bpm: number;
};

export type Voice = {
  key: string;
  isInMuteGroup: boolean;
  startsAt: number;
  cut: (at: number) => void;
  release: (at: number) => void;
};

type LoadedSample = { buffer: AudioBuffer; reversed: AudioBuffer | null };

const FADE_SECONDS = 0.006;
const SILENCE = 0.01;
const STRETCH_BARS_OFFSET = 25;
const BEATS_PER_BAR = 4;
const MASTER_LEVEL = 0.7;
const VOLUME_CURVE = [
  [10, -41],
  [21, -33],
  [40, -22],
  [60, -12],
  [82, -4],
  [100, 0],
  [130, 4],
  [160, 5],
  [200, 5.5],
];
const VELOCITY_CURVE = [
  [8, -21.2],
  [16, -15.4],
  [32, -9.8],
  [46, -6.9],
  [64, -4.5],
  [79, -3],
  [96, -1.7],
  [112, -0.8],
  [127, 0],
];
const ATTACK_CURVE = [
  [0, 0.002],
  [64, 0.012],
  [160, 0.061],
  [255, 0.106],
];

let context: AudioContext | null = null;
let output: GainNode | null = null;
let voices: Voice[] = [];
const samples = new Map<number, Promise<LoadedSample | null>>();
const readySamples = new Map<number, LoadedSample>();

function interpolate(curve: number[][], value: number) {
  const next = curve.findIndex(([x]) => x >= value);
  if (next <= 0) {
    return next === 0 ? curve[0][1] : curve[curve.length - 1][1];
  }
  const [x1, y1] = curve[next - 1];
  const [x2, y2] = curve[next];
  return y1 + ((value - x1) / (x2 - x1)) * (y2 - y1);
}

function toGain(curve: number[][], value: number) {
  return value <= 0 ? 0 : 10 ** (interpolate(curve, value) / 20);
}

function getOutput() {
  if (!context || !output) {
    context = new AudioContext();
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -3;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.1;
    output = context.createGain();
    output.gain.value = MASTER_LEVEL;
    output.connect(limiter);
    limiter.connect(context.destination);
  }
  return { context, output };
}

export function getAudioContext() {
  return getOutput().context;
}

export function toHeardTime(eventTime: number) {
  const audio = getAudioContext();
  const { contextTime, performanceTime } = audio.getOutputTimestamp();
  if (!contextTime || !performanceTime) {
    return audio.currentTime - (audio.outputLatency || 0);
  }
  return contextTime + (eventTime - performanceTime) / 1000;
}

export function playClick(at: number, isAccent: boolean) {
  const { context: audio, output: master } = getOutput();
  const time = Math.max(audio.currentTime, at);
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.frequency.value = isAccent ? 1_760 : 1_174;
  gain.gain.setValueAtTime(isAccent ? 0.5 : 0.3, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
  oscillator.connect(gain).connect(master);
  oscillator.start(time);
  oscillator.stop(time + 0.06);
}

export async function startAudio() {
  await getAudioContext().resume();
}

async function loadSample(slot: number): Promise<LoadedSample | null> {
  const sound = await readWorkspaceSound(slot);
  if (!sound) {
    return null;
  }
  const { channels } = decodeWaveform(await readWorkspacePcm(slot), sound.meta.channels || 1);
  if (channels[0].length === 0) {
    return null;
  }
  const buffer = getAudioContext().createBuffer(
    channels.length,
    channels[0].length,
    sound.meta.samplerate,
  );
  channels.forEach((data, index) => {
    buffer.copyToChannel(data, index);
  });
  return { buffer, reversed: null };
}

export function prepareSound(slot: number) {
  const existing = samples.get(slot);
  if (existing) {
    return existing;
  }
  const loading = loadSample(slot).then(
    (sample) => {
      if (sample && samples.get(slot) === loading) {
        readySamples.set(slot, sample);
      }
      return sample;
    },
    (error) => {
      console.error(error);
      return null;
    },
  );
  samples.set(slot, loading);
  return loading;
}

export function forgetBuffers(slots?: number[]) {
  for (const slot of slots ?? [...samples.keys()]) {
    samples.delete(slot);
    readySamples.delete(slot);
  }
}

function getReversed(sample: LoadedSample) {
  if (!sample.reversed) {
    const { numberOfChannels, length, sampleRate } = sample.buffer;
    const reversed = getAudioContext().createBuffer(numberOfChannels, length, sampleRate);
    for (let channel = 0; channel < numberOfChannels; channel++) {
      reversed.copyToChannel(sample.buffer.getChannelData(channel).slice().reverse(), channel);
    }
    sample.reversed = reversed;
  }
  return sample.reversed;
}

function getStretchRate(raw: Uint8Array, settings: PadSettings, seconds: number, bpm: number) {
  if (settings.stretch === 'bpm' && settings.bpm > 0) {
    return bpm / settings.bpm;
  }
  if (settings.stretch === 'bars') {
    const bars = timeStretchBars(raw[STRETCH_BARS_OFFSET]);
    return bars > 0 ? seconds / ((bars * BEATS_PER_BAR * 60) / bpm) : 1;
  }
  return 1;
}

export function playPad(request: PlayRequest): Voice | null {
  const { group, pad, raw, velocity, duration, level, bpm } = request;
  const settings = decodePad(raw);
  const sample = readySamples.get(settings.soundId);
  if (!sample) {
    prepareSound(settings.soundId);
    return null;
  }

  const { context: audio, output: master } = getOutput();
  const at = Math.max(audio.currentTime, request.at ?? 0);
  const { length, sampleRate } = sample.buffer;
  const start = Math.min(settings.trimStart, length);
  const frames = Math.min(settings.trimLength, length - start);
  const isReversed = settings.stretch === 'rev';
  const note = request.note ?? settings.rootNote;
  const pitchRate = 2 ** ((note - settings.rootNote + settings.pitch) / 12);
  const rate = pitchRate * getStretchRate(raw, settings, frames / sampleRate, bpm);
  const isKeys = settings.playMode === 'key';
  const key = `${group}-${pad}${isKeys ? `-${note}` : ''}`;

  for (const voice of voices) {
    const isChoked = voice.key === key || (voice.isInMuteGroup && settings.isInMuteGroup);
    if (isChoked && voice.startsAt <= at) {
      voice.cut(at);
    }
  }
  if (frames <= 0) {
    return null;
  }

  const source = audio.createBufferSource();
  source.buffer = isReversed ? getReversed(sample) : sample.buffer;
  source.playbackRate.value = rate;
  const envelope = audio.createGain();
  const cutGain = audio.createGain();
  const panner = audio.createStereoPanner();
  panner.pan.value = Math.max(-1, Math.min(1, settings.pan / 16));
  const offset = isReversed ? length - start - frames : start;
  source.start(at, offset / sampleRate, frames / sampleRate);
  source.connect(envelope).connect(cutGain).connect(panner).connect(master);

  const peak =
    toGain(VOLUME_CURVE, settings.volume) * toGain(VELOCITY_CURVE, velocity) * level ** 2;
  const attack = interpolate(ATTACK_CURVE, settings.attack);
  const releaseSeconds = Math.max(0.02, (settings.release / 70) ** 2);
  envelope.gain.setValueAtTime(0, at);
  envelope.gain.linearRampToValueAtTime(peak, at + attack);
  const hasRelease = settings.release < 255 && peak > 0;
  if (hasRelease && settings.playMode === 'oneshot') {
    envelope.gain.exponentialRampToValueAtTime(peak * SILENCE, at + attack + releaseSeconds);
    source.stop(at + attack + releaseSeconds);
  }

  const voice: Voice = {
    key,
    isInMuteGroup: settings.isInMuteGroup,
    startsAt: at,
    cut: (cutAt) => {
      cutGain.gain.setValueAtTime(1, cutAt);
      cutGain.gain.linearRampToValueAtTime(0, cutAt + FADE_SECONDS);
      source.stop(cutAt + FADE_SECONDS);
      voices = voices.filter((other) => other !== voice);
    },
    release: (releaseAt) => {
      if (!hasRelease || settings.playMode === 'oneshot') {
        return;
      }
      const fade = Math.max(0.02, releaseSeconds * 0.17);
      cutGain.gain.setValueAtTime(1, releaseAt);
      cutGain.gain.exponentialRampToValueAtTime(SILENCE, releaseAt + fade);
      source.stop(releaseAt + fade);
    },
  };
  source.onended = () => {
    voices = voices.filter((other) => other !== voice);
    panner.disconnect();
  };
  voices.push(voice);
  if (duration !== undefined) {
    voice.release(at + duration);
  }
  return voice;
}

export function stopAllVoices() {
  if (!context) {
    return;
  }
  for (const voice of [...voices]) {
    voice.cut(context.currentTime);
  }
}
