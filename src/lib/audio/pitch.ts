type FramePitch = {
  note: number;
  weight: number;
};

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const MAX_SECONDS = 4;
const MAX_WINDOWS = 24;
const WINDOW = 2048;
const MIN_WINDOW = 512;
const MIN_FREQUENCY = 30;
const MAX_FREQUENCY = 2000;
const MIN_CLARITY = 0.85;
const PEAK_THRESHOLD = 0.92;
const QUIET_RATIO = 0.1;
const AGREEMENT_SEMITONES = 0.4;
const MIN_AGREEMENT = 0.6;

export function getNoteName(pitchClass: number) {
  return NOTE_NAMES[((pitchClass % 12) + 12) % 12];
}

export function formatPitch(note: number) {
  const nearest = Math.round(note);
  const cents = Math.round((note - nearest) * 100);
  const name = getNoteName(nearest);
  return cents === 0 ? name : `${name} ${cents > 0 ? '+' : '−'}${Math.abs(cents)} cents`;
}

export function getTuneTo(note: number, pitchClass: number) {
  const distance = (((pitchClass - note) % 12) + 12) % 12;
  return distance > 6 ? distance - 12 : distance;
}

function halveRate(samples: Float32Array) {
  return Float32Array.from(
    { length: Math.floor(samples.length / 2) },
    (_, index) => (samples[index * 2] + samples[index * 2 + 1]) / 2,
  );
}

function getSimilarity(samples: Float32Array, lag: number) {
  let product = 0;
  let energy = 0;
  for (let i = 0; i + lag < samples.length; i++) {
    const a = samples[i];
    const b = samples[i + lag];
    product += a * b;
    energy += a * a + b * b;
  }
  return energy > 0 ? (2 * product) / energy : 0;
}

function refinePeak(samples: Float32Array, lag: number) {
  const center = [-2, -1, 0, 1, 2]
    .map((offset) => Math.round(lag) + offset)
    .filter((candidate) => candidate > 0)
    .reduce((best, candidate) =>
      getSimilarity(samples, candidate) > getSimilarity(samples, best) ? candidate : best,
    );
  const before = getSimilarity(samples, center - 1);
  const middle = getSimilarity(samples, center);
  const after = getSimilarity(samples, center + 1);
  const curve = before - 2 * middle + after;
  const shift = curve < 0 ? (before - after) / (2 * curve) : 0;
  return center + Math.max(-1, Math.min(1, shift));
}

function findPeriod(samples: Float32Array, sampleRate: number) {
  const minLag = Math.floor(sampleRate / MAX_FREQUENCY);
  const maxLag = Math.min(Math.ceil(sampleRate / MIN_FREQUENCY), Math.floor(samples.length * 0.6));
  const peaks: { lag: number; value: number }[] = [];
  let hasCrossedZero = false;
  let top: { lag: number; value: number } | null = null;

  for (let lag = 1; lag <= maxLag; lag++) {
    const value = getSimilarity(samples, lag);
    if (value <= 0) {
      hasCrossedZero = true;
      if (top) {
        peaks.push(top);
        top = null;
      }
    } else if (hasCrossedZero && lag >= minLag && value > (top?.value ?? 0)) {
      top = { lag, value };
    }
  }
  if (top && top.lag < maxLag) {
    peaks.push(top);
  }

  const highest = peaks.reduce((max, peak) => Math.max(max, peak.value), 0);
  const chosen = peaks.find((peak) => peak.value >= highest * PEAK_THRESHOLD);
  if (!chosen || chosen.value < MIN_CLARITY) {
    return null;
  }

  let period = refinePeak(samples, chosen.lag);
  for (let factor = 2; period * factor < samples.length / 2; factor *= 2) {
    period = refinePeak(samples, period * factor) / factor;
  }
  return period;
}

export function detectPitch(input: Float32Array, inputRate: number): number | null {
  const sampleRate = inputRate / 2;
  const samples = halveRate(input.subarray(0, Math.round(MAX_SECONDS * inputRate)));
  const size = Math.min(WINDOW, samples.length);
  if (size < MIN_WINDOW) {
    return null;
  }

  const room = samples.length - size;
  const count = Math.min(MAX_WINDOWS, 1 + Math.floor((room * 2) / size));
  const windows = Array.from({ length: count }, (_, index) => {
    const start = count > 1 ? Math.round((index * room) / (count - 1)) : 0;
    const data = samples.subarray(start, start + size);
    return { data, weight: Math.sqrt(data.reduce((sum, value) => sum + value * value, 0) / size) };
  });
  const loudest = windows.reduce((max, { weight }) => Math.max(max, weight), 0);
  if (loudest === 0) {
    return null;
  }

  const audible = windows.filter(({ weight }) => weight >= loudest * QUIET_RATIO);
  const total = audible.reduce((sum, { weight }) => sum + weight, 0);
  const pitches: FramePitch[] = audible.flatMap(({ data, weight }) => {
    const period = findPeriod(data, sampleRate);
    return period ? [{ note: 69 + 12 * Math.log2(sampleRate / period / 440), weight }] : [];
  });

  const getAgreeing = (note: number) =>
    pitches.filter((pitch) => Math.abs(pitch.note - note) <= AGREEMENT_SEMITONES);
  const getWeight = (items: FramePitch[]) => items.reduce((sum, { weight }) => sum + weight, 0);
  const best = pitches
    .map(({ note }) => getAgreeing(note))
    .reduce((a, b) => (getWeight(b) > getWeight(a) ? b : a), [] as FramePitch[]);

  if (best.length === 0 || getWeight(best) < total * MIN_AGREEMENT) {
    return null;
  }
  return best.reduce((sum, { note, weight }) => sum + note * weight, 0) / getWeight(best);
}
