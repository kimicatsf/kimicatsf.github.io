import { test } from 'node:test';
import assert from 'node:assert/strict';
import { METRICS as C, makeCar, place } from '../coast/core/rig.mjs';
import { walls, cars } from '../coast/core/collision.mjs';
import { randomStream } from '../coast/core/math.mjs';
import { Stand } from '../tools/coast/stand.mjs';

class Barrier extends Stand {
  at(s, d, o) {
    const p = super.at(s, d, o);
    p.left = p.right = 7;
    return p;
  }
}
const pad = new Barrier();
const half = C.width * 0.5;
const ends = [
  [C.nose, 0.411],
  [C.nose - 0.126, 0.867],
  [C.front + 0.166, half],
  [-C.back - 0.189, half],
  [-C.tail, 0.535],
];
const reach = (a) => Math.max(...ends.map(([l, w]) => l * Math.sin(a) + w * Math.abs(Math.cos(a))));
const inertia =
  C.yawInertia +
  C.cornerMass * (2 * (C.front ** 2 + C.back ** 2) + 0.5 * (C.frontTrack ** 2 + C.rearTrack ** 2));
const energy = (c) => 0.5 * (C.mass * (c.vx * c.vx + c.vz * c.vz) + inertia * c.wu * c.wu);
const close = (a, b, tol = 1e-7) => assert.ok(Math.abs(a - b) < tol, `${a} versus ${b}`);

function approach(angle, side = 1, depth = 0.056, s = 8, v = 44) {
  const yaw = (angle * Math.PI) / 180;
  const c = place(makeCar(), pad, s, side * (7 + depth - reach(yaw)), v, yaw * side);
  assert.ok(walls(c, pad));
  return c;
}
test('a square impact stops at the actual wall without inventing yaw', () => {
  for (const side of [-1, 1])
    for (const v of [7, 22, 42, 64])
      for (const depth of [0, 0.001, 0.025, 0.115, 0.173]) {
        const c = approach(90, side, depth, 8, v);
        close(c.wu, 0);
        close(c.vx, 0);
        close(c.hitX, c.x);
        close(c.hitZ, side * 7);
        close(c.hit, v);
        close(c.hitNZ, -side);
        close(c.deltaV, v + Math.abs(c.vz));
        assert.ok(side * c.vz < 0 && Math.abs(c.vz) < v * 0.25);
      }
});

test('mirrored impacts produce mirrored motion regardless of which bumper corner leads', () => {
  for (const a of [4, 11, 30, 48, 73, 85.6, 87, 88, 89, 89.8, 89.99]) {
    const p = approach(a, 1),
      q = approach(a, -1);
    close(p.vx, q.vx, 0.002);
    close(p.vz, -q.vz, 0.002);
    close(p.wu, -q.wu, 0.002);
    close(p.hit, q.hit, 0.002);
  }
  const almost = approach(89.99),
    one = approach(89);
  assert.ok(Math.abs(almost.wu) < 0.02 && Math.abs(one.wu) < 1);
  close(one.wu, approach(89, 1, 0.119).wu, 0.002);
});

test('the tire wall and steel rail differ in both bounce and sliding drag', () => {
  // Left of the race direction at s=1440 and s=960.
  const soft = approach(90, -1, 0.03, 1440);
  const rail = approach(90, -1, 0.03, 960);
  assert.ok(Math.abs(soft.vz) < Math.abs(rail.vz));
  const a = approach(9, -1, 0.03, 1440);
  const b = approach(9, -1, 0.03, 960);
  assert.ok(a.vx < b.vx);
});

test('translation plus rotation cannot gain energy from a stationary wall', () => {
  const ran = randomStream(177),
    c = makeCar();
  for (let n = 0; n < 4700; n++) {
    const yaw = (2 * ran() - 1) * Math.PI;
    const radius = reach(yaw),
      d = 7 - radius + ran() * 0.15;
    place(c, pad, ran() * 4100, d, 0, yaw);
    c.vx = (ran() - 0.5) * 122;
    c.vz = (ran() - 0.07) * 67;
    c.wu = (ran() - 0.5) * 24;
    const start = energy(c);
    assert.ok(walls(c, pad));
    assert.ok(energy(c) <= start + 0.001);
    assert.ok(c.z + radius <= 7.00001);
  }
});

test('a tip can overlap the longitudinal projection of a car while still clearing its tapered tail', () => {
  for (const side of [-1, 1]) {
    const a = place(makeCar(), pad, 0, side * 1.67, 40);
    const b = place(makeCar(), pad, C.tail + C.nose - 0.09, 0, 21);
    assert.equal(cars(a, b), false);
    close(a.vx, 40);
    b.x -= 0.51;
    assert.ok(cars(a, b));
    assert.ok(a.hit > 0 && Math.abs(a.wu) > 0.01);
    close(a.vx + b.vx, 61);
    close(a.vz + b.vz, 0);
  }
});

test('touching wings exchange momentum without adding energy, independent of order', () => {
  const ran = randomStream(4141);
  const a = makeCar(),
    b = makeCar();
  let count = 0;
  for (let i = 0; i < 2700; i++) {
    const angle = (ran() - 0.5) * Math.PI * 2;
    const direction = (ran() - 0.5) * Math.PI * 2;
    const d = 1.62 + ran() * 3.8;
    place(a, pad, 0, 0, 12 + 41 * ran(), 0);
    place(b, pad, d * Math.cos(direction), d * Math.sin(direction), 12 + 38 * ran(), angle);
    a.wu = ran() * 10 - 5;
    b.wu = ran() * 10 - 5;
    const e = energy(a) + energy(b);
    const vx = a.vx + b.vx,
      vz = a.vz + b.vz;
    const q = { ...a, patch: {} },
      r = { ...b, patch: {} };
    const hit = cars(a, b);
    assert.equal(cars(r, q), hit);
    if (!hit) continue;
    count++;
    assert.ok(energy(a) + energy(b) <= e + 0.001);
    close(a.vx + b.vx, vx);
    close(a.vz + b.vz, vz);
    for (const k of ['x', 'z', 'vx', 'vz', 'wu', 'hit']) {
      close(a[k], q[k]);
      close(b[k], r[k]);
    }
  }
  assert.ok(count > 900 && count < 2400);
});
