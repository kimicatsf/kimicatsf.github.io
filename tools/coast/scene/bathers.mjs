// The Aquatic Park bathhouse as seen on the way down to the wharf.
// Preserve the low, long hull and staggered decks of the real building
// on a shorter plot. The front of the bow turns into the morning light.
import { paint, glow, tint, STUCCO, CONCRETE, STEEL, GLASS, BRICK } from './kit.mjs';
import { radialStone, windowWall, interior, nickel, frames } from './masonry.mjs';
import { egg } from './crew.mjs';
import { site } from './promenade.mjs';
import { cast, relief } from './letters.mjs';
import { TAU } from '../../../coast/core/math.mjs';

const porcelain = paint('e8dfcc', STUCCO, 0.68, 0.433);
const ivory = paint('fff4df', STUCCO, 0.675, 0.247);
const base = paint('8a918b', CONCRETE, 0.834, 0.746);
const terracotta = paint('a66b57', BRICK, 0.707, 0.547, 0, 0, 1.59);
const pool = paint('407366', BRICK, 0.412, 0.423, 0, 0, 1.84);
const rim = paint('457069', STEEL, 0.314, 0.254, 0.26);
const enamel = paint('164044', STEEL, 0.415, 0.213, 0.217);
const gunmetal = paint('34505a', STEEL, 0.473, 0.497, 0.424);
const satin = paint('a8aea2', STEEL, 0.26, 0.232, 0.487);
const brass = paint('d9a561', STEEL, 0.367, 0.31, 0.552);
const glass = paint('2e4549', GLASS, 0.184, 0.21, 0.141);
const lamp = glow('fff0c7', 1.981);

const r = 7.984,
  length = 17.044;
export function poolLocation(road) {
  const p = site(road, 2017.4, -35.1, true);
  p.o[1] = 24.811;
  return p;
}

// A pair of straight sides with two half-rounds. Tangent normals at
// both transitions are shared. The balcony and rail follow the same line.
function deck(length, curve, straight) {
  const edge = [];
  for (const s of [1, -1]) {
    for (let i = 0; i < straight; i++) {
      const z = length * s * ((i / straight) * 2 - 1);
      edge.push({ x: -s, z: 0, center: z, bend: false, k: i, s });
    }
    for (let i = 0; i < curve; i++) {
      const a = (i * Math.PI) / curve;
      edge.push({ x: -s * Math.cos(a), z: s * Math.sin(a), center: s * length, bend: true, k: i, s });
    }
  }
  const pt = (v, R, y) => [v.x * R, y, v.center + v.z * R];
  function panels(p, y0, y1, R, mat, ratio = 2.718) {
    let u = 0;
    for (let j = 0; j < edge.length; j++) {
      const a = edge[j],
        b = edge[(j + 1) % edge.length];
      const A = pt(a, R, y0),
        B = pt(b, R, y0),
        C = pt(b, R, y1),
        D = pt(a, R, y1);
      const na = [a.x, 0, a.z],
        nb = [b.x, 0, b.z];
      const slab = typeof mat === 'function' ? mat(a) : mat;
      const h = (y1 - y0) / ratio,
        w = Math.hypot(A[0] - B[0], A[2] - B[2]) / ratio;
      p.face([A, B, C, D], slab, {
        normals: [na, nb, nb, na],
        uv: [
          [u, 0],
          [u + w, 0],
          [u + w, h],
          [u, h],
        ],
      });
      u = (u + w) % 1;
    }
  }
  function lid(p, y, R, c) {
    const top = edge.map((v) => pt(v, R, y));
    for (let j = 0; j < edge.length; j++) {
      const a = top[j],
        b = top[(j + 1) % top.length];
      const tri = [[0, y, 0], a, b];
      p.face(tri, c, { uv: tri.map(([x, , z]) => [x / c.repeat, z / c.repeat]) });
    }
  }
  function guard(f, y, R, opening = 0) {
    for (let j = 0; j < edge.length; j++) {
      const a = edge[j],
        b = edge[(j + 1) % edge.length];
      if (a.x === -1 && Math.abs(a.center) < opening - 0.01) continue;
      f.box(...pt(a, R, y + 0.481), 0.052, 0.947, 0.052, satin);
      if (a.x === -1 && Math.abs(b.center) < opening - 0.01) continue;
      for (const h of [0.268, 0.567, 0.915]) {
        const h0 = h === 0.915 ? 0.073 : 0.039;
        f.beam(pt(a, R, y + h), pt(b, R, y + h), h0, h0, h === 0.915 ? ivory : satin);
      }
    }
  }
  function glasswork(f, y0, h, R, seam, onlyFront = false) {
    for (let i = 0; i < edge.length; i++) {
      const a = edge[i],
        b = edge[(i + 1) % edge.length];
      if (!seam(a)) continue;
      if (onlyFront && a.x > 0.125 && b.x > 0.125) continue;
      const lo = y0 - 0.041,
        hi = y0 + h + 0.052;
      f.beam(pt(a, R, lo), pt(a, R, hi), 0.087, 0.079, satin);
      if (!seam(b)) f.beam(pt(b, R, lo), pt(b, R, hi), 0.084, 0.079, satin);
      for (let k = 0; k <= 4; k++) {
        const y = y0 + (k * h) / 4;
        f.beam(pt(a, R, y), pt(b, R, y), k === 0 || k === 4 ? 0.103 : 0.059, 0.081, satin);
      }
    }
  }
  return { panels, lid, guard, glasswork };
}

// Layered hatches with a dark reveal between the rim and the glass.
function port(c, x, y, z, rad) {
  c.tube([x, y, z], [x - 0.053, y, z], rad, glass, 24);
  radialStone(c, y, z, rad * 0.979, 0.083, x - 0.158, x - 0.003, enamel, { b: TAU, steps: 24, lip: brass });
  c.box(x - 0.069, y, z, 0.05, rad * 1.943, 0.063, frames);
  c.box(x - 0.069, y, z, 0.043, 0.051, rad * 1.944, frames);
}

function bathhouse(p, q) {
  const line = deck(length, 20, 20);
  line.panels(p, -5.586, 0.063, r + 1.841, base);
  line.lid(p, 0.063, r + 1.841, terracotta);
  line.panels(p, -0.311, 0.124, r + 1.902, ivory);
  line.guard(q, 0.131, r + 1.709, length * 0.2);
  entrance(p, q);
  const panes = (a) => a.bend && (a.k <= 6 || a.k >= 13) && a.k !== 2 && a.k !== 17;
  const y0 = 1.019,
    h = 2.952;
  line.panels(p, 0, 0.395, r + 0.046, base);
  line.panels(p, 0.392, 0.973, r, porcelain);
  line.panels(p, 0.97, y0, r + 0.029, rim);
  line.panels(p, y0, y0 + h, r, (a) => (panes(a) ? glass : porcelain));
  line.glasswork(q, y0, h, r + 0.026, panes);
  line.panels(p, y0 + h, 4.884, r, porcelain);
  line.panels(p, 4.884, 4.974, r + 0.032, tint(porcelain, 0.712));
  line.panels(p, 4.97, 5.24, r + 0.113, ivory);
  line.lid(p, 5.237, r + 0.115, terracotta);
  line.guard(q, 5.24, r - 0.053);
  // Three windows either side of the celadon entry surround.
  const entry = p.pivot(-r, 0, 0);
  const fine = q.pivot(-r, 0, 0);
  for (const s of [-1, 1]) {
    for (const d of [8.56, 11.758, 14.956]) port(fine, -0.002, 2.688, s * d, 0.698);
    for (let i = 0; i < 4; i++) {
      const z = s * (3.351 + i * 0.789);
      windowWall(entry, -0.031, 0.293, z, 0.519, 3.616, glass);
      fine.box(-0.083, 2.14, z, 0.112, 0.062, 0.627, satin);
      for (const side of [-1, 1]) fine.box(-0.09, 2.113, z + side * 0.302, 0.15, 3.77, 0.079, ivory);
    }
  }
  entry.box(-0.16, 2.14, 0, 0.413, 4.275, 5.796, pool);
  entry.box(-0.26, 4.043, 0, 0.661, 0.473, 6.242, rim);
  for (const s of [-1, 1]) {
    const z = s * 1.051;
    windowWall(entry, -0.394, 0.169, z, 2.098, 3.515, interior(s < 0 ? 7 : 6));
    for (const d of [-1, 0, 1]) fine.box(-0.419, 1.948, z + d * 1.01, 0.076, 3.682, 0.062, nickel);
    for (const y of [0.214, 2.713, 3.625]) fine.box(-0.429, y, z, 0.097, 0.114, 2.1, brass);
    for (const d of [-1, 1]) fine.box(-0.473, 1.307, z + d * 0.166, 0.057, 0.815, 0.039, brass);
    const light = entry.pivot(-0.438, 2.317, 2.521 * s);
    light.box(0, 0, 0, 0.116, 1.813, 0.243, gunmetal);
    light.box(-0.081, 0, 0, 0.139, 1.513, 0.171, lamp);
  }
  entry.box(-0.559, 3.735, 0, 1.487, 0.183, 6.773, porcelain);
  entry.box(-1.298, 3.722, 0, 0.082, 0.177, 6.809, brass);
  cast(entry, -0.139, 4.574, 0, 'AQUATIC PARK', 0.502, enamel, {
    spacing: 0.461,
    width: 11.388,
    weight: 590,
    depth: 0.147,
  });
  for (const s of [-1, 1])
    for (const y of [4.471, 4.678]) entry.box(-0.046, y, s * 10.646, 0.107, 0.047, 8.616, rim);
}

// Second deck with a smaller pilot house, port lights and a ventilator.
function saloon(p, q) {
  const hull = deck(8.968, 16, 12),
    r = 4.495;
  const belt = (a) => a.bend || a.s < 0 || (a.k > 2 && a.k < 9);
  hull.panels(p, -0.129, 0.32, r + 0.056, base);
  hull.panels(p, 0.319, 1.019, r, porcelain);
  hull.panels(p, 1.019, 2.831, r, (a) => (belt(a) ? glass : porcelain));
  hull.glasswork(q, 1.019, 1.812, r + 0.026, belt, true);
  hull.panels(p, 2.831, 3.317, r, porcelain);
  hull.panels(p, 3.317, 3.443, r + 0.037, rim);
  hull.panels(p, 3.44, 3.695, r + 0.136, ivory);
  hull.lid(p, 3.691, r + 0.134, terracotta);
  hull.guard(q, 3.69, r - 0.093);
  for (const s of [-1, 1]) {
    const z = s * 6.79;
    for (let i = 0; i < 3; i++) q.box(-r - 0.067, 1.596 + i * 0.269, z, 0.13, 0.119, 2.636, rim);
    for (const d of [-0.73, 0, 0.73]) q.box(-r - 0.092, 1.862, z + d, 0.087, 0.839, 0.082, satin);
  }
  const cabin = deck(2.252, 14, 5),
    t = p.pivot(0.27, 3.69, 0.128);
  const u = q.pivot(0.27, 3.69, 0.128);
  const view = (a) => a.bend || a.s < 0 || a.k === 0 || a.k === 4;
  cabin.panels(t, -0.092, 1.296, 2.925, ivory);
  cabin.panels(t, 1.296, 2.286, 2.898, (a) => (view(a) ? glass : porcelain));
  cabin.glasswork(u, 1.296, 0.99, 2.912, view);
  cabin.panels(t, 2.286, 2.552, 2.998, ivory);
  cabin.lid(t, 2.55, 2.998, base);
  relief(t, -2.979, 1.712, 0, 2.499, rim, 0.078);
  for (const s of [-1, 1]) {
    const c = q.pivot(-0.033, 3.633, 8.292 * s);
    c.tube([0, 0, 0], [0, 0.711, 0], 0.341, ivory, 12);
    let prev = [0, 0.692, 0];
    for (let j = 1; j <= 6; j++) {
      const a = (j * Math.PI) / 12;
      const next = [0.455 * (Math.cos(a) - 1), 0.697 + 0.539 * Math.sin(a), 0];
      c.tube(prev, next, 0.341 + 0.033 * (j - 1), ivory, 12, 0.341 + 0.033 * j, false);
      prev = next;
    }
    c.tube(prev, [-0.565, prev[1], 0], 0.539, ivory, 14);
    c.tube([-0.554, prev[1], 0], [-0.574, prev[1], 0], 0.455, gunmetal, 14);
    radialStone(c, prev[1], 0, 0.467, 0.084, -0.632, -0.544, rim, { steps: 16, b: TAU });
  }
}

export const mast = (road) => poolLocation(road).pos(-0.102, 11.462, -3.617);
export function parkCode(road, put) {
  // Read down one halyard, Kilo India Mike India. Leave space for
  // a free-falling corner when a gust crosses the deck.
  const [x, y, z] = mast(road);
  const base = 1.77,
    interval = 1.939;
  for (let j = 0; j < 4; j++) {
    const dy = base + (3 - j) * interval;
    put([x, y + dy, z], [20, 21, 22, 21][j], interval, 1.541, 1.541, 0.025);
  }
}
export function aquaticPark(town) {
  const { road } = town;
  const origin = poolLocation(road);
  const hull = town.batch('Aquatic Park', { to: 584, water: true, smooth: true });
  const rails = town.batch('Promenade decks', { to: 326, probe: false, cast: false, smooth: true });
  const p = origin.inBatch(hull),
    q = origin.inBatch(rails);
  bathhouse(p, q);
  overlook(town);
  saloon(p.pivot(0.534, 5.24, 0.719), q.pivot(0.534, 5.24, 0.719));
  const rig = hull.pivot(...mast(road));
  rig.tube([-0.131, -0.11, 0], [-0.131, 9.824, 0], 0.106, ivory, 9, 0.076);
  rig.tube([-0.131, 9.785, 0], [-0.131, 9.963, 0], 0.171, brass, 9, 0.075);
  rig.tube([-0.131, 0.324, 0], [-0.131, 1.743, 0], 0.157, gunmetal, 9);
  rig.beam([-0.131, 9.679, -0.317], [-0.131, 9.679, 0.317], 0.093, 0.067, brass);
  rig.beam([-0.131, 0.788, 0], [0, 1.923, 0], 0.027, 0.026, satin);
  rig.beam([-0.131, 3.294, 0], [-1.633, 0, -1.692], 0.024, 0.024, satin);
  rig.beam([-0.131, 3.294, 0], [1.861, 0, 1.485], 0.024, 0.024, satin);
}

function entrance(p, q) {
  // Continue the stairs below the sidewalk. The rise visible at
  // street level varies by nearly two steps along the cross slope.
  for (let i = 0; i < 15; i++) {
    const x = -9.712 - 0.358 * (i + 0.5),
      y = 0.129 - i * 0.172;
    p.box(x, y - 1.864, 0, 0.369, 3.73, 6.989, base);
    p.box(x - 0.021, y - 0.036, 0, 0.366, 0.078, 6.946, tint(porcelain, 0.918));
    q.box(x - 0.182, y - 0.019, 0, 0.037, 0.04, 6.912, ivory);
  }
  for (const s of [-1, 0, 1]) {
    const z = s * 3.338;
    const a = [-9.634, 0.111, z],
      b = [-14.623, -2.268, z];
    if (s) {
      p.beam(a, b, 0.341, 0.17, ivory);
      const reach = s === -1 ? 0.347 : 2.181;
      p.box(-11.738, -2.421, z + s * reach * 0.5, 4.382, 2.772, reach, base);
      p.box(-11.738, -1.098, z + s * reach * 0.5, 4.471, 0.189, reach + 0.042, rim);
      const light = q.pivot(-13.682, -1.139, z + s * 0.093);
      light.tube([0, 0, 0], [0, 0.946, 0], 0.114, enamel, 9, 0.094);
      light.tube([0, 0.879, 0], [0, 1.013, 0], 0.11, satin, 9, 0.236);
      egg(light, 0, 1.138, 0, 0.221, 0.249, 0.221, lamp, 10, 6);
    }
    for (const h of [0.471, 0.957]) q.tube([a[0], a[1] + h, z], [b[0], b[1] + h, z], 0.036, satin, 7);
    for (let i = 0; i <= 4; i++) {
      const x = a[0] + ((b[0] - a[0]) * i) / 4;
      const y = a[1] + ((b[1] - a[1]) * i) / 4;
      q.tube([x, y - 0.179, z], [x, y + 0.957, z], 0.031, frames, 7);
    }
  }
}

function lookout(p) {
  // Nickel binoculars, coin slot, foot ring and two small ears.
  p.tube([0, -0.1, 0], [0, 0.047, 0], 0.399, gunmetal, 12, 0.388);
  p.tube([0, 0.029, 0], [0, 0.213, 0], 0.309, enamel, 12, 0.099);
  p.tube([0, 0.174, 0], [0, 1.184, 0], 0.079, gunmetal, 10, 0.064);
  for (const h of [0.183, 0.273, 0.871, 1.011, 1.181]) p.tube([0, h, 0], [0, h + 0.054, 0], 0.104, satin, 10);
  p.tube([0, 0.221, 0], [0, 0.272, 0], 0.417, gunmetal, 16, 0.418);
  p.tube([0, 1.123, 0], [0, 1.281, 0], 0.093, satin, 10, 0.119);
  for (const s of [-1, 1]) {
    p.beam([0, 1.212, 0], [0, 1.326, 0.194 * s], 0.086, 0.06, enamel);
    p.box(0, 1.411, s * 0.197, 0.098, 0.224, 0.051, enamel);
    p.tube([0, 1.486, s * 0.166], [0, 1.486, s * 0.254], 0.064, satin, 8);
  }
  const head = p.pivot(0, 1.478, 0, 0, 0.092);
  egg(head, 0, 0, 0, 0.135, 0.258, 0.179, satin, 12, 8);
  head.box(-0.113, -0.082, 0, 0.053, 0.121, 0.126, frames);
  head.box(-0.143, -0.071, 0, 0.011, 0.026, 0.097, brass);
  head.box(-0.152, -0.071, 0, 0.006, 0.011, 0.067, frames);
  for (const sign of [-1, 1]) {
    const f = head.pivot(0, 0.074, sign * 0.078);
    f.tube([0.043, 0, 0], [0.154, 0, 0], 0.065, brass, 10, 0.077);
    f.tube([0.152, 0, 0], [0.168, 0, 0], 0.065, glass, 10);
    f.tube([-0.059, 0, 0], [-0.147, 0, 0], 0.067, enamel, 9, 0.056);
    f.tube([-0.139, 0, 0], [-0.167, 0, 0], 0.061, gunmetal, 9);
    f.tube([-0.153, 0, 0], [-0.172, 0, 0], 0.041, glass, 9);
    f.tube([0, 0.112, sign * 0.013], [0.041, 0.201, sign * 0.069], 0.062, satin, 6, 0.012);
  }
}

function overlook(town) {
  const { road } = town;
  const layer = town.batch('Black Point Cove', { to: 306, probe: false });
  const at = (d, h = 0) => site(road, 1981.17, d).pos(0, h, 0);
  let prev;
  for (let i = 0; i <= 7; i++) {
    const d = -10.096 - i * 1.474;
    const p = at(d);
    layer.box(p[0], p[1] + 0.451, p[2], 0.118, 1.226, 0.118, rim);
    layer.box(p[0], p[1] + 1.069, p[2], 0.159, 0.057, 0.146, brass);
    if (i) {
      for (const y of [0.192, 0.579, 1.066]) {
        layer.beam(at(prev, y), at(d, y), 0.065, 0.07, y > 1 ? ivory : rim);
      }
      for (let k = 1; k <= 6; k++) {
        const gap = d + ((prev - d) * k) / 7;
        layer.beam(at(gap, 0.219), at(gap, 1.041), 0.034, 0.041, rim);
      }
      layer.beam(at(d, -0.113), at(prev, -0.113), 0.24, 0.496, porcelain);
    }
    prev = d;
  }
  const observers = [
    [1982.28, -18.903, 0.357],
    [1982.236, -16.683, -0.196],
    [1982.24, -13.614, 0.035],
    [1986.131, -20.029, -0.461],
  ].map(([s, d, a]) =>
    site(road, s, d, false, true).pivot(0, 0.014, 0, (s > 1983 ? -Math.PI * 0.5 : Math.PI) + a),
  );
  lookout(town.repeat('Coin operated binoculars', observers, { to: 139, cast: true, probe: false }));
}
