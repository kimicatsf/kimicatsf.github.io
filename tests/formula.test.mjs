import { test } from 'node:test';
import assert from 'node:assert/strict';
import { METRICS as car, FRONT, REAR, WHEELBASE, AERO } from '../coast/core/formula.mjs';
import { drive, torqueAt, MAX_RPM, ratioFor } from '../coast/core/power.mjs';
import { aerodynamics } from '../coast/core/aero.mjs';
import { CAPACITY, treadHeat } from '../coast/core/rubber.mjs';
import { DT, SUBSTEPS } from '../coast/core/step.mjs';
import { G, TAU } from '../coast/core/math.mjs';
import { rolling } from '../tools/coast/measure.mjs';
const close = (a, b, tol = 1e-7) => assert.ok(Math.abs(a - b) <= tol, `${a} versus ${b}`);
const sum = (a, b) => a.load + b.load;

test('unequal front and rear tires roll together without an initial shear impulse', () => {
  const { c } = rolling({}, 126, 4);
  const [l, r, p, q] = c.wheels;
  close(WHEELBASE, 2.9);
  close(l.l - p.l, WHEELBASE);
  close(r.d - l.d, 1.575);
  close(q.d - p.d, 1.53);
  close(l.width, 0.238);
  close(p.width, 0.302);
  assert.ok(l.inertia < p.inertia && l.spin > p.spin);
  for (const w of c.wheels) {
    close(w.spin * w.radius, 35, 0.0001);
    assert.ok(Math.abs(w.d) + 0.5 * w.width <= car.width / 2);
    close(w.load, w.reference, 0.025);
  }
  close(sum(l, r) + sum(p, q), 690 * G, 0.05);
  close(c.engine.omega, q.spin * ratioFor(4));
});

test('the turbo curve and six ratios deliver the intended power band', () => {
  let peak = 0,
    at = 0;
  for (let n = 1200; n <= MAX_RPM; n += 10) {
    const kw = (torqueAt(n) * TAU * n) / 60000;
    if (kw > peak) {
      peak = kw;
      at = n;
    }
  }
  assert.ok(peak >= 209 && peak < 213 && at >= 5900 && at < 6500, [peak, at]);
  for (let n = 1; n < 6; n++) {
    const fraction = ratioFor(n + 1) / ratioFor(n);
    assert.ok(fraction < 0.93 && fraction > 0.75);
  }
});

test('the differential resists relative speed without driving the fronts or creating torque', () => {
  for (const direction of [-1, 1])
    for (const load of [0, 1]) {
      const { c } = rolling({ aids: { auto: false, tc: false } }, 116, 4);
      const [l, r, a, b] = c.wheels;
      a.spin += direction * 3;
      b.spin -= direction * 3;
      l.driveTorque = 123;
      r.driveTorque = -456;
      c.throttle = load;
      c.engine.boost = 1;
      drive(c, DT / SUBSTEPS);
      const torque = c.engine.clutch;
      assert.equal(Math.sign(torque), load ? 1 : -1);
      close(l.driveTorque, 0);
      close(r.driveTorque, 0);
      close(a.driveTorque + b.driveTorque, ratioFor(4) * torque * (load ? 0.934 : 1 / 0.934));
      assert.ok((a.driveTorque - b.driveTorque) * (a.spin - b.spin) < 0);
      assert.ok(Math.abs(a.driveTorque - b.driveTorque) > 4);
    }
});

test('air load builds with suspension compression, stalls near the road, and fades on droop', () => {
  const { c, road } = rolling({}, 180, 5);
  const force = (q) => {
    c.wheels[0].q = c.wheels[1].q = q;
    const air = aerodynamics(c, road, DT);
    return [-air.front.lift, -air.rear.lift];
  };
  const [normal, rear] = force(0);
  const [best, fixed] = force(0.026);
  close(fixed, rear);
  assert.ok(best > normal * 1.06 && best < normal * 1.07);
  assert.ok(force(0.064)[0] < 0.86 * normal);
  assert.ok(force(-0.055)[0] < 0.83 * normal);
});

test('both contact patches pick up the load from the wings including the thrust and drag couple', () => {
  for (const v of [24, 42, 60]) {
    const { c, tick } = rolling({ aids: { auto: false } }, v * 3.6, v < 35 ? 3 : 6);
    let gas = 0.15;
    for (let i = 0; i < 800; i++) {
      const dv = v - c.u;
      gas = Math.max(0, Math.min(1, gas + dv * 0.003));
      tick({ throttle: Math.max(0, Math.min(1, gas + dv * 0.42)) });
    }
    close(c.u, v, 0.02);
    const [l, r, a, b] = c.wheels;
    const f = sum(l, r) - l.reference - r.reference;
    const z = sum(a, b) - a.reference - b.reference;
    close(f + z, -c.air.lift, 5);
    const expected = -c.air.front.lift + (c.air.drag * (car.sprungHeight + AERO.dragArm)) / WHEELBASE;
    close(f, expected, 8);
    assert.ok(f / (f + z) > 0.39 && f / (f + z) < 0.42);
  }
});

test('the wider rear tire stores more heat per degree while both tires conserve energy', () => {
  const { c } = rolling({}, 144, 5);
  const rise = [];
  for (const w of [c.wheels[0], c.wheels[2]]) {
    const t = w.temp;
    const scale = w.front ? 1 : (REAR.width * REAR.free) / (FRONT.width * FRONT.free);
    const energy = () => Object.entries(CAPACITY).reduce((sum, [key, j]) => sum + j * t[key] * scale, 0);
    const e = energy(),
      initial = t.crown;
    let total = 0;
    w.rolling = 0.013;
    w.u = 40;
    w.heat = 25000;
    for (let i = 0; i < 360; i++) {
      w.rotation += w.spin * DT;
      treadHeat(t, w, 16, 40, 40, 95, DT);
      total += DT * (t.input - t.loss);
    }
    close(total, energy() - e, 0.001);
    rise.push(t.crown - initial);
  }
  assert.ok(rise[0] > rise[1] && rise[1] > 0);
});
