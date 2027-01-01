// Short original Foley for the menu. One switch body with different
// travel, weight and release depending on the action. No oscillators
// are allocated when a key repeats or a controller scrolls a list.
const parts = {
  tick: [[0, 0.41, 1.34]],
  open: [
    [0, 0.71, 0.92],
    [0.054, 0.439, 1.24],
  ],
  close: [
    [0, 0.66, 1.31],
    [0.032, 0.371, 0.73],
  ],
  lock: [
    [0, 0.647, 0.678],
    [0.042, 0.411, 0.794],
    [0.073, 0.288, 0.713],
  ],
  confirm: [
    [0, 0.753, 0.884],
    [0.061, 0.7, 1.28],
  ],
  shutter: [
    [0, 0.89, 1.49],
    [0.022, 0.43, 1.58],
    [0.066, 0.489, 1.16],
    [0.094, 0.534, 0.874],
  ],
};
const box = [
  [183, 0.022, 0.41],
  [346, 0.018, 0.22],
  [618, 0.027, 0.142],
  [1453, 0.011, 0.199],
  [2859, 0.0077, 0.181],
  [3290, 0.0124, 0.051],
];
export function switchSound(which, hz) {
  const strikes = parts[which];
  if (!strikes) return null;
  const x = new Float32Array(Math.ceil((strikes.at(-1)[0] + 0.167) * hz));
  let seed = 0x2227;
  for (const [delay, gain, rate] of strikes) {
    const start = Math.round(delay * hz);
    for (let i = start; i < x.length; i++) {
      const t = (i - start) / hz;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      let wave = 1.4 * (seed / 4294967296 - 0.5) * Math.exp((-t * rate) / 0.00257);
      for (const [frequency, fall, level] of box) {
        wave += level * Math.sin(2 * Math.PI * t * frequency * rate) * Math.exp((-t * rate) / fall);
      }
      x[i] += 0.261 * gain * wave * Math.min(t * 4600, 1) * Math.min(1, (x.length - i - 1) / 119);
    }
  }
  return x;
}
