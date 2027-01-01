import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Circuit } from '../coast/core/ground.mjs';
import { PORTALS } from '../coast/core/bore.mjs';
import { openAir, onshore } from '../coast/core/aero.mjs';
import { METRICS } from '../coast/core/rig.mjs';
import { gust, steady, tow } from '../tools/coast/crosswind.mjs';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);

test('drag and downforce use the local airspeed, including in a tailwind', () => {
  const half = steady(81),
    full = steady(162),
    tail = steady(162, 22.5);
  close(full.side, 0);
  close(full.yaw, 0);
  close(full.lift, -0.605 * 1.67 * 45 ** 2);
  close(full.drag, -0.605 * 0.772 * 45 ** 2);
  close(full.lift, 4 * half.lift);
  close(full.drag, 4 * half.drag);
  close(half.drag, tail.drag);
  close(half.lift, tail.lift);
  close(
    (METRICS.front * full.front.lift - METRICS.back * full.rear.lift) / full.lift,
    0.47 * (METRICS.front + METRICS.back) - METRICS.back,
  );
  const still = steady(0, 5);
  assert.ok(still.drag > 0);
  close(still.lift, 0);
  const wake = steady(162, 0, 0, 0.8);
  assert.ok(full.lift < wake.lift && full.drag < wake.drag);
  assert.ok(wake.front.lift / wake.lift < full.front.lift / full.lift);
});

test('a lateral gust arrives at the nose first, then the rear opposes the initial yaw', () => {
  const right = gust(6),
    left = gust(-6),
    calm = gust(0);
  assert.equal(right[0.2].front, 6);
  assert.equal(right[0.2].rear, 0);
  assert.equal(right[0.25].rear, 6);
  assert.ok(right[0.2].side > 0 && right[0.25].side > right[0.2].side);
  assert.ok(right[0.2].yaw < 3 * right[0.25].yaw && right[0.25].yaw < 0);
  for (const t of [0.2, 0.25, 1, 2]) {
    close(calm[t].offset, 0);
    close(right[t].steer, 0);
    close(right[t].offset, -left[t].offset);
    close(right[t].yaw, -left[t].yaw);
    close(right[t].speed, left[t].speed);
  }
  assert.ok(right[1].offset > 0.1 && right[1].offset < 0.3);
  assert.ok(right[2].offset > 0.6 && right[2].offset < 1.3);
});

test('the strongest draft moves downwind and follows the leader, without following the follower', () => {
  const d = [-1.5, 0, 1.5];
  const left = tow(-6, d),
    right = tow(6, d),
    still = tow(0, d);
  assert.ok(still[1] > still[0] && still[1] > still[2]);
  assert.ok(right[2] > 1.8 * right[1] && right[1] > 6 * right[0]);
  for (const [i, x] of left.entries()) close(x, right[2 - i]);
  close(right[2], tow(6, [1.5])[0]);
});

test('the onshore field moves in world space, wraps at the gravel join and reaches zero inside the tunnel', () => {
  const { length } = new Circuit(),
    a = {},
    b = {};
  onshore(32, 42, 3, 1, a);
  onshore(32 + 5.32, 42 + 1.53, 4, 1, b);
  close(a.x, b.x);
  close(a.z, b.z);
  onshore(32, 42, 3, 0.2, b);
  close(0.2 * a.x, b.x);
  close(0.2 * a.z, b.z);
  for (const d of [-9, -3.5, 0, 3.5, 9]) {
    close(openAir(0, d, length), openAir(length, d, length));
    close(openAir(-0.1, d, length), openAir(length - 0.1, d, length));
    for (let s = PORTALS[0] + 8; s <= PORTALS[1] - 8; s++) close(openAir(s, d, length), 0);
    for (let s = 0; s < length; s += 1.15) {
      const e = openAir(s, d, length);
      assert.ok(e >= 0 && e <= 1);
      assert.ok(Math.abs(openAir(s + 0.1, d, length) - e) < 0.025);
    }
  }
  assert.ok(openAir(3378, 0, length) > 0.83);
});
