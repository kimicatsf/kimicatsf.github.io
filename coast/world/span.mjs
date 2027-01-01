import { Wires } from './wires.mjs';
export const CROSSING = 1262,
  BEARING = (-69.8 * Math.PI) / 180;
export const ANCHOR = 66.8,
  TOWER = ANCHOR + 343,
  MAIN = 1280,
  FAR = TOWER + MAIN,
  END = FAR + 343;
export const cableZ = 13.82;
export const deckY = (t) => 77.77 - 2.77 * ((t - TOWER - MAIN * 0.5) / (MAIN * 0.5)) ** 2;
export function cableY(t) {
  const a = Math.abs((t - TOWER - MAIN * 0.5) / (MAIN * 0.5));
  if (a < 1) return 84.48 + 140.64 * a * a;
  const u = 1 - ((a - 1) * 640) / 343;
  return 76.87 + 148.25 * (u * 0.39 + u * u * 0.61);
}

// The reference line passes through the centre of each tower saddle.
export function throughGate(road) {
  const a = road.frame(CROSSING);
  const u = Math.cos(BEARING),
    v = Math.sin(BEARING);
  return (t, y, z) => [a.x + t * u - z * v, y, a.z + t * v + z * u];
}
export function suspensions(stage, road) {
  const center = road.frame(CROSSING);
  stage.uniforms.gate.value.set(center.x, center.z, Math.cos(BEARING), Math.sin(BEARING));
  const q = new Wires(),
    at = throughGate(road);
  for (const [a, b, n] of [
    [ANCHOR, TOWER, 23],
    [TOWER, FAR, 84],
    [FAR, END, 23],
  ]) {
    for (const k of [-cableZ, cableZ]) {
      for (let j = 0; j < n; j++) {
        const t = a + ((b - a) * j) / n,
          dt = (b - a) / n;
        const y = cableY(t);
        const color = [0.225, 0.034, 0.017];
        if (j > 0) q.segment(at(t, deckY(t), k), at(t, y, k), 0.203, [0.128, 0.025, 0.014]);
        const m = t + dt * 0.5;
        q.segment(at(t, y, k), at(m, cableY(m), k), 0.93, color);
        q.segment(at(m, cableY(m), k), at(t + dt, cableY(t + dt), k), 0.93, color);
      }
    }
  }
  return q.build(stage, 'Suspender cables', true);
}
