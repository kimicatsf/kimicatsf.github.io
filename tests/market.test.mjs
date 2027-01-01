import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { unpack } from '../coast/world/parcels.mjs';
import { decodePlants } from '../coast/world/planting.mjs';
import { visit } from './parcel.mjs';
import { Circuit } from '../coast/core/ground.mjs';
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
    if (!flags.repeat) continue;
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
  assert.ok(lots.length >= 200, 'Too few houses to fill out the hillside (' + lots.length + ')');
  assert.equal(wells, 29);
});

test('the enamel and bronze details stay on the plinth through mesh reduction', async () => {
  const { g } = (await unpack(bin('square'))).find((a) => a.name === 'Two pairs of ears');
  const f = new Circuit().at(225, -20.921);
  const base = f.y - 9.95 * f.bank - 0.115 + 1.344;
  const points = g.attributes.position.array,
    idx = g.index.array;
  let count = 0,
    high = 0,
    edge = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3;
    const height = points[a + 1] - base;
    if (height < 3.69) continue;
    high = Math.max(high, height);
    assert.ok(Math.hypot(points[a] - f.px, points[a + 2] - f.pz) < 2.28);
    for (const j of [1, 2]) {
      const b = idx[i + j] * 3;
      edge = Math.max(
        edge,
        Math.hypot(points[a] - points[b], points[a + 1] - points[b + 1], points[a + 2] - points[b + 2]),
      );
    }
    count++;
  }
  assert.ok(count > 22000);
  assert.ok(high > 7.89 && high < 8.1);
  assert.ok(edge < 1.47);
});

test('the complete streetscape clears both sides of the return, including repeated façades and retaining walls', async () => {
  const road = new Circuit();
  // Compare shipped geometry with the whole spline, not the station at
  // which a prop was originally placed. Resolve only close pairs exactly.
  const bins = new Map();
  const cell = (u) => Math.floor(u / 18);
  for (let s = 0; s < road.length; s += 3) {
    const f = road.frame(s);
    for (let a = cell(f.x - 13); a <= cell(f.x + 13); a++)
      for (let b = cell(f.z - 13); b <= cell(f.z + 13); b++) {
        const key = a * 1024 + b;
        if (!bins.has(key)) bins.set(key, []);
        bins.get(key).push(f);
      }
  }
  const at = {};
  for (const district of ['uptown', 'steiner', 'california', 'market', 'square']) {
    const groups = await unpack(bin(district));
    let nearest = 13,
      hit;
    visit(groups, ({ x, y, z }, name) => {
      const section = bins.get(cell(x) * 1024 + cell(z));
      if (!section) return;
      for (const f of section) {
        if (Math.abs(y - f.y) > 7 || (x - f.x) ** 2 + (z - f.z) ** 2 > 169) continue;
        road.project(x, z, f.s, at);
        if (y > at.y + at.bank * at.d + 4.7) break; // Overhead street blades
        const gap = Math.abs(at.d) - (at.d < 0 ? at.left : at.right);
        if (gap < nearest) {
          nearest = gap;
          hit = [name, x, y, z, at.s];
        }
        break;
      }
    });
    assert.ok(nearest > 0, `${district} intrudes by ${-nearest} m at ${hit}`);
  }
});
