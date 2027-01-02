// Stations are in metres along the centre of the actual drivable loop.
// Keep the boards fixed. Their numbers are references to the turn-in,
// independent of car speed, driver assists or a driver's preferred line.
import { edge, boundary, railHeight } from '../../../coast/world/kerbside.mjs';
import { Frame, paint, STEEL, TIN } from './kit.mjs';
import { cast } from './letters.mjs';

const pair = [-1, 1];
const alloy = paint(0xb2aea6, STEEL, 0.415, 0.407, 0.514);
const bar = paint(0x888175, STEEL, 0.432, 0.674, 0.517);
const graphite = paint(0x211e1b, STEEL, 0.447, 0.397, 0.23);
const ink = paint(0x171512, 0, 0.72, 0.251);
const reflex = paint(0xfffaec, 0, 0.518, 0.203, 0.038, 0.551);
const sea = paint(0x568e81, STEEL, 0.486, 0.413, 0.126, 0.07);
const ochre = paint(0xffb537, 0, 0.513, 0.274, 0.083, 0.69);
const blackRubber = paint(0x252323, 0, 0.926, 0.69);
const zinc = paint(0xa69d89, TIN, 0.572, 0.588, 0.331);

// Straight-to-turn braking zones. On the other side of the road are
// the fort, the exposed shore and a falling horizon. Give the tightest
// approach an extra set to cover a car alongside.
export const BRAKE_ZONES = [
  { s: 1403, distances: [200, 150, 100, 50], both: true },
  { s: 2991, distances: [150, 100, 50] },
  { s: 562, distances: [150, 100, 50] },
];

export function roadside(road, s, side, out, height = 0, lead = 0) {
  const e = edge(road, s, side);
  return new Frame(null).pivot(...e.at(out, height), Math.atan2(e.fz, e.fx) + lead);
}

// A sheet with the corners clipped plus a return on its four sides.
// The sheet faces the previous sector. Negative X faces the driver.
function sheet(p, w, h, r, depth, front, back = alloy) {
  const y = h / 2,
    z = w / 2;
  const ring = [
    [-y, -z + r],
    [-y + r, -z],
    [y - r, -z],
    [y, -z + r],
    [y, z - r],
    [y - r, z],
    [-y + r, z],
    [-y, z - r],
  ];
  p.extrusion(0, depth, ring, back, [front, back]);
}
function bolt(p, h, d, r = 0.019, x = -0.014) {
  p.tube([x, h, d], [x + 0.019, h, d], r, bar, 6);
}
function countdown(p, n, hook) {
  const width = n === 50 ? 1.729 : n === 100 ? 2.296 : 3.068;
  const h = 1.416;
  sheet(p, width, h, 0.041, 0.069, graphite, alloy);
  sheet(p.pivot(-0.012), width - 0.075, h - 0.075, 0.023, 0.014, reflex);
  const face = p.pivot(-0.021);
  const arrow = n >= 150;
  cast(face, 0, 0.066, arrow ? 0.492 : 0, String(n), 0.888, ink, {
    depth: 0,
    spacing: -0.016,
    weight: 984,
    width: width - (arrow ? 1.238 : 0.276),
    resolution: 4,
  });
  if (arrow) turnArrow(face.pivot(0, 0, -width * 0.5 + 0.602), hook);
  const z = 0.5 * width;
  // The sea-green rail under the numerals stays visible in the sun.
  face.box(0, -0.564, 0, 0.011, 0.142, width - 0.075, sea);
  for (let j = 0; j < n / 50; j++) {
    const d = z - 0.118 - j * 0.158;
    face.beam([-0.01, -0.633, d - 0.042], [-0.01, -0.498, d + 0.042], 0.062, 0.009, reflex, Math.PI / 2);
  }
  for (const end of pair) {
    const y = 0.409 * end;
    p.box(0.082, y, 0, 0.051, 0.084, width - 0.097, bar);
    p.box(0.119, y, 0, 0.029, 0.101, width - 0.118, alloy);
    p.box(0.138, y - 0.014, 0, 0.021, 0.039, width - 0.078, bar);
    for (const s of pair) bolt(p, y, s * (z - 0.093), 0.016, -0.027);
    const foot = (z - 0.281) * end;
    p.box(0.179, -1.25, foot, 0.104, 3.632, 0.079, bar);
    p.box(0.16, -1.25, foot, 0.106, 3.632, 0.039, alloy);
    p.box(0.182, 0.566, foot, 0.121, 0.063, 0.109, graphite);
    p.box(0.185, -1.898, foot, 0.126, 0.276, 0.124, blackRubber);
    p.beam([0.181, -1.216, foot], [0.869, -2.915, foot], 0.077, 0.074, zinc);
  }
}

function distances(town) {
  for (const [n, hook] of [
    [200, true],
    [150, true],
    [150, false],
    [100, false],
    [50, false],
  ]) {
    const sites = [];
    for (const { s, distances, both } of BRAKE_ZONES) {
      if (!distances.includes(n) || (n === 150 && !!both !== hook)) continue;
      for (const side of both ? pair : [-1]) {
        const q = s - n;
        const height = railHeight(boundary(q, side));
        sites.push(
          roadside(
            town.road,
            q,
            side,
            n === 50 ? 1.084 : n === 100 ? 1.326 : 1.724,
            height + 1.129,
            side * 0.134,
          ),
        );
      }
    }
    countdown(
      town.repeat(`${n} metre boards${hook ? ' at the fort' : ''}`, sites, { to: 366, scale: false }),
      n,
      hook,
    );
  }
}
export function markers(town) {
  distances(town);
  hookFences(town);
  outside(town);
  surfaceChange(town);
}

// Signs read in the local (right, up) plane. Split arrows into convex
// halves to give the cutout a clean edge at grazing view angles.
function graphic(p, x, points, colour) {
  let area = 0;
  for (let k = 0; k < points.length; k++) {
    const a = points[k],
      b = points[(k + 1) % points.length];
    area += a[0] * b[1] - b[0] * a[1];
  }
  const loop = points.map(([z, y]) => [x, y, z]);
  if (area < 0) loop.reverse();
  p.face(loop, colour);
}
function chevron(p, direction, w, h, f, colour, x = -0.014) {
  const z = direction * (0.5 - f) * w;
  const a = direction * w * 0.5;
  for (const side of pair)
    graphic(
      p,
      x,
      [
        [-a, side * h * 0.5],
        [-z, side * h * 0.5],
        [a, 0],
        [z, 0],
      ],
      colour,
    );
}

function turnArrow(p, hook) {
  const f = p.pivot(-0.01, 0.074, 0);
  const outer = hook ? 0.356 : 0.398,
    inner = outer - 0.173;
  const arc = hook ? Math.PI : Math.PI * 0.5;
  const point = (u, r, y = 0) => [
    (hook ? -0.084 : 0.095) - r * Math.cos(u),
    r * Math.sin(u) + y + (hook ? 0.054 : 0.072),
  ];
  graphic(f, 0, [point(0, outer), point(0, inner), point(0, inner, -0.52), point(0, outer, -0.52)], ink);
  const n = hook ? 14 : 7;
  for (let k = 0; k < n; k++) {
    const a = (arc * k) / n,
      b = (arc * (k + 1)) / n;
    graphic(f, 0, [point(a, inner), point(a, outer), point(b, outer), point(b, inner)], ink);
  }
  if (hook) {
    graphic(
      f,
      0,
      [point(arc, outer), point(arc, inner), point(arc, inner, -0.15), point(arc, outer, -0.15)],
      ink,
    );
    graphic(
      f,
      0,
      [
        [-0.052, -0.079],
        [0.422, -0.079],
        [0.184, -0.435],
      ],
      ink,
    );
  } else {
    graphic(
      f,
      0,
      [
        [0.084, 0.576],
        [0.429, 0.383],
        [0.084, 0.18],
      ],
      ink,
    );
  }
}

// The four separated groups leave the sea visible through the mesh.
// Spacing in actual fence metres is important at this radius. 1 m of
// centreline on the inside half of the hairpin can be 1.86 m out here.
function hooked(road) {
  const groups = [];
  for (const start of [1421.084, 1433.805, 1444.793, 1455.8, 1468.172]) {
    let s = start;
    for (let i = 0; i < 4; i++) {
      const f = road.frame(s);
      const best = 1 + f.k * f.left;
      const base = roadside(road, s, -1, 0.091, 2.061, -Math.PI * 0.5);
      groups.push(base);
      s += 1.744 / best;
    }
  }
  return groups;
}
function hookFences(town) {
  const q = town.repeat('Fort Point chevrons', hooked(town.road), { to: 421, scale: false });
  sheet(q, 1.711, 1.634, 0.022, 0.044, graphite, bar);
  chevron(q, 1, 1.211, 1.335, 0.417, ochre);
  for (const sign of pair) {
    for (const d of pair) {
      const z = d * 0.735,
        y = 0.652 * sign;
      q.box(0.114, y, z, 0.146, 0.078, 0.148, alloy);
      bolt(q, y, z, 0.023);
    }
    q.box(0.21, sign * 0.652, 0, 0.038, 0.085, 1.811, bar);
  }
}

export const SEQUENCES = [
  // outer-side direction (+1 = right turn), distance from rail and stations
  [1, 0.916, [583, 603]],
  [1, 0.941, [2966, 3001, 3033]],
  [1, 0.857, [3229, 3246, 3263, 3281, 3299]],
  [-1, 1.048, [3338, 3358, 3378]],
  [-1, 0.944, [3603, 3624, 3645, 3666]],
  [1, 0.95, [3701, 3718, 3735, 3754]],
  [1, 0.957, [3808, 3826, 3843]],
  [-1, 0.947, [3885, 3903, 3921, 3939, 3954]],
  [1, 0.86, [4185, 4204, 4223, 4242, 4261]],
];

function outside(town) {
  const locations = [[], []];
  const road = town.road;
  for (const [direction, out, stations] of SEQUENCES) {
    const side = -direction;
    for (const s of stations) {
      const rail = edge(road, s, side),
        f = road.frame(s);
      const past = road.frame(s - (s > 3200 ? 31 : 46));
      const x = rail.x - past.x,
        z = rail.z - past.z;
      const yaw = Math.atan2(z * f.fx - x * f.fz, x * f.fx + z * f.fz);
      const h = railHeight(boundary(s, side)) + 0.943;
      locations[+(direction > 0)].push(roadside(road, s, side, out, h, yaw));
    }
  }
  for (const direction of pair) {
    const q = town.repeat(direction === 1 ? 'Right curve' : 'Left curve', locations[+(direction > 0)], {
      to: 242,
      scale: false,
    });
    sheet(q, 0.977, 1.321, 0.049, 0.029, ochre);
    chevron(q, direction, 0.713, 1.324, 0.547, ink, -0.009);
    q.box(0.094, -1.131, 0, 0.107, 3.43, 0.134, bar);
    q.box(0.133, -1.131, 0, 0.048, 3.43, 0.157, alloy);
    q.box(0.094, -1.322, 0, 0.153, 0.45, 0.164, graphite);
    q.box(0.094, -1.264, 0, 0.16, 0.114, 0.172, reflex);
    for (const d of pair) {
      q.box(0.043, 0.391 * d, 0, 0.032, 0.079, 0.702, alloy);
      bolt(q, 0.514 * d, 0);
    }
  }
}

// The yellow diamond switches from the unbroken road to aggregate.
// Model the fragments themselves. A small dark surround holds the
// silhouette against sky on the uphill approach.
function surfaceChange(town) {
  const road = town.road;
  const target = road.gravel;
  const sites = [
    roadside(road, target - 100, -1, 1.619, 3.583, -0.317),
    roadside(road, target - 100, 1, 1.611, 3.487, 0.049),
  ];
  const q = town.repeat('Pavement ends', sites, { to: 273, scale: false });
  const diamond = q.pivot(0, 0, 0, 0, 0, 1);
  sheet(diamond, 1.673, 1.673, 0.068, 0.021, ochre);
  sheet(diamond.pivot(-0.007), 1.623, 1.623, 0.06, 0.007, ink);
  sheet(diamond.pivot(-0.013), 1.549, 1.549, 0.056, 0.009, ochre);
  for (const t of pair) {
    q.box(-0.021, -0.23, 0.27 * t, 0.011, 0.545, 0.088, ink);
    q.box(-0.022, -0.508, 0.264 * t, 0.012, 0.093, 0.089, ink);
    const r = q.pivot(-0.023, 0, 0);
    for (const [d, h, a] of [
      [0.082, 0.088, 0.042],
      [0.338, 0.104, 0.044],
      [0.226, 0.261, 0.063],
      [0.069, 0.418, 0.042],
      [0.36, 0.39, 0.029],
      [0.138, 0.603, 0.057],
    ]) {
      const y = h + t * Math.cos(d * 52) * 0.044;
      const z = d * t + Math.sin(y * 21) * 0.053;
      r.tube([-0.008, y, z], [0.005, y, z], a, ink, 6);
    }
  }
  for (const y of [-0.431, -0.178]) q.box(-0.021, y, 0, 0.01, 0.129, 0.058, ink);
  q.box(0.086, -1.606, 0, 0.141, 5.602, 0.147, bar);
  for (const y of [-0.58, 0.58]) {
    q.box(0.043, y, 0, 0.045, 0.085, 0.58, alloy);
    bolt(q, y, 0, 0.018, -0.028);
  }
  const f = q.pivot(-0.086, -1.864, 0);
  sheet(f, 1.978, 1.378, 0.047, 0.092, ink);
  sheet(f.pivot(-0.011), 1.894, 1.296, 0.028, 0.013, ochre);
  cast(f, -0.02, 0.272, 0, 'GRAVEL', 0.333, ink, { depth: 0, weight: 873, width: 1.573, spacing: 0.019 });
  cast(f, -0.02, -0.227, 0, '100 m', 0.374, ink, { depth: 0, weight: 842, width: 1.159, spacing: 0.011 });
  for (const sign of pair) {
    bolt(f, 0, 0.832 * sign, 0.021, -0.029);
    q.box(0.04, -1.861 + 0.35 * sign, 0, 0.065, 0.087, 1.335, alloy);
  }
}
