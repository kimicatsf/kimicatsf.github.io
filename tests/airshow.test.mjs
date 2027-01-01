import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { Circuit } from '../coast/core/ground.mjs';
import { Race } from '../coast/core/race.mjs';
import { Tape } from '../coast/core/tape.mjs';
import { place } from '../coast/core/rig.mjs';
import { AIRSPEED, AIR_RADIUS, PROPELLER_RPM, passAt, callFlight } from '../coast/core/airshow.mjs';
import { G } from '../coast/core/math.mjs';
import { decodeTerrain } from '../coast/world/height.mjs';
import { unpack } from '../coast/world/parcels.mjs';
import { decodePlants } from '../coast/world/planting.mjs';
import { Matrix4, Vector3 } from '../coast/vendor/engine.mjs';
import { attitude } from '../coast/world/flyover.mjs';
import { overhead } from '../coast/sound/overhead.mjs';
import { SOUND_SPEED, distance } from '../coast/sound/geometry.mjs';

const read = (name) => gunzipSync(readFileSync(new URL('../coast/media/' + name + '.bin', import.meta.url)));
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, a + ' and ' + b);
test('the pass rolls on and off a coordinated turn and remains tangent through the climb', () => {
  const m = new Matrix4();
  for (let i = -2400; i <= 2400; i++) {
    const t = i / 120,
      p = passAt(t),
      dt = 0.0001,
      prev = passAt(t - dt),
      next = passAt(t + dt);
    near(Math.hypot(p.vx, p.vz), AIRSPEED);
    for (const v of ['x', 'y', 'z']) near(p['v' + v], (next[v] - prev[v]) / (2 * dt));
    const accel = Math.hypot(next.vx - prev.vx, next.vz - prev.vz) / (2 * dt);
    near(Math.tan(p.bank) * G, accel);
    if (Math.abs(t) < 10) near(accel, AIRSPEED ** 2 / AIR_RADIUS);
    if (Math.abs(t) > 15) near(accel, 0);
    attitude(m, p);
    near(m.determinant(), 1);
    const forward = new Vector3(p.vx, p.vy, p.vz).normalize();
    near(forward.angleTo(new Vector3().setFromMatrixColumn(m, 0)), 0.042);
    assert.ok(new Vector3().setFromMatrixColumn(m, 2).y >= -1e-7);
  }
});
test('altitude clears terrain and tree crowns across the full swept span', async () => {
  const land = decodeTerrain(read('headlands'));
  const trees = await unpack(read('garden'));
  const frames = [];
  for (const { flags } of trees) frames[flags.species] = flags.frame;
  const grove = decodePlants(read('planting')).filter((p) => p.x < passAt(0).x + 41);
  const ship = (await unpack(read('shipping'))).find((batch) => batch.flags.aircraft);
  const pos = ship.g.attributes.position,
    point = new Vector3();
  const origin = new Vector3(...ship.flags.aircraft.origin);
  for (let j = 0; j < pos.count; j++) assert.ok(point.fromBufferAttribute(pos, j).sub(origin).length() < 8.4);
  let space = 500,
    watched = 0;
  for (let i = -12 * 60; i <= 12 * 60; i++) {
    const { x, z, y } = passAt(i / 60);
    for (let u = -9; u <= 9; u += 2)
      for (let v = -9; v <= 9; v += 2) space = Math.min(space, y - land.at(x + u, z + v));
    for (const p of grove) {
      const [a, h, b, w, l] = frames[p.species];
      if (Math.hypot(p.x - x, p.z - z) > 9 + (Math.hypot(a, b) + 0.6 * w) * p.width) continue;
      watched++;
      space = Math.min(space, y - p.y - (h + l / 2) * p.height);
    }
  }
  assert.ok(watched > 50);
  assert.ok(space > 18, 'Reference altitude clearance ' + space + ' m');
});
test('the same flyover survives a seek or turnaround in the tunnel', () => {
  const road = new Circuit(),
    race = new Race(road, { mode: 'free' });
  place(race.player, road, 2498, 0);
  race.you.replace(2498);
  const tape = new Tape(race);
  for (let i = 0; i < 790; i++) tape.advance(race, { throttle: 0.875 });
  const when = race.flyby,
    player = tape.player();
  assert.ok(when > 18.9 && when < 22);
  for (const tick of [720, 0, 510, 752, 50, 765]) {
    assert.equal(player.seek(tick).flyby, tick / 120 < when - 18.9 ? Infinity : when);
  }
  assert.equal(callFlight(2511, when + 2, when), when);
  assert.ok(callFlight(2511, when + 91, when) > when + 109);
});
test('the sound source follows retarded time and shifts frequency on both sides of the pass', () => {
  const m = { x: 93, y: 54, z: 521, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 1 };
  const a = [],
    p = {};
  for (const time of [-6, -3, -1, 0, 1, 3, 6]) {
    const age = overhead(m, time, null, a, 0, p);
    near(age * SOUND_SPEED, distance(m, passAt(time - age)), 0.001);
    assert.ok(a[0] > 0 && a[0] <= 1.18);
    if (time <= -1) assert.ok(a[1] > 0 && a[2] > PROPELLER_RPM / 60);
    if (time >= 1) assert.ok(a[1] < 0 && a[2] < PROPELLER_RPM / 60);
    const before = a[0];
    overhead(m, time, { at: () => 198 }, a, 0, p);
    assert.ok(a[0] < before * 0.2);
  }
});
