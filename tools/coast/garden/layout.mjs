import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { Circuit } from '../../../coast/core/ground.mjs';
import { TAU, wrap } from '../../../coast/core/math.mjs';
import { decodeTerrain } from '../../../coast/world/height.mjs';
import { unpack } from '../../../coast/world/parcels.mjs';
import { FIELD, decodePlants } from '../../../coast/world/planting.mjs';
import { media } from './ink.mjs';
import { coastline } from '../../../coast/world/shore.mjs';
import { ledges, transplant } from './substrate.mjs';
import { clears } from './clearance.mjs';
import { uplandLots } from '../scene/upland.mjs';
import { safeForTree } from '../scene/footprint.mjs';
import { planting } from './planting.mjs';

const load = (file) => gunzipSync(readFileSync(new URL(file + '.bin', media)));
const land = decodeTerrain(load('headlands')),
  road = new Circuit();
const models = await unpack(load('garden'));
const plan = planting(road, land);
const at = ledges(coastline(road, land), await unpack(load('outcrops')));
console.log('Outcrop clearance', transplant(plan, road, land, at));
function record(p) {
  const buf = Buffer.alloc(FIELD);
  const values = [
    (p.species + 1) * (p.reverse ? -1 : 1),
    (p.x - 512) * 32,
    p.y * 32,
    p.z * 32,
    p.width * 1024,
    p.height * 1024,
    wrap(p.yaw + Math.PI, TAU) * 4096 - Math.PI * 4096,
    p.warm * 1024,
    p.light * 1024,
    p.sx * 1024,
    p.sz * 1024,
  ];
  for (const [j, v] of values.entries()) {
    if (!Number.isFinite(v)) throw Error('Invalid planting descriptor');
    buf.writeInt16LE(Math.round(v), j * 2);
  }
  return buf;
}
// A transplant can move a tree past a lot boundary. Recheck the new
// root against the original footprints in the stored precision.
const { lots } = uplandLots(road, land);
const result = [];
let changed = 0;
for (const p of plan) {
  if (p.gap) continue;
  let found = false;
  for (const scale of [1, 0.829]) {
    if (found) break;
    for (const angle of [0, 0.297, -0.297, 1.16, -1.16, Math.PI, 2.12, -2.12]) {
      const rec = record({ ...p, yaw: p.yaw + angle, width: p.width * scale });
      const q = decodePlants(rec)[0];
      if (q.x < 551 && q.z < 267 && lots.some((lot) => !safeForTree(lot, q.x, q.z, 0.783))) break;
      if (clears(road, models, q)) {
        if (angle || scale !== 1) changed++;
        result.push(rec);
        found = true;
        break;
      }
    }
  }
}
const bytes = gzipSync(Buffer.concat(result), { level: 9 });
writeFileSync(new URL('planting.bin', media), bytes);
console.log(
  result.length,
  'trees,',
  changed,
  'adjusted for clearance,',
  plan.length - result.length,
  'removed,',
  bytes.length,
  'bytes',
);
