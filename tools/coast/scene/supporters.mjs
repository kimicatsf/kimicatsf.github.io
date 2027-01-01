// Hand-painted placards. Draw in the board's own plane so the lettering
// stays with the dowels in reflections, shadows and camera motion.
import { paint } from './kit.mjs';
import { randomStream, TAU } from '../../../coast/core/math.mjs';

const ink = (c) => paint(c, 1, 0, 0.042);
const dark = ink('38221f'),
  honey = ink('f1b74b'),
  cream = ink('fff5d8'),
  rose = ink('e15855');
const tide = ink('255451'),
  mint = ink('b2dfcb'),
  kraft = ink('c99761'),
  sky = ink('9bc7dd');
const stock = [cream, honey, mint, kraft];
const red = ink('a33937');
const marker = {
  A: [
    [0, 0, 0.47, 1, 1, 0],
    [0.19, 0.37, 0.74, 0.398],
  ],
  B: [
    [0.1, 0.01, 0.08, 0.99, 0.65, 1, 0.864, 0.91, 0.931, 0.75, 0.812, 0.588, 0.49, 0.531, 0.1, 0.525],
    [0.52, 0.524, 0.87, 0.416, 0.949, 0.24, 0.824, 0.067, 0.25, 0.016, 0.059, 0.024],
  ],
  G: [
    [
      0.938, 0.866, 0.772, 1, 0.362, 0.969, 0.093, 0.782, 0.051, 0.293, 0.276, 0.06, 0.626, 0, 0.916, 0.166,
      0.91, 0.471, 0.539, 0.453,
    ],
  ],
  I: [
    [0.103, 1, 0.921, 1],
    [0.531, 0.996, 0.496, 0.062],
    [0.06, 0.013, 0.894, 0.029],
  ],
  K: [
    [0.067, 0.981, 0.046, 0.014],
    [0.954, 1, 0.123, 0.462, 0.928, 0],
  ],
  M: [[0.058, 0.017, 0.039, 1, 0.52, 0.448, 0.982, 0.962, 0.94, 0.02]],
  O: [
    [
      0.722, 0.99, 0.357, 0.974, 0.124, 0.822, 0.054, 0.37, 0.179, 0.088, 0.517, 0.004, 0.78, 0.085, 0.929,
      0.291, 0.961, 0.673, 0.821, 0.91, 0.623, 0.992,
    ],
  ],
  S: [
    [
      0.929, 0.874, 0.64, 0.996, 0.277, 0.913, 0.089, 0.733, 0.141, 0.564, 0.38, 0.494, 0.82, 0.426, 0.93,
      0.231, 0.787, 0.086, 0.449, 0.017, 0.112, 0.093, 0.031, 0.199,
    ],
  ],
  V: [[0.025, 0.976, 0.504, 0, 0.997, 1]],
  X: [
    [0.042, 0.997, 0.924, 0.032],
    [0.997, 0.986, 0.028, 0.076],
  ],
  7: [
    [0.042, 0.981, 0.951, 0.999, 0.301, 0.014],
    [0.248, 0.47, 0.704, 0.47],
  ],
  '!': [
    [0.523, 0.977, 0.477, 0.281],
    [0.49, 0.033, 0.486, 0],
  ],
};

export function placards(town) {
  for (let i = 0; i < 4; i++) {
    const origin = [0, -124 - i * 4, 0];
    const p = town
      .batch(['Home crowd', 'Seventy seven', 'Vamos', 'Pit board'][i], {
        origin,
        rig: 'placard',
        level: i,
        ambient: 0.446,
      })
      .pivot(...origin);
    const g = randomStream(7174 + i * 567);
    const r = () => g() - 0.5;
    const y = 1.965;
    const board = p.pivot(-0.374, y, 0);
    const tan = ink('a6754d');
    for (const sign of [-1, 1]) {
      const z = sign * 0.246;
      board.box(0.031, -0.688, z, 0.038, 1.424, 0.056, tan);
      for (const h of [-0.304, -0.051]) board.box(0.048, h, z, 0.024, 0.073, 0.214, ink('968f79'));
    }
    board.box(0, 0, 0, 0.027, 0.861, 1.717, [
      stock[i],
      i === 3 ? kraft : cream,
      tan,
      cream,
      stock[i],
      stock[i],
    ]);
    if (i === 3)
      for (let j = 0; j < 3; j++) board.box(-0.014, 0, (j - 1) * 0.364, 0.002, 0.856, 0.012, ink('b08051'));
    let layer = 0;
    function blot(d, z, y, r, c, n = 8) {
      const poly = [];
      for (let j = 0; j < n; j++)
        poly.push([d, y + r * Math.sin((j * TAU) / n), z + r * Math.cos((j * TAU) / n)]);
      board.face(poly, c);
    }
    function line(a, width, c) {
      const d = -0.016 - layer * 0.000048;
      layer++;
      let last;
      for (let j = 0; j < a.length; j += 2) {
        const u = a[j],
          v = a[j + 1];
        const w = width * (0.5 + r() * 0.156);
        if (last) {
          const [l, h, s] = last;
          const k = 1 / Math.max(1e-6, Math.hypot(u - l, v - h));
          const x = -(v - h) * k,
            y = (u - l) * k;
          board.face(
            [
              [d, h - y * s, l - x * s],
              [d, v - y * w, u - x * w],
              [d, v + y * w, u + x * w],
              [d, h + y * s, l + x * s],
            ],
            c,
          );
        }
        blot(d, u, v, w, c, 6);
        last = [u, v, w];
      }
    }
    function writing(text, z, y, w, h, c, s) {
      const bw = w / text.length;
      let x = z - w * 0.5 + bw * 0.139;
      for (const ch of text) {
        const shear = 0.074 + r() * 0.121;
        const base = y + (r() * 0.173 - 0.5) * h;
        const ht = h * (1 + 0.096 * r());
        for (const pts of marker[ch]) {
          const a = [];
          for (let j = 0; j < pts.length; j += 2) {
            a.push(
              x + bw * (0.676 * pts[j] + shear * pts[j + 1] + r() * 0.041),
              base + ht * (pts[j + 1] + r() * 0.036),
            );
          }
          line(a, s, c);
        }
        x += bw;
      }
    }
    function heart(u, v, s) {
      const d = -0.023;
      const pt = (i) => {
        const t = (i * TAU) / 22;
        return [
          d,
          v +
            s *
              (0.733 * Math.cos(t) -
                0.31 * Math.cos(2 * t) -
                0.134 * Math.cos(3 * t) -
                0.088 * Math.cos(4 * t)),
          u + s * Math.sin(t) ** 3,
        ];
      };
      for (let j = 0; j < 22; j++) board.face([[d, v, u], pt(j + 1), pt(j)], rose);
    }
    const paw = (u, v, h) => {
      blot(-0.022, u, v, h * 0.54, dark, 14);
      for (const [a, b, r] of [
        [-0.73, 0.45, 0.284],
        [-0.291, 0.967, 0.29],
        [0.294, 0.994, 0.29],
        [0.739, 0.461, 0.273],
      ])
        blot(-0.022, u + h * a, v + h * b, h * r, dark);
    };
    if (i === 0) {
      writing('GO', -0.061, 0.219, 0.516, 0.264, rose, 0.065);
      writing('KIMI!', 0, -0.112, 1.385, 0.354, dark, 0.075);
      heart(-0.49, 0.214, 0.128);
      heart(0.461, 0.216, 0.123);
      line([-0.71, -0.355, -0.18, -0.361, 0.481, -0.331, 0.668, -0.333], 0.058, rose);
    } else if (i === 1) {
      writing('77', 0.013, 0.007, 0.917, 0.62, dark, 0.141);
      paw(-0.603, 0.112, 0.162);
      paw(0.606, -0.227, 0.163);
      line([-0.748, -0.116, -0.612, -0.141, -0.469, -0.101], 0.038, cream);
      line([-0.73, -0.218, -0.58, -0.243, -0.441, -0.212], 0.038, cream);
      heart(0.631, 0.242, 0.117);
    } else if (i === 2) {
      writing('VAMOS', 0, 0.18, 1.388, 0.293, tide, 0.072);
      writing('KIMI', 0, -0.184, 0.928, 0.266, dark, 0.068);
      heart(-0.626, -0.152, 0.121);
      heart(0.628, -0.143, 0.108);
    } else {
      writing('BOX', -0.146, 0.172, 0.873, 0.286, dark, 0.079);
      writing('BOX', 0.111, -0.174, 0.893, 0.279, dark, 0.077);
      paw(-0.611, -0.219, 0.152);
      line([0.387, 0.162, 0.514, 0.179, 0.457, 0.067, 0.628, 0.089, 0.592, 0.001, 0.737, 0.063], 0.047, red);
      for (let j = 0; j < 4; j++)
        for (let k = 0; k < 2; k++)
          board.box(
            -0.017,
            0.267 + j * 0.043,
            0.573 + k * 0.087 - (j % 2) * 0.042,
            0.007,
            0.043,
            0.043,
            (j + k) % 3 ? dark : sky,
          );
    }
  }
}
