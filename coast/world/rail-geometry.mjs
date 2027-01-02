import * as T from '../vendor/engine.mjs';
import { sections, edgeStyle, edge, railHeight, panelCount, panelDivisions } from './kerbside.mjs';
import { randomStream } from '../core/math.mjs';

const STONE = 0,
  STEEL = 1,
  BEAM = 2,
  PAD = 3,
  WOOD = 4,
  LAMP = 5,
  ARM = 6,
  CONCRETE = 7,
  UNDERGROUND = 8;
const WHITE = 0xf5ecd9,
  TAN = 0xb89b78,
  FOAM = 0x84b9a6,
  DARK = 0x45382f;
const YELLOW = 0xf6b449,
  RED = 0xed5933;

class Details {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.uv = [];
    this.ix = [];
    this.outline = [];
  }
  face(a, b, c, d, side, color, tag, ao, u0, u1, t0, t1) {
    const i = this.p.length / 3;
    this.p.push(...a, ...b, ...c, ...d);
    // Derive the plane from the mean of the diagonals. This gives the
    // correct tilt even where the banking is unwinding over a crest.
    const x = c[0] - a[0],
      y = c[1] - a[1],
      z = c[2] - a[2];
    const u = d[0] - b[0],
      v = d[1] - b[1],
      w = d[2] - b[2];
    const nx = y * w - z * v,
      ny = z * u - x * w,
      nz = x * v - y * u;
    const magnitude = Math.hypot(nx, ny, nz);
    if (magnitude < 1e-8) throw Error('Degenerate guard panel');
    const k = -side / magnitude;
    const X = Math.round((nx * k + 1) * 127.5),
      Y = Math.round((ny * k + 1) * 127.5),
      Z = Math.round((nz * k + 1) * 127.5);
    const ink = [(color >> 16) & 255, (color >> 8) & 255, color & 255, tag];
    for (let j = 0; j < 4; j++) {
      this.c.push(...ink);
      const f = Array.isArray(ao) ? ao[Number(j >= 2)] : ao;
      this.n.push(X, Y, Z, Math.round(255 * f));
    }
    this.uv.push(u0, t0, u1, t0, u1, t1, u0, t1);
    if (side > 0) this.ix.push(i, i + 3, i + 2, i, i + 2, i + 1);
    else this.ix.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  // The dipped beams only see a few samples across a face. Share its
  // real edge vertices, retaining the opening between adjacent rails.
  cover(first, last = first) {
    this.outline.push(first, first + 1, last + 2, first, last + 2, last + 3);
  }
  finish(withShadow = false) {
    if (!this.ix.length) return;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normalAO', new T.Uint8BufferAttribute(this.n, 4, true));
    g.setAttribute('surface', new T.Uint8BufferAttribute(this.c, 4, true));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    if (withShadow) {
      g.userData.faces = this.ix.length;
      g.userData.shadow = this.outline.length;
      g.setIndex(this.ix.concat(this.outline));
      g.setDrawRange(0, this.ix.length);
    } else g.setIndex(this.ix);
    g.computeBoundingSphere();
    return g;
  }
}

function panel(g, a, b, from, to, ink, id, q0, q1, level = 1) {
  const [z, h] = from,
    [z1, h1] = to;
  g.face(a.at(z, h), b.at(z, h), b.at(z1, h1), a.at(z1, h1), a.side, ink, id, level, q0, q1, h, h1);
}
function run(g, a, b, shape, c, mode, u, v) {
  const first = g.p.length / 3;
  // Link the lower and upper lip of a steel blade, the front of
  // a timber, or the base and coping of a continuous wall.
  if (mode === STEEL) g.cover(first, first + 24);
  else if (mode === WOOD) g.cover(first + 4, first + 8);
  else {
    const top = first + (mode === PAD ? 3 : 4) * 4;
    g.cover(first, top - 4);
    g.cover(top);
  }
  for (let j = 0; j < shape.length - 1; j++) {
    const p = shape[j],
      q = shape[j + 1];
    panel(g, a, b, p, q, c, mode, u, v, [p[2] ?? 1, q[2] ?? 1]);
  }
}

// A post is vertical, while each rail sweeps the local grade. Either end
// of the post can be shifted toward the track for a catch fence return.
function pillar(g, e, out, low, h, w, d, c, style, lean = 0) {
  const p = [
    e.at(out - d / 2, low, -w / 2),
    e.at(out - d / 2, low, w / 2),
    e.at(out + d / 2, low, w / 2),
    e.at(out + d / 2, low, -w / 2),
  ];
  const first = g.p.length / 3;
  if (low < 0) g.cover(first);
  const top = p.map((v) => [v[0] + e.rx * lean, v[1] + h, v[2] + e.rz * lean]);
  for (let j = 0; j < 4; j++)
    g.face(
      p[j],
      p[(j + 1) % 4],
      top[(j + 1) % 4],
      top[j],
      e.side,
      c,
      style,
      [0.56, 0.97],
      0,
      w,
      low,
      low + h,
    );
  g.face(...top, e.side, c, style, 1, 0, w, 0, d);
}

function endCap(g, e, style, ink, start) {
  const cap = (front, back, c, tag) => {
    for (let k = 1; k < front.length; k++) {
      const [x, y] = front[k - 1],
        [u, v] = back[k - 1];
      const [a, b] = front[k],
        [r, q] = back[k];
      g.face(
        e.at(u, v),
        e.at(x, y),
        e.at(a, b),
        e.at(r, q),
        e.side * (start ? 1 : -1),
        c,
        tag,
        [0.7, 0.96],
        0,
        0.25,
        y,
        b,
      );
    }
  };
  const h = style.wall;
  if (style.blocks)
    cap(
      [
        [-0.002, -0.1],
        [0, 0.13],
        [0, 1.006],
        [0.075, h],
      ],
      [
        [0.76, -0.21],
        [0.75, 0.13],
        [0.719, 1.004],
        [0.645, h],
      ],
      ink,
      PAD,
    );
  else if (h)
    cap(
      [
        [-0.005, -0.102],
        [0, 0.17],
        [0.038, 0.29],
        [0.042, h - 0.052],
        [0.084, h],
      ],
      [
        [0.466, -0.21],
        [0.46, 0.17],
        [0.456, 0.29],
        [0.442, h - 0.046],
        [0.395, h],
      ],
      style.dark ? 0x95836c : style.stone ? 0xd7c7af : 0xd4d1c5,
      style.stone ? STONE : CONCRETE,
    );
  else if (style.timber)
    for (const y of [0.284, 0.7])
      cap(
        [
          [0, y],
          [0, y + 0.18],
          [0.031, y + 0.21],
        ],
        [
          [0.137, y],
          [0.137, y + 0.18],
          [0.137, y + 0.21],
        ],
        0x835534,
        WOOD,
      );
}

function marker(g, e, h, sign) {
  const at = e.at;
  const out = 0.203;
  const a = h + 0.115;
  pillar(g, e, out, h - 0.106, 0.394, 0.122, 0.096, WHITE, BEAM);
  g.face(
    at(out - 0.051, a - 0.038, -0.053),
    at(out - 0.051, a - 0.038, 0.053),
    at(out - 0.051, a + 0.118, 0.053),
    at(out - 0.051, a + 0.118, -0.053),
    e.side,
    sign > 0 ? YELLOW : RED,
    LAMP,
    1,
    0,
    1,
    0,
    1,
  );
  // Oncoming face is visible even at shallow angles.
  g.face(
    at(out + 0.041, a - 0.031, -0.064),
    at(out - 0.041, a - 0.031, -0.064),
    at(out - 0.041, a + 0.118, -0.064),
    at(out + 0.041, a + 0.118, -0.064),
    e.side,
    sign > 0 ? YELLOW : RED,
    LAMP,
    1,
    0,
    1,
    0,
    1,
  );
}

function concrete(g, a, b, style, x, y, block) {
  const h = style.wall;
  const c = style.dark ? 0x95836c : style.stone ? 0xd7c7af : style.underground ? 0x999185 : 0xd4d1c5;
  const tag = style.stone ? STONE : style.underground ? UNDERGROUND : CONCRETE;
  const p = [
    [-0.005, -0.102, 0.31],
    [0, 0.17, 0.64],
    [0.038, 0.29, 0.79],
    [0.042, h - 0.052, 0.94],
    [0.084, h],
    [0.395, h],
    [0.442, h - 0.046, 0.91],
    [0.466, -0.21, 0.43],
  ];
  run(g, a, b, p, c, tag, x, y);
  if (block)
    panel(
      g,
      a,
      b,
      [0.011, h - 0.169],
      [0.022, h - 0.069],
      block,
      style.underground ? UNDERGROUND : BEAM,
      x,
      y,
    );
}

function cushion(g, a, b, x, y, c) {
  const shape = [
    [-0.002, -0.1, 0.26],
    [0, 0.13, 0.67],
    [0, 1.006, 0.96],
    [0.075, 1.064],
    [0.645, 1.064],
    [0.719, 1.004],
    [0.76, -0.21, 0.46],
  ];
  run(g, a, b, shape, c, PAD, x, y);
  panel(g, a, b, [-0.018, 0.269], [-0.018, 0.312], DARK, BEAM, x, y, 0.76);
  panel(g, a, b, [-0.018, 0.792], [-0.018, 0.835], DARK, BEAM, x, y, 0.76);
}
function guard(g, a, b, style, x, y) {
  const ink = style.dark ? 0x876552 : style.wood ? 0xb2ac9f : 0xa9a9a3;
  for (let j = 0; j < style.rails; j++) {
    const h = style.rails === 1 ? 0.471 : 0.093 + 0.321 * j;
    // Profile of the folded rail, including the polished ridges and
    // recessed bolt line. This is solid geometry, even at grazing angles.
    const shape = [
      [0.082, h, 0.64],
      [0, h + 0.059, 0.94],
      [0.003, h + 0.097],
      [0.063, h + 0.154, 0.6],
      [0.063, h + 0.186, 0.62],
      [0.003, h + 0.238],
      [0.003, h + 0.276, 0.97],
      [0.074, h + 0.325, 0.94],
    ];
    run(g, a, b, shape, ink, STEEL, x, y);
  }
}
function timber(g, a, b, x, y) {
  for (let k = 0; k < 2; k++) {
    const h = 0.284 + k * 0.416;
    const p = [
      [0.116, h, 0.41],
      [0, h, 0.67],
      [0, h + 0.18],
      [0.031, h + 0.21],
      [0.137, h + 0.21],
      [0.137, h, 0.46],
    ];
    run(g, a, b, p, k ? 0xa27246 : 0x8e6847, WOOD, x, y);
  }
}
function screen(wire, a, b, h, f, x, y) {
  const z = 0.244,
    lip = 0.429;
  panel(wire, a, b, [z, h], [z, h + f], 0xffffff, 0, x, y);
  panel(wire, a, b, [z, h + f], [z - lip, h + f + 0.62], 0xffffff, 0, x, y);
}
function fencePost(g, e, h, f) {
  pillar(g, e, 0.356, h - 0.27, f + 0.3, 0.102, 0.129, 0x77726a, ARM);
  pillar(g, e, 0.356, h + f, 0.641, 0.099, 0.133, 0x77726a, ARM, -0.429);
  pillar(g, e, 0.354, h - 0.141, 0.39, 0.17, 0.18, 0x817968, ARM);
}

export function kerbMeshes(road, withShadow = false) {
  const rng = randomStream(73352);
  const n = Math.ceil(road.length / 98);
  const tiles = Array.from({ length: n }, () => ({ metal: new Details(), weave: new Details() }));
  for (const side of [-1, 1]) {
    const list = sections(side);
    for (let i = 0; i < list.length; i++) {
      const [start, name] = list[i],
        end = list[i + 1]?.[0] ?? road.length,
        style = edgeStyle[name];
      const height = railHeight(style);
      const segments = panelCount(start, end, style),
        size = (end - start) / segments;
      let a = edge(road, start, side);
      for (let j = 0; j < segments; j++) {
        const s = start + size * j;
        const tile = tiles[Math.min(n - 1, Math.floor(((s + size / 2) * n) / road.length))];
        const g = tile.metal;
        const h = style.fence;
        const ink = style.blocks ? [FOAM, WHITE, WHITE, FOAM, DARK, DARK][Math.floor(j / 2) % 6] : 0;
        if (!j) {
          if (h) fencePost(g, a, height, h);
          if (!style.wall)
            pillar(
              g,
              a,
              style.timber ? 0.244 : 0.198,
              -0.163,
              height + 0.151,
              0.15,
              0.161,
              style.timber || style.wood ? 0x76503b : 0x696660,
              style.timber || style.wood ? WOOD : ARM,
            );
          endCap(g, a, style, ink, true);
        }
        const repeat = panelDivisions(road, s, size);
        let dist = 0;
        for (let k = 0; k < repeat; k++) {
          const x = j + k / repeat,
            y = j + (k + 1) / repeat;
          const next = k + 1 === repeat && j + 1 === segments ? end : start + y * size;
          const b = edge(road, next, side);
          if (style.blocks) cushion(g, a, b, x, y, ink);
          else if (style.wall) concrete(g, a, b, style, x, y, style.underground ? (j % 4 ? TAN : WHITE) : 0);
          else if (style.timber) timber(g, a, b, x, y);
          else guard(g, a, b, style, x, y);
          if (h) screen(tile.weave, a, b, height, h, size * x, size * y);
          dist += Math.hypot(a.x - b.x, a.z - b.z);
          a = b;
        }
        if (h && (style.wall || j % 2 || j + 1 === segments)) fencePost(g, a, height, h);
        if (j + 1 === segments) endCap(g, a, style, ink, false);
        if (!style.wall) {
          const c = style.wood || style.timber ? (rng() < 0.51 ? 0x72513b : 0x815e44) : 0x696660;
          const z = style.timber ? 0.244 : 0.198,
            w = style.timber ? 0.213 : 0.154;
          pillar(g, a, z, -0.163, height + 0.151, w, w * 1.03, c, style.wood || style.timber ? WOOD : ARM);
          if (!style.timber) {
            pillar(g, a, 0.108, height - 0.294, 0.243, 0.112, 0.14, 0x504a41, ARM);
          }
          if (!h && dist > 1 && j % (style.timber ? 6 : 5) === 0) marker(g, a, height, side);
        }
      }
    }
  }
  return tiles.map(({ metal, weave }) => ({ metal: metal.finish(withShadow), weave: weave.finish() }));
}
