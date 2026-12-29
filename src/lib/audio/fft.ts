export function createFft(size: number) {
  const cos = Float64Array.from({ length: size / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / size));
  const sin = Float64Array.from({ length: size / 2 }, (_, i) => Math.sin((2 * Math.PI * i) / size));
  const reversed = new Uint32Array(size);
  for (let i = 1; i < size; i++) {
    reversed[i] = (reversed[i >> 1] >> 1) | (i & 1 ? size >> 1 : 0);
  }
  const real = new Float64Array(size);
  const imaginary = new Float64Array(size);

  return (input: Float64Array, power: Float64Array) => {
    for (let i = 0; i < size; i++) {
      real[i] = input[reversed[i]];
      imaginary[i] = 0;
    }

    for (let half = 1; half < size; half *= 2) {
      const stride = size / (half * 2);
      for (let base = 0; base < size; base += half * 2) {
        for (let k = 0; k < half; k++) {
          const a = base + k;
          const b = a + half;
          const c = cos[k * stride];
          const s = sin[k * stride];
          const re = real[b] * c + imaginary[b] * s;
          const im = imaginary[b] * c - real[b] * s;
          real[b] = real[a] - re;
          imaginary[b] = imaginary[a] - im;
          real[a] += re;
          imaginary[a] += im;
        }
      }
    }

    for (let i = 0; i < power.length; i++) {
      power[i] = real[i] * real[i] + imaginary[i] * imaginary[i];
    }
  };
}
