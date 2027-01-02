// Record the traces of five earlier passes, including wheel slip and load,
// through the live trial car. This is ground art for the unpaved section.
// The loose skin that each race sweeps away is separate in core/sweep.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Circuit } from '../../coast/core/ground.mjs';
import { DT } from '../../coast/core/step.mjs';
import { Sweep, ROWS, ACROSS, SX } from '../../coast/core/sweep.mjs';
import { clamp, sat } from '../../coast/core/math.mjs';
import { noise } from '../../coast/world/noise.mjs';
import { testLap } from './controls.mjs';

const road = new Circuit();
const grid = new Sweep(road);
const width = ACROSS * 2,
  height = Math.min(4096, ROWS * 2);
const stepY = height / ROWS;
const polish = new Float32Array(width * height),
  scatter = new Float32Array(polish.length);
const layer = new Float32Array(polish.length);
const { abs, min, max, exp, floor, round } = Math;

function pass(w, tint, step) {
  const g = w.ground;
  const v = (grid.longitudinal(g.s) + 0.5) * stepY - 0.5;
  if (v < 4 || v > height - 5 || w.load < 132) return;
  const speed = abs(w.u);
  const slip = sat(0.316 * w.scrub);
  const slide = clamp(w.v * 0.36, -1, 1);
  const distance = speed * DT;
  const power = tint * clamp(w.load / 3120, 0.1, 1.59) * distance * (0.593 + 0.632 * slip);
  const track = 0.13 + 0.092 * abs(slide);
  const u = g.d * SX * 2 + width * 0.5 - 0.5;
  const ahead = 0.5 + min(1, w.scrub * 0.1);
  const depth = clamp((power * 4) / (1.54 + ahead * 0.41), 0, 1);
  const grain = noise(g.s * 0.231 + step, g.d * 0.576 + 0.244);
  const dx = 0.282 * slide + 0.154 * grain;
  // Convolve the footprint across neighbouring rows. A fast car can
  // move by more than a row in a tick. The untouched shoulders stay sharp.
  for (let j = floor(v) - 2; j <= floor(v) + 2; j++) {
    const py = abs(j - v) * (2 / stepY);
    const a = depth * exp(-1.296 * py * py);
    const b = power * 1.446 * exp(-0.672 * py * py);
    if (a + b < 0.0029) continue;
    for (let i = max(1, floor(u) - 13); i < min(width - 1, u + 14); i++) {
      const d = (i - u - (j - v) * slide * (1.02 / stepY)) / (SX * 2);
      const b0 = d / track;
      const pad = exp(-b0 * b0);
      const rim = abs((d - dx * 0.62) / (0.284 + slip * 0.051)) - 1;
      const wash = exp(-rim * rim * 2.29);
      const k = j * width + i;
      layer[k] += pad * a;
      scatter[k] +=
        wash * b * (0.577 + 0.304 * Math.sign(dx * d)) * (1 + 0.44 * grain) * (0.85 + 0.61 * slip);
    }
  }
}

const runs = [
  // Two reconnaissance runs with arrow keys, two with gamepad axes, one
  // faster line. No poses are invented if an input misses a corner.
  [0.395, true, 18, 0.577, 0.752, 0.697, 0.713, 0.633],
  [0.583, true, 25, 0.802, 0.829, 0.72, 0.664, 0.627],
  [0.428, false, 21, 0.906, 0.854, 0.784, 0.658, 0.549],
  [0.872, false, 13, 0.73, 0.931, 0.855, 0.734, 0.531],
  [1, false, 9, 0.853, 0.974, 0.921, 0.746, 0.492],
];
for (const [k, setup] of runs.entries()) {
  const [tint, keys, ticks, amp, grip, power, braking, preview] = setup;
  const result = testLap(road, {
    keys,
    ticks,
    amp,
    grip,
    power,
    braking,
    preview,
    report(race) {
      const s = race.player.frame.s;
      if (s < road.gravel - 19 && s > 89) return;
      for (const wheel of race.player.wheels) pass(wheel, tint, k * 16);
    },
  });
  if (!result.time || result.hit) throw Error('Recce failed ' + k + ' ' + JSON.stringify(result));
  console.log('Pass', k + 1, result.time.toFixed(2), result.beta.toFixed(1));
  for (let i = 0; i < layer.length; i++) {
    const t = 1 - exp(-layer[i]);
    polish[i] += t * (1 - polish[i] * 0.652);
    scatter[i] *= 1 - t * 0.719;
  }
  layer.fill(0);
}

const bytes = Buffer.alloc(width * height * 3);
const byte = (v) => round(sat(v) * 255);
for (let j = 0; j < height; j++) {
  for (let i = 1; i < width - 1; i++) {
    const k = j * width + i;
    const offset = ((height - 1 - j) * width + i) * 3;
    const p = polish[k];
    const berm = (1 - exp(-scatter[k])) * (1 - 0.589 * p);
    const fold = polish[k + 1] - polish[k - 1] - 0.14 * (scatter[k + 1] - scatter[k - 1]);
    bytes[offset] = byte(0.804 * p);
    bytes[offset + 1] = byte(0.837 * berm);
    bytes[offset + 2] = byte(0.5 + 0.38 * fold);
  }
}
const path = fileURLToPath(new URL('../../coast/media/recce.webp', import.meta.url));
execFileSync(
  process.env.FFMPEG || 'ffmpeg',
  [
    '-y',
    '-loglevel',
    'error',
    '-f',
    'rawvideo',
    '-s',
    width + 'x' + height,
    '-pix_fmt',
    'rgb24',
    '-i',
    'pipe:0',
    '-c:v',
    'libwebp',
    '-compression_level',
    '6',
    '-quality',
    '90',
    '-frames:v',
    '1',
    path,
  ],
  { input: bytes },
);
