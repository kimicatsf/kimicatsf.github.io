import { Wires } from './wires.mjs';

// Two consecutive suspension systems tied into one centre anchorage.
// Shared survey for the steelwork, the saddle positions and each rope.
export const BAY_ANGLE = -0.278,
  BAY_X = 1534,
  BAY_Z = 2076,
  SIDE_SPAN = 354,
  LONG_SPAN = 704;
export const SECTION = 2 * SIDE_SPAN + LONG_SPAN;
export const HALF_DECK = 15.76;
const ca = Math.cos(BAY_ANGLE),
  sa = Math.sin(BAY_ANGLE);
export const west = (x, y, z) => [BAY_X + x * ca - z * sa, y, BAY_Z + x * sa + z * ca];
const run = (x) => Math.abs(x - SECTION);
export function profile(x) {
  const t = Math.abs(run(x) - SECTION * 0.5) / (SECTION * 0.5);
  return 70.4 - 3.75 * t * t - 13.5 * (run(x) / SECTION) ** 4;
}
export function mainCable(x) {
  const t = Math.abs(run(x) - SECTION * 0.5) / (LONG_SPAN * 0.5);
  if (t <= 1) return 74.3 + 79.9 * t * t;
  const span = run(x) > SECTION * 0.5;
  const end = span ? 56.3 : 74.23;
  const u = 1 - ((t - 1) * LONG_SPAN * 0.5) / SIDE_SPAN;
  return end + (154.2 - end) * (0.37 * u + 0.63 * u * u);
}

export function westCables(stage) {
  const q = new Wires();
  for (const z of [-HALF_DECK, HALF_DECK]) {
    for (let sector = 0; sector < 2; sector++) {
      const from = sector * SECTION;
      for (const [a, b, n] of [
        [0, SIDE_SPAN, 25],
        [SIDE_SPAN, SIDE_SPAN + LONG_SPAN, 50],
        [SECTION - SIDE_SPAN, SECTION, 25],
      ]) {
        for (let j = 0; j < n; j++) {
          const x = from + a + ((b - a) * j) / n;
          const next = from + a + ((b - a) * (j + 1)) / n;
          const y = mainCable(x);
          const w = west(x, y, z);
          q.segment(w, west(next, mainCable(next), z), 1.24, [0.131, 0.121, 0.112]);
          if (j && y > profile(x) + 1.7) q.segment(w, west(x, profile(x), z), 0.245, [0.159, 0.142, 0.147]);
        }
      }
    }
  }
  return q.build(stage, 'West Bay suspension system', true);
}
