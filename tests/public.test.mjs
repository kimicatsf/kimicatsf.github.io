// Check the exported street, not just the list of seed locations.
// Keep branches out of every head and leave room for moving placards.
// A triangle crossing a box can have all three vertices outside.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Vector3, Box3 } from '../coast/vendor/engine.mjs';
import { unpack } from '../coast/world/parcels.mjs';
import { decodePlants } from '../coast/world/planting.mjs';
import { Circuit } from '../coast/core/ground.mjs';
import { visit } from './parcel.mjs';

const read = (name) => gunzipSync(readFileSync(new URL('../coast/media/' + name + '.bin', import.meta.url)));
const load = async (name) => unpack(read(name));
const { quay, seats, crews } = (await load('fans'))[0].flags;
const road = new Circuit();
const guards = [],
  conflicts = new Set();
const grid = new Map();
const key = (x, z) => Math.floor(x / 6) * 2048 + Math.floor(z / 6);
function guard([x, y, z], radius, lo, hi) {
  const box = new Box3(
    new Vector3(x - radius, y + lo, z - radius),
    new Vector3(x + radius, y + hi, z + radius),
  );
  const id = key(x, z);
  if (!grid.has(id)) grid.set(id, []);
  const record = { x, y, z, box, lo, hi };
  guards.push(record);
  grid.get(id).push(record);
}
for (const site of [...seats, ...crews].flat()) {
  guard(site, 0.234, site.length === 4 ? 0.871 : 1.053, site.length === 4 ? 1.383 : 1.587);
}
for (const site of quay.flat()) {
  const zone = site[4];
  guard(site, 0.237, zone === 1 || zone === 2 ? 0.953 : 0.768, zone <= 2 ? 1.322 : 1.561);
  if (zone > 6) guard(site, 1.191, 1.732, 2.947);
}
const tri = { a: new Vector3(), b: new Vector3(), c: new Vector3() };
function check(v, s) {
  if (!v.box.intersectsTriangle(tri)) return;
  const f = road.project(v.x, v.z);
  conflicts.add(s + ' at s=' + f.s.toFixed(2) + ' d=' + f.d.toFixed(2) + ' height ' + v.lo);
}
test('tree trunks and branch cards miss spectators at both detail levels', async () => {
  const trees = await load('garden');
  for (const p of decodePlants(read('planting'))) {
    const candidates = guards.filter(
      (o) => (p.x - o.x) ** 2 + (p.z - o.z) ** 2 < 13 ** 2 && p.y < o.y + 3 && p.y + 32 > o.y,
    );
    if (!candidates.length) continue;
    const c = Math.cos(p.yaw) * p.width,
      s = Math.sin(p.yaw) * p.width,
      dir = p.reverse ? -1 : 1;
    for (const { flags, g } of trees) {
      if (flags.species !== p.species) continue;
      const position = g.attributes.position;
      const ix = g.index.array;
      const pts = Array.from({ length: position.count }, (_, i) => {
        const x = position.getX(i),
          z = position.getZ(i) * dir;
        return new Vector3(p.x + c * x - s * z, p.y + p.height * position.getY(i), p.z + s * x + c * z);
      });
      for (const o of candidates) {
        if (Math.hypot(p.x - o.x, p.z - o.z) > flags.frame[3] * p.width + 2.5) continue;
        for (let j = 0; j < ix.length; j += 3) {
          const a = pts[ix[j]],
            b = pts[ix[j + 1]],
            d = pts[ix[j + 2]];
          if (Math.min(a.y, b.y, d.y) > o.y + o.hi || Math.max(a.y, b.y, d.y) < o.y + o.lo) continue;
          tri.a = a;
          tri.b = b;
          tri.c = d;
          check(o, 'Tree ' + p.species);
        }
      }
    }
  }
  assert.deepEqual([...conflicts], []);
});
test('street fittings, tram stops and the ends of market tables leave headroom', async () => {
  conflicts.clear();
  for (const id of ['promenade', 'california', 'square', 'market', 'posts']) {
    const groups = await load(id);
    for (const entry of groups) {
      const { g, name, flags } = entry;
      if (flags.contact || flags.car || name === 'California 77' || name === 'California 7') continue;
      const ix = g.index.array,
        pts = Array.from({ length: g.attributes.position.count }, () => new Vector3());
      visit([entry], (p, title, geom, k) => {
        pts[k].copy(p);
        if (k !== pts.length - 1) return;
        for (let j = 0; j < ix.length; j += 3) {
          const a = pts[ix[j]],
            b = pts[ix[j + 1]],
            d = pts[ix[j + 2]];
          const minX = Math.min(a.x, b.x, d.x) - 1.2,
            maxX = Math.max(a.x, b.x, d.x) + 1.2;
          const minZ = Math.min(a.z, b.z, d.z) - 1.2,
            maxZ = Math.max(a.z, b.z, d.z) + 1.2;
          for (let x = Math.floor(minX / 6); x <= Math.floor(maxX / 6); x++)
            for (let z = Math.floor(minZ / 6); z <= Math.floor(maxZ / 6); z++) {
              const entries = grid.get(x * 2048 + z);
              if (!entries) continue;
              for (const o of entries) {
                if (
                  o.x < minX ||
                  o.x > maxX ||
                  o.z < minZ ||
                  o.z > maxZ ||
                  Math.min(a.y, b.y, d.y) > o.y + o.hi ||
                  Math.max(a.y, b.y, d.y) < o.y + o.lo
                )
                  continue;
                tri.a = a;
                tri.b = b;
                tri.c = d;
                check(o, name);
              }
            }
        }
      });
    }
  }
  assert.deepEqual([...conflicts], []);
});
