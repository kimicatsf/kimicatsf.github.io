import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { unpack } from '../coast/world/parcels.mjs';
import { decodePlants } from '../coast/world/planting.mjs';
import { Frame, dot, sub } from '../tools/coast/scene/kit.mjs';

function bin(name) {
  return gunzipSync(readFileSync(new URL(`../coast/media/${name}.bin`, import.meta.url)));
}
test('the roofs and foundations of North Beach have separate plots with no trees inside', async () => {
  const groups = await unpack(bin('market'));
  const trees = decodePlants(bin('planting'));
  const lots = [];
  const extent = (a, v) => 5.42 * Math.abs(dot(a.F, v)) + 4.59 * Math.abs(dot(a.R, v));
  for (const g of groups) {
    if (!g.name.startsWith('North Beach')) continue;
    for (const pose of g.flags.repeat.poses) {
      const a = new Frame(null, pose.slice(9), pose.slice(0, 3), pose.slice(3, 6), pose.slice(6, 9));
      a.c = a.pos(5.42, 0, 0);
      for (const b of lots) {
        const d = sub(a.c, b.c);
        const gap = Math.max(
          ...[a.F, a.R, b.F, b.R].map((v) => Math.abs(dot(v, d)) - extent(a, v) - extent(b, v)),
        );
        assert.ok(gap > 0.3, `Overlap near ${a.o} facing ${b.o}`);
      }
      for (const t of trees) {
        if (Math.abs(t.x - a.o[0]) > 16 || Math.abs(t.z - a.o[2]) > 16) continue;
        const p = sub([t.x, t.y, t.z], a.o);
        const x = dot(a.F, p),
          z = dot(a.R, p);
        assert.ok(x < -3.67 || x > 12.17 || Math.abs(z) > 5.66, `Tree at ${t.x},${t.z}`);
      }
      lots.push(a);
    }
  }
  assert.equal(lots.length, 51);
});

test('hillfront staircases, dwellings and trees have separate footprints on both sides of the railway', async () => {
  const { bounds, mainLot, clearance, safeForTree } = await import('../tools/coast/scene/footprint.mjs');
  const groups = [...(await unpack(bin('steiner'))), ...(await unpack(bin('uptown')))];
  const trees = decodePlants(bin('planting'));
  const lots = [];
  let wells = 0;
  for (const { name, flags } of groups) {
    for (const pose of flags.repeat.poses) {
      const p = new Frame(null, pose.slice(9), pose.slice(0, 3), pose.slice(3, 6), pose.slice(6, 9));
      if (name === 'Tree wells') {
        const [x, , z] = p.o;
        assert.equal(trees.filter((t) => Math.hypot(t.x - x, t.z - z) < 0.034).length, 1);
        wells++;
      }
      if (!/^(Steiner |Pacific Heights |Western Addition )/.test(name)) continue;
      const lot = name.startsWith('Western') ? bounds(p) : mainLot(p, name.startsWith('Steiner'));
      for (const a of lots) assert.ok(clearance(lot, a) > 0.08, 'overlapping lots near ' + p.o);
      for (const t of trees) assert.ok(safeForTree(lot, t.x, t.z, 0.783), 'misplaced trunk near ' + p.o);
      lots.push(lot);
    }
  }
  assert.equal(lots.length, 225);
  assert.equal(wells, 29);
});
