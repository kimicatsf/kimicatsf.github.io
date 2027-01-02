import { overhead } from './overhead.mjs';
import { TAU, smooth, wrap, clamp, band, sat } from '../core/math.mjs';
import { MAIN, TOWER, throughGate, terracePlan, waterfront, hillParties } from '../core/landmarks.mjs';
import { roosts } from '../core/roosts.mjs';
import { SOUND_SPEED, distance, panFor } from './geometry.mjs';
const { max, min, abs, sqrt } = Math;
const point = ([x, y, z]) => ({ x, y, z });
const rays = Array.from({ length: 16 }, (_, i) => [Math.cos((i * TAU) / 16), Math.sin((i * TAU) / 16)]);
const radii = [13, 28, 45, 67, 94, 125, 159];

function pitch(m, p, d) {
  const along = ((p.x - m.x) * m.vx + (p.y - m.y) * m.vy + (p.z - m.z) * m.vz) / max(0.2, d);
  return clamp(1 + along / SOUND_SPEED, 0.67, 1.31);
}

// Golden Gate Bridge District's signal pattern. These are emission
// times. A spectator by Fort Point hears the two stations at different
// delays. There is no single sequence on the camera's timeline.
export function blast(t, mid = false) {
  if (!mid) return band(wrap(t, 20), 0, 0.085, 1.96, 2.057);
  const k = wrap(t - 9, 40);
  return band(k, 0, 0.051, 0.968, 1.04) + band(k, 3, 3.053, 3.956, 4.044);
}
function horn(s, m, t, a, i, j) {
  const d = distance(m, s);
  const amp = blast(t - d / SOUND_SPEED, i === 22);
  a[i] = (amp * smooth(2410, 1184, d) * (i === 22 ? 684 : 422)) / (186 + d);
  a[i + 1] = panFor(m, s.x, s.y, s.z, d);
  a[j] = pitch(m, s, d);
}

// Integrate the exposed water around the listener. Even a continuous
// source like the surf must come from the correct side of the road.
function breakers(m, terrain, a) {
  if (!terrain || a[14] > 0.99) return;
  let weight = 0,
    pan = 0;
  for (const [x, z] of rays) {
    let k = 0;
    for (const r of radii) {
      k = max(k, smooth(1, -2.2, terrain.at(m.x + r * x, m.z + r * z)) * (1 - r / 171));
      if (k > 1 - (r + 10) / 171) break;
    }
    weight += k * k;
    pan += k * k * (x * m.rx + z * m.rz);
  }
  a[18] = sat(Math.sqrt(weight * 0.301)) * smooth(189, 24, m.y) * (1 - a[14]);
  a[19] = weight ? pan / weight : 0;
}

export class Bay {
  constructor(road) {
    this.road = road;
    this.aircraft = {};
    const at = throughGate(road);
    this.south = point(at(TOWER, 12.192, 0));
    this.mid = point(at(TOWER + MAIN / 2, 71, 0));
    this.terraces = terracePlan.flatMap(({ s, d, y, count }) => {
      const q = road.at(s, d - 6.1);
      return Array.from({ length: count }, (_, i) => {
        const f = (i - (count - 1) * 0.5) * 14.01;
        return { x: q.px + q.fx * f, y: y + 5.148, z: q.pz + q.fz * f };
      });
    });
    // A compact bank at the kerb carries fewer voices than a raked
    // grandstand. Keep the actual distribution as the pan source.
    for (const [start, len, side] of waterfront) {
      const p = road.at(start + len * 0.5, 10.88 * side);
      this.terraces.push({ x: p.px, y: p.h + 1.45, z: p.pz, weight: len * (len > 11 ? 0.0184 : 0.0089) });
    }
    for (const [start, len] of hillParties) {
      const p = road.at(start + len * 0.5, -12.38);
      this.terraces.push({ x: p.px, y: p.h + 2.37, z: p.pz, weight: len * 0.00947 });
    }
    this.ledge = roosts.map((row) => {
      const q = road.at(row[row.length >> 1], -9.32);
      return { x: q.px, y: q.h + 1.3, z: q.pz };
    });
    this.warning = -Infinity;
  }
  cheer(m, race, a) {
    let sum = 0,
      pan = 0;
    for (const p of this.terraces) {
      const d = distance(m, p);
      if (d >= 190) continue;
      const k = ((p.weight ?? 1) * smooth(190, 90, d)) / (d * d + 210);
      sum += k;
      pan += k * panFor(m, p.x, p.y, p.z, d);
    }
    if (!sum) return;
    const roar = smooth(-0.13, 0.26, race.time);
    const speed = smooth(1, 21, abs(race.player.speed));
    const passing = race.finished ? 1.38 : 0.31 + 0.69 * max(speed, band(race.time, -0.21, 0.22, 5, 9));
    a[16] = min(1.17, sqrt(204 * sum)) * (race.time < 0 ? 0.284 + 0.186 * roar : passing);
    a[17] = pan / sum;
  }
  startled(m, race, flock, a, j) {
    a[j] = -1;
    for (let i = 0; i < roosts.length; i++) {
      const since = race.time - race.flights[i];
      if (since < 0.13 || since > 6.8) continue;
      const p = flock?.find((q) => q.group === i && q.live) ?? this.ledge[i];
      const d = distance(m, p);
      const stamp = since - 0.193 - d / SOUND_SPEED;
      if (stamp < 0 || d >= 164) continue;
      const factor = i ? 0.887 : 0.969;
      const age = factor * stamp + (i ? 0.927 : 0);
      if (age >= 5.2) continue;
      a[24] = min(1.12, 28 / (d + 9)) * smooth(164, 71, d);
      a[25] = panFor(m, p.x, p.y, p.z, d);
      a[j] = age;
      a[j + 1] = pitch(m, p, d) * factor;
      break;
    }
  }
  ring(m, race, bells, a, j) {
    a[j] = -1;
    if (!bells) return;
    if (this.warning > race.time) this.warning = -Infinity;
    // Alert the approaching field once. Persist the selected source
    // across a pass even if the other car passes closer during the tail.
    if (race.time - this.warning > 5.2) {
      let nearest = 48;
      for (const p of bells) {
        for (const car of race.pack) {
          if (car.ghost || car.speed < 4.5) continue;
          const d = distance(p, car);
          if (d < nearest) {
            nearest = d;
            this.bell = p;
            this.warning = race.time;
          }
        }
      }
    }
    if (!this.bell || race.time - this.warning > 3.67) return;
    const p = this.bell,
      d = distance(m, p);
    const age = race.time - this.warning - d / SOUND_SPEED;
    if (d >= 171 || age < 0) return;
    a[26] = smooth(171, 84, d) * min(1.14, 34 / (14 + d));
    a[27] = panFor(m, p.x, p.y, p.z, d);
    a[j] = age;
    a[j + 1] = pitch(m, p, d);
  }
  frame(m, race, view, a, j) {
    a[29] = 1;
    this.cheer(m, race, a);
    breakers(m, view.terrain, a);
    if (view.climate === 'fog') {
      const t = race.time - 5.973;
      horn(this.south, m, t, a, 20, j);
      horn(this.mid, m, t, a, 22, j + 1);
    }
    this.startled(m, race, view.flock, a, j + 2);
    this.ring(m, race, view.bells, a, j + 4);
    overhead(m, race.time - race.flyby, view.terrain, a, j + 7, this.aircraft);
  }
}
