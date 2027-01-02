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
// Roll a short, irregular train of foil folds over a soft palm impact.
// Each crimp releases at its own time with a different pitch and decay.
// The noise band is in Hz so the fabric doesn't brighten at 96 kHz.
function crinkle(hz) {
  const x = new Float32Array(Math.round(hz * 0.275));
  let seed = 7707;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const tau = 2 * Math.PI;
  const settle = 1 - Math.exp((-tau * 6850) / hz);
  const gloss = 1 - Math.exp((-tau * 970) / hz);
  function pulse(ms, weight) {
    const i0 = Math.round(ms * 0.001 * hz);
    const life = 0.0018 + 0.0041 * random();
    const foil = 926 + random() * 3706;
    const bend = random() * 2 * foil;
    let low = 0,
      high = 0;
    for (let i = i0; i < Math.min(i0 + 7 * life * hz, x.length); i++) {
      const t = (i - i0) / hz;
      high += settle * (2 * random() - 1 - high);
      low += gloss * (high - low);
      const flap = Math.sin(tau * t * (foil - bend * t * 5)) * Math.exp(-t / (life * 0.416));
      const wave = (high - low) * 0.34 + flap * 0.16;
      x[i] += weight * wave * Math.exp(-t / life) * Math.min(t * 14840, 1);
    }
  }
  for (const [at, width, amp, count] of [
    [0, 36, 0.49, 13],
    [27, 31, 0.428, 13],
    [40, 53, 0.243, 24],
    [74, 44, 0.396, 17],
    [106, 27, 0.278, 9],
    [132, 87, 0.23, 15],
    [214, 19, 0.157, 6],
  ]) {
    for (let i = 0; i < count; i++) {
      const offset = random() ** 1.4;
      pulse(at + width * offset, amp * (0.5 + 0.5 * random()) * (1 - 0.41 * offset));
    }
  }
  for (let i = 0; i < x.length; i++) {
    const t = i / hz;
    const pad = Math.sin(tau * t * (137 + 93 * Math.exp(-t * 155))) + 0.469 * Math.sin(tau * 363 * t);
    const cup = 0.189 * Math.sin(tau * 539 * t) * Math.exp(-t * 85);
    const tap = 0.159 * (pad * Math.exp(-t * 62) + cup);
    const env = Math.min(1, t * 1717, (x.length - 1 - i) / (hz * 0.015));
    x[i] = env * 0.535 * Math.tanh((x[i] + tap) * 1.618);
  }
  return x;
}
export function switchSound(which, hz) {
  if (which === 'foil') return crinkle(hz);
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
