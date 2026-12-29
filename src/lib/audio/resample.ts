const HALF_WIDTH = 16;
const STEPS = 512;

const KERNEL = Float64Array.from({ length: HALF_WIDTH * STEPS + 2 }, (_, index) => {
  const x = index / STEPS;
  if (x >= HALF_WIDTH) {
    return 0;
  }
  const phase = (Math.PI * x) / HALF_WIDTH;
  const blackman = 0.42 + 0.5 * Math.cos(phase) + 0.08 * Math.cos(2 * phase);
  return x === 0 ? 1 : (Math.sin(Math.PI * x) / (Math.PI * x)) * blackman;
});

export function getResampledLength(frames: number, speed: number) {
  return Math.max(1, Math.round(frames / speed));
}

export function resample(
  samples: Float32Array,
  start: number,
  end: number,
  speed: number,
): Float32Array<ArrayBuffer> {
  if (speed === 1) {
    return new Float32Array(samples.subarray(start, end));
  }

  const cutoff = Math.min(1, 1 / speed);
  const reach = HALF_WIDTH / cutoff;
  const result = new Float32Array(getResampledLength(end - start, speed));

  for (let i = 0; i < result.length; i++) {
    const position = start + i * speed;
    const from = Math.max(0, Math.ceil(position - reach));
    const to = Math.min(samples.length - 1, Math.floor(position + reach));
    let sum = 0;
    for (let frame = from; frame <= to; frame++) {
      const x = Math.abs(position - frame) * cutoff * STEPS;
      const index = Math.floor(x);
      sum += samples[frame] * (KERNEL[index] + (KERNEL[index + 1] - KERNEL[index]) * (x - index));
    }
    result[i] = sum * cutoff;
  }

  return result;
}
