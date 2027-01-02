import { base, branch, blend, WOOD, BLOOM } from './ink.mjs';
import { TAU, smooth } from '../../../coast/core/math.mjs';

export function sage(p, large) {
  const R = (a, b) => p.range(a, b);
  function split(o, angle, len, w, order, light) {
    let a = o;
    const count = order === 0 ? 9 : 6;
    for (let j = 0; j < count; j++) {
      const f = j / count;
      angle = angle * 0.912 + R(-0.24, 0.24);
      const b = branch(a, angle, (len * R(0.64, 1.3)) / count);
      p.line(a, b, w, w * 0.87, light * 0.64, WOOD);
      if (j > 0) {
        const side = j % 2 === 0 ? -1 : 1;
        if (order) {
          split(
            b,
            angle + side * R(0.56, 1.24),
            len * R(0.38, 0.85) * (1 - f * 0.51),
            w * 0.57,
            order - 1,
            light * R(0.87, 1.13),
          );
          if (order === 2 && j > 1 && R(0, 1) < 0.86)
            split(a, angle - side * R(0.42, 0.89), len * 0.52, w * 0.59, order - 1, light);
        }
        if (!order || j > 3) {
          for (const s of [-1, 1]) {
            const dir = angle + s * R(0.39, 1.14);
            const length = large ? R(32, 70) : R(44, 83);
            const tone = R(0.59, 1.12) * light * (0.77 + 0.31 * f);
            p.leaf(
              blend(a, b, R(0.23, 0.92)),
              dir,
              length,
              length * (large ? R(0.131, 0.32) : R(0.038, 0.131)),
              R(-0.55, 0.35),
              tone,
              0.026,
              large ? 0.54 : 0.83,
              5,
            );
          }
        }
      }
      a = b;
      w *= 0.889;
    }
  }
  const n = large ? 2 : 3;
  for (let i = 0; i < n; i++)
    split(base, (i / (n - 1) - 0.5) * 1.81, R(527, 780), R(6, 10), 2, R(0.62, 0.88));
}
export function fern(p) {
  const R = (a, b) => p.range(a, b);
  let a = base;
  for (let j = 0; j < 34; j++) {
    const f = j / 34;
    const b = { x: 6 * Math.sin(5 * f), y: 30 + 30 * j };
    p.line(a, b, 6 * (1 - f) + 1, 6 * (1 - f) + 0.8, 0.88, 0.185);
    if (j > 2)
      for (const side of [-1, 1]) {
        let q = blend(a, b, R(0, 1)),
          d = side * R(0.81, 1.51) * (1 - 0.42 * f);
        const len = (1 - f ** 1.7) * R(144, 254);
        const n = Math.round(len / 14) + 1;
        for (let i = 0; i < n; i++) {
          d += R(-0.051, 0.051);
          const v = branch(q, d, len / n);
          const tone = R(0.59, 0.89);
          p.line(q, v, 2, 1.7, tone);
          for (const s of [-1, 1]) {
            const leaf = len * 0.151 * (1 - i / n) + 7;
            p.leaf(
              v,
              d + s * R(0.84, 1.28),
              leaf,
              R(3.9, 7.6),
              -s * 0.26,
              tone * R(0.71, 1.18),
              0.023,
              0.46,
              3,
            );
          }
          q = v;
        }
      }
    a = b;
  }
}
export function buckwheat(p) {
  const R = (a, b) => p.range(a, b);
  function tuft(o, r) {
    for (let k = 0; k < 37; k++) {
      const tip = branch(o, R(-1.61, 1.61), r * R(0.39, 1.1));
      p.line(o, tip, 1, 2, 0.61, WOOD);
      const shade = R(0.45, 1.09);
      for (let i = 0; i < 8; i++) {
        const v = branch(tip, R(0, TAU), R(2, 13));
        p.line(tip, v, R(2.1, 4.4), R(3.1, 5.2), shade * R(0.64, 1.15), BLOOM);
      }
    }
  }
  function limb(o, d, len, order) {
    let a = o;
    for (let j = 0; j < 7; j++) {
      const b = branch(a, d, len / 7);
      const tone = R(0.52, 0.95);
      p.line(a, b, order * 2.2 + 1.8, order * 1.9 + 1.7, tone * 0.79, WOOD);
      if (j > 0 && j < 6) {
        const side = j % 2 ? 1 : -1;
        if (order && j > 1) limb(b, d + R(0.54, 1.21) * side, len * R(0.31, 0.62), order - 1);
        for (let k = 0; k < 3; k++) {
          p.leaf(b, d + R(0.57, 1.15) * side, R(29, 85), R(3, 9), R(-0.8, 0.8), tone);
        }
      }
      a = b;
      d += R(-0.06, 0.06) - d * 0.073;
    }
    tuft(a, R(23, 52));
  }
  for (const a of [-0.78, -0.43, 0.32, 0.81]) limb(base, a, R(523, 806), 1);
}
export function grass(p, dry) {
  const R = (a, b) => p.range(a, b);
  const n = dry ? 178 : 243;
  for (let j = 0; j < n; j++) {
    const t = R(-1, 1),
      d = 0.31 * t + R(-0.19, 0.19);
    const length = (1 - Math.abs(t) * 0.31) * R(371, 862);
    const tone = R(0.36, 1.02),
      radius = dry ? R(1.8, 5.4) : R(2.6, 8.5);
    const seed = j % 10 === 0;
    const steps = 12,
      bend = seed ? R(-0.13, 0.36) : R(0.91, 2.58);
    let a = { x: t * R(12, 207), y: R(0, 46) };
    let r = radius;
    for (let i = 0; i < steps; i++) {
      const f = i / steps,
        angle = d + bend * t * f * f + 0.19 * f;
      const b = branch(a, angle, length / steps);
      const s = radius * (1 - (f + 1 / steps) ** (seed ? 2.61 : 1.54)) + 0.17;
      p.line(a, b, r, s, tone * (0.62 + f * 0.47), 0.03, 0.18);
      r = s;
      a = b;
      if (seed && i > 7) {
        for (let k = 0; k < 3; k++) {
          const tip = branch(b, angle + (k - 1) * R(0.25, 0.53), R(15, 59));
          p.line(b, tip, 1.89, 1.3, tone);
          for (let v = 0; v < 6; v++)
            p.leaf(
              blend(b, tip, R(0.43, 1)),
              angle + R(-0.6, 0.61),
              R(8, 26),
              R(1.26, 4.54),
              0.16,
              tone * 1.28,
              dry ? 0.18 : 0.38,
              0.78,
              2,
            );
        }
      }
    }
  }
}
export function flowers(p, lupine) {
  const R = (a, b) => p.range(a, b);
  const count = lupine ? 11 : 14;
  for (let i = 0; i < count; i++) {
    const f = i / (count - 1),
      tone = R(0.52, 0.92);
    let a = { x: (f - 0.5) * R(131, 425), y: 0 },
      d = (f - 0.5) * R(1.46, 2.16);
    const len = R(328, 812) * (1 - Math.abs(f - 0.5) * 0.41);
    for (let j = 0; j < 12; j++) {
      const b = branch(a, d, len / 12);
      p.line(a, b, 4.4 - j * 0.151, 4.1 - j * 0.151, tone, 0.136);
      if (j > 1 && j < 9) {
        for (const s of [-1, 1]) {
          const tip = branch(b, d + s * R(0.61, 1.14), R(16, 65));
          p.line(b, tip, 2, 1, tone);
          const n = lupine ? 7 : 4;
          for (let k = 0; k < n; k++) {
            const dir = d + s * 0.66 + (k / (n - 1) - 0.5) * 2.65;
            const v = p.leaf(
              tip,
              dir,
              R(28, 72),
              lupine ? R(4, 10) : R(2, 6),
              R(-0.26, 0.18),
              tone * R(0.81, 1.18),
            );
            if (!lupine)
              for (let m = -1; m <= 1; m++)
                p.leaf(v, dir + m * 0.75, R(12, 31), 3.71, 0.31, tone * R(0.83, 1.18));
          }
        }
      }
      d = d * 0.881 + R(-0.054, 0.098);
      a = b;
    }
    if (lupine) {
      let q = a;
      const n = R(13, 27);
      for (let j = 0; j < n; j++) {
        const width = R(22, 34) * (1 - 0.7 * smooth(0, n, j));
        const b = branch(q, d, 11);
        p.line(q, b, 3, 2, tone);
        for (let k = 0; k < 3; k++) {
          const dir = d + 0.97 * Math.cos(j * 2.76 + (k * TAU) / 3);
          p.leaf(b, dir, width, R(6, 13), R(-0.39, 0.55), tone * R(0.7, 1.3), BLOOM, 0.48, 4);
        }
        q = b;
      }
    } else {
      const open = R(0.31, 1.31),
        length = R(44, 96);
      if (R(0, 1) < 0.16) p.leaf(a, d, length, 8, 0.28, 0.86);
      else {
        d += R(-0.56, 0.55);
        for (const angle of [-0.46, 0.42, -0.72, 0.59, 0.04]) {
          p.leaf(
            a,
            d + angle * open,
            length * R(0.75, 1.16),
            0.41 * length,
            angle * R(-0.31, 0.57),
            R(0.55, 1.09),
            BLOOM,
            0.471,
            8,
          );
        }
      }
    }
  }
}
