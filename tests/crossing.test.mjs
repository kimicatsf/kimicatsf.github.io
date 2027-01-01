import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { commuters, transitAt, Crossing } from '../coast/world/commuters.mjs';
import { BEARING, deckY, CROSSING, throughGate } from '../coast/world/span.mjs';
import { unpack } from '../coast/world/parcels.mjs';
import { Circuit } from '../coast/core/ground.mjs';
import * as T from '../coast/vendor/engine.mjs';

test('six lanes run in opposing directions without tailgating or entering the divider', () => {
  const rows = commuters();
  assert.deepEqual(commuters(), rows);
  assert.equal(new Set(rows.map((x) => x.kind)).size, 5);
  const lanes = Array.from({ length: 6 }, () => []);
  for (let tick = -10; tick < 930; tick++) {
    const time = tick * 0.714;
    for (const lane of lanes) lane.length = 0;
    for (const row of rows) {
      const { t, y, z } = transitAt(row, time),
        next = transitAt(row, time + 0.011);
      let dt = (next.t - t) * row.dir;
      if (dt < 0) dt += 2260;
      assert.ok(dt / 0.011 > 16 && dt / 0.011 < 20.12);
      assert.ok(Math.abs(z - 3.017 * row.dir * row.lane - row.dir * 1.756) < 0.091);
      const halfWidth = row.kind === 4 ? 1.275 : row.kind === 3 ? 1.19 : 1.089;
      assert.ok(Math.abs(z) - halfWidth > 0.57 && Math.abs(z) + halfWidth < 9.159);
      assert.ok(Math.abs(Math.abs(z) - 1.756 - 3.017 * row.lane) + halfWidth < 1.415);
      assert.ok(row.dir * z > 0);
      assert.ok(Math.abs(y - deckY(t)) < 0.01);
      lanes[row.dir > 0 ? row.lane : 3 + row.lane].push(t);
    }
    for (const lane of lanes) {
      assert.ok(lane.length > 10);
      lane.sort((a, b) => a - b);
      for (let i = 0; i < lane.length; i++) assert.ok((lane[i + 1] ?? lane[0] + 2260) - lane[i] > 35);
    }
  }
});
test('one instanced mesh per silhouette and all contact prints reproduce on rewind', async () => {
  const decoded = await unpack(gunzipSync(readFileSync(new URL('../coast/media/gate.bin', import.meta.url))));
  const stage = { prepare: [] };
  const road = new Circuit(),
    c = road.frame(CROSSING);
  const gate = { x: c.x, y: c.z, z: Math.cos(BEARING), w: Math.sin(BEARING) };
  const street = new Crossing(stage);
  for (const { g, flags } of decoded)
    if (flags.commuters) street.fleet(g, new T.ShaderMaterial(), flags.commuters);
  assert.equal(street.groups.length, 5);
  const at = throughGate(road);
  const check = (t) => {
    street.drive(gate, t);
    const record = [];
    for (const { mesh, rows } of street.groups) {
      const m = new T.Matrix4();
      for (const [i, row] of rows.entries()) {
        mesh.getMatrixAt(i, m);
        const { t: station, y, z } = transitAt(row, t);
        const p = at(station, y, z);
        assert.ok(Math.abs(m.determinant() - 1) < 0.000001);
        assert.ok(new T.Vector3(...p).distanceTo(new T.Vector3().setFromMatrixPosition(m)) < 0.0002);
        assert.ok(Math.sign(m.elements[0]) === row.dir);
        record.push(...m.elements);
      }
    }
    assert.ok(street.data.some((v) => v < 64));
    assert.ok(street.data.some((v) => v > 196));
    return { record, data: street.data.slice() };
  };
  const start = check(74.513);
  // Each reprojection must keep the visible paint paired with the car
  // that originally owned it, even if the previous view saw no traffic.
  for (const [a, b] of [
    [4, 3],
    [-50, 480],
    [199, 1718],
    [5, 35],
    [-1e6, 1e6],
  ]) {
    const view = { camera: { layers: new T.Layers() }, sees: (x) => x > a && x < b };
    street.select(view);
    for (const { mesh, poses, colors } of street.groups) {
      let n = 0;
      for (let i = 0; i < poses.length; i += 16)
        if (view.sees(poses[i + 12])) {
          const j = (i / 16) * 3;
          assert.deepEqual(mesh.instanceMatrix.array.slice(n * 16, n * 16 + 16), poses.slice(i, i + 16));
          assert.deepEqual(mesh.instanceColor.array.slice(n * 3, n * 3 + 3), colors.slice(j, j + 3));
          n++;
        }
      assert.equal(mesh.count, n);
      assert.equal(mesh.visible, n > 0);
    }
  }
  assert.notDeepEqual(check(14.9).data, start.data);
  assert.deepEqual(check(74.513), start);
});

import { deckPosts, cableMarkers, navalLights, pierLights } from '../coast/world/gateLight.mjs';
import { ANCHOR, END, TOWER, FAR, cableY, cableZ } from '../coast/world/span.mjs';

test('the bridge lights span the clear lanes, mark both cables and identify the channel to vessels', () => {
  const bridge = deckPosts.filter((t) => t >= ANCHOR && t <= END);
  assert.equal(2 * bridge.length, 128);
  for (let i = 0; i < deckPosts.length; i++) {
    const t = deckPosts[i];
    if (i > 0) assert.ok(Math.abs(t - deckPosts[i - 1] - (END - ANCHOR) / 64) < 1e-8);
    for (const tower of [TOWER, FAR]) assert.ok(Math.abs(t - tower) > 9);
    for (const concrete of [-ANCHOR, ANCHOR, END]) assert.ok(Math.abs(t - concrete) > 4);
  }
  for (const s of [-1, 1]) {
    const lamps = cableMarkers.filter(([, , z]) => Math.sign(z) === s);
    assert.equal(lamps.length, 8);
    for (const [x, y, z] of lamps) {
      assert.ok(Math.abs(y - cableY(x) - 0.84) < 1e-6);
      assert.equal(Math.abs(z), cableZ);
    }
    const stripes = navalLights.filter(([, , z]) => Math.sign(z) === s).sort((a, b) => a[1] - b[1]);
    assert.deepEqual(
      stripes.map((l) => l[3]),
      ['green', 'white', 'white', 'white'],
    );
    assert.ok(stripes.every(([x]) => x === (TOWER + FAR) / 2));
  }
  assert.equal(pierLights.length, 7);
});
