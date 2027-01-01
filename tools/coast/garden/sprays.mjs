import { base, branch, blend, WOOD } from './ink.mjs';
import { mix } from '../../../coast/core/math.mjs';

const both = [-1, 1];

export function cypress(p, form) {
  const R = (a, b) => p.range(a, b);
  const bare = form === 2;
  function sprig(o, dir, length, tone) {
    let a = o,
      rot = dir;
    const step = length / 6;
    for (let i = 0; i < 6; i++) {
      rot += R(-0.23, 0.23);
      const b = branch(a, rot, step * R(0.75, 1.3));
      const r = length * (0.058 - i * 0.0056);
      p.line(a, b, r, r * 0.86, tone);
      if (i > 0)
        for (const side of both) {
          const d = rot + side * R(0.26, 0.77);
          let q = b,
            qd = d;
          for (let j = 0; j < 3; j++) {
            qd += R(-0.16, 0.16);
            const t = branch(q, qd, step * R(0.44, 1.18) * (1 - i * 0.109));
            p.line(q, t, r * 0.794, r * 0.58, tone * R(0.79, 1.38));
            const tip = branch(t, qd + R(-0.41, 0.41), r * R(0.79, 2.18));
            p.line(t, tip, r * 0.68, r * 0.03, tone * 1.14);
            q = t;
          }
        }
      a = b;
    }
  }
  function bough(o, dir, length, radius, order, light) {
    let a = o,
      angle = dir;
    const tint = R(0.31, 0.61);
    const tips = [];
    for (let j = 0; j < 6; j++) {
      const t = j / 6;
      angle += R(-0.235, 0.235) - angle * 0.093;
      const b = branch(a, angle, length * R(0.104, 0.231));
      const r = radius * (1 - t * 0.82);
      p.line(a, b, r, r * 0.81, tint * (0.88 + t * 0.3), WOOD, 0.131);
      if (order > 0 && j > 0) {
        const side = j & 1 ? -1 : 1;
        for (const s of [side, -side]) {
          if (s === -side && ((order === 2 && j < 3) || R(0, 1) < 0.4)) continue;
          const sublen = length * R(0.42, 0.74) * (1 - 0.67 * t);
          tips.push([
            blend(a, b, R(0.38, 1)),
            angle + s * R(0.54, 1.39),
            sublen,
            r * (bare ? 0.55 : 0.48),
            order - 1,
            light * R(0.81, 1.07),
          ]);
        }
      }
      if (order === 0 && j > 0 && !bare) {
        const main = R(0.52, 0.84) * light;
        const n = form === 0 ? 4 : 5;
        for (let k = 0; k < n; k++)
          sprig(
            blend(a, b, R(0.25, 1)),
            angle + R(-1.52, 1.52),
            length * R(0.23, 0.46) + R(5, 33),
            main * R(0.72, 1.27),
          );
      }
      a = b;
    }
    for (const args of tips) bough(...args);
    if (!bare)
      for (let j = 0; j < 12; j++)
        sprig(a, angle + R(-1.06, 1.06), Math.min(length, 409) * R(0.084, 0.239) + 33, light * R(0.49, 0.98));
  }
  bough(base, form === 1 ? -0.24 : 0.05, form === 1 ? 802 : 960, bare ? 17 : 13, 2, 1);
  if (form === 1) {
    for (const [dir, len] of [
      [0.46, 795],
      [-0.45, 629],
      [0.71, 599],
    ])
      bough(base, dir, len, 12, 2, R(0.91, 1.16));
  } else if (!bare) bough({ x: 6, y: 90 }, -0.165, 675, 11, 2, 0.97);
}

export function pine(p) {
  const R = (a, b) => p.range(a, b);
  function tuft(o, a, l, s) {
    let q = o;
    const tone = R(0.52, 0.91);
    for (let k = 0; k < 8; k++) {
      const b = branch(q, a, l * 0.135);
      p.line(q, b, l * 0.026, l * 0.017, 0.51, WOOD);
      for (let j = 0; j < 29; j++) {
        const turn = R(-1.56, 1.56);
        p.leaf(
          blend(q, b, R(0, 1)),
          a + turn,
          l * R(0.24, 0.69),
          R(0.92, 2.14),
          turn * 0.29,
          tone * s * R(0.52, 1.31),
          0.03,
          0.54,
          2,
        );
      }
      q = b;
      a += R(-0.13, 0.13);
    }
  }
  function limb(o, d, l, r, n) {
    let a = o;
    for (let j = 0; j < 5; j++) {
      d += R(-0.17, 0.17);
      const b = branch(a, d, l * 0.2);
      p.line(a, b, r, r * 0.84, R(0.35, 0.58), WOOD);
      if (j > 0)
        for (const s of both) {
          const dir = d + s * R(0.32, 1.31);
          if (n > 0) limb(b, dir, l * R(0.27, 0.54), r * 0.41, n - 1);
          else if (j > 1) tuft(b, 0.63 * dir, l * R(0.22, 0.61), 0.93);
        }
      a = b;
      r *= 0.86;
    }
    tuft(a, d, 137, 1.12);
  }
  limb(base, 0.025, 752, 16, 1);
}

export function gum(p) {
  const R = (a, b) => p.range(a, b);
  function stem(o, dir, length, order, tone) {
    let a = o;
    const count = order === 0 ? 8 : 6;
    let r = length * 0.013;
    for (let j = 0; j < count; j++) {
      dir += R(-0.193, 0.193);
      const b = branch(a, dir, length / count);
      p.line(a, b, r, 0.8 * r, R(0.41, 0.65), WOOD);
      if (j >= 1) {
        const side = j % 2 ? 1 : -1;
        if (order > 0) {
          stem(b, dir + R(0.48, 1.63) * side, length * R(0.34, 0.62), order - 1, tone * R(0.8, 1.24));
          if (j > 3 && order === 1) stem(b, dir - 0.78 * side, length * 0.35, 0, tone);
        } else {
          for (const s of both) {
            const d = dir + s * R(0.64, 1.83),
              len = R(46, 146);
            const q = branch(b, d, len * 0.12);
            p.line(b, q, 1.36, 0.95, tone * 0.66);
            // Adult blue gum leaves hang from a short petiole.
            const turn = Math.sin(d) > 0 ? 1 : -1;
            const angle = turn * R(1.3, 2.78);
            p.leaf(q, angle, len, len * R(0.032, 0.112), turn * R(0.13, 1.31), tone * R(0.61, 1.37));
          }
        }
      }
      a = b;
      r *= 0.82;
    }
  }
  stem(base, -0.16, 967, 2, 0.68);
  stem({ x: 0, y: 250 }, 0.68, 570, 2, 0.73);
}
export function gumBall(p) {
  const R = (a, b) => p.range(a, b);
  function b(o, a, l, g) {
    let q = o;
    for (let k = 0; k < 7; k++) {
      a += R(-0.22, 0.22);
      const v = branch(q, a, l / 7);
      p.line(q, v, l * 0.016, l * 0.013, 0.51, WOOD);
      if (k > 0) {
        for (const j of both) {
          const d = a + R(0.51, 1.49) * j;
          if (g > 0) b(v, d, l * R(0.29, 0.54), g - 1);
          else {
            const t = R(0.29, 0.91);
            for (let i = 0; i < 2; i++) {
              const len = R(42, 100);
              p.leaf(v, d + R(-0.51, 0.51), len, len * R(0.12, 0.37), R(-0.61, 0.61), t * R(0.68, 1.31));
            }
          }
        }
      }
      q = v;
    }
  }
  b(base, 0.11, 693, 2);
}
export function fan(p) {
  const R = (a, b) => p.range(a, b);
  const start = { x: 0, y: 352 };
  p.line(base, start, 18, 10, 0.46, WOOD, 0.18);
  const count = 66;
  for (let j = 0; j < count; j++) {
    const t = j / (count - 1);
    const a = (t - 0.5) * 3.96 + R(-0.016, 0.016),
      dist = (1 - Math.abs(t - 0.5) ** 1.33) * R(610, 721);
    const tint = (j % 3 === 1 ? 0.77 : 0.54) * R(0.74, 1.3);
    const width = dist * R(0.014, 0.021),
      mid = branch(start, a, 0.576 * dist);
    p.line(start, mid, 2.4, width * 1.55, tint * 0.85, 0, 0.14);
    const b = branch(mid, a + R(-0.034, 0.034), dist * 0.23);
    p.line(mid, b, width * 1.57, width, tint, 0, 0.18);
    for (const s of both) {
      const end = branch(b, a + s * R(0.03, 0.082), dist * 0.159);
      p.line(b, end, width * 0.722, width * 0.316, tint * 0.88);
      const tip = branch(end, a + R(-0.46, 0.46), dist * R(0.055, 0.174));
      p.line(end, tip, width * 0.354, 0.4, tint * 0.78);
    }
  }
}
export function feather(p) {
  const R = (a, b) => p.range(a, b);
  let q = base;
  for (let i = 0; i < 81; i++) {
    const t = i / 80;
    const b = { x: 3 * Math.sin(t * 5), y: 18 + i * 12 };
    const w = mix(9, 0.54, t);
    p.line(q, b, w, w * 0.93, 0.85, 0.27);
    for (const side of both) {
      if (i < 3 || R(0, 1) < 0.025) continue;
      const d = (R(0.74, 1.22) - t * 0.48) * side;
      const l = R(198, 304) * Math.pow(Math.sin(Math.PI * (0.016 + t * 0.984)), 0.54);
      const tone = R(0.44, 0.94);
      p.leaf(blend(q, b, R(0, 1)), d, l, R(4, 10), R(0.21, 0.82) * side, tone, 0.03, 0.5, 6);
    }
    q = b;
  }
}
