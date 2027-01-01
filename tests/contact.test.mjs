import { test } from 'node:test';
import assert from 'node:assert/strict';
import { METRICS as C, makeCar, place } from '../coast/core/rig.mjs';
import { walls } from '../coast/core/collision.mjs';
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
  [C.nose, half - 0.22],
  [C.nose - 0.29, half],
  [-C.tail + 0.23, half],
  [-C.tail, half - 0.19],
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
