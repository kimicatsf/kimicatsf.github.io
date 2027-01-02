import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DT } from '../coast/core/step.mjs';
import { TAU } from '../coast/core/math.mjs';
import { AIR } from '../coast/core/thermal.mjs';
import {
  AMBIENT,
  CAPACITY,
  SLICES,
  RESERVE,
  rubber,
  response,
  treadHeat,
  wornDepth,
} from '../coast/core/rubber.mjs';
import { rolling } from '../tools/coast/measure.mjs';

const near = (a, b, tol = 1e-7) => assert.ok(Math.abs(a - b) < tol, `${a} versus ${b}`);
const average = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const spread = (a) => {
  const m = average(a);
  return Math.sqrt(average(a.map((x) => (x - m) ** 2)));
};

test('a rolling footprint spans neighbouring sectors continuously, even across the wrap', () => {
  const t = rubber();
  t.cut[0] = 0.002;
  near(wornDepth(t, 0), 0.0015);
  near(wornDepth(t, -TAU), wornDepth(t, TAU));
  near(wornDepth(t, TAU * 0.5), 0);
  for (let i = 0; i < SLICES; i++) {
    const a = ((i + 0.5) * TAU) / SLICES;
    near(wornDepth(t, a - 1e-7), wornDepth(t, a + 1e-7));
  }
  t.cut.fill(0.001);
  for (let i = -100; i < 100; i++) near(wornDepth(t, i * 0.32), 0.001);
});

test('tire heat balance holds over loads, wheel speeds and surface changes', () => {
  const t = rubber();
  const energy = () => Object.keys(CAPACITY).reduce((s, k) => s + CAPACITY[k] * (t[k] - AMBIENT), 0);
  const init = energy();
  const w = {
    load: 3500,
    rolling: 0.014,
    heat: 18000,
    u: 41,
    spin: 125,
    rotation: 0,
    ground: { gravel: 0, shoulder: 0 },
  };
  let total = 0;
  for (let i = 0; i < 120 * 28; i++) {
    if (i === 383) w.spin = 0;
    if (i === 672) w.ground.gravel = 1;
    if (i === 892) w.spin = -35;
    if (i === 1687) {
      w.load = w.heat = 0;
    }
    if (i === 1921) {
      w.spin = 147;
      w.load = 2718;
      w.heat = 1253;
    }
    treadHeat(t, w, AIR, 39, Math.abs(0.326 * w.spin), 173, DT);
    total += DT * (t.input - t.loss);
    w.rotation = (w.rotation + DT * w.spin) % TAU;
    near(average(t.sections), t.crown, 1e-8);
    near(average(t.cut), t.wear, 1e-10);
    assert.ok(t.cut.every((v) => v >= 0 && v <= RESERVE));
  }
  near(energy() - init, total, 0.001);
});

test('a cold casing lowers gauge pressure and compliance changes separately from flash temperature', () => {
  const t = rubber();
  response(t);
  assert.ok(t.pressure > 1.77 && t.pressure < 1.79);
  near(t.grip, 1);
  near(t.rate, 1);
  t.liner = t.tread = AIR;
  response(t);
  near(t.pressure, 1.54);
  assert.ok(t.rate < 0.97 && t.grip < 0.9);
  t.tread = 61;
  response(t);
  assert.ok(t.grip > 0.95);
  const rate = t.rate;
  t.patch = 225;
  response(t);
  assert.ok(t.grip < 0.94);
  near(t.rate, rate);
  t.tread = 177;
  response(t);
  assert.ok(t.grip < 0.79);
});

function brakeFrom(speed, abs) {
  const { c, tick } = rolling({ aids: { abs } }, speed, speed > 150 ? 6 : 3);
  for (let i = 0; i < 1500 && c.speed > 0.1; i++) tick({ brake: 1 });
  assert.ok(c.speed < 0.1);
  return c.wheels[0].temp;
}
test('only sustained sliding on the same tread creates a deep hot spot', () => {
  const lock = brakeFrom(100, false);
  const abs = brakeFrom(100, true);
  assert.ok(lock.flat > 0.00011 && lock.flat < 0.00016 && abs.flat < 0.000006);
  assert.ok(Math.max(...lock.sections) > 126 && Math.max(...abs.sections) < 68);
  assert.ok(lock.tread < 78 && lock.liner < 50);
  assert.ok(Math.max(...lock.sections) - Math.min(...lock.sections) > 68);
  assert.ok(Math.max(...abs.sections) - Math.min(...abs.sections) < 9);
});

test('a real lockup excites suspension at wheel frequency on a flat test pad', () => {
  const heat = brakeFrom(200, false);
  const compare = (uniform) => {
    const { c, tick } = rolling({}, 82);
    const w = c.wheels[0];
    w.temp = structuredClone(heat);
    if (uniform) {
      w.temp.cut.fill(heat.wear);
      w.temp.peak = heat.wear;
      w.temp.flat = 0;
    }
    const force = [],
      travel = [];
    for (let i = 0; i < 560; i++) {
      tick({ throttle: 0.1 });
      if (i > 288) {
        force.push(w.load);
        travel.push(w.dq);
      }
    }
    return [spread(force), spread(travel)];
  };
  const [rough, bounce] = compare(false),
    [smooth, hub] = compare(true);
  assert.ok(rough > 6 * smooth && rough > 25 && rough < 520);
  assert.ok(bounce > 5 * hub && bounce > 0.003);
});
