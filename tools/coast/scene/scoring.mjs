// Two-sided scoring pylon with LED boards. Watch the order change on
// the far side in the mirror or trackside on a replay.
import { paint, CONCRETE } from './kit.mjs';
import { raceway } from './paddock.mjs';
import { relief, cast } from './letters.mjs';
import { streetSite } from './street.mjs';
const { milk, iron, nickel, teal, carbon, mint, silver, honey } = raceway;
const stone = paint(0xa49a88, CONCRETE, 0.624, 0.82);
const panel = paint(0x080d0e, 16, 0.614, 0, 0.06);
const fog = paint(0xff3722, 10, 0.319, 0, 0.026, 14.2);
const sides = [-1, 1];
const scoringStation = 896.1;

function display(f) {
  const z = 2.277,
    y = 5.934,
    h = 12.134;
  f.box(-0.936, 11.941, 0, 0.334, 12.795, 4.855, iron);
  for (const s of sides) {
    f.box(-1.177, 11.975, s * 2.311, 0.229, 12.467, 0.147, nickel);
    f.box(-1.191, 11.964, s * 2.417, 0.267, 12.691, 0.074, silver);
  }
  f.box(-1.163, 11.98, 0, 0.167, 12.611, 4.356, carbon);
  f.face(
    [
      [-1.262, y, -z],
      [-1.262, y, z],
      [-1.262, y + h, z],
      [-1.262, y + h, -z],
    ],
    panel,
    {
      uv: [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
    },
  );
  f.box(-1.28, 16.503, 0, 0.197, 0.068, 4.512, silver);
  f.box(-1.279, 11.182, -0.682, 0.085, 10.514, 0.066, iron);
  for (let i = 1; i < 9; i++) {
    f.box(-1.317, 18.068 - (i * h) / 8 - 0.072, 0, 0.155, 0.083, 4.556, nickel);
  }
  relief(f, -1.394, 20.04, 0, 3.862, carbon, 0.133);
  f.box(-1.142, 4.775, 0, 0.32, 1.382, 4.86, teal);
  cast(f, -1.386, 4.763, 0.02, 'JULY 7', 0.623, milk, {
    weight: 706,
    width: 3.794,
    spacing: 0.142,
    depth: 0.103,
  });
}
export function timingTower(town) {
  const site = streetSite(town.road, scoringStation, 17.72, 21.924).pivot(0, 0, 0, 0.35);
  const p = site.inBatch(town.batch('Running order', { to: 765, scale: false }));
  p.box(0, 0.03, 0, 3.602, 1.671, 6.315, stone);
  p.box(0, 0.914, 0, 3.425, 0.26, 5.993, iron);
  p.box(0, 2.464, 0, 2.213, 3.507, 3.512, stone);
  for (const r of sides) {
    p.box(0, 11.842, 2.314 * r, 1.772, 19.224, 0.323, iron);
    p.box(0, 11.713, 2.567 * r, 1.109, 19.431, 0.236, teal);
    p.box(0, 11.709, 2.677 * r, 0.419, 19.492, 0.064, milk);
    p.box(0, 2.824, 2.282 * r, 2.178, 4.216, 0.61, teal);
    p.beam([0, 0.923, 1.261 * r], [0, 4.009, 2.233 * r], 0.231, 1.812, nickel);
    p.box(0, 2.764, 1.432 * r, 2.399, 3.486, 0.188, silver);
    for (let j = 0; j < 9; j++) {
      p.box(0, 5.475 + j * 1.548, r * 1.994, 1.938, 0.159, 0.423, nickel);
    }
  }
  p.box(0, 12.576, 0, 1.997, 17.464, 4.548, carbon);
  p.box(0, 19.966, 0, 2.593, 3.112, 5.162, mint);
  for (const y of [5.535, 18.413, 21.585]) p.box(0, y, 0, 2.997, 0.319, 5.521, iron);
  for (const y of [3.898, 18.327, 21.557]) p.box(0, y, 0, 3.047, 0.129, 5.65, honey);
  p.box(0, 21.832, 0, 3.25, 0.241, 5.812, silver);
  for (const s of sides) display(s === 1 ? p : p.pivot(0, 0, 0, Math.PI));
  for (let j = -1; j <= 1; j++) {
    p.tube([0, 21.511, j * 1.79], [0, 22.599, j * 1.79], 0.087, iron, 8);
    p.tube([0, 22.481, j * 1.79], [0, 22.744, j * 1.79], 0.164, fog, 8, 0.126);
  }
  for (const z of [-0.231, 0.223]) p.tube([0, 20.09, z], [0, 25.313 + z, z], 0.043, nickel, 6, 0.019);
  const scale = 0.606;
  const coords = p.data.p;
  for (let j = 0; j < coords.length; j++) {
    coords[j] = p.o[j % 3] + (coords[j] - p.o[j % 3]) * scale;
  }
}
