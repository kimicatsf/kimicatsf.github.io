// Absolute positions and yaw angles, followed by occupation and entry.
// Positive Z in a garage points back toward an incoming car.
import { soles } from './occlusion.mjs';

import { randomStream } from '../../../coast/core/math.mjs';
import { streetSite } from './street.mjs';
export const teams = [3, 2, 1, 0, 4, 6, 5];
export const facePlace = (road) => streetSite(road, 876, 28.6, 22.514, true, -0.0157);
export const bayPlace = (road, i) => facePlace(road).pivot(0, 0, (i - 3) * 14);
const engineer = 1,
  radio = 2,
  mechanics = 3,
  press = 4,
  marshal = 5,
  balcony = 6;
const angle = Math.PI * 0.5;
const storeNum = (x) => Math.round(x * 10000) / 10000;
function register(block, p, role, driver = -1) {
  const [x, y, z] = p.o;
  block.push([x, y, z, Math.atan2(p.F[2], p.F[0]), role, driver].map(storeNum));
}
function garage(road, i, rng, shade) {
  const group = [],
    bay = bayPlace(road, i);
  const add = (x, z, turn, job, base = 0.0015 - 0.001 * Math.max(0, x)) => {
    const f = bay.pivot(x, base, z, turn);
    register(group, f, job, teams[i]);
    if (shade) soles(f.inBatch(shade));
  };
  const vary = () => rng() - 0.5;
  const side = (i % 2) * 2 - 1;
  add(1.832 + vary(), 1.735, -angle + vary() * 0.236, mechanics);
  add(4.206 + vary(), -1.711, angle + vary() * 0.437, mechanics);
  add(-0.342 + vary(), side * 1.795, -0.911 * side + vary() * 0.36, engineer);
  add(-2.711 + vary(), -side * 1.263, -0.497 + vary() * 0.466, radio);
  add(-4.573 + vary(), side * 2.273, -0.081 + vary() * 0.726, mechanics);
  if (i !== 3) add(-4.547 + vary(), -side * 3.006, -0.59 + vary() * 0.374, engineer);
  add(-5.071 + vary() * 0.37, -1.023 + vary(), -0.415 + vary() * 0.221, radio);
  if (i !== 4) {
    add(
      -2.71 + vary() * 0.213,
      3.923 + vary() * 0.1,
      -0.42 + vary() * 0.111,
      i === 3 ? press : balcony,
      5.556,
    );
    add(-2.66 + vary() * 0.126, 2.793 + vary() * 0.19, 0.417 + vary() * 0.565, balcony, 5.556);
  }
  for (let j = 0; j < 6; j++) {
    if (rng() < 0.229) continue;
    add(
      -2.621 + vary() * 0.416,
      -4.927 + j * 1.255 + vary() * 0.286,
      -0.128 + vary() * 0.92,
      rng() < 0.252 ? radio : balcony,
      5.556,
    );
  }
  return group;
}
export function teamsAtWork(town, shade = null) {
  const { road } = town,
    areas = [],
    rng = randomStream(77878777);
  for (let i = 0; i < teams.length; i++) areas.push(garage(road, i, rng, shade));
  return areas;
}
export function trackside(town, s, d, occupation = marshal, yaw = 0) {
  const { road, land } = town;
  const q = road.at(s, d);
  const block = [];
  const pos = streetSite(road, s, d, land.at(q.px, q.pz) - 0.031, true);
  register(block, pos.pivot(0, 0, 0, yaw), occupation);
  return block;
}
