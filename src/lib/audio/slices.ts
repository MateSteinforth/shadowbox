import { createFft } from './fft';

export type SliceMode = 'hits' | 'equal';

type Onset = {
  frame: number;
  strength: number;
};

const FFT_SIZE = 1024;
const HOP = 256;
const BAND_COUNT = 24;
const FLUX_DISTANCE = 2;
const PEAK_RADIUS = 5;
const MEAN_RADIUS = 20;
const MEAN_FACTOR = 1.5;
const FLUX_FLOOR = 0.06;
const MIN_GAP_SECONDS = 0.05;
const BLOCK = 64;
const SNAP_FRAMES = 96;
const ATTACK_SECONDS = 0.015;
const MIN_ATTACK_RATIO = 1.5;
const SILENCE_RATIO = 0.004;

function getFlux(samples: Float32Array) {
  const fft = createFft(FFT_SIZE);
  const input = new Float64Array(FFT_SIZE);
  const power = new Float64Array(FFT_SIZE / 2);
  const hann = Float64Array.from(
    { length: FFT_SIZE },
    (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / FFT_SIZE),
  );
  const bandOfBin = Uint8Array.from(power, (_, bin) =>
    Math.min(
      BAND_COUNT - 1,
      Math.floor((Math.log2(bin + 1) / Math.log2(FFT_SIZE / 2)) * BAND_COUNT),
    ),
  );
  const count = Math.ceil(samples.length / HOP);
  const bands = Array.from({ length: count }, () => new Float64Array(BAND_COUNT));
  const flux = new Float64Array(count);

  for (let index = 0; index < count; index++) {
    const offset = index * HOP - FFT_SIZE / 2;
    for (let i = 0; i < FFT_SIZE; i++) {
      input[i] = (samples[offset + i] ?? 0) * hann[i];
    }
    fft(input, power);
    const current = bands[index];
    for (let bin = 0; bin < power.length; bin++) {
      current[bandOfBin[bin]] += power[bin];
    }
    const previous = bands[index - FLUX_DISTANCE];
    for (let band = 0; band < BAND_COUNT; band++) {
      current[band] = Math.log1p(Math.sqrt(current[band]) * 10);
      flux[index] += Math.max(0, current[band] - (previous?.[band] ?? 0));
    }
  }

  return flux;
}

function snapToZero(samples: Float32Array, frame: number) {
  for (let distance = 0; distance < SNAP_FRAMES; distance++) {
    for (const position of [frame - distance, frame + distance]) {
      if (position > 0 && position < samples.length) {
        if (samples[position - 1] <= 0 !== samples[position] <= 0 || samples[position] === 0) {
          return position;
        }
      }
    }
  }
  return frame;
}

function findAttack(samples: Float32Array, center: number) {
  const from = Math.max(1, center - FFT_SIZE);
  const to = Math.min(samples.length, center + FFT_SIZE);
  const energies: number[] = [];
  for (let start = from; start + BLOCK <= to; start += BLOCK) {
    let energy = 0;
    for (let i = start; i < start + BLOCK; i++) {
      energy += (samples[i] - samples[i - 1]) ** 2;
    }
    energies.push(Math.sqrt(energy));
  }

  let best = 0;
  let bestRise = 0;
  for (let i = 1; i < energies.length; i++) {
    const before = energies.slice(Math.max(0, i - 4), i);
    const rise = energies[i] - before.reduce((sum, value) => sum + value, 0) / before.length;
    if (rise > bestRise) {
      bestRise = rise;
      best = i;
    }
  }

  return bestRise > 0 ? from + (best - 1) * BLOCK : center;
}

function getMovement(samples: Float32Array, from: number, to: number) {
  const start = Math.max(1, from);
  const end = Math.min(samples.length, to);
  let energy = 0;
  for (let i = start; i < end; i++) {
    energy += (samples[i] - samples[i - 1]) ** 2;
  }
  return end > start ? Math.sqrt(energy / (end - start)) : 0;
}

function isAttack(samples: Float32Array, frame: number, sampleRate: number) {
  const reach = Math.round(ATTACK_SECONDS * sampleRate);
  const before = getMovement(samples, frame - reach, frame);
  const after = getMovement(samples, frame, frame + reach);
  return after > before * MIN_ATTACK_RATIO;
}

function detectOnsets(samples: Float32Array, sampleRate: number): Onset[] {
  const flux = getFlux(samples);
  const highest = flux.reduce((max, value) => Math.max(max, value), 0);
  const minGap = MIN_GAP_SECONDS * sampleRate;
  const onsets: Onset[] = [];

  for (let index = 0; index < flux.length; index++) {
    const strength = flux[index];
    const around = flux.subarray(Math.max(0, index - PEAK_RADIUS), index + PEAK_RADIUS + 1);
    const wide = flux.subarray(Math.max(0, index - MEAN_RADIUS), index + MEAN_RADIUS + 1);
    const mean = wide.reduce((sum, value) => sum + value, 0) / wide.length;

    if (
      strength <= highest * FLUX_FLOOR ||
      strength < mean * MEAN_FACTOR ||
      around.some((value) => value > strength)
    ) {
      continue;
    }

    const frame = findAttack(samples, index * HOP);
    if (!isAttack(samples, frame, sampleRate)) {
      continue;
    }
    const last = onsets.at(-1);
    if (!last || frame - last.frame >= minGap) {
      onsets.push({ frame, strength });
    } else if (strength > last.strength) {
      last.strength = strength;
    }
  }

  return onsets;
}

function getPeak(samples: Float32Array) {
  return samples.reduce((peak, value) => Math.max(peak, Math.abs(value)), 0);
}

function findHitStarts(samples: Float32Array, sampleRate: number, maxSlices: number) {
  const minGap = MIN_GAP_SECONDS * sampleRate;
  const onsets = detectOnsets(samples, sampleRate);
  const first = onsets[0]?.frame ?? 0;
  const startsSilent = getPeak(samples.subarray(0, first)) < getPeak(samples) * SILENCE_RATIO;
  const start = first > 0 && startsSilent ? first : 0;

  const others = onsets
    .filter(({ frame }) => frame >= start + minGap && frame <= samples.length - minGap)
    .toSorted((a, b) => b.strength - a.strength)
    .slice(0, maxSlices - 1)
    .map(({ frame }) => frame)
    .toSorted((a, b) => a - b);

  return [start, ...others];
}

export function findSliceStarts(
  samples: Float32Array,
  sampleRate: number,
  mode: SliceMode,
  maxSlices: number,
) {
  const starts =
    mode === 'hits'
      ? findHitStarts(samples, sampleRate, maxSlices)
      : Array.from({ length: maxSlices }, (_, index) =>
          Math.round((index * samples.length) / maxSlices),
        );

  return starts.map((frame) => (frame === 0 ? 0 : snapToZero(samples, frame)));
}
