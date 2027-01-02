// Plant in metres with the soil at local Y = 0. The alpha channel
// records soil height in the repeated batch to flex only the stems.
import { paint, tint, normal, add, lerp, cross, sub } from './kit.mjs';
import { randomStream, TAU } from '../../../coast/core/math.mjs';
const { cos, sin, PI } = Math;

function membrane(p, points, uv, material) {
  const n = normal(cross(sub(points[1], points[0]), sub(points[2], points[0])));
  const outward = n[1] > 0;
  p.face(points, outward ? material : tint(material, 0.92), { uv });
  p.face(points.slice().reverse(), outward ? tint(material, 0.92) : material, { uv: uv.slice().reverse() });
}
function fold(p, points, material) {
  let old;
  for (const [a, b, v] of points) {
    if (old) {
      const [x, y, u] = old;
      membrane(
        p,
        [x, a, b, y],
        [
          [0, u],
          [0, v],
          [1, v],
          [1, u],
        ],
        material,
      );
    }
    old = [a, b, v];
  }
}
function rayFlower(q, r, petals) {
  // Bend the outer ring of rays around a domed centre.
  const n = 8;
  const point = (i) => {
    const a = (TAU * i) / n;
    return [
      [1.082 * r * cos(a), (-0.158 + 0.107 * sin(3 * a)) * r, 1.082 * r * sin(a)],
      [0.5 + 0.54 * cos(a), 0.5 + 0.54 * sin(a)],
    ];
  };
  for (let i = 0; i < n; i++) {
    const [a, u] = point(i),
      [b, v] = point(i + 1);
    membrane(q, [[0, 0.103 * r, 0], b, a], [[0.5, 0.5], v, u], petals);
  }
}
function cup(q, r, petals, gold, open) {
  for (let i = 0; i < 4; i++) {
    const angle = i * PI * 0.5;
    // Opposite pairs overlap and curl inwards towards the centre.
    const petal = q.pivot(0, 0, 0, angle);
    const width = i % 2 ? 0.793 : 1;
    const base = r * (i % 2 ? 0.061 : 0.122);
    const lip = r * (i % 2 ? 1.28 : 1.16);
    const rise = r * open * width;
    const points = (x, y, z, v) => [[x, y, -z], [x, y, z], v];
    fold(
      petal,
      [
        points(base, -0.01 * r, 0.143 * r, 0),
        points(0.617 * rise, 0.481 * r, 0.687 * rise, 0.455),
        points(0.782 * rise, lip, r * 0.845 * open, 0.999),
      ],
      petals,
    );
  }
  q.tube([0, -0.043 * r, 0], [0, r * 0.64, 0], r * 0.169, gold, 5, r * 0.275);
}
export function leafFan(p, seed, size, plants, kind) {
  const rng = randomStream(seed);
  const s = size > 0.42 ? 0.4 + 0.318 * (size - 0.42) : size;
  const poppy = kind === 2;
  const material = (c, layer, rough = 0.724) => paint(c, layer, rough, p.o[1]);
  const leaf = material(poppy ? '71945b' : '7c9d47', poppy ? 69 : 68);
  const stalk = material(poppy ? '839858' : '78923f', 72);
  const bud = material('82a159', 72);
  const pollen = material('ffbe34', 72);
  const blooms = poppy ? ['ffb217', 'ff8619', 'ffbc17'] : ['eacbfc', 'eac8ff', 'f8edff', 'dbb6f6'];
  for (let j = 0; j < plants; j++) {
    const a = TAU * j * 0.381966 + rng() * 0.09;
    const h = s * (0.385 + 0.287 * rng()),
      r = size * (0.492 + 0.431 * rng());
    const roll = (rng() - 0.5) * 0.91;
    const patch = p.pivot(0, 0, 0, a);
    const w = r * (poppy ? 0.357 : 0.29);
    const edge = (x, y, z, u) => [
      [x, y - z * sin(roll), -z * cos(roll)],
      [x, y + z * sin(roll), z * cos(roll)],
      u,
    ];
    const low = j % 3 === 0;
    fold(
      patch,
      [
        edge(r * 0.13, -0.008, w * 0.88, 0),
        edge(r * 0.495, h * (low ? 0.52 : 0.738), w, 0.55),
        edge(r, h * (low ? 0.11 : 0.76 + 0.43 * rng()), w, 1),
      ],
      tint(leaf, 0.778 + 0.43 * rng()),
    );
  }
  if (!kind) return;
  const count = Math.floor(plants * 0.295);
  for (let k = 0; k < count; k++) {
    const a = TAU * k * 0.381966 + 0.404 * rng();
    const d = size * (0.177 + 0.406 * rng());
    const x = d * cos(a),
      z = d * sin(a);
    const h = s * (0.611 + 0.361 * rng());
    const end = [x, h, z],
      start = [x * 0.227, -0.008, z * 0.227],
      bend = add(lerp(start, end, 0.62), [0.061 * s, 0.011 * s, 0.028 * s]);
    const t = 0.009 * s;
    p.tube(start, bend, t * 1.29, stalk, 3, t, false);
    p.tube(bend, end, t, stalk, 3, t * 0.854, false);
    const r = s * (poppy ? 0.122 : 0.094) * (0.845 + 0.422 * rng());
    const q = p.pivot(x, h, z, a + 0.26, 0.51 + rng() * 0.874, rng() - 0.5);
    if (k === count - 1 && poppy) {
      q.tube([0, -0.006, 0], [0, r * 0.606, 0], t * 0.812, bud, 5, r * 0.253, false);
      q.tube([0, r * 0.606, 0], [0, r * 1.51, 0], r * 0.253, bud, 5, t * 0.124, false);
      continue;
    }
    const petal = material(blooms[Math.floor(rng() * blooms.length)], poppy ? 71 : 70, poppy ? 0.457 : 0.605);
    if (poppy) cup(q, r, petal, pollen, 0.72 + rng() * 0.48);
    else rayFlower(q, r, petal);
  }
}
