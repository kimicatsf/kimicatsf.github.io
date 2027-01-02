import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Circuit } from '../coast/core/ground.mjs';
import { makeCar, place } from '../coast/core/rig.mjs';
import { PerspectiveCamera, Vector3 } from '../coast/vendor/engine.mjs';
import { timingLoops } from '../coast/core/timing.mjs';
import { Lens, SEATS } from '../coast/view/camera.mjs';
import { unpack } from '../coast/world/parcels.mjs';
import { visit } from './parcel.mjs';

const road = new Circuit();
const groups = await unpack(gunzipSync(readFileSync(new URL('../coast/media/signals.bin', import.meta.url))));
const poses = (name) => groups.find((g) => g.name === name).flags.repeat.poses;
const project = (p) => road.project(p[9], p[11]);

test('distance countdowns come in 50 m steps and face drivers in each camera', () => {
  const boards = new Map();
  for (const { flags, name } of groups) {
    const match = name.match(/^(\d+) metre boards/);
    if (!match) continue;
    for (const t of flags.repeat.poses) {
      const f = project(t),
        at = Math.round(f.s),
        side = Math.sign(f.d);
      const key = at + Number(match[1]);
      assert.ok(t[0] * f.fx + t[2] * f.fz > 0.92);
      assert.ok(Math.abs(f.s - at) < 0.21);
      if (!boards.has(key)) boards.set(key, []);
      boards.get(key).push([Number(match[1]), side]);
      const ahead = new Vector3(t[9], t[10], t[11]);
      for (const aspect of [16 / 9, 390 / 844]) {
        const stage = { camera: new PerspectiveCamera(45, aspect, 0.1, 2800), film: { cut: true } };
        const car = makeCar();
        place(car, road, at - 56, 0, 47);
        const lens = new Lens(stage, road);
        for (const seat of SEATS) {
          lens.drive(car, seat, 0, 0);
          const { x, y, z } = ahead.clone().project(stage.camera);
          assert.ok(
            z > 0 && z < 1 && Math.abs(x) < 0.93 && Math.abs(y) < 0.81,
            [at, aspect, seat, x, y, z].join(' '),
          );
        }
      }
    }
  }
  assert.equal(boards.size, 3);
  for (const s of [562, 1403, 2991]) {
    const left = boards
      .get(s)
      .filter((q) => q[1] === -1)
      .map((q) => q[0]);
    assert.deepEqual(left, s === 1403 ? [200, 150, 100, 50] : [150, 100, 50]);
    if (s === 1403)
      assert.deepEqual(
        left,
        boards
          .get(s)
          .filter((q) => q[1] === 1)
          .map((q) => q[0]),
      );
  }
});
test('chevrons mark the outside of their own bend and the gravel warning is 100 m early', () => {
  for (const [name, sign] of [
    ['Left curve', -1],
    ['Right curve', 1],
  ]) {
    for (const t of poses(name)) {
      const f = project(t);
      assert.ok(f.d * sign < 0 && f.k * sign > 0);
      const a = road.frame(f.s - 35);
      const x = t[9] - a.x,
        z = t[11] - a.z;
      assert.ok((x * t[0] + z * t[2]) / Math.hypot(x, z) > 0.98, name + ' at ' + f.s);
    }
  }
  for (const t of poses('Pavement ends')) assert.ok(Math.abs(road.gravel - project(t).s - 100) < 0.03);
});
test('split pylons match induction loops and nothing obstructs the racing corridor', () => {
  const loops = timingLoops(road);
  for (const t of poses('Split markers')) {
    const f = project(t);
    assert.ok(Math.min(f.s, road.length - f.s, Math.abs(f.s - loops[0].s)) < 0.035);
  }
  let height = Infinity;
  const f = {};
  visit(groups, (p, name) => {
    road.project(p.x, p.z, undefined, f);
    const gap = Math.abs(f.d) - (f.d < 0 ? f.left : f.right);
    if (gap > 0.056) return;
    assert.equal(name, 'Headlands timing bridge');
    assert.ok(Math.abs(f.s - loops[1].s) < 0.76);
    height = Math.min(height, p.y - road.surface(f, f.d));
  });
  assert.ok(height > 5.28 && height < 5.89, String(height));
});
