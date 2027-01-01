// Shared sources for construction, exterior lights and positional audio.
export const CROSSING = 1262,
  BEARING = (-69.8 * Math.PI) / 180;
export const ANCHOR = 66.8,
  TOWER = ANCHOR + 343,
  MAIN = 1280,
  FAR = TOWER + MAIN,
  END = FAR + 343;

// The reference line passes through the centre of each tower saddle.
export function throughGate(road) {
  const a = road.frame(CROSSING);
  const u = Math.cos(BEARING),
    v = Math.sin(BEARING);
  return (t, y, z) => [a.x + t * u - z * v, y, a.z + t * v + z * u];
}

export const terracePlan = [
  { s: 792.05, d: -15.98, y: 23.531, count: 3, name: 'Cypress' },
  { s: 858.15, d: -14.21, y: 21.887, count: 5, name: 'Marina' },
];
