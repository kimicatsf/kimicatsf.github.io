// Golden Gate motif, over the coastal approach to the hairpin. Nominal
// tower height, spacing, side spans, deck and cable widths follow the
// district's published dimensions. The approach and geography are local
// to this track. Station 0 here is under the arch, not the start line.
import { deckPosts, cableMarkers, navalLights, pierLights } from '../../../coast/world/gateLight.mjs';
import { paint, glow, STEEL, CONCRETE, PAINT, RUST } from './kit.mjs';

import {
  CROSSING,
  BEARING,
  ANCHOR,
  TOWER,
  FAR,
  END,
  cableZ,
  deckY,
  cableY,
} from '../../../coast/world/span.mjs';
const orange = paint(0xcc3d20, STEEL, 0.46, 0.31, 0.2);
const cap = paint(0xe25226, STEEL, 0.39, 0.22, 0.25);
const ox = paint(0x9d2c1b, STEEL, 0.64, 0.49, 0.2);
const beam = paint(0xb83621, STEEL, 0.51, 0.21, 0.13);
const deep = paint(0x78251c, RUST, 0.61, 0.26);
const flash = paint(0xe46537, PAINT, 0.37, 0.16, 0.23);
const gray = paint(0xb2a594, CONCRETE, 0.78, 0.84);
const stone = paint(0xd9c7ab, CONCRETE, 0.81, 0.68);
const foot = paint(0x786655, CONCRETE, 0.96, 0.96);
const brass = paint(0x703524, PAINT, 0.39, 0.51, 0.57);

const lamp = glow(0xffdaa5, 4.3);
const beacon = paint(0xff2f19, 10, 0.21, 0, 0, 24);

export function gateBase(town, name, flags = {}) {
  const a = town.road.frame(CROSSING);
  return town.batch(name, { water: true, ...flags }).pivot(a.x, 0, a.z, BEARING);
}
function tower(town, at, near) {
  const tower = gateBase(town, near ? 'South tower' : 'Marin tower', { cast: near });
  const p = tower.pivot(at);
  const d = gateBase(town, 'Portal bevels', {
    to: near ? 1140 : 620,
    probe: false,
    cast: false,
    water: false,
  }).pivot(at);
  const zCenter = (y) => 17.1 - y * 0.01285;
  const width = (y) => 10 - y * 0.025;
  // Wave fender, cap, central pier block and two tapered shoes.
  p.tube([0, -8, 0], [0, 5.1, 0], 26.6, foot, 28, 26.17);
  p.tube([0, 4.9, 0], [0, 5.7, 0], 26.59, gray, 28, 26.59);
  p.box(0, 6.4, 0, 21.5, 8.4, 46, foot);
  p.box(0, 10.78, 0, 21.9, 0.85, 46.6, gray);
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2;
    p.box(Math.sin(a) * 26.3, 2.93, Math.cos(a) * 26.3, 0.74, 5.2, 0.74, brass);
  }
  for (const side of [-1, 1]) {
    const z = side * zCenter(13);
    p.box(0, 12.6, z, 18.9, 3.42, 12.8, gray);
    p.box(0, 14.36, z, 19.44, 0.5, 13.58, stone);
    p.box(0, 16.42, z, 16.18, 3.83, 10.9, ox);
    // The legs step back every time a portal narrows. Taper the faces
    // separately to keep the long vertical highlights uninterrupted.
    const y = [18, 64, 74.81, 110.51, 152.94, 189.62, 221.71, 226.24];
    for (let i = 1; i < y.length; i++) {
      const l = 17.33 - i * 1.62;
      const a = y[i - 1],
        b = y[i];
      const corner = [];
      for (let k = 0; k < 8; k++) {
        const h = k & 2 ? b : a;
        corner.push([(k & 1 ? 0.5 : -0.5) * l, h, side * zCenter(h) + (k & 4 ? 0.5 : -0.5) * width(h)]);
      }
      p.block(corner, orange);
      if (i < 7) {
        const zz = side * zCenter(b);
        p.box(0, b - 0.395, zz, l + 0.64, 0.79, width(b) + 0.54, cap);
        p.box(0, b - 0.849, zz, l + 0.25, 0.2, width(b) + 0.23, ox);
        for (const sign of [-1, 1]) {
          for (const edge of [-1, 1]) {
            const pos = (h) => [
              sign * (l * 0.5 - 0.07),
              h,
              side * zCenter(h) + edge * (width(h) * 0.5 - 0.16),
            ];
            d.beam(pos(a + 0.05), pos(b - 0.43), 0.36, 0.39, cap);
          }
        }
      }
      for (let h = a + 5.1; h < b - 1.2; h += 5.12) {
        d.box(0, h, side * zCenter(h), l + 0.14, 0.16, width(h) + 0.13, ox);
      }
    }
    const head = zCenter(226) * side;
    p.box(0, 225.2, head, 7.87, 2.22, 5.34, beam);
    p.box(0, 226.29, head, 8.12, 0.32, 5.62, cap);
    p.tube([0, 226.42, head], [0, 228.41, head], 0.38, brass, 6, 0.27);
    p.box(0, 228.58, head, 0.85, 0.86, 0.86, beacon);
  }
  // Below the roadway two X braces link the steel feet.
  const brace = (i, h, sign) => {
    const z = zCenter(h) - 3.2;
    const y = h + 21.1,
      zb = zCenter(y) - 3.2;
    p.beam([i, h, sign * z], [i, y, -sign * zb], 2.47, 2.84, beam);
    d.beam([i, h - 0.94, sign * z], [i, y - 0.94, -sign * zb], 0.64, 3.32, cap);
  };
  for (const i of [-3.84, 3.84])
    for (const sign of [-1, 1]) for (const h of [18.21, 40.11]) brace(i, h, sign);
  p.box(0, 39.92, 0, 11.39, 2.09, 25.46, ox);
  p.box(0, 64.7, 0, 13.82, 7.1, 26.88, beam);
  p.box(0, 69.8, 0, 12.32, 3.19, 26.88, cap);
  // Stepped shoulders and fluted crossbeams at each of the four portals.
  for (const [h, rise, depth] of [
    [109.34, 11.2, 9.12],
    [151.24, 10.8, 7.97],
    [188.42, 10.4, 6.98],
    [220.92, 8.58, 5.11],
  ]) {
    const w = 2 * zCenter(h) - width(h) + 0.22;
    p.box(0, h, 0, depth, rise, w, beam);
    p.box(0, h + rise * 0.5 - 0.17, 0, depth + 0.68, 0.57, w + 0.2, cap);
    p.box(0, h - rise * 0.5 + 0.12, 0, depth + 0.68, 0.44, w + 0.2, ox);
    for (const side of [-1, 1]) {
      for (let j = 0; j < 4; j++) {
        const ww = 3.97 - j * 0.81;
        p.box(
          0,
          h - rise * 0.5 - 0.44 - 1.02 * j,
          side * (w - ww) * 0.5,
          depth + 0.15 - j * 0.04,
          1.12,
          ww,
          beam,
        );
      }
      for (let j = 0; j < 10; j++) {
        const z = (j / 10 - 0.5) * w;
        const step = w / 10;
        const x = side * depth * 0.5;
        d.beam([x, h, z], [x + 0.54 * side, h, z + step * 0.5], rise - 0.85, 0.21, cap);
        d.beam([x + 0.54 * side, h, z + step * 0.5], [x, h, z + step], rise - 0.85, 0.21, ox);
      }
    }
  }
  p.box(0, 226.72, 0, 3.17, 0.64, 2 * zCenter(226), cap);
}

// Elevation of the steel road box is measured at its upper surface.
// The familiar V lattice below it has a nine-metre depth. The near end
// gets bottom cross-bracing, utility conduits and a service catwalk.
function span(town, a, b, n, { approach = false, close = false, name = 'Deck' } = {}) {
  const q = gateBase(town, name, { cast: a < 560 });
  const trim = gateBase(town, 'Maintenance aisle', {
    to: close ? 531 : 717,
    cast: close,
    probe: false,
    water: false,
  });
  const road = paint(0x504d4b, 19, 0.82, 0.51);
  const d = (b - a) / n;
  function panel(p, x0, x1, h0, h1, z, w, col) {
    const v = [];
    for (let i = 0; i < 8; i++) {
      const t = i & 1 ? x1 : x0;
      v.push([t, deckY(t) + (i & 2 ? h1 : h0), z + w * (i & 4 ? 0.5 : -0.5)]);
    }
    p.block(v, col);
  }
  const bottom = approach ? -8.57 : -8.78;
  for (let j = 0; j < n; j++) {
    const t = a + j * d,
      f = t + d,
      m = t + d / 2;
    if (j % 4 === 0) {
      const end = Math.min(b, t + d * 4);
      panel(q, t, end, -1.63, 0.01, 0, 27.42, [deep, deep, deep, road, beam, beam]);
      // One foot wide by 32 inches high. The physical divider is centered for 3–3 traffic.
      panel(q, t, end, -0.015, 0.823, 0, 0.3048, gray);
      panel(q, t, end, 0.801, 0.835, 0, 0.311, stone);
      panel(q, t, end, bottom - 1, bottom - 0.42, 0, 24.47, deep);
      for (const s of [-1, 1]) {
        panel(q, t, end, bottom - 0.49, bottom + 0.41, s * 12.07, 1.06, orange);
        panel(q, t, end, -2.1, -1.02, s * 12.07, 1.31, orange);
        panel(q, t, end, -0.18, 1.05, s * 13.48, 0.4, beam);
        panel(q, t, end, 0.94, 1.24, s * 13.48, 0.63, cap);
        panel(q, t, end, -0.05, 0.58, s * 9.63, 0.46, cap);
        if (close) {
          panel(trim, t, end, bottom - 0.95, bottom - 0.69, s * 12.27, 1.31, cap);
          panel(trim, t, end, -1.09, -0.75, s * 13.8, 0.29, flash);
          for (const z of [3.7, 7.32, 10.95]) {
            trim.tube(
              [t, deckY(t) + bottom - 1.24, s * z],
              [end, deckY(end) + bottom - 1.24, s * z],
              0.224,
              brass,
              5,
              0.224,
              false,
            );
          }
        }
      }
    }
    for (const s of [-1, 1]) {
      const z = s * 12.01;
      const p = (x, e) => [x, deckY(x) + e, z];
      q.beam(p(t, bottom), p(m, -1.65), 0.738, 0.84, beam);
      q.beam(p(m, -1.65), p(f, bottom), 0.738, 0.84, beam);
      q.beam(p(t, bottom), p(t, -1.16), 0.66, 0.77, orange);
      if (!approach) {
        // At a distance the suspender pair reads as one fine silhouette.
        const c = cableY(t),
          y = deckY(t) + 0.42;
        if (c > y + 0.8) {
          if (close) {
            trim.box(t, c, s * cableZ, 0.84, 1.39, 1.34, cap);
            trim.box(t, y + 0.5, s * cableZ, 0.42, 1.77, 0.54, ox);
          }
        }
      }
      if (close) {
        for (const k of [0, 0.5]) {
          trim.box(t + k * d, deckY(t + k * d) + 0.74, s * 13.6, 0.19, 1.78, 0.31, flash);
        }
        trim.beam(
          [t, deckY(t) + bottom - 1.2, -12 * s],
          [f, deckY(f) + bottom - 1.2, 12 * s],
          0.38,
          0.56,
          beam,
        );
        trim.box(t, deckY(t) - 1.01, 13.47 * s, 0.216, 2.64, 0.74, orange);
        trim.box(m, deckY(m) - 1.82, s * 12.18, 2.18, 1.36, 1.4, cap);
      }
    }
    if (close) {
      trim.box(t, deckY(t) + bottom - 1.08, 0, 0.89, 0.72, 26.06, beam);
      trim.box(t, deckY(t) + bottom - 1.39, 0, 1.021, 0.205, 26.1, orange);
      for (const z of [-11.6, -3.5, 3.5, 11.6]) trim.box(t, deckY(t) + bottom - 1.51, z, 1.2, 0.44, 1.23, ox);
    }
  }
}

function anchor(town, t, role) {
  const p = gateBase(town, role).pivot(t);
  const y = deckY(t);
  const a = gateBase(town, 'Anchor stonework', { water: false, to: 515, probe: false }).pivot(t);
  const top = y + 7.16;
  for (const s of [-1, 1]) {
    const z = s * 13.7;
    // Tall stepped Art Deco concrete struts at either side of the arch.
    p.box(0, (top - 5) * 0.5, z, 6.56, top + 5, 5.53, gray);
    p.box(0.11, top - 0.3, z, 6.89, 1.73, 5.88, stone);
    p.box(-0.27, top + 1, z, 4.82, 1.84, 4.74, gray);
    p.box(-0.47, top + 2.33, z, 3.23, 1.34, 3.47, stone);
    for (const k of [-1, 1]) {
      p.box(k * 3.6, (y + 2) * 0.5, z, 1.05, y + 7, 4.46, stone);
      p.box(k * 3.27, y + 4.14, z, 0.39, 4.53, 0.74, brass);
      a.box(k * 3.34, y + 4.35, z, 0.41, 3.71, 0.31, lamp);
      for (const u of [-1, 1]) {
        a.box(k * 3.46, (y - 2) * 0.5, z + 1.57 * u, 1.51, y + 9, 0.44, gray);
        a.box(k * 2.17, (top - 9) * 0.5, z + 2.683 * u, 0.68, top + 9, 0.83, stone);
      }
    }
    a.box(-0.58, top + 3.16, z, 3.55, 0.66, 3.71, foot);
    a.box(0.18, top - 6.78, z + 2.81 * s, 0.92, 11.81, 0.29, foot);
    p.box(0.14, 12.41, z, 8.37, 26.74, 7.54, gray);
    p.box(0.14, 26.14, z, 8.86, 0.79, 7.86, stone);
  }
  p.box(0, 28.07, 0, 5.97, 16.42, 25.2, gray);
  p.box(0, 60.18, 0, 5.7, 4.34, 26.21, gray);
  p.box(0.14, 35.81, 0, 6.88, 1.27, 24.56, stone);
  p.box(0.14, 58.2, 0, 6.2, 0.49, 24.56, stone);
  for (const s of [-1, 1]) p.box(0, 47.61, 10.54 * s, 5.28, 26.82, 2.9, stone);
}

function truss(town) {
  const p = gateBase(town, 'Fort Point arch', { water: true });
  const q = gateBase(town, 'Arch lattice', { water: false, probe: false, to: 450 });
  const n = 22,
    w = ANCHOR - 2.89;
  const height = (t, k = 0) => 52.47 - 27.17 * (t / w) ** 2 + k * (4.13 + 1.18 * (t / w) ** 2);
  for (let i = 0; i < n; i++) {
    const t = ((2 * i) / n - 1) * w,
      end = ((2 * (i + 1)) / n - 1) * w;
    for (const sign of [-1, 1]) {
      const z = sign * 11.247;
      const a = [t, height(t), z],
        b = [end, height(end), z];
      const c = [t, height(t, 1), z],
        d = [end, height(end, 1), z];
      // Iron arch flanges and triangular fill, and tall spandrel posts.
      p.beam(a, b, 0.97, 1.11, orange);
      p.beam(c, d, 1.04, 1.29, orange);
      p.beam(a, c, 0.48, 0.62, ox);
      p.beam(...(i % 2 ? [a, d] : [b, c]), 0.47, 0.46, beam);
      if (i % 2 === 0) p.beam(c, [t, deckY(t) - 8.12, z], 0.82, 0.78, orange);
      if (i % 2 === 1 && height(t, 1) < 47.2) {
        p.beam(
          [t + (t > 0 ? 1 : -1) * (end - t), height(t, 1), z],
          [t - (t > 0 ? 1 : -1) * (end - t), deckY(t) - 8.68, z],
          0.49,
          0.55,
          beam,
        );
      }
      q.beam([t, a[1] - 0.45, z], [end, b[1] - 0.45, z], 0.34, 1.68, cap);
      q.beam([t, c[1] + 0.48, z], [end, d[1] + 0.48, z], 0.27, 1.67, cap);
      for (const k of [-1, 1]) {
        q.box(t, a[1], z + k * 0.57, 1.02, 1.04, 0.21, ox);
        q.box(t, c[1], z + k * 0.64, 1.09, 1.13, 0.24, ox);
      }
      q.beam(a, [end, b[1], -z], 0.44, 0.47, beam);
      q.beam(c, [end, d[1], -z], 0.28, 0.41, ox);
    }
    q.box(t, height(t), 0, 0.59, 0.74, 22.66, beam);
    if (i % 2 === 0) {
      q.box(t, height(t, 1), 0, 0.94, 0.84, 22.57, beam);
      for (const side of [-1, 1]) {
        q.beam([t, height(t), side * 10.75], [t, height(t, 1), 0], 0.45, 0.41, orange);
      }
    }
  }
}

// Paired road lamps and the red outline lights above the main cable.
// A vertical signal below midspan marks the shipping channel.
function illumination(town) {
  const p = gateBase(town, 'Navigation lights', { cast: false });
  const sodium = glow(0xffad56, 11.8);
  const lenses = { green: glow(0x43ffaa, 11.4), white: glow(0xfff9dc, 14.25), red: glow(0xff1a0b, 9.6) };
  for (const t of deckPosts) {
    const y = deckY(t);
    for (const s of [-1, 1]) {
      const k = 10.23 * s;
      p.tube([t, y, k], [t, y + 8.53, k], 0.167, ox, 6, 0.096, false);
      p.tube([t, y, k], [t, y + 1.47, k], 0.225, brass, 6, 0.17, false);
      p.beam([t, y + 8.53, k], [t, y + 9.18, k - 1.36 * s], 0.169, 0.169, orange);
      p.box(t, y + 9.12, k - 1.64 * s, 0.47, 0.26, 1.08, brass);
      p.box(t, y + 8.97, k - 1.64 * s, 0.38, 0.206, 0.88, sodium);
    }
  }
  for (const [x, y, z] of cableMarkers) {
    p.box(x, y - 0.488, z, 0.553, 0.746, 0.47, brass);
    p.box(x, y, z, 0.484, 0.467, 0.461, lenses.red);
  }
  for (const [x, y, z, ink] of navalLights) {
    p.box(x, y + 0.49, z - 0.467 * Math.sign(z), 0.41, 2.09, 0.4, brass);
    p.box(x, y, z, 0.626, 0.631, 0.691, lenses[ink]);
  }
  for (const [x, y, z, ink] of pierLights) {
    p.tube([x, y - 1.15, z], [x, y, z], 0.14, brass, 8);
    p.tube([x, y, z], [x, y + 0.32, z], 0.233, lenses[ink], 8);
  }
  // A bank of uplights at the foot and on the deck of each leg.
  const glass = glow(0xffb56e, 6.81);
  for (const x of [TOWER, FAR])
    for (const sign of [-1, 1]) {
      for (const row of [1, 0]) {
        const y = row ? deckY(x) + 0.4 : 14.79;
        for (const s of [-1, 1])
          for (let j = -1; j <= 1; j++) {
            const q = p.pivot(
              x + s * (row ? 8.492 : 9.426),
              y,
              sign * (row ? 15.499 : 16.638) + j * 1.799,
              0,
              s * 0.29,
            );
            const ledge = sign * (row ? 15.499 : 16.638) + j * 1.799;
            const base = row ? 8.51 : 9.43;
            p.box(x + s * (base - 1.432), y - 0.525, ledge, 4.091, 0.33, 0.587, ox);
            p.beam(
              [x + s * (base - 3.4), y - 2.683, ledge],
              [x + s * base, y - 0.514, ledge],
              0.234,
              0.236,
              brass,
            );
            q.box(0, -0.221, 0, 1.667, 0.279, 0.591, brass);
            q.tube([0, -0.162, 0], [0, 0.284, 0], 0.225, ox, 9, 0.322);
            q.tube([0, 0.284, 0], [0, 0.317, 0], 0.287, glass, 9);
          }
      }
    }
}
export function drawGate(town) {
  illumination(town);
  tower(town, TOWER, true);
  tower(town, FAR, false);
  anchor(town, ANCHOR, 'South anchorage');
  anchor(town, -ANCHOR, 'Presidio abutment');
  anchor(town, END, 'Marin anchorage');
  span(town, -234, -ANCHOR, 12, { approach: true, close: true, name: 'Lincoln approach' });
  span(town, -ANCHOR, ANCHOR, 12, { approach: true, close: true, name: 'Arch deck' });
  span(town, ANCHOR, TOWER, 23, { close: true, name: 'San Francisco side span' });
  for (let i = 0; i < 4; i++) {
    span(town, TOWER + i * 320, TOWER + (i + 1) * 320, 21, { name: 'Main span ' + (i + 1) });
  }
  span(town, FAR, END, 23, { name: 'Marin side span' });
  truss(town);
  approach(town);
  // Opposite portal in the Marin cut, deep enough to hide the return loop.
  const outside = gateBase(town, 'North cut', { cast: false, water: false, probe: false }).pivot(
    2015,
    deckY(2015),
    0,
    Math.PI,
  );
  outside.box(-18, 0, 0, 36, 23, 33, gray);
  outside.box(-1.85, 11.37, 0, 5.9, 0.81, 34, stone);
  outside.box(-1.51, 10.56, 0, 5.1, 0.32, 33.66, foot);
  for (const z of [-14.71, 0, 14.71]) {
    outside.box(0.44, 4.6, z, 2.19, 11.46, z === 0 ? 0.751 : 2.688, stone);
    if (z) {
      outside.box(0.86, 10.232, z, 2.47, 0.683, 3.192, gray);
      outside.box(0.883, 11.193, z, 2.427, 1.368, 2.316, stone);
      outside.box(0.957, 12.1, z, 2.681, 0.437, 2.613, foot);
    }
  }
  for (const s of [-1, 1]) {
    const z = 6.78 * s;
    outside.box(0, 2.2, z, 0.8, 6.1, 12.46, paint(0x100d0c));
    outside.box(0, 3.7, 14.6 * s, 2.72, 14, 2.93, stone);
    for (let i = 0; i < 14; i++) {
      const arc = (j) => [
        0.436,
        4.16 + 2.81 * Math.sin((j * Math.PI) / 14),
        z + 6.26 * Math.cos((j * Math.PI) / 14),
      ];
      outside.beam(arc(i), arc(i + 1), 0.68, 0.87, stone);
      outside.face([[0.411, 4.04, z], arc(i + 1), arc(i)], paint(0x100d0c));
    }
  }
}

// The road disappears through twin cuts into the Presidio ridge.
function approach(town) {
  const p = gateBase(town, 'Presidio tunnel portals', { water: false });
  const y = deckY(-216);
  const shade = paint(0x100d0c, 0, 1);
  p.box(-217, y - 5.58, 0, 10.81, 27.5, 36.02, gray);
  p.box(-212, y + 9.13, 0, 3.72, 3.17, 36.82, stone);
  p.box(-211.78, y + 10.91, 0, 3.92, 0.45, 37.87, foot);
  for (const k of [-1, 1]) {
    const v = k * 6.78;
    p.box(-211.6, y + 2.13, v, 0.91, 5.81, 12.42, shade);
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * Math.PI;
      const point = (t) => [-211.03, y + 4.14 + 2.81 * Math.sin(t), v + 6.25 * Math.cos(t)];
      if (i < 14) {
        const b = ((i + 1) / 14) * Math.PI;
        p.beam(point(a), point(b), 0.56, 0.62, stone);
        p.face([[-211.22, y + 3.88, v], point(b), point(a)], shade);
      }
    }
    p.box(-211.46, y + 3.81, k * 14.77, 3.14, 13.66, 2.71, stone);
    p.box(-211.46, y + 3.41, k * 16.56, 2.69, 13.04, 1.12, foot);
    for (const i of [0, 1, 2]) p.box(-210.83, y + 3.77, k * 14.85 + 0.4 * (i - 1), 2.06, 12.88, 0.24, gray);
    // Short approach piers and the cross-braces below the deck.
    for (const x of [-184, -136]) {
      const h = deckY(x) - 9;
      p.box(x, h - 14, 11.29 * k, 3.7, 28.31, 4.04, gray);
      p.box(x, h - 0.78, 11.29 * k, 5.09, 1.72, 5.62, stone);
    }
  }
}
