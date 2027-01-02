// The same rail position that drives the little slides sets the pan.
// Brush noise follows the ball's speed. Foot, spring and docking sounds
// are relative to contact rather than screen refresh or network timing.
import { channel, cycle, roll } from './return.mjs';
import { smooth, randomStream, TAU } from '../core/math.mjs';
import { switchSound } from '../sound/switches.mjs';

export function rattle(hz) {
  const n = Math.ceil((cycle.returned + 0.11) * hz);
  const x = new Float32Array(n),
    y = new Float32Array(n);
  const foil = switchSound('foil', hz);
  const random = randomStream(777117);
  const top = 1 - Math.exp((-TAU * 3740) / hz);
  const floor = 1 - Math.exp((-TAU * 366) / hz);
  let lo = 0,
    hi = 0,
    last = 0;
  const ball = {};
  // Soft irregular ridges on the folded foil brush the lining. Each
  // ridge excites two short resonances on the inside of the metal lid.
  const mode = (f, seconds) => {
    const r = Math.exp(-1 / (hz * seconds));
    const a = 2 * r * Math.cos((TAU * f) / hz),
      b = r * r;
    let u = 0,
      v = 0;
    const drive = Math.sin((TAU * f) / hz);
    return (impulse) => {
      const y = a * u - b * v + drive * impulse;
      v = u;
      u = y;
      return y;
    };
  };
  const tin = mode(1354, 0.0064),
    lid = mode(417, 0.0092);
  const height = Math.sqrt(hz / 48000);
  const folds = [];
  for (let at = 0.72; at <= 126; at += 0.42 + 2.47 * random()) folds.push({ at, weight: random() ** 2 });
  let prev = 0;
  for (let i = 0; i < n; i++) {
    const t = i / hz;
    roll(ball, t, -1);
    const pan = (0.656 * ball.x) / channel.stop;
    const s = ball.line + ball.arc + ball.straight;
    const speed = Math.min(1, (Math.abs(s - last) * hz) / 327);
    last = s;
    const grain = 2 * random() - 1;
    hi += top * (grain - hi);
    lo += floor * (hi - lo);
    const bent = 0.5 + 0.5 * Math.sin(1.551 * s + 0.614 * Math.cos(4.45 * s));
    const slide = height * (hi - lo) * (0.022 + 0.038 * bent * bent) * speed * smooth(0.021, 0.094, t);
    let impulse = 0;
    while (prev < folds.length && s >= folds[prev].at) impulse = folds[prev++].weight;
    while (prev > 0 && s < folds[prev - 1].at) impulse = folds[--prev].weight;
    impulse *= speed * (0.5 + 0.5 * smooth(0.026, 0.18, t));
    const rub = 0.028 * lid(impulse) + 0.019 * tin(impulse);
    const press = t - cycle.buffer;
    const strike =
      press < 0
        ? 0
        : (0.098 * Math.sin(TAU * 251 * press) + 0.054 * Math.sin(TAU * 622 * press)) *
            Math.exp(-press * 64) +
          0.033 * Math.sin(TAU * 1610 * press) * Math.exp(-press * 31);
    const clip = t - cycle.release;
    const snap = clip < 0 ? 0 : 0.029 * Math.sin(TAU * 899 * clip) * Math.exp(-clip * 122);
    const dock = t - cycle.returned;
    const catchSound = dock < 0 ? 0 : 0.017 * Math.sin(TAU * 662 * dock) * Math.exp(-dock * 91);
    const v = (slide + rub + strike + snap + catchSound) * Math.min(1, (n - 1 - i) / (hz * 0.02));
    const base = foil[i] ?? 0;
    x[i] = base * Math.sqrt(1 - 0.58 * pan) + v * Math.sqrt(1 - pan);
    y[i] = base * Math.sqrt(1 + 0.58 * pan) + v * Math.sqrt(1 + pan);
  }
  return [x, y];
}
