import { randomStream, clamp, sat, TAU } from '../core/math.mjs';
import { COLS, ROWS, COUNT, STEP } from './height.mjs';

// Periodic directional capillary chops. Sum lattice waves and their
// analytic slopes once. The two moving frequency bands in the shader
// advect this field in slightly different directions and at different
// phase speeds. The long waves which move the surface are independent.
export function chop(size = 256) {
  const random = randomStream(8107),
    mask = size - 1;
  const tab = Float32Array.from({ length: size }, (_, i) => Math.sin((TAU * i) / size));
  const n = size * size;
  const dx = new Float32Array(n),
    dz = new Float32Array(n),
    crest = new Float32Array(n);
  let rms = 0,
    level = 0;
  for (let k = 0; k < 127; k++) {
    const angle = (random() + random() + random() - 1.5) * 1.27;
    const frequency = 3 * Math.pow(29, (k + random()) / 127);
    const x = Math.round(Math.cos(angle) * frequency),
      z = Math.round(Math.sin(angle) * frequency);
    const d = Math.hypot(x, z);
    const amplitude = Math.pow(d, -0.17) * (0.6 + 0.5 * random()),
      h = amplitude / d;
    const nx = (x / d) * amplitude,
      nz = (z / d) * amplitude;
    const phase = (random() * size) | 0;
    rms += amplitude * amplitude * 0.5;
    level += h * h * 0.5;
    for (let j = 0; j < size; j++) {
      let s = j * z + phase;
      for (let i = j * size, last = i + size; i < last; i++, s += x) {
        const v = tab[(s + size / 4) & mask];
        dx[i] += nx * v;
        dz[i] += nz * v;
        crest[i] += h * tab[s & mask];
      }
    }
  }
  const data = new Uint8Array(n * 4),
    scale = 54 / Math.sqrt(rms),
    c = 43 / Math.sqrt(level);
  for (let i = 0; i < n; i++) {
    data[4 * i] = clamp(Math.round(128 + dx[i] * scale), 0, 255);
    data[4 * i + 1] = clamp(Math.round(128 + dz[i] * scale), 0, 255);
    data[4 * i + 2] = clamp(Math.round(128 + crest[i] * c), 0, 255);
    data[4 * i + 3] = 255 * random();
  }
  return data;
}

// Unsigned distance to land, in metres. Distance and gradient let the foam
// follow the beach even where the sand shelf has nearly constant depth.
export function littoral(terrain) {
  const d = new Float32Array(COUNT),
    y = terrain.y;
  for (let i = 0; i < COUNT; i++) d[i] = y[i] > 0 ? 0 : 100;
  const b = STEP * Math.SQRT2;
  for (let i = COLS + 1; i < COUNT - 1; i++) {
    if (d[i] > 0)
      d[i] = Math.min(d[i], d[i - 1] + STEP, d[i - COLS] + STEP, d[i - COLS - 1] + b, d[i - COLS + 1] + b);
  }
  for (let i = COUNT - COLS - 2; i >= 1; i--) {
    if (d[i] > 0)
      d[i] = Math.min(d[i], d[i + 1] + STEP, d[i + COLS] + STEP, d[i + COLS - 1] + b, d[i + COLS + 1] + b);
  }
  const data = new Uint8Array(COUNT * 4);
  for (let i = 0; i < COLS * ROWS; i++) {
    const k = i * 4;
    data[k] = Math.round(sat(-y[i] / 27) * 255);
    data[k + 1] = Math.round(sat(d[i] * 0.01) * 255);
    data[k + 2] = Math.round(sat(0.5 + ((d[i - 1] - d[i + 1]) * 0.25) / STEP) * 255);
    data[k + 3] = Math.round(sat(0.5 + ((d[i - COLS] - d[i + COLS]) * 0.25) / STEP) * 255);
  }
  return data;
}
