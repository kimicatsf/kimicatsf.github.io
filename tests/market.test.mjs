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
