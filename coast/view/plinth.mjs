// A removable helmet cradle for the garage. Only the two turned pieces
// are new geometry. The shell, visor, ears and paint are the player's.
import * as T from '../vendor/engine.mjs';
import { FINISH } from './swatches.mjs';

export const pedestal = { right: -1.67, forward: 1.621, height: 1.097 };

function base() {
  const position = [],
    normal = [],
    uv = [],
    finish = [],
    index = [];
  const surfaces = Object.fromEntries(FINISH.map(([name], i) => [name, i / 63]));
  // The lathe starts below the collar and runs up the outside and in.
  // Coordinates in mm from the turn axis, taken at the bottom roll.
  function sweep(material, rows, n = 96) {
    const m = surfaces[material];
    for (let j = 1; j < rows.length; j++) {
      const a = rows[j - 1],
        b = rows[j];
      const radius = b[0] - a[0],
        height = b[1] - a[1],
        length = Math.hypot(radius, height);
      const first = position.length / 3;
      for (let i = 0; i < n; i++) {
        const angle = i * ((Math.PI * 2) / n),
          x = Math.sin(angle),
          z = Math.cos(angle);
        for (const [r, h, ao = 1] of [a, b]) {
          position.push(r * x * 0.001, h * 0.001, r * z * 0.001);
          normal.push((x * height) / length, -radius / length, (z * height) / length);
          uv.push(0, 0);
          finish.push(m, ao);
        }
        const p = first + 2 * i,
          q = first + 2 * ((i + 1) % n);
        index.push(p, q, p + 1, p + 1, q, q + 1);
      }
    }
  }
  sweep(
    'Weave',
    [
      [71, -1100, 0.36],
      [71, -59, 0.53],
    ],
    48,
  );
  sweep(
    'Titanium',
    [
      [71, -84, 0.72],
      [75, -82],
      [75, -66],
      [88, -57, 0.27],
    ],
    64,
  );
  sweep('Sable', [
    [74, -69, 0.3],
    [132, -56, 0.55],
    [169, -51],
    [180, -47],
    [180, -34],
    [177, -31, 0.55],
  ]);
  sweep('Bronze', [
    [177, -34, 0.53],
    [180.6, -33.7],
    [181, -33],
    [181, -31],
    [180.6, -30],
    [177, -29, 0.44],
  ]);
  sweep('Black', [
    [177, -33, 0.32],
    [177, -28, 0.33],
    [179, -26],
    [179, -21],
  ]);
  sweep('Seafoam', [
    [179, -21],
    [180, -20.5],
    [180, -16],
    [179, -15.5],
    [176, -15],
  ]);
  sweep('Titanium', [
    [177, -16],
    [179, -15],
    [179, -13],
    [177, -12],
    [150, -12, 0.53],
  ]);
  sweep('Flocked surface', [
    [157, -14, 0.24],
    [159, -10, 0.43],
    [159, -6, 0.61],
    [158, -3, 0.83],
    [156, -1, 0.84],
    [152, 0, 0.78],
    [140, 0, 0.57],
    [120, 0, 0.27],
    [100, -3, 0.12],
    [78, -17, 0.12],
    [0.01, -17, 0.08],
  ]);
  const g = new T.BufferGeometry();
  for (const [key, values, d] of [
    ['position', position, 3],
    ['normal', normal, 3],
    ['uv', uv, 2],
    ['uv1', finish, 2],
  ])
    g.setAttribute(key, new T.BufferAttribute(new Float32Array(values), d));
  g.setIndex(index);
  return g;
}

export function stand(model) {
  const holder = new T.Mesh(base(), model.paint);
  holder.name = 'Turntable';
  const { right, forward, height } = pedestal;
  holder.position.set(right, height - 0.149, -forward);
  const sample = new T.Mesh(model.nodes.Helmet.geometry, model.paint);
  sample.name = 'Display helmet';
  sample.position.y = 0.149;
  holder.add(sample);
  holder.layers.set(2);
  sample.layers.set(2);
  holder.renderOrder = sample.renderOrder = -3;
  model.car.add(holder);
  return { holder, sample };
}
