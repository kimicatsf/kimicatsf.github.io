import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Circuit } from '../coast/core/ground.mjs';
import { decodeTerrain } from '../coast/world/height.mjs';
import { unpack } from '../coast/world/parcels.mjs';
import { roof } from '../coast/world/ridge.mjs';
import { PORTALS, SPRING, RISE, RADIUS } from '../coast/world/underpass.mjs';
import { vaultProfile } from '../coast/world/lining.mjs';
const file = (name) => gunzipSync(readFileSync(new URL('../coast/media/' + name + '.bin', import.meta.url)));
const road = new Circuit(),
  terrain = decodeTerrain(file('headlands'));
const [enter, exit] = PORTALS;

test('the upper surface covers the barrel of the tunnel and the tyre surface stays above its own terrain', () => {
  const top = roof(road, terrain);
  let min = Infinity;
  for (let s = enter + 1; s < exit - 1; s += 0.53) {
    for (let d = -RADIUS; d <= RADIUS; d += 0.47) {
      const f = road.at(s, d);
      const vault = f.y + SPRING + RISE * Math.sqrt(1 - (d / RADIUS) ** 2);
      const x = top.at(f.px, f.pz);
      min = Math.min(min, x - vault);
      if (d > -f.left && d < f.right) assert.ok(f.h - terrain.at(f.px, f.pz) > 0.18);
    }
  }
  assert.ok(min > 0.89, 'roof thickness ' + min);
});

test('both portals and the installed hardware stay outside the entry and exit lanes', async () => {
  const groups = await unpack(file('portal'));
  let min = 1e6;
  const f = {};
  for (const { name, g } of groups) {
    const points = g.attributes.position.array;
    for (let i = 0; i < points.length; i += 3) {
      const x = points[i],
        y = points[i + 1],
        z = points[i + 2];
      road.project(x, z, 2520 + 578 - x, f);
      const gap = Math.abs(f.d) - (f.d > 0 ? f.right : f.left);
      const above = y - road.surface(f, f.d);
      if (above < 4.7 && above > -0.4) assert.ok(gap > -0.082, name + ' at ' + f.s + ', gap ' + gap);
      if (gap < -0.1) min = Math.min(min, above);
    }
  }
  assert.ok(min > 5.4);
});
test('all profile panels have real area, continuous inward normals and enough headroom', () => {
  const bands = vaultProfile();
  assert.ok(bands.length > 100);
  for (const panel of bands) {
    const { a, b, n, m, kind } = panel;
    assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.001);
    for (const v of [n, m]) assert.ok(Math.abs(Math.hypot(...v) - 1) < 0.0001);
    for (const [d, h] of [a, b]) if (kind !== 1 && Math.abs(d) < 10.46) assert.ok(h > 5.1);
  }
});
