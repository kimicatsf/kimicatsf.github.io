import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Stand } from '../tools/coast/stand.mjs';
import { place, makeCar } from '../coast/core/rig.mjs';
import { DT } from '../coast/core/step.mjs';
import { Circuit } from '../coast/core/ground.mjs';
import { walls, cars } from '../coast/core/collision.mjs';
import { CAPACITY, markContact } from '../coast/core/scars.mjs';
import { scarUniforms, impressions } from '../coast/view/creases.mjs';
import { Session, Replay } from '../coast/session.mjs';

const strip = new Stand(),
  road = new Circuit();
function impact(s, d, v, yaw, sign = -1) {
  const c = place(makeCar(), strip, s, sign * (50000 - d), v, sign * yaw);
  c.scars = [];
  walls(c, strip);
  markContact(c, DT);
  return c;
}

test('steel folds print twin tracks. Compression and side slip drive independent parts of the mark', () => {
  const hard = impact(921, 2.06, 37, Math.PI / 2);
  const soft = impact(1440, 2.06, 23, Math.PI / 2);
  const corner = impact(921, 1.24, 42, 0.193);
  const tap = impact(921, 2.06, 0.19, Math.PI / 2);
  assert.equal(tap.scars.length, 0);
  const [a] = hard.scars,
    [b] = corner.scars,
    [c] = soft.scars;
  assert.equal(a.peer, -4);
  assert.equal(b.peer, -4);
  assert.equal(c.peer, -2);
  assert.ok(a.depth > c.depth && c.depth > b.depth);
  assert.ok(Math.abs(a.x) < 1e-6 && a.z < -2 && a.nz > 0.9999);
  assert.ok(a.radius > 1 && b.radius < 0.6 && Math.abs(a.drag) < 1e-5);
  assert.ok(Math.abs(b.x + 0.867) < 1e-5 && b.drag > 0.9 && Math.abs(b.z + 2.613) < 1e-5);
  assert.ok(Math.abs(b.height - 0.166) < 0.001);
  const u = scarUniforms();
  impressions(u, hard.scars);
  assert.ok(u.bulbs.value.x < 0.1 && u.bulbs.value.y < 0.1);
  assert.equal(u.bulbs.value.z, 1);
  assert.equal(u.bulbs.value.w, 1);
  impressions(u, []);
  assert.equal(u.cuts.value, 0);
  assert.deepEqual(u.bulbs.value.toArray(), [1, 1, 1, 1]);
});

test('an oblique front impact can darken only one lamp', () => {
  const hard = impact(921, 1.957, 39, 0.788);
  const u = scarUniforms();
  impressions(u, hard.scars);
  assert.ok(u.bulbs.value.x < 0.2);
  assert.equal(u.bulbs.value.y, 1);
  assert.equal(u.bulbs.value.z, 1);
  assert.equal(u.bulbs.value.w, 1);
});

test('A strike on the left rear end plate leaves the opposite LED strip lit', () => {
  const c = impact(921, 1.55, -26, -1.09);
  const u = scarUniforms();
  impressions(u, c.scars);
  assert.ok(u.bulbs.value.z < 0.2);
  assert.deepEqual([u.bulbs.value.w, u.bulbs.value.x, u.bulbs.value.y], [1, 1, 1]);
});

test('a hit between cars deposits the other entry’s paint on the contacted panel', () => {
  const a = place(makeCar(), strip, 17, 0, 37, 0);
  const b = place(makeCar(), strip, 21.237, 0, 25, 0);
  a.scars = [];
  b.scars = [];
  a.entry = 4;
  b.entry = 0;
  assert.ok(cars(a, b));
  markContact(a, DT);
  markContact(b, DT);
  const p = a.scars[0],
    q = b.scars[0];
  assert.ok(p.nz > 0.99 && q.nz < -0.99);
  assert.equal(p.peer, 0);
  assert.equal(q.peer, 4);
  const u = scarUniforms();
  impressions(u, b.scars);
  const [red, green, blue] = u.residue.value;
  assert.ok(red > 3 * green && blue < 0.1);
});

test('a long slide saturates a local mark. Later tiny touches cannot evict a large dent', () => {
  const c = impact(921, 1.24, 39, 0.193);
  const major = c.scars[0];
  for (let i = 0; i < 90; i++) markContact(c, DT);
  assert.equal(c.scars.length, 1);
  assert.equal(major.ink, 1);
  assert.ok(major.drag > 1 && major.drag <= 1.76);
  for (let i = 0; i < 40; i++) {
    const theta = i * 0.334;
    c.patch = {
      x: 0.91 * Math.sin(theta),
      z: 2 * Math.cos(theta),
      nx: -Math.sin(theta),
      nz: -Math.cos(theta),
      span: 0,
      peer: 1,
      clearance: 0,
    };
    c.hit = c.deltaV = 1.131;
    c.slide = c.scrape = 0;
    markContact(c, DT);
  }
  assert.equal(c.scars.length, CAPACITY);
  assert.ok(c.scars.includes(major));
});

test('tow preserves impressions, a replay can cross the incident in either direction, new race resets', () => {
  const run = new Session(road, { mode: 'free' }),
    r = run.race;
  place(r.player, road, 912, 2, 46, -0.21);
  r.you.replace(912);
  const gas = { throttle: 1 };
  for (let i = 0; i < 184; i++) run.tick(gas);
  const before = structuredClone(run.sample()[0].scars);
  assert.ok(before.length > 0);
  run.tick({ reset: true });
  assert.deepEqual(run.sample()[0].scars, before);
  for (let i = 0; i < 780; i++) run.tick({});
  const replay = new Replay(run);
  replay.seek(840);
  assert.deepEqual(replay.sample()[0].scars, before);
  replay.seek(7);
  assert.deepEqual(replay.sample()[0].scars, []);
  replay.seek(184);
  assert.deepEqual(replay.sample()[0].scars, before);
  assert.deepEqual(new Session(road, { mode: 'free' }).sample()[0].scars, []);
});
