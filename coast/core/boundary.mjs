// Every barrier is stationed on the same two offset curves as the
// contact solver. Section ends are shared. There is no open end at the
// change of surface, the back of the hairpin or the lap seam.
export const edgeStyle = {
  city: { wall: 0.96, stone: true },
  town: { wall: 1.02, fence: 2.16 },
  pit: { wall: 1.05, fence: 2.53 },
  bay: { wall: 0.79, stone: true },
  race: { rails: 3 },
  crowd: { rails: 3, fence: 2.14 },
  coast: { rails: 1, wood: true },
  pass: { rails: 2 },
  pad: { wall: 1.064, blocks: true, fence: 2.02 },
  tyre: { wall: 1.064, blocks: true },
  gravel: { rails: 1, wood: true, dark: true },
  ranch: { timber: true },
  stone: { wall: 0.734, stone: true, dark: true },
  tunnel: { wall: 0.93, underground: true },
};

const outer = [
  [0, 'city'],
  [37, 'town'],
  [176, 'city'],
  [223, 'town'],
  [314, 'city'],
  [381, 'coast'],
  [554, 'pass'],
  [616, 'crowd'],
  [696, 'race'],
  [752, 'pit'],
  [902, 'race'],
  [993, 'coast'],
  [1157, 'bay'],
  [1308, 'pass'],
  [1360, 'race'],
  [1404, 'pad'],
  [1492, 'tyre'],
  [1525, 'pass'],
  [1604, 'coast'],
  [1732, 'stone'],
  [1817, 'coast'],
  [1918, 'pass'],
  [1983, 'town'],
  [2050, 'bay'],
  [2156, 'pit'],
  [2208, 'bay'],
  [2329, 'town'],
  [2425, 'tunnel'],
  [2615, 'pass'],
  [2654, 'coast'],
  [2776, 'pass'],
  [2845, 'coast'],
  [2963, 'stone'],
  [3014, 'coast'],
  [3123, 'race'],
  [3188, 'tyre'],
  [3218, 'gravel'],
  [3297, 'ranch'],
  [3412, 'gravel'],
  [3513, 'stone'],
  [3579, 'gravel'],
  [3676, 'ranch'],
  [3758, 'gravel'],
  [3903, 'ranch'],
  [3995, 'gravel'],
  [4103, 'ranch'],
  [4160, 'stone'],
  [4255, 'city'],
];
const inner = [
  [0, 'city'],
  [24, 'town'],
  [123, 'city'],
  [197, 'town'],
  [276, 'city'],
  [368, 'town'],
  [474, 'pass'],
  [572, 'race'],
  [656, 'tyre'],
  [708, 'crowd'],
  [779, 'pit'],
  [989, 'town'],
  [1045, 'pass'],
  [1186, 'city'],
  [1302, 'race'],
  [1402, 'tyre'],
  [1479, 'race'],
  [1590, 'pass'],
  [1716, 'stone'],
  [1858, 'pass'],
  [1968, 'town'],
  [2205, 'city'],
  [2253, 'town'],
  [2383, 'race'],
  [2425, 'tunnel'],
  [2615, 'race'],
  [2683, 'stone'],
  [2822, 'pass'],
  [2922, 'coast'],
  [3093, 'pass'],
  [3223, 'ranch'],
  [3316, 'gravel'],
  [3465, 'stone'],
  [3548, 'ranch'],
  [3637, 'gravel'],
  [3776, 'stone'],
  [3926, 'gravel'],
  [4041, 'ranch'],
  [4135, 'stone'],
  [4251, 'city'],
];
export const sections = (sign) => (sign < 0 ? outer : inner);
export function boundary(s, side) {
  const choices = sections(side);
  for (let i = choices.length - 1; i >= 0; i--) if (s >= choices[i][0]) return edgeStyle[choices[i][1]];
  return edgeStyle.city;
}

// Effective coefficients for the fictional bumper/barrier combinations.
// Each tuple gives slow and fast restitution, sliding friction and the
// time allowed for adjacent support points to engage through compliance.
const concrete = { low: 0.22, high: 0.051, drag: 0.352, interval: 0.023 };
const energyAbsorber = { low: 0.17, high: 0.043, drag: 0.521, interval: 0.037 };
const steel = { low: 0.247, high: 0.081, drag: 0.261, interval: 0.026 };
const timber = { low: 0.213, high: 0.068, drag: 0.392, interval: 0.024 };

export function response(style) {
  return style.blocks ? energyAbsorber : style.timber ? timber : style.rails ? steel : concrete;
}
