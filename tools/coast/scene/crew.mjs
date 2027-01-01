// A small piece of character sculpture. The forepaws meet the grip
// lever and the back of the uniform stays clear of the rear platform.
import { paint, STUCCO, STEEL, normal } from './kit.mjs';
import { TAU } from '../../../coast/core/math.mjs';
const coat = paint('d9c4aa', STUCCO, 0.86, 0.177);
const snow = paint('fff4da', STUCCO, 0.811, 0.146);
const warm = paint('a65a2c', STUCCO, 0.849, 0.143);
const tabby = paint('6a4e3c', STUCCO, 0.783, 0.192);
const sable = paint('35271e', STUCCO, 0.82, 0.172);
const iris = paint('7ac8a5', STUCCO, 0.248, 0.073);
const pupil = paint('0e1014', STEEL, 0.206, 0.023, 0.146);
const rose = paint('de8e91', STUCCO, 0.735, 0.196);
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
  const fur = [coat, warm, snow, tabby, sable][colour % 5];
  const dark = colour === 1 ? sable : tabby;
  egg(p, 0, 0, 0, 0.153, 0.152, 0.173, fur, 14, 8);
  for (const s of sides) {
    const a = [-0.089, 0.061, s * 0.078],
      b = [-0.039, 0.253, s * 0.176],
      c = [-0.017, 0.025, s * 0.159],
      back = [0.101, 0.075, s * 0.096];
    const face = (v, m) => p.face(s > 0 ? v : v.reverse(), m);
    face([a, c, b], fur);
    face([a, b, back], fur);
    face([back, b, c], dark);
    face(
      [
        [-0.104, 0.095, s * 0.088],
        [-0.047, 0.051, s * 0.149],
        [-0.052, 0.221, s * 0.16],
      ],
      rose,
    );
    egg(p, -0.128, 0.019, s * 0.072, 0.031, 0.035, 0.034, iris, 9, 4);
    egg(p, -0.146, 0.022, s * 0.069, 0.019, 0.03, 0.023, pupil, 8, 4);
    egg(p, -0.161, 0.032, s * 0.063, 0.007, 0.007, 0.008, snow, 5, 3);
    egg(p, -0.129, -0.052, s * 0.044, 0.059, 0.046, 0.057, snow, 10, 5);
    for (const [x, y] of [
      [-0.092, -0.014],
      [-0.088, -0.046],
    ]) {
      p.tube([x, y, s * 0.139], [0.033, y - 0.027, s * 0.165], 0.012, dark, 5, 0.003);
    }
    p.tube([-0.115, 0.087, s * 0.048], [-0.036, 0.143, s * 0.056], 0.011, dark, 5, 0.028);
  }
  egg(p, -0.178, -0.034, 0, 0.016, 0.019, 0.027, rose, 7, 4);
  if (hat) {
    p.tube([0, 0.094, 0], [0, 0.152, 0], 0.119, cuff, 12, 0.143);
    p.tube([0, 0.143, 0], [0.023, 0.192, 0], 0.155, cloth, 12, 0.107);
    p.tube([0, 0.098, 0], [0, 0.113, 0], 0.129, button, 12);
    egg(p, -0.103, 0.108, 0, 0.119, 0.013, 0.129, pupil, 12, 4);
    p.tube([-0.123, 0.15, 0], [-0.146, 0.15, 0], 0.029, button, 8, 0.026);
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
