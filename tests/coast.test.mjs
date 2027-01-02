import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ink from './cheek.cjs';
import { Circuit } from '../coast/core/ground.mjs';
import { delta } from '../coast/core/math.mjs';
import { SCALE } from '../coast/core/route.mjs';
import { METRICS, makeCar, place } from '../coast/core/rig.mjs';
import { DT, RATE, step } from '../coast/core/step.mjs';
import { cars } from '../coast/core/collision.mjs';
import { tire, ROLL_RADIUS } from '../coast/core/tire.mjs';
import { launch, stop, benchmark, rolling } from '../tools/coast/measure.mjs';
import { Stand } from '../tools/coast/stand.mjs';

const road = new Circuit();
const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) < tol, a + ' vs ' + b + ' ± ' + tol);
const between = (a, min, max) => assert.ok(a >= min && a <= max, a + ' outside [' + min + ', ' + max + ']');

test('every asphalt centre sample lies on the actual pair of marks in the brand tile', () => {
  const tile = readFileSync(new URL('../assets/kimi-cheek-tile.svg', import.meta.url), 'utf8');
  const strokes = Array.from(tile.matchAll(/<path [^>]*d="([^"]+)"/g))
    .slice(0, 2)
    .map((m) => ink.polygon(m[1]));
  for (let i = 0; i <= Math.ceil(road.gravel * 4); i++) {
    const s = Math.min(road.gravel, i / 4),
      f = road.frame(s);
    const x = 50 + 0.405 * (13 + f.x / SCALE),
      y = 10 + 0.405 * (34 + f.z / SCALE);
    assert.ok(
      strokes.some((p) => ink.inside(p, x, y)),
      'off ink at ' + s,
    );
  }
  near(road.gravel, 3212.345, 0.002);
  near(road.length, 4277, 0.002);
  assert.ok(road.frame(road.gravel).z > 650);
});

test('the dirt winds through the faint cheek strand, with room to turn at either end', () => {
  // Measurements in the owner’s 538 × 334 cheek study. These points
  // are independent of the control polygon. The middle fades in and out
  // of the fur. Give it more latitude than the distinct patch above it.
  const sample = [
    [173, 240, 2],
    [181, 230, 2],
    [188, 220, 2],
    [196, 210, 2],
    [201, 200, 2],
    [205, 190, 3],
    [209, 180, 5.5],
    [200, 175, 3],
    [195, 170, 2],
    [194, 165, 2],
    [195, 160, 2],
    [197, 155, 2],
    [200, 150, 2],
    [202, 145, 2],
    [212, 140, 2],
    [216, 130, 2],
  ];
  let previous = road.gravel;
  for (const [px, py, allowance] of sample) {
    const f = road.project((px - 163) * SCALE, (py - 101) * SCALE);
    assert.ok(f.s > previous, 'out of sequence at ' + py);
    assert.ok(Math.abs(f.d) / SCALE < allowance, 'off the pale strand at ' + py);
    previous = f.s;
  }
  for (let s = road.gravel; s < road.length; s += 0.1) {
    const f = road.frame(s);
    assert.ok(13 + f.x / SCALE > 0, 'loop extends over eye');
    assert.ok(Math.abs(f.k) < 1 / 24, 'turn too sharp at ' + s);
    const other = road.project(f.x, f.z);
    near(delta(f.s, other.s, road.length), 0, 1e-4);
  }
});

test('both joins are driveable across the full width without a height, slope or grip step', () => {
  for (const s of [0, road.gravel]) {
    for (const d of [-6, -3.5, -1, 0, 1, 3.5, 6]) {
      const a = road.normal(road.at(s - 0.0001, d)),
        b = road.normal(road.at(s + 0.0001, d));
      for (const key of [
        'x',
        'y',
        'z',
        'h',
        'gravel',
        'grade',
        'cross',
        'fx',
        'fz',
        'bank',
        'left',
        'right',
        'half',
      ]) {
        near(a[key], b[key], 0.00035);
      }
      near(road.at(s + 12, d).gravel, s === 0 ? 0 : 1);
      near(road.at(s - 12, d).gravel, s === 0 ? 1 : 0);
    }
  }
});

test('inverse map works at both barriers, the hairpin never folds and grades stay bounded', () => {
  for (let i = 0; i < road.n; i += 2) {
    const s = (i + 0.375) * road.gap,
      f = road.frame(s);
    between(f.dy, -0.11, 0.11);
    for (const d of [-f.left, -4, 0, 4, f.right]) {
      const x = f.x - f.fz * d,
        z = f.z + f.fx * d;
      assert.ok(1 - f.k * d > 0.5);
      const q = road.project(x, z, s - 4);
      near(q.d, d, 0.0001);
      near(delta(s, q.s, road.length), 0, 0.0001);
    }
  }
});

test('throttle builds speed through the gearbox and gravel limits the launch', () => {
  const dry = launch({}),
    loose = launch({ gravel: 1 });
  between(dry.hundred, 3.72, 4.03);
  between(loose.hundred, 6.85, 7.65);
  assert.ok(loose.hundred > dry.hundred + 2.9);
  between(dry.terminal, 241, 249);
  between(dry.sixty - dry.hundred, 2.9, 3.5);
});

test('ABS, weight transfer and a split surface affect an emergency stop', () => {
  const dry = stop({}),
    loose = stop({ gravel: 1 }),
    split = stop({ split: true });
  const noAbs = stop({ aids: { abs: false } });
  between(dry.s, 29.2, 31.7);
  between(loose.s, 49, 54);
  between(split.s, dry.s, loose.s);
  assert.ok(dry.front > METRICS.mass * 9.81 * 0.68);
  assert.ok(split.yaw > 0.28);
  near(dry.yaw, 0, 0.001);
  assert.ok(dry.locked < 0.15 && noAbs.locked > 1.5);
  assert.ok(dry.s < noAbs.s - 2);
});

test('zero pedal does not create speed, brakes hold on a slope and release allows rollback', () => {
  const idle = rolling(),
    slope = rolling({ grade: 0.1 }),
    flat = rolling({}, 100);
  for (let i = 0; i < 4 * RATE; i++) {
    idle.tick({});
    slope.tick({ brake: 1 });
    flat.tick({});
  }
  near(idle.c.x, 0, 0.001);
  near(slope.c.x, 0, 0.08);
  between(flat.c.u, 19, 27.3);
  for (let i = 0; i < 2 * RATE; i++) slope.tick({});
  assert.ok(slope.c.u < -0.85);
});

test('reverse is explicit and refused while moving, braking never selects it', () => {
  const { c, tick } = rolling({}, 55, 2);
  tick({ reverse: true });
  assert.equal(c.engine.gear, 2);
  for (let i = 0; i < 4 * RATE; i++) tick({ brake: 1 });
  near(c.u, 0, 0.02);
  assert.equal(c.engine.gear, 1);
  tick({ reverse: true });
  assert.equal(c.engine.gear, -1);
  for (let i = 0; i < 2 * RATE; i++) tick({ throttle: 0.7 });
  assert.ok(c.u < -4);
});

test('cornering spends traction available for longitudinal force', () => {
  const patch = (v) => {
    const w = {
      load: 3000,
      u: 23,
      v,
      spin: 25.2 / ROLL_RADIUS,
      ex: 0,
      ey: 0,
      driveTorque: 0,
      brakeTorque: 0,
      ground: { gravel: 0, shoulder: 0, kerb: 0, rut: 0 },
    };
    for (let i = 0; i < 300; i++) {
      w.spin = 25.2 / ROLL_RADIUS;
      tire(w, DT / 3);
      assert.ok(w.utilization <= 1.000001);
    }
    return w;
  };
  const straight = patch(0),
    turn = patch(3);
  assert.ok(turn.fx < straight.fx * 0.78);
  assert.ok(turn.fy < -1950);
});

test('a car has no steering or speed correction tethering it to the road', () => {
  const c = place(makeCar(), road, 910, 0, 20, 0.24),
    start = c.frame.d;
  const pack = [c],
    command = [{}];
  for (let i = 0; i < RATE; i++) step(pack, road, command);
  assert.ok(c.frame.d > start + 3);
  near(c.steer, 0);
  assert.ok(c.speed < 20);
});

test('a rear-end collision transfers momentum and dissipates energy', () => {
  const pad = new Stand(),
    a = place(makeCar(), pad, 0, 0, 38),
    b = place(makeCar(), pad, 4, 0, 10);
  assert.ok(cars(a, b));
  near(a.vx + b.vx, 48, 0.0001);
  assert.ok(b.vx > 20 && a.vx < 30 && a.vx ** 2 + b.vx ** 2 < 38 ** 2 + 10 ** 2);
});

test('banked wall impacts and a glancing crash over a kerb are contained', () => {
  for (const [s, v, heading] of [
    [1451.41, 52.86, 1.47],
    [1439.6480759178407, 30.76281235087663, 1.00799696],
    [3002.66, 62.32, 1.34],
    [780, 65.48, -0.75],
    [3655, 25, 0.87],
  ]) {
    const c = place(makeCar(), road, s, 0, v, heading),
      pack = [c],
      command = [{}];
    let impact = 0;
    for (let j = 0; j < 3 * RATE; j++) {
      step(pack, road, command);
      impact = Math.max(c.hit, impact);
      const f = c.frame;
      between(f.d, -f.left, f.right);
      assert.ok(c.U.y > 0.75);
      between(c.speed, 0, v + 2);
    }
    assert.ok(impact > 3);
  }
});

test('a reference driver laps without leaving the road, touching walls or skipping gravel', () => {
  const lap = benchmark();
  assert.equal(lap.hits, 0);
  assert.ok(lap.clearance > 0.5);
  between(lap.peak, 209, 228);
  between(lap.slow, 34, 46);
  between(lap.time, 121, 133);
  between(lap.gravel, 50, 59);
});
