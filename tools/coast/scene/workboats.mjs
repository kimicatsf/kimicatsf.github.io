// Harbour tugs tie up just inboard of the pier heads, well beyond
// the ferry lane. At this distance the sea has already gone to flat
// water. A pitched sheer line and a push knee distinguish each bow.
import { paint, glow } from './kit.mjs';

const cream = paint('e3ddc9'),
  boot = paint('6b2c21'),
  rubber = paint('282728');
const glass = paint('263537'),
  red = paint('bf3823'),
  marine = paint('34414d'),
  yellow = paint('e79431');
const mastLight = glow('ffebcb', 1.44);

function tug(f, coat, deck) {
  const side = [
    [-15, 3.81, 2.51],
    [-10, 5.13, 2.52],
    [4, 5.42, 2.94],
    [11, 4.39, 3.36],
    [15, 2.17, 3.6],
  ];
  const points = side
    .map(([x, z, y]) => [x, y, z])
    .concat([...side].reverse().map(([x, z, y]) => [x, y, -z]));
  let last = points.at(-1);
  const ring = ([x, y, z], inset, dy) => [x * inset, y + dy, z * inset];
  f.face(points, rubber);
  for (const p of points) {
    f.face([p, last, ring(last, 0.97, -1.137), ring(p, 0.97, -1.137)], rubber);
    f.face(
      [
        ring(p, 0.97, -1.137),
        ring(last, 0.97, -1.137),
        [last[0] * 0.91, -1, last[2] * 0.9],
        [p[0] * 0.91, -1, p[2] * 0.9],
      ],
      coat,
    );
    last = p;
  }
  // Split the two cabins at their glazing bands. At 1.4 km a thin
  // second box on top of the wall falls into the same depth value.
  f.box(1.1, 3.13, 0, 18.44, 1.82, 7.14, cream);
  f.box(1.1, 4.56, 0, 18.44, 1.04, 7.14, glass);
  f.box(1.1, 5.27, 0, 19.1, 0.38, 7.83, rubber);
  f.box(4.82, 5.99, 0, 6.97, 1.06, 6.26, deck);
  f.box(4.82, 7.26, 0, 7.56, 1.48, 6.82, glass);
  f.box(4.82, 8.31, 0, 8.23, 0.61, 7.22, cream);
  f.box(15, 4.26, 0, 2.32, 3.44, 5.77, rubber);
  for (const sign of [-1, 1]) {
    f.beam([-2, 4.8, 2.24 * sign], [-3.39, 8.78, 2.54 * sign], 2.26, 2.37, deck);
    f.box(-3.5, 9.32, 2.54 * sign, 2.44, 1.65, 2.34, rubber);
    f.box(5, 7.32, 3.45 * sign, 0.41, 1.63, 0.19, cream);
    f.box(8.63, 7.31, 2.91 * sign, 0.3, 1.61, 0.33, cream);
  }
  f.box(4.39, 11.45, 0, 0.58, 6.4, 0.57, cream);
  f.box(3.74, 12.29, 0, 3.64, 0.43, 4.59, cream);
  f.box(4.39, 14.65, 0, 0.54, 0.6, 0.82, mastLight);
  f.box(-10.93, 3.46, 0, 3, 2, 4.63, boot);
}

export function workboats(q, i, length, width, fixed) {
  if (fixed) {
    const pier = paint('5e5450', 26);
    q.box(-13, 0.32, -41, 6.64, 4.31, 86, pier);
    q.box(-0.2, 0.32, -79.5, 41.43, 4.31, 6.73, pier);
    for (let j = -2; j <= 2; j++) q.box(j * 9, 2.18, -82, 0.81, 3.74, 0.92, rubber);
    const heading = i === 18 ? Math.PI : 0.029;
    tug(q.pivot(-4, 0, -89.57, heading), i === 7 ? marine : red, i === 18 ? yellow : cream);
    if (i === 7 || i === 24) tug(q.pivot(9, 0, -69.73, -0.038), rubber, yellow);
  } else if ([6, 9, 12, 15, 21, 26].includes(i)) {
    tug(
      q.pivot(width * 0.5 + 6.87, 0, -length + 12.2, i % 2 ? -Math.PI * 0.5 : Math.PI * 0.5),
      i % 2 ? red : marine,
      i % 3 ? cream : yellow,
    );
  }
}
