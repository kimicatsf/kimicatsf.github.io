import { BufferAttribute, BufferGeometry } from '../vendor/engine.mjs';
import { JIG } from '../core/cell.mjs';
import { METRICS } from '../core/formula.mjs';

// The geometry seen by a 160 x 80 lamp. A pack of cars can cross twelve
// shadow views before the driver's camera draws a single visible pixel.
// Keep the gaps above the floor, between the wheels, below each wing and
// under the halo. Brakes, decals and interior parts never reach this pass.
// All lengths use the right / forward / up convention of the Blender jig.
export function silhouette() {
  const points = [],
    ix = [];
  const pt = ([x, y, z]) => points.push(x, z, -y) / 3 - 1;
  const face = (a, b, c, d) => ix.push(a, b, c, a, c, d);
  const panel = (a, b, c, d) => face(pt(a), pt(b), pt(c), pt(d));
  function skin(rows, caps = true) {
    let previous;
    for (const row of rows) {
      const next = row.map(pt);
      const n = row.length;
      if (previous)
        for (let j = 0; j < n; j++) {
          const k = (j + 1) % n;
          face(previous[j], previous[k], next[k], next[j]);
        }
      if (caps && (!previous || row === rows.at(-1)))
        for (let k = 2; k < n; k++) ix.push(next[0], next[k - 1], next[k]);
      previous = next;
    }
  }
  const profile = (rows) =>
    skin(
      rows.map(([y, w, b, t, q = 1]) => [
        [-w, y, b],
        [w, y, b],
        [w * q, y, t],
        [-w * q, y, t],
      ]),
    );
  const { front, rear } = JIG;
  const { floor, nose } = METRICS;
  // Tub, crash cone and airbox, sampled from studio/tub.py and spine.py.
  profile([
    [-1.74, 0.105, 0.18, 0.4, 0.79],
    [-1.27, 0.2, 0.111, 0.536, 0.68],
    [-0.72, 0.245, 0.086, 0.74, 0.58],
    [-0.27, 0.288, 0.085, 0.91, 0.48],
    [-0.06, 0.296, 0.083, 0.962, 0.44],
    [0.02, 0.31, 0.083, 0.65, 0.79],
    [0.704, 0.265, 0.128, 0.604, 0.91],
    [1.39, 0.183, 0.258, 0.536, 0.85],
    [1.75, 0.166, 0.24, 0.493, 0.82],
    [2.22, 0.15, 0.15, 0.32, 0.84],
    [2.65, 0.077, 0.145, 0.18],
  ]);
  profile([
    [-1.69, 0.424, floor, 0.136],
    [-0.934, 0.581, floor, 0.108],
    [-0.76, 0.768, floor, 0.1],
    [0.78, 0.775, floor, 0.1],
    [1.12, 0.147, floor, 0.1],
  ]);
  profile([
    [-1.12, 0.26, 0.2, 0.366],
    [-0.62, 0.488, 0.13, 0.404],
    [-0.239, 0.68, 0.114, 0.504],
    [0.185, 0.762, 0.172, 0.55, 0.95],
    [0.578, 0.712, 0.27, 0.52, 0.98],
  ]);
  // Dorsal fin, camera, diffuser and driver.
  panel([0, -1.379, 0.49], [0, -1.26, 0.733], [0, -0.929, 0.788], [0, -0.842, 0.48]);
  panel([0, -0.86, 0.51], [0, -0.929, 0.788], [0, -0.172, 0.957], [0, -0.107, 0.81]);
  panel([-0.136, -0.086, 1.011], [0.136, -0.086, 1.011], [0.136, -0.086, 1.061], [-0.136, -0.086, 1.061]);
  panel([0, -0.15, 0.933], [0, -0.038, 0.933], [0, -0.038, 1.048], [0, -0.15, 1.048]);
  panel([-0.54, -1.396, 0.084], [0.54, -1.396, 0.084], [0.54, -1.952, 0.232], [-0.54, -1.952, 0.232]);
  panel([-0.526, -1.602, 0.261], [0.526, -1.602, 0.261], [0.526, -1.709, 0.32], [-0.526, -1.709, 0.32]);
  profile([
    [-2.014, 0.054, 0.272, 0.386],
    [-1.603, 0.117, 0.24, 0.448],
  ]);
  const [x, y, z] = JIG.helmet;
  profile([
    [y - 0.147, 0.09, z - 0.154, z + 0.116],
    [y - 0.032, 0.149, z - 0.168, z + 0.17, 0.72],
    [y + 0.123, 0.126, z - 0.161, z + 0.116, 0.75],
    [y + 0.191, 0.061, z - 0.147, z + 0.02],
  ]);
  const bow = 0.869,
    tail = JIG.wing[0] - 0.008;
  // Plates and front wing sections, held double-sided by the shadow pass.
  panel([-tail, -1.475, 0.721], [tail, -1.475, 0.721], [tail, -1.817, 0.774], [-tail, -1.817, 0.774]);
  panel([-tail, -1.822, 0.74], [tail, -1.822, 0.74], [tail, -2.037, 0.973], [-tail, -2.037, 0.973]);
  for (const side of [-1, 1]) {
    const t = side * tail,
      b = side * bow;
    panel([t, -1.389, 0.967], [t, -2.045, 0.984], [t, -2.045, 0.696], [t, -1.535, 0.663]);
    panel([t, -1.53, 0.663], [t, -2.045, 0.696], [t, -1.802, 0.435], [t, -1.664, 0.424]);
    panel([t, -1.49, 0.08], [t, -1.91, 0.093], [t, -1.969, 0.225], [t, -1.405, 0.1]);
    const [mx, my, mz] = JIG.mirror;
    panel(
      [side * (mx - 0.08), my, mz - 0.04],
      [side * (mx + 0.08), my, mz - 0.04],
      [side * (mx + 0.08), my, mz + 0.04],
      [side * (mx - 0.08), my, mz + 0.04],
    );
    panel(
      [side * mx, my, mz - 0.042],
      [side * mx, my + 0.087, mz - 0.022],
      [side * mx, my + 0.085, mz + 0.022],
      [side * mx, my, mz + 0.042],
    );
    panel(
      [side * 0.28, 0.674, 0.523],
      [side * 0.28, 0.747, 0.52],
      [side * mx, my + 0.03, mz],
      [side * (mx - 0.07), my, mz],
    );
    const w = 0.116 * side;
    panel([w, -1.334, 0.35], [w, -1.485, 0.75], [w, -1.74, 0.75], [w, -1.603, 0.35]);
    panel([0, nose, 0.116], [b, nose - 0.125, 0.136], [b, 2.03, 0.291], [0, 2.116, 0.287]);
    panel([b, 2.657, 0.087], [b, 2.05, 0.089], [b, 2.045, 0.324], [b, 2.325, 0.291]);
    // Triangular section around each half of the halo.
    skin(
      [
        [0, 0.655, 0.921],
        [0.185, 0.544, 0.939],
        [0.26, 0.26, 0.888],
        [0.225, -0.02, 0.72],
      ].map(([x, y, z]) => [
        [side * x, y - 0.021, z - 0.021],
        [side * (x + 0.023), y + 0.025, z - 0.022],
        [side * x, y, z + 0.022],
      ]),
      false,
    );
    for (const wheel of [front, rear]) {
      const { x, y, z, width, free } = wheel;
      const count = 14;
      skin(
        [-1, 1].map((edge) =>
          Array.from({ length: count }, (_, i) => {
            const rad = ((2 * i + 1) * Math.PI) / count;
            return [
              x * side + edge * 0.495 * width,
              y + 1.013 * free * Math.sin(rad),
              z + free * Math.cos(rad),
            ];
          }),
        ),
      );
      for (const dir of [-1, 1]) {
        const anchor = y + dir * (wheel === front ? 0.32 : 0.251);
        const h = wheel === front ? 0.314 : 0.237;
        panel(
          [x * side, y, z],
          [0.12 * side, anchor, h],
          [0.12 * side, anchor + 0.025, h + 0.041],
          [x * side, y, z + 0.035],
        );
      }
    }
  }
  panel([-0.02, 0.65, 0.922], [0.02, 0.65, 0.922], [0.019, 0.676, 0.593], [-0.019, 0.676, 0.593]);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(points), 3));
  g.setIndex(new BufferAttribute(new Uint16Array(ix), 1));
  g.computeBoundingSphere();
  return g;
}
