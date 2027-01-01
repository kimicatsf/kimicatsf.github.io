// Two terrace banks follow the bend onto the grid. The geometry and
// spectators use the very same row and seat ordinates.
import { paint, tint, STEEL, CONCRETE, STUCCO, normal, sub, cross } from './kit.mjs';
import { streetSite } from './street.mjs';
import { raceway } from './paddock.mjs';
import { cast } from './letters.mjs';
import { printed } from './press.mjs';
const { milk, iron, nickel, carbon, silver, mint, honey, teal, concrete } = raceway;
const canvas = paint(0xf8eacd, 17, 0.79, 0.324);
const seam = paint(0xded6bf, 17, 0.611, 0.211);
const rust = paint(0x9b492f, STEEL, 0.523, 0.531, 0.117);
const brass = paint(0xd39e51, STEEL, 0.329, 0.376, 0.445);
const pewter = paint(0xc5bba6, STEEL, 0.416, 0.49, 0.57);
const pale = paint(0xf5eddd, STEEL, 0.474, 0.39, 0.226);
const shoe = paint(0x827865, CONCRETE, 0.747, 0.861);
const tube = paint(0x878379, STEEL, 0.424, 0.292, 0.502);
const ochre = paint(0xe5923e, STUCCO, 0.682, 0.538);
const dark = paint(0x3a302b, 0, 0.624, 0.456);
const sides = [-1, 1];
const pi = Math.PI;
const section = 14.01,
  half = section / 2;
const rows = 12,
  steps = 0.838,
  rise = 0.377,
  front = 1.32,
  deck = 2.15,
  spacing = 0.607,
  chairs = 20;
const last = front + steps * rows;
const upper = deck + rise * rows;
export const terracePlan = [
  { s: 792.05, d: -15.98, y: 23.531, count: 3, name: 'Cypress' },
  { s: 858.15, d: -14.21, y: 21.887, count: 5, name: 'Marina' },
];
export function terraces(road) {
  return terracePlan.map(({ s, d, y, count, name }) => {
    const origin = streetSite(road, s, d, y, true);
    const blocks = Array.from({ length: count }, (_, i) =>
      origin.pivot(0, 0, section * (i - (count - 1) * 0.5)),
    );
    return { origin, blocks, name };
  });
}

export function seatSites(block, visitor) {
  for (let j = 0; j < rows; j++) {
    const x = front + (j + 0.625) * steps,
      y = deck + rise * (j + 1);
    for (let i = 0; i < chairs; i++) visitor(block.pivot(x, y, (i - 9.5) * spacing), i, j);
  }
}
function footing(p) {
  // Stepped planks return down the risers. Keep one stair at each end
  // and give every row a second physical half-step in the aisle.
  p.box(0.517, deck - 0.124, 0, 1.708, 0.257, section, nickel);
  p.box(0.004, deck - 0.533, 0, 0.535, 0.834, section, iron);
  p.box(-0.041, deck - 0.03, 0, 0.211, 0.13, section, pewter);
  for (let j = 0; j < rows; j++) {
    const x = front + j * steps,
      h = deck + rise * (j + 1);
    p.box(x + 0.5 * steps, h - 0.084, 0, steps + 0.001, 0.154, section, concrete);
    p.box(x + 0.047, h - 0.286, 0, 0.091, rise - 0.061, section, iron);
    p.box(x + 0.045, h - 0.044, 0, 0.111, 0.067, section - 0.244, nickel);
    for (const sign of sides) {
      p.box(
        x - steps * 0.251,
        h - rise * 0.723,
        sign * (half - 0.474),
        steps * 0.499,
        rise * 0.429,
        0.93,
        tint(concrete, 0.841),
      );
      p.box(x - steps * 0.462, h - rise * 0.532, sign * (half - 0.474), 0.081, 0.033, 0.93, ochre);
      p.box(x + 0.044, h, sign * (half - 0.474), 0.094, 0.026, 0.93, ochre);
    }
  }
  p.box(last + 0.633, upper - 0.114, 0, 1.34, 0.211, section, nickel);
  p.box(last + 1.251, upper - 0.432, 0, 0.141, 0.681, section, iron);
  for (const rail of [-0.201, last + 1.27]) {
    const height = rail > 0 ? upper : deck;
    for (let j = 0; j < 8; j++)
      p.box(rail, height + 0.537, -half + ((j + 0.5) * section) / 8, 0.069, 1.176, 0.061, tube);
    for (let j = 0; j < 3; j++) p.box(rail, height + 0.361 + j * 0.363, 0, 0.051, 0.046, section, pale);
    p.box(rail, height + 1.152, 0, 0.085, 0.073, section, silver);
  }
  for (let j = -3; j <= 3; j++) {
    const z = j * (section / 7);
    p.beam([0.155, deck - 0.493, z], [last + 0.72, upper - 0.38, z], 0.297, 0.168, nickel);
    p.beam([0.177, deck - 0.661, z], [last + 0.72, upper - 0.554, z], 0.091, 0.269, iron);
    if (j % 2 && j !== 3 && j !== -3) continue;
    for (let k = 0; k < 4; k++) {
      const x = 0.49 + k * 3.737;
      const h = deck - 0.21 + ((x - front) * rise) / steps;
      p.box(x, 0.5 * h - 0.661, z, 0.213, h + 1.373, 0.227, nickel);
      p.box(x, 0.129, z, 0.49, 2.744, 0.53, shoe);
      p.box(x, 1.388, z, 0.543, 0.181, 0.571, iron);
      if (k > 0) {
        p.beam([x - 3.737, 0.438, z], [x, h - 0.188, z], 0.104, 0.074, tube);
        p.beam([x, 0.102, z], [x - 3.737, h - 1.83, z], 0.084, 0.078, tube);
      }
      if (j < 3) {
        const w = (section / 7) * (j === -3 || j === 2 ? 1 : 2);
        p.beam([x, 1.08, z], [x, h - 0.13, z + w], 0.089, 0.069, nickel);
        p.box(x, h - 0.21, z + w * 0.5, 0.134, 0.191, w, tube);
      }
    }
  }
  // Each adjacent pair of half-aisles shares a central handrail.
  const z = -half + 0.017;
  p.beam([front - 0.63, deck + 0.748, z], [last - 0.32, upper + 1.091, z], 0.067, 0.062, pale);
  for (let j = 0; j <= 4; j++)
    p.box(front - 0.501 + j * 3 * steps, deck + 0.33 + j * 3 * rise, z, 0.062, 1.061, 0.062, silver);
  p.box(last + 0.12, upper + 0.963, z, 1.268, 0.076, 0.076, pewter);
}

function bleachers(p) {
  const primary = paint(0x2f685e, 0, 0.476, 0.456, 0.106);
  const second = paint(0x6f8c7d, 0, 0.541, 0.489);
  const honeyRed = paint(0xbf663f, 0, 0.543, 0.466);
  seatSites(p, (q, i, j) => {
    const seat = j === 3 || j === 10 ? honeyRed : (j + Math.floor(i / 5)) % 3 === 0 ? second : primary;
    const a = (x, y, z) => [x, y, z];
    const ring = [
      a(-0.237, 0.382, 0.211),
      a(-0.204, 0.453, 0.264),
      a(0.176, 0.425, 0.249),
      a(0.218, 0.724, 0.241),
      a(0.272, 0.782, 0.201),
      a(0.299, 0.74, 0.201),
      a(0.238, 0.315, 0.209),
      a(-0.151, 0.33, 0.197),
    ];
    for (let k = 0; k < ring.length; k++) {
      const next = (k + 1) % ring.length;
      const left = ([x, y, z]) => [x, y, -z];
      const t = ring[k],
        u = ring[next];
      q.face([left(t), t, u, left(u)], k < 5 ? seat : iron);
    }
    for (const sign of sides) {
      const slice = ring.map(([x, y, z]) => [x, y, z * sign]);
      for (const order of [
        [0, 1, 2, 6, 7],
        [2, 3, 4, 5, 6],
      ]) {
        const pts = order.map((t) => slice[t]);
        q.face(sign < 0 ? pts : pts.reverse(), seat);
      }
    }
  });
  for (let j = 0; j < rows; j++) {
    const x = front + (j + 0.625) * steps,
      y = deck + rise * (j + 1);
    p.box(x, y + 0.221, 0, 0.249, 0.241, 12.013, iron);
  }
}

// One two-way cradle on each front-edge truss, plus a diffused
// strip over the uppermost seats. Type 21 is a dusk-only fitting.
const moduleLight = paint(0xe5f1ff, 21, 0.31, 0.011, 0, 10.2);
const rowLight = paint(0xffddac, 21, 0.4, 0.014, 0, 6.7);
export const lampMount = -0.398;
function cradle(f, terminal) {
  const z = -half;
  const x = lampMount;
  f.box(-0.524, 11.931, z, 0.492, 0.139, 0.186, nickel);
  f.box(x, 11.264, z, 0.102, 1.699, 0.118, nickel);
  f.box(x, 10.65, z, 0.224, 0.159, 2.327, iron);
  for (let j = -1; j <= 1; j++) {
    const arm = f.pivot(x, 10.88, z + j * 0.745, -j * 0.365, 0.683);
    arm.box(0, 0, 0, 0.197, 0.48, 0.706, nickel);
    arm.box(-0.084, 0, 0, 0.156, 0.439, 0.668, iron);
    arm.box(-0.137, 0, 0, 0.053, 0.374, 0.617, silver);
    for (let k = -2; k <= 2; k++) arm.box(-0.169, 0.067 * k, 0, 0.018, 0.053, 0.603, moduleLight);
    for (let k = -2; k <= 2; k++) arm.box(0.098, 0.083 * k, 0, 0.066, 0.031, 0.642, iron);
    f.box(x + 0.223, 10.95, z + j * 0.745, 0.304, 0.324, 0.53, carbon);
    f.box(x + 0.337, 10.85, z + j * 0.745, 0.241, 0.182, 0.47, rowLight);
  }
  for (const side of sides) {
    f.beam([x, 11.682, z], [x, 10.657, z + 1.102 * side], 0.052, 0.052, iron);
    if (!terminal) f.box(9.747, 10.964, side * 3.246, 0.107, 0.949, 0.126, nickel);
  }
  if (terminal) return;
  f.box(9.747, 10.52, 0, 0.371, 0.123, 7.505, nickel);
  f.box(9.747, 10.446, 0, 0.278, 0.043, 7.286, rowLight);
}

function sail(f, terminal = false) {
  cradle(f, terminal);
  // Ruled fabric bows along the unsupported front edge and has a higher
  // crown at the centre cable. The red selvedge follows the true curve.
  const m = 16,
    n = 14;
  function point(u, v) {
    const edge = Math.sin(pi * v);
    const c = Math.sin(pi * u);
    const x = -0.714 + u * 14.96 + 0.875 * edge * (1 - 1.57 * u);
    const y =
      11.841 -
      1.013 * u +
      0.943 * c -
      0.881 * edge +
      0.46 * c * edge +
      0.272 * Math.cos(v * pi * 2) * (1 - u);
    const z = (v - 0.5) * section;
    return [x, y, z];
  }
  const grid = [];
  for (let i = 0; i <= m; i++) {
    const u = i / m;
    grid.push([]);
    for (let j = 0; j <= n; j++) {
      const v = j / n;
      const ax = sub(point(u + 0.001, v), point(u - 0.001, v));
      const az = sub(point(u, v + 0.001), point(u, v - 0.001));
      const normalUp = normal(cross(az, ax));
      grid[i].push([point(u, v), normalUp]);
    }
  }
  if (!terminal)
    for (let i = 0; i < m; i++)
      for (let j = 0; j < n; j++) {
        const cells = [grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]];
        const top = cells.map((c) => c[0]),
          ns = cells.map((c) => c[1]);
        const cloth = j === 0 || j === n - 1 ? seam : canvas;
        f.face(top, cloth, { normals: ns });
        f.face(top.slice().reverse(), cloth, { normals: ns.reverse().map((q) => q.map((v) => -v)) });
      }
  if (!terminal)
    for (let j = 0; j < n; j++) {
      const a = grid[0][j][0],
        b = grid[0][j + 1][0];
      f.beam(a, b, 0.191, 0.1, teal);
      f.beam(
        a.map((v, i) => v - (i === 1 ? 0.109 : 0)),
        b.map((v, i) => v - (i === 1 ? 0.109 : 0)),
        0.068,
        0.118,
        honey,
      );
      f.beam(grid[m][j][0], grid[m][j + 1][0], 0.148, 0.091, teal);
    }
  for (const z of terminal ? [-half] : [-half, 0])
    for (let i = 0; i < m; i++) {
      const j = z === 0 ? 7 : 0;
      const a = grid[i][j][0],
        b = grid[i + 1][j][0];
      f.beam(a, b, j === 0 ? 0.186 : 0.071, 0.095, pale);
      if (j !== 0) continue;
      const chord = (i) => [(i / m) * 14.93 - 0.691, 11.924 - (1.335 * i) / m, z];
      f.beam(chord(i), chord(i + 1), 0.122, 0.114, pale);
      f.beam(i % 2 ? a : b, chord(i % 2 ? i + 1 : i), 0.068, 0.078, tube);
    }
  const z = -half + 0.021;
  const x = 11.622;
  f.tube([x, -0.85, z], [x, 16.36, z], 0.254, iron, 10, 0.114);
  f.tube([x, 6.699, z], [x, 16.43, z], 0.211, pale, 10, 0.137);
  f.tube([x, 15.84, z], [x, 16.023, z], 0.19, teal, 10);
  f.tube([x, 16.373, z], [x, 16.56, z], 0.165, brass, 10, 0.104);
  for (const i of [0, 6, 16]) f.tube([x, 15.98, z], grid[i][0][0], 0.037, pewter, 6);
  f.tube([x, 15.99, z], [16.744, 0.032, z], 0.044, pewter, 6);
  f.box(16.724, 0.261, z, 0.641, 2.12, 0.763, shoe);
  f.beam([x, 8.941, z], [6.131, 11.312, z], 0.226, 0.244, pale);
  f.beam([x, 9.131, z], [14.041, 10.712, z], 0.181, 0.178, pale);
  if (terminal) return;
  f.tube([x, 9.78, -half], [x, 9.78, half], 0.082, silver, 7);
  for (let j = 0; j < 5; j++) {
    const v = (j + 0.5) / 5;
    for (const s of sides) {
      const x = s < 0 ? 0.047 : 12.91;
      const y = s < 0 ? 10.427 - 0.36 * Math.sin(pi * v) : 9.35;
      const z = (v - 0.5) * section;
      f.box(x, y, z, 0.327, 0.28, 1.274, iron);
      f.box(x, y - 0.142, z, 0.256, 0.072, 1.165, milk);
      f.beam([x, y, z], point((x + 0.624) / 14.881, v), 0.065, 0.07, silver);
    }
  }
}

function endWall(p, leading, land) {
  const start = front - 0.576,
    y = deck + 0.749;
  const stop = last - 0.21;
  p.beam([start, y, 0], [stop, upper + 1.021, 0], 0.119, 0.097, pale);
  p.beam([start, y - 0.524, 0], [stop, upper + 0.451, 0], 0.059, 0.051, silver);
  for (let i = 0; i < rows; i++) {
    p.box(front + steps * (i + 0.274), deck + 0.485 + rise * (i + 1), 0, 0.07, 1.153, 0.07, silver);
  }
  p.box(last + 0.497, upper + 1.032, 0, 1.517, 0.101, 0.082, pale);
  p.box(last + 0.503, upper + 0.479, 0, 1.53, 0.064, 0.051, iron);
  // A quarter landing keeps both stairways out of the gap between
  // the banks. Size the last riser from the actual sloping ground.
  const sign = leading ? -1 : 1,
    z = 1.328 * sign,
    step = 0.289;
  let count = 11,
    drop = 0;
  for (let k = 0; k < 4; k++) {
    const end = p.pos(1.367 + step * count, 0, z);
    drop = deck - (land.at(end[0], end[2]) - end[1]) + 0.062;
    count = Math.ceil(drop / 0.184);
  }
  p.box(0.529, deck - 0.123, sign * 1.042, 1.689, 0.252, 2.091, nickel);
  p.box(-0.31, deck + 0.938, sign * 1.019, 0.059, 0.081, 2.184, pewter);
  p.box(0.516, deck + 0.938, sign * 2.028, 1.66, 0.081, 0.071, pewter);
  p.box(-0.269, deck - 0.464, sign * 2.03, 0.105, 2.872, 0.115, tube);
  p.box(-0.269, deck - 2.28, sign * 2.03, 0.245, 1.994, 0.25, shoe);
  for (let j = 0; j < count; j++) {
    const y = deck - ((j + 1) * drop) / count,
      x = 1.369 + step * (j + 0.5);
    p.box(x, y - (drop / count) * 0.5, z, step, drop / count, 1.417, nickel);
    p.box(x + 0.112, y, z, 0.053, 0.032, 1.417, honey);
    if (j % 3 === 0) for (const d of sides) p.box(x, y + 0.457, z + 0.711 * d, 0.057, 1.013, 0.068, silver);
  }
  const stopX = 1.369 + count * step;
  p.box(stopX + 0.215, deck - drop - 0.278, z, 0.714, 0.583, 1.535, shoe);
  for (const s of sides) {
    const d = z + 0.708 * s;
    p.beam([1.298, deck + 0.938, d], [stopX + 0.15, deck - drop + 0.964, d], 0.083, 0.093, tube);
    p.beam([1.313, deck - 0.214, d], [stopX + 0.118, deck - drop - 0.243, d], 0.175, 0.115, iron);
    p.box(stopX + 0.117, deck - drop + 0.409, d, 0.087, 1.125, 0.074, pewter);
    p.box(1.295, deck - 0.072, d, 0.105, 2.052, 0.104, nickel);
  }
}
function railWrap(p, id, brand) {
  const board = ['coast', 'kimi'].includes(brand)
    ? 8.16
    : brand === 'freight'
      ? 6.321
      : brand === 'sardines'
        ? 4.121
        : 4.71;
  p.box(-0.26, deck + 0.059, 0, 0.086, 1.971, section - 0.08, dark);
  p.box(-0.339, deck + 0.031, 0, 0.088, 1.953, section - 0.1, teal);
  for (const s of sides) {
    p.box(-0.39, deck + 0.084 + 0.903 * s, 0, 0.062, 0.041, section - 0.101, mint);
    p.box(-0.381, deck + 0.021, s * 6.832, 0.058, 1.887, 0.167, honey);
  }
  printed(p, -0.404, deck + 0.05, 0, board, brand, { height: 1.813, wear: 0.388 });
  for (const s of sides) {
    const q = p.pivot(-0.455, deck + 0.032, 5.648 * s);
    q.box(0.099, 0, 0, 0.095, 1.296, 1.439, dark);
    q.box(0.033, 0, 0, 0.021, 1.225, 1.354, s === 1 ? mint : milk);
    cast(q, -0.069, 0, 0, id, 0.676, carbon, { depth: 0.107, width: 0.979, weight: 747 });
  }
}
function apronWall(f, width) {
  f.box(-0.051, 0.076, 0, 0.236, 2.091, width, concrete);
  f.box(-0.231, 0.862, 0, 0.182, 0.472, width, rust);
  f.box(-0.236, 1.119, 0, 0.187, 0.14, width, iron);
}
export function grandstands(town) {
  const banks = terraces(town.road);
  const blocks = banks.flatMap((t) => t.blocks);
  const flags = { to: 568, scale: false };
  footing(town.repeat('Galleries', blocks, flags));
  bleachers(town.repeat('Moulded seats', blocks, { to: 138, probe: false, cast: false }));
  sail(town.repeat('Sails', blocks, flags));
  sail(
    town.repeat(
      'Tensioners',
      banks.map((t) => t.blocks.at(-1).pivot(0, 0, section)),
      flags,
    ),
    true,
  );
  const ends = banks.flatMap(({ blocks }) => [blocks.at(-1).pivot(0, 0, half), blocks[0].pivot(0, 0, -half)]);
  // Mirror the two entry staircases in Z while keeping the seat rake.
  const fascia = town.batch('Ticket sections', { to: 387 });
  const climb = town.batch('Access stairs', { to: 244 });
  const banner = ['coast', 'freight', 'kimi', 'coast', 'sardines', 'kimi', 'freight', 'coast'];
  let label = 0;
  for (const { origin, blocks, name } of banks) {
    apronWall(origin.inBatch(fascia), section * blocks.length);
    for (let i = 0; i < blocks.length; i++) {
      const site = blocks[i];
      railWrap(site.inBatch(fascia), name[0] + (i + 1), banner[label++]);
    }
  }
  for (let i = 0; i < ends.length; i++) {
    const q = ends[i].inBatch(climb);
    endWall(q, i % 2 === 1, town.land);
  }
}
