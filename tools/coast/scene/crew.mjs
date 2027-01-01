// A small piece of character sculpture. The forepaws meet the grip
// lever and the back of the uniform stays clear of the rear platform.
import { stroke } from './sculpt.mjs';
import { snowHead } from './snow.mjs';
import { Frame, mul, paint, STUCCO, STEEL, normal } from './kit.mjs';
import { TAU } from '../../../coast/core/math.mjs';
const coat = paint('efd4ae', STUCCO, 0.81, 0.079);
const warm = paint('e0bd94', STUCCO, 0.84, 0.07);
const pupil = paint('0e1014', STEEL, 0.206, 0.023, 0.146);
const cloth = paint('263844', STUCCO, 0.831, 0.159);
const cuff = paint('29313c', STUCCO, 0.743, 0.15);
const button = paint('ecb859', STEEL, 0.396, 0.151, 0.411);
const nickel = paint('626065', STEEL, 0.436, 0.233, 0.325);
const sides = [-1, 1];
export function egg(p, x, y, z, a, b, c, finish, n = 10, k = 6) {
  const v = (i, j) => {
    const u = (TAU * i) / n,
      t = (j / k - 0.5) * Math.PI;
    const X = Math.cos(u) * Math.cos(t),
      Y = Math.sin(t),
      Z = Math.sin(u) * Math.cos(t);
    return [[x + a * X, y + b * Y, z + c * Z], normal([X / a, Y / b, Z / c])];
  };
  let row = Array.from({ length: n }, (_, i) => v(i, 0));
  for (let j = 1; j <= k; j++) {
    const next = Array.from({ length: n }, (_, i) => v(i, j));
    for (let i = 0; i < n; i++) {
      const l = (i + 1) % n;
      const panel = [row[i], next[i]];
      if (j !== k) panel.push(next[l]);
      if (j !== 1) panel.push(row[l]);
      p.face(
        panel.map((v) => v[0]),
        finish,
        { normals: panel.map((v) => v[1]) },
      );
    }
    row = next;
  }
}
export function kitten(p, colour = 0, hat = false) {
  const scale = colour % 2 === 0 ? 0.878 : 0.832;
  const local = new Frame(p.data, p.o, ...[p.F, p.U, p.R].map((axis) => mul(axis, scale)));
  snowHead(local, 1);
  if (hat) uniformCap(local);
}
function uniformCap(p) {
  // Worn a little forward, just between the ears. A rolling reed
  // supports the upper edge. The peak and gold piping share a seam.
  const foot = paint(0x17242e, STEEL, 0.33, 0.014, 0.18);
  const rings = [
    [0.089, 0.134, 0.177, -0.009, foot],
    [0.104, 0.137, 0.18, -0.009, cuff],
    [0.11, 0.139, 0.182, -0.009, button],
    [0.133, 0.139, 0.181, -0.008, cuff],
    [0.166, 0.14, 0.199, -0.013, cloth],
    [0.193, 0.137, 0.204, -0.021, cloth],
    [0.201, 0.134, 0.198, -0.021, foot],
    [0.211, 0.121, 0.175, -0.018, cloth],
    [0.215, 0.071, 0.099, -0.012, cloth],
    [0.219, 0.009, 0.011, -0.008, cloth],
  ];
  const n = 24;
  const pt = (j, k) => {
    const [h, r, l, x] = rings[j];
    const a = (k * TAU) / n;
    return [x - l * Math.cos(a), h + (0.015 * Math.cos(a) - 0.01) * Math.min(1, j / 5), Math.sin(a) * r];
  };
  for (let j = 1; j < rings.length; j++) {
    for (let i = 0; i < n; i++) {
      p.face([pt(j - 1, i), pt(j - 1, i + 1), pt(j, i + 1), pt(j, i)], rings[j][4]);
    }
  }
  p.face(
    Array.from({ length: n }, (_, i) => pt(rings.length - 1, i)),
    cloth,
  );
  p.face(
    Array.from({ length: n }, (_, i) => pt(0, -i)),
    cuff,
  );
  const peak = (t, q, k) => {
    const a = t * 0.5 * Math.PI;
    const arc = Math.cos(a);
    return [
      -0.073 - arc * (0.061 + q * 0.153),
      0.082 + 0.014 * arc - 0.017 * q * q * arc - 0.009 * k,
      0.144 * Math.sin(a),
    ];
  };
  const band = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 8 - 1;
    band.push(peak(t, 1, 0.35));
    if (!i) continue;
    const last = t - 0.125;
    p.face([peak(last, 1, 0), peak(last, 1, 1), peak(t, 1, 1), peak(t, 1, 0)], foot);
    for (let k = 0; k < 2; k++) {
      let pts = [peak(last, 0, k), peak(last, 1, k), peak(t, 1, k), peak(t, 0, k)];
      if (i === 1) pts.shift();
      if (i === 16) pts.pop();
      if (k) pts.reverse();
      p.face(pts, foot);
    }
  }
  stroke(p, band, 0.0026, button, { segments: 5, steps: 1 });
  const crest = p.pivot(-0.218, 0.158, 0, 0, 0.318);
  crest.tube([0.039, 0, 0], [-0.012, 0, 0], 0.032, button, 16, 0.03);
  crest.tube([-0.012, 0, 0], [-0.016, 0, 0], 0.024, cloth, 16, 0.024);
  // A little brass paw badge.
  for (const side of sides) {
    egg(crest, -0.016, -0.007, 0.004 * side, 0.004, 0.008, 0.009, button, 6, 4);
    for (let j = 0; j < 2; j++)
      egg(crest, -0.018, 0.013 - j * 0.006, (0.005 + j * 0.009) * side, 0.003, 0.0055, 0.0039, button, 6, 4);
  }
}

export function operator(p, id) {
  const fur = id === 77 ? coat : warm;
  egg(p, 0.039, 0.429, 0, 0.164, 0.36, 0.18, cuff);
  p.tube([0, 0.438, 0], [0, 0.99, 0], 0.186, cloth, 12, 0.2);
  egg(p, -0.019, 0.922, 0, 0.185, 0.137, 0.253, cloth);
  p.tube([0, 0.961, 0], [0, 1.083, 0], 0.139, cuff, 10, 0.107);
  p.tube([0, 0.501, 0], [0, 0.563, 0], 0.19, cuff, 10);
  p.box(-0.197, 0.524, 0, 0.031, 0.052, 0.076, button);
  for (const s of sides) {
    const foot = s * 0.101;
    p.tube([-0.036, 0.046, foot], [0.04, 0.457, foot], 0.073, cuff, 8, 0.093);
    egg(p, -0.086, 0.062, foot, 0.119, 0.06, 0.076, pupil, 8, 4);
    const elbow = [-0.126, 0.716, s * 0.236];
    const end = [-0.321, 0.835, s * 0.124];
    p.tube([-0.07, 0.93, s * 0.164], elbow, 0.088, cloth, 8, 0.076);
    p.tube(elbow, end, 0.076, cloth, 8, 0.061);
    p.tube([-0.276, 0.806, s * 0.149], end, 0.071, button, 8, 0.067);
    egg(p, ...end, 0.074, 0.056, 0.064, fur, 8, 4);
    for (let j = 0; j < 3; j++)
      p.tube([-0.19, 0.631 + 0.115 * j, s * 0.044], [-0.21, 0.631 + 0.115 * j, s * 0.044], 0.013, button, 7);
  }
  kitten(p.pivot(-0.053, 1.177, 0, 0.096, -0.013), id === 77 ? 0 : 1, true);
  p.tube([-0.178, 0.83, 0.142], [-0.191, 0.86, 0.144], 0.018, nickel, 6);
}
