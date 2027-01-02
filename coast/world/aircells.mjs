// Pull the flat pattern around the panels of a ram-air kite. Metres.
// Local +x points toward the tail, +z is the viewer's right. The three
// index ranges share vertices, ink and panel seams. No model download.
import * as T from '../vendor/engine.mjs';
import { hitch, ropeLength } from './windline.mjs';
import { mix, TAU, clamp, smooth } from '../core/math.mjs';

const { sin, cos, PI, pow, abs, max, min, sqrt } = Math;
const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const sides = [-1, 1];
const palette = (i) => [1056 + 32 * (i % 6), 904 + 32 * Math.floor(i / 6)];
const arc = (x, p) => Math.sign(x) * abs(x) ** p;
const dent = (x, n = 0.018) => 1 - n * pow(0.5 + 0.5 * cos(TAU * x), 2);

// A closed surface in u. v runs down the rows. Smooth the normals
// across an ink change without welding the UVs across the print seam.
class Pattern {
  constructor() {
    this.points = [];
    this.uv = [];
    this.seams = [];
    this.reins = [];
    this.sets = [[], [], []];
    this.joins = [];
  }
  sheet(
    width,
    height,
    point,
    {
      reverse = false,
      join = true,
      pin = false,
      steps = [
        [1, 1],
        [2, 2],
        [4, 4],
      ],
      part = 0,
    } = {},
  ) {
    const base = this.points.length / 3;
    const at = (i, j) => base + j * (width + 1) + i;
    for (let j = 0; j <= height; j++) {
      for (let i = 0; i <= width; i++) {
        const [x, y, z, dye, a, b, shadow = 1, warp = 1] = point(i / width, j / height, i, j);
        const pair = typeof dye === 'number' ? palette(dye) : dye;
        this.points.push(x, y, z);
        this.uv.push(pair[0] / 1536, 1 - pair[1] / 1024);
        this.seams.push(a, b, shadow, warp);
        this.reins.push(part);
      }
      if (pin && (j === 0 || j === height)) this.joins.push(seq(width + 1, (i) => at(i, j)));
      else if (join) this.joins.push([at(0, j), at(width, j)]);
    }
    for (let n = 0; n < steps.length; n++) {
      const [dx, dy] = steps[n],
        list = this.sets[n];
      for (let j = 0; j < height; j += dy) {
        for (let i = 0; i < width; i += dx) {
          const l = min(width, i + dx),
            m = min(height, j + dy);
          const a = at(i, j),
            b = at(l, j),
            c = at(l, m),
            d = at(i, m);
          if (reverse) list.push(a, c, b, a, d, c);
          else list.push(a, b, c, a, c, d);
        }
      }
    }
  }
  mesh() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.points, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('grain', new T.Float32BufferAttribute(this.seams, 4));
    g.setAttribute('part', new T.Uint8BufferAttribute(this.reins, 1));
    g.setIndex(this.sets[0]);
    g.computeVertexNormals();
    const n = g.attributes.normal,
      normal = new T.Vector3(),
      t = new T.Vector3();
    for (const group of this.joins) {
      normal.set(0, 0, 0);
      for (const i of group) normal.add(t.fromBufferAttribute(n, i));
      normal.normalize();
      for (const i of group) n.setXYZ(i, normal.x, normal.y, normal.z);
    }
    let offset = 0;
    g.userData.ranges = this.sets.map((k) => {
      const start = offset;
      offset += k.length;
      return [start, k.length];
    });
    g.setIndex(this.sets.flat());
    g.setDrawRange(...g.userData.ranges[0]);
    return g;
  }
}

function head(p) {
  p.sheet(
    72,
    36,
    (u, v) => {
      const a = TAU * (u - 0.5),
        b = PI * (0.5 - v);
      const along = u * 12,
        ring = v * 6;
      const clean = smooth(0.854, 0.677, abs(a)) * smooth(0.902, 0.41, abs(b));
      const fluted = mix(dent(along, 0.012) * dent(ring, 0.008), 1, clean);
      const y = 6.08 * arc(sin(b), 0.953) * fluted;
      const mount = pow(cos(b), 0.91) * fluted;
      const z = 7.648 * mount * arc(sin(a), 0.986) * (1 - 0.113 * smooth(-1, -5.81, y));
      const fx = mount * cos(a);
      const cheek = Math.exp(-0.51 * ((y + 1.844) ** 2 + ((abs(z) - 1.74) * 0.777) ** 2));
      const x = -5.896 * fx - 0.552 * cheek * smooth(0.7, 0.95, fx);
      const shadow = 1 - 0.41 * smooth(0.16, -2, y) * smooth(4.7, 2, Math.hypot(x + 1.39, abs(z) - 5));
      return [x + 0.153 * y, y, z, [16 + 1504 * u, 11 + 538 * v], along, ring, shadow, 1 - clean];
    },
    { reverse: true, pin: true },
  );

  for (const side of sides) {
    p.sheet(
      32,
      16,
      (u, v) => {
        const t = TAU * (u - 0.5);
        const crown = sin((v * PI) / 2);
        const r = pow(max(0, 1 - crown ** 1.83), 0.42);
        const along = 4 * u,
          cut = dent(along, 0.052);
        const width = (2.631 - 0.872 * crown) * cut;
        const z = side * (4.048 + 2.241 * crown) + sin(t) * width * r;
        const y = 2.32 + 6.957 * crown;
        const x = 1.027 - 0.65 * crown - (1.978 - 0.393 * crown) * cos(t) * r * cut;
        const hue = [1278 + 224 * clamp(2 * u - 0.5, 0, 1), 846 + 153 * (1 - crown)];
        return [x, y, z, hue, along, 3 * v, 0.78 + 0.22 * smooth(3, 6, y), 1.17];
      },
      {},
    );
  }
}

function body(p) {
  p.sheet(
    48,
    32,
    (u, v) => {
      const a = TAU * (u - 0.5),
        b = PI * v;
      const along = 12 * u,
        ring = 8 * v;
      const x = 10.24 - 11.83 * cos(b);
      const taper = pow(max(0, sin(b)), 0.746) * dent(along, 0.026) * dent(ring, 0.008);
      const y = 1.13 - 0.121 * x + 4.77 * arc(cos(a), 0.888) * taper;
      const z = (7.04 + 0.507 * cos(2 * b)) * arc(sin(a), 0.933) * taper;
      const shadow = 0.56 + 0.44 * smooth(3, 11, x);
      return [x, y, z, [18 + 809 * v, 580 + 428 * u], along, ring, shadow];
    },
    { pin: true },
  );
}
const profile = (h, v) => {
  const x = v * (h.length - 1),
    i = min(h.length - 2, Math.floor(x)),
    t = x - i;
  const a = h[max(0, i - 1)],
    b = h[i],
    c = h[i + 1],
    d = h[min(h.length - 1, i + 2)];
  return b.map(
    (q, j) =>
      mix(b[j], c[j], t * t * (3 - 2 * t)) +
      t * (1 - t) * (0.5 * (1 - t) * (c[j] - a[j]) - 0.5 * t * (d[j] - b[j])),
  );
};

// Follow a curved centre line from shoulder to wrist. Reconstruct a
// frame from the slope so the ink can continue over the elbow.
function limb(p, side, paw, front) {
  const [px, py, pz] = paw;
  const edge = front ? -1 : 1;
  const knots = front
    ? [
        [8.4, -0.66, 4 * side, 0.38],
        [6.47, -0.852, 4.856 * side, 2.45],
        [3.18, -2.11, 5.912 * side, 2.172],
        [-0.01, -3.77, 6.2 * side, 1.887],
        [px + 2.53, py - 0.25, pz + 0.179 * side, 1.71],
        [px + 0.685, py, pz, 1.558],
        [px, py, pz, 0.12],
      ]
    : [
        [12.8, -0.36, 4.22 * side, 0.1],
        [15.46, -1.42, 4.67 * side, 2.711],
        [17.811, -2.179, 5.17 * side, 2.59],
        [20.75, -3.357, 5.38 * side, 1.962],
        [px - 2.22, py - 0.53, pz, 1.787],
        [px - 0.58, py, pz, 1.478],
        [px, py, pz, 0.1],
      ];
  let section;
  const tangent = new T.Vector3(),
    right = new T.Vector3(),
    up = new T.Vector3();
  p.sheet(24, 24, (u, v, i) => {
    if (!i) {
      section = profile(knots, v);
      const a = profile(knots, max(0, v - 0.004)),
        b = profile(knots, min(1, v + 0.004));
      tangent.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      right.set(-tangent.z, 0, tangent.x).normalize();
      up.crossVectors(right, tangent);
    }
    const a = TAU * (u - 0.5),
      along = 6 * u,
      ring = 6 * v;
    const r = section[3] * dent(along, 0.022) * dent(ring, 0.014);
    const z = sin(a) * r,
      y = cos(a) * r;
    const X = section[0] + right.x * z + up.x * y;
    const Y = section[1] + up.y * y;
    const Z = section[2] + right.z * z + up.z * y;
    const f = (side < 0 ? 951 : 1143) + clamp((u - 0.5) * 249 * edge, -71, 71);
    const uv = [f, 579 + 270 * clamp((v - 0.187) / 0.733, 0, 1)];
    const ao = (0.61 + 0.39 * smooth(0.13, 0.53, v)) * (1 - 0.31 * smooth(0.69, 0.9, v));
    return [X, Y, Z, uv, along, ring, ao];
  });
}

function mitt(p, paw, front) {
  const [x, y, z, tilt, yaw, pitch] = paw;
  const rot = new T.Matrix4().makeRotationX(tilt);
  rot.premultiply(new T.Matrix4().makeRotationY(yaw));
  rot.premultiply(new T.Matrix4().makeRotationZ(pitch));
  const k = front ? 1 : 0.865,
    r = new T.Vector3();
  p.sheet(
    32,
    20,
    (u, v) => {
      const a = TAU * (u - 0.5),
        b = PI * (0.5 - v),
        along = u * 8,
        ring = v * 5;
      const flare = dent(along, 0.01) * dent(ring, 0.017);
      const t = arc(sin(b), 0.888),
        side = arc(sin(a) * cos(b), 0.866);
      const lead = arc(cos(a) * cos(b), 0.971);
      const lobe = 1 - 0.166 * pow(max(0, cos(side * 12.92)), 3) * smooth(0.116, 0.782, t);
      r.set(-1.958 * lead * flare, 2.272 * t * flare, 2.43 * side * flare).multiplyScalar(k * lobe);
      r.applyMatrix4(rot);
      const under = 1 + 0.041 * sin(5 * side) * max(t, 0);
      const px = lead < 0 ? (u > 0.5 ? 1 : -1) : clamp(side * under, -1, 1);
      const print = [1380 + 119 * px, 725 - 109 * t];
      return [x + r.x, y + r.y, z + r.z, print, along, ring, 0.965 - 0.18 * smooth(0.04, -0.946, lead)];
    },
    { reverse: true, pin: true },
  );
}
function feet(p) {
  for (const side of sides)
    for (const front of [true, false]) {
      const paw = front
        ? side < 0
          ? [-8.13, -4.41, -5.111, 0.438, 0.128, 0.162]
          : [-6.595, -5.101, 5.501, -0.29, -0.229, 0.515]
        : [26.32 + side * 0.394, -3.23 + side * 0.49, 5.71 * side, 0.142 * side, PI + 0.132 * side, -0.42];
      limb(p, side, paw, front);
      mitt(p, paw, front);
    }
}

// An articulated tube. A complete ring belongs to one frame, including
// the closure along the top. The final two sections form a round tip.
export const hems = 24;
function streamer(p) {
  p.sheet(
    20,
    2 * hems,
    (u, v) => {
      const a = TAU * (u - 0.5);
      const r =
        (1.78 - 0.614 * v + 0.347 * smooth(0.57, 0.94, v)) *
        dent(5 * u, 0.032) *
        dent(8 * v, 0.011) *
        sqrt(max(0.00001, 1 - clamp((v - 0.92) / 0.08, 0, 1) ** 2));
      return [
        19 + v * hems,
        r * cos(a),
        r * sin(a),
        2,
        5 * u,
        8 * v,
        0.686 + 0.314 * smooth(0.014, 0.126, v),
      ];
    },
    { part: 1 },
  );
}

// Paper loops, shrouds and reinforcing tape all use swept circles.
function tube(p, knots, r, dye, { rows = 4, width = 8, part = 3, ...options } = {}) {
  let point;
  const right = new T.Vector3(),
    tangent = new T.Vector3(),
    up = new T.Vector3();
  const base = new T.Vector3(0, 1, 0);
  p.sheet(
    width,
    rows,
    (u, v, i) => {
      if (!i) {
        point = profile(knots, v);
        const a = profile(knots, max(0, v - 0.001)),
          b = profile(knots, min(1, v + 0.001));
        tangent.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
        if (!v && Math.abs(base.dot(tangent)) > 0.85) base.set(1, 0, 0);
        right.crossVectors(tangent, base).normalize();
        up.crossVectors(right, tangent);
        base.copy(up);
      }
      const d = TAU * u,
        t = r * cos(d),
        w = r * sin(d);
      return [
        point[0] + up.x * t + right.x * w,
        point[1] + up.y * t + right.y * w,
        point[2] + up.z * t + right.z * w,
        dye,
        0.5,
        v,
        1,
        0,
      ];
    },
    { part, ...options },
  );
}

// Reinforce the first patch of cloth touched by each bridle leg.
// The two forward points differ because one paw extends further.
export function patches(s) {
  return [
    [
      [-3.881, -4.565, 3.009 * s],
      [-0.644, -0.7, 0.318 * s],
    ],
    s < 0
      ? [
          [-8.987, -6.473, -4.677],
          [-0.56, -0.82, 0.1],
        ]
      : [
          [-7.813, -6.612, 5.186],
          [-0.7, -0.69, -0.18],
        ],
    [
      [8.548, -3.747, 3.99 * s],
      [-0.15, -0.95, 0.29 * s],
    ],
    [
      [12.165, -4.762, 2.423 * s],
      [-0.08, -0.96, 0.25 * s],
    ],
  ];
}
function patch(p, pt, axis) {
  const n = new T.Vector3(...axis).normalize();
  const w = new T.Vector3(-n.y, n.x, 0).normalize(),
    h = new T.Vector3().crossVectors(n, w);
  p.sheet(
    12,
    4,
    (u, v) => {
      const c = new T.Vector3(...pt);
      const r = 0.309 * sin(v * PI);
      c.addScaledVector(w, r * cos(TAU * u)).addScaledVector(h, r * sin(TAU * u));
      c.addScaledVector(n, -0.025 + 0.146 * cos(PI * v));
      return [c.x, c.y, c.z, 5, 0.5, v, 0.834, 0];
    },
    {
      pin: true,
      steps: [
        [1, 1],
        [2, 2],
      ],
      part: 3,
    },
  );
}
function lines(p) {
  const short = [
    [1, 1],
    [2, 1],
    [2, 2],
  ];
  for (const side of sides) {
    for (const [point, n] of patches(side)) {
      const end = point.map((x, i) => x + 0.084 * (x - hitch[i]));
      tube(p, [hitch, point, end], 0.026, 9, { width: 8, rows: 2, steps: short });
      patch(p, point, n);
    }
  }
  // A unit tube will be carried from the ring down to the fixed bollard.
  p.sheet(
    8,
    16,
    (u, v) => {
      const a = u * TAU;
      return [v * ropeLength, 0.041 * cos(a), 0.041 * sin(a), 20, 0.5, 0.5, 1, 0];
    },
    {
      part: 2,
      steps: [
        [1, 1],
        [2, 2],
        [2, 4],
      ],
    },
  );
  // Sew eyes into an oval metal ring at the bridle junction.
  tube(
    p,
    seq(17, (i) => [hitch[0] + 0.332 * cos((i * TAU) / 16), hitch[1] + 0.245 * sin((i * TAU) / 16), 0]),
    0.055,
    1,
    { width: 8, rows: 16, steps: short },
  );
}

// One oversized fleece chaser, threaded onto the same swivel. Paper
// whiskers straddle the ring. The six bands follow the local arc length.
export const tabs = 14;
function chaser(p) {
  for (let side of sides) {
    for (let i = -1; i <= 1; i++) {
      const height = i * 0.973 - 0.29;
      tube(
        p,
        [
          [0.05, -0.19, 0],
          [-0.008, -0.16 + i * 0.072, side * 1.281],
          [0.18 + i * 0.216, height * 0.71, side * 2.52],
          [0.39 + side * 0.23, height, side * (i ? 3.047 : 3.56)],
        ],
        0.132,
        9,
        { part: 4, width: 8, rows: 8 },
      );
    }
  }
  p.sheet(
    16,
    tabs * 2,
    (u, v) => {
      const a = TAU * (u - 0.5);
      const w = 1.378 + 0.155 * v - 0.079 * cos(v * 11.62);
      const fold = dent(6 * v, 0.077);
      const x = (0.36 - 0.21 * smooth(0.0, 0.25, v)) * arc(cos(a), 0.687) * fold;
      const y = -tabs * v;
      const z = w * arc(sin(a), 0.517) * fold;
      return [x, y, z, [892 + 119 * u, 890 + 119 * v], u * 2, 6 * v, 0.8 + 0.2 * smooth(0, 0.14, v)];
    },
    { part: 4 },
  );
  // Gather the top under the swivel, and close the free hem. Both
  // caps inherit the first or last frame of the flexible strip.
  for (const k of [0, 1]) {
    p.sheet(
      16,
      4,
      (u, v) => {
        const a = TAU * (u - 0.5);
        const r = (1 - v) * dent(6 * k, 0.077);
        const w = 1.378 + 0.155 * k - 0.079 * cos(k * 11.62);
        const y = -tabs * k + (1 - 2 * k) * 0.121 * sin(v * PI * 0.5);
        return [
          (k ? 0.15 : 0.36) * arc(cos(a), 0.687) * r,
          y,
          w * arc(sin(a), 0.517) * r,
          [892 + 119 * u, 890 + 119 * k],
          u * 2,
          v,
          0.794 + 0.179 * k,
          0,
        ];
      },
      { part: 4, reverse: !!k },
    );
  }
}

export function kitePattern() {
  const cloth = new Pattern();
  head(cloth);
  body(cloth);
  feet(cloth);
  streamer(cloth);
  lines(cloth);
  chaser(cloth);
  return cloth.mesh();
}
