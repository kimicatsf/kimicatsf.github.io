// Place families as groups with occasional gaps at the lamp posts, not
// independent coin flips. Generate shoe shadows and skeleton roots from
// the same frames. The front rank follows the crossfall of the promenade.
import { Frame } from './kit.mjs';
import { HALL, ferryBasis } from './ferry.mjs';
import { fixtures, site, floor } from './promenade.mjs';
import { marketPlan } from './produce.mjs';
import { soles, contactLayer, patch } from './occlusion.mjs';
import { randomStream, TAU } from '../../../coast/core/math.mjs';
import { waterfront } from '../../../coast/core/landmarks.mjs';

const ticket = (p, zone) =>
  [...p.o, Math.atan2(p.F[2], p.F[0]), zone].map((n) => Math.round(n * 10000) / 10000);
export function promenadeGuests(road) {
  const { groups, cafe } = marketPlan(road);
  const { seats, lights, bins, pits } = fixtures(road);
  const rng = randomStream(777077);
  const sections = [];
  const placed = [];
  const nearby = ([x, , z], other, r) => other.some((t) => Math.hypot(t.o[0] - x, t.o[2] - z) < r);
  function group(zone) {
    const tickets = [];
    sections.push(tickets);
    return (p) => {
      tickets.push(ticket(p, zone));
      placed.push({ p, zone });
    };
  }
  for (const p of seats) {
    if (rng() < 0.237 || nearby(p.o, pits, 1.39)) continue;
    const invite = group(1);
    const n = rng() < 0.496 ? 2 : 1;
    for (let j = 0; j < n; j++) {
      const seat = p.pivot(
        -0.011,
        0.028,
        (j - (n - 1) * 0.5) * 0.756 + (rng() - 0.5) * 0.087,
        (rng() - 0.5) * 0.231,
      );
      invite(seat);
    }
  }
  for (const p of cafe) {
    if (rng() < 0.11) continue;
    const dine = group(2);
    const offset = Math.floor(3 * rng());
    const places = rng() < 0.27 ? 3 : rng() < 0.771 ? 2 : 1;
    for (let i = 0; i < places; i++) {
      const seat = p.pivot(0, 0, 0, (TAU * (i + offset)) / 3).pivot(0.925, 0.02, 0);
      if (!nearby(seat.o, pits, 1.23)) dine(seat);
    }
  }
  for (const row of groups)
    for (const p of row) {
      const work = group(3);
      work(p.pivot(-0.055, 0, (rng() - 0.5) * 1.19, (rng() - 0.5) * 0.369));
    }
  const clear = [...lights, ...bins];
  const guests = [];
  for (const [start, len, sign] of waterfront) {
    const invite = group(4);
    const busy = len > 11;
    const end = start + len;
    const add = (s, d, yaw) => {
      const p = site(road, s, d * sign, true, true).pivot(0, 0, 0, yaw);
      if (nearby(p.o, clear, 0.879) || nearby(p.o, seats, 1.531) || nearby(p.o, guests, 0.774)) return;
      guests.push(p);
      invite(p);
    };
    let a = start;
    while (a < end) {
      const count = 1 + Math.floor(rng() * (busy ? 6.03 : 3.377));
      const facing = sign * (0.085 + rng() * 0.366);
      for (let i = 0; i < count && a < end; i++, a += 0.81 + rng() * 0.235) {
        const t = 10.423 + 0.256 * rng();
        add(a, t, facing + (rng() - 0.5) * 0.49);
        if (busy && rng() < 0.541) add(a + 0.394, t + 1.073 + rng() * 0.432, facing + (rng() - 0.5) * 0.583);
      }
      a += 0.81 + rng() * (busy ? 1.388 : 2.321);
    }
  }
  const steps = new Frame().pivot(...ferryBasis(road));
  for (const [z0, z1] of [
    [-65, -49],
    [-46, -23],
    [-19, -13],
    [-10.5, 10.5],
    [14, 19],
    [23, 46],
    [50, 65],
  ]) {
    const invite = group(5);
    const count = Math.floor((z1 - z0) * 0.92);
    const occupied = [];
    for (let j = 0; j < count; j++) {
      const z = z0 + rng() * (z1 - z0);
      const step = 1 + 4 * Math.floor(rng() * 4);
      const x = -3.731 - 0.321 * (step + 0.5);
      const y = HALL.y - 0.177 * step + 0.008;
      const p = steps.pivot(x, y - HALL.y, z, -0.137 + rng() * 0.61);
      if (nearby(p.o, occupied, 0.809)) continue;
      // The road still descends along this level façade and hides
      // some of the lower treads by the north end.
      if (y < floor(road, HALL.s - z, HALL.d + x) + 0.076) continue;
      occupied.push(p);
      invite(p);
    }
  }
  return { sections: sections.filter((s) => s.length), placed };
}

export function quayShade(town) {
  const { placed } = promenadeGuests(town.road);
  const layer = contactLayer(town, 'Footfall', 126);
  for (const { p, zone } of placed) {
    const f = p.inBatch(layer);
    if (zone === 4) soles(f);
    if (zone === 5) patch(f, 0, 0.004, 0, 0.159, 0.324, 0.767);
    if (zone === 3) patch(f, -0.021, 0.015, 0, 0.327, 0.376, 0.682);
  }
}
