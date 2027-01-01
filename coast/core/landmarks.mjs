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

// One emitter for each occupied stretch of the street. Station marks
// the group's first possible place, with a length and a side. Longer
// banks support friends standing together or a second rank at the rail.
export const waterfront = [
  [1987, 10, -1],
  [2002, 14, -1],
  [2009, 8, 1],
  [2026, 10, -1],
  [2029, 21, 1],
  [2041, 6, -1],
  [2059, 9, -1],
  [2062, 15, 1],
  [2080, 6, -1],
  [2081, 12, 1],
  [2099, 11, -1],
  [2102, 9, 1],
  [2117, 16, 1],
  [2125, 6, -1],
  [2143, 9, 1],
  [2159, 9, -1],
  [2160, 19, 1],
  [2172, 10, -1],
  [2183, 18, 1],
  [2186, 18, -1],
  [2217, 6, 1],
  [2227, 13, -1],
  [2249, 5, -1],
  [2256, 7, 1],
  [2263, 11, -1],
  [2271, 14, 1],
  [2280, 5, -1],
  [2288, 8, -1],
  [2291, 6, 1],
  [2308, 11, 1],
  [2311, 13, -1],
  [2329, 12, 1],
  [2332, 16, -1],
  [2351, 7, -1],
  [2354, 15, 1],
  [2362, 15, -1],
];

// Street parties on the raised pavement and on the far side of
// both California cars. The long clear sections frame the park.
export const hillParties = [
  [8.35, 12],
  [25.29, 4],
  [38.67, 11],
  [51.78, 10],
  [70.13, 7],
  [80.8, 6],
  [90.4, 5],
  [101.3, 13],
  [116.427, 13],
  [138.73, 11],
  [153.65, 11],
  [173, 6],
  [191.88, 16],
  [211.36, 3],
  [222.91, 7],
  [243.8, 9],
  [259.45, 5],
  [269.61, 3],
  [285.16, 3],
  [294.557, 10],
  [311.526, 14],
  [329.834, 4],
  [343.804, 6],
];
