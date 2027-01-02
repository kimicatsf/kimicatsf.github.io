import * as T from '../vendor/engine.mjs';
import { landStrips } from './horizon.mjs';
import { noise } from './noise.mjs';
import { PORTALS } from './underpass.mjs';
import { mix, sat, smooth } from '../core/math.mjs';

const first = PORTALS[0] + 0.72,
  last = PORTALS[1] - 0.72,
  span = 74;
const sections = 151,
  step = (last - first) / sections;
const stride = 2 * span + 1;
function crest(s, d, x, z, y, floor) {
  const end = Math.max(0, Math.min(s - first, last - s));
  const roll = 0.39 * noise(x * 0.047, z * 0.04) + 0.76 * noise(x * 0.091, z * 0.053);
  const broken = noise(x * 0.17, z * 0.21) * 0.44 + noise(x * 0.031, z * 0.023) * 1.73;
  const lift = smooth(0, 51, end);
  const entrance = smooth(0, 12, end);
  const sideSlope =
    Math.abs(d) / (19.76 + 33.4 * lift + 13.28 * entrance + entrance * 5.81 * noise(0.018 * x, 0.025 * z));
  const cover = 13.84 + 11.83 * lift + 0.313 * roll + entrance * (4.67 + broken + 2.7 * roll);
  const surface = y + cover - (lift * 8.6 + 1.365) * sideSlope ** 2;
  const link = smooth(0.691 - 0.393 * entrance, 1, sideSlope);
  return mix(surface, floor - 0.694, link);
}
export function roof(road, terrain) {
  const points = new Float32Array(stride * (sections + 1) * 3);
  for (let i = 0; i <= sections; i++) {
    const s = first + i * step,
      f = road.frame(s);
    for (let d = -span; d <= span; d++) {
      const x = f.x - f.fz * d,
        z = f.z + f.fx * d;
      const y = crest(s, d, x, z, f.y, terrain.at(x, z));
      const k = (i * stride + d + span) * 3;
      points[k] = x;
      points[k + 1] = y;
      points[k + 2] = z;
    }
  }
  // Query the exact two triangles of each cell with barycentric
  // weights. The road and all tyre queries remain on the lower level.
  const hint = {};
  function at(x, z) {
    const raw = terrain.at(x, z);
    if (x < 461 || x > 699 || z < 362 || z > 561) return raw;
    const f = road.project(x, z, 2520 + 578 - x, hint);
    const i = Math.floor((f.s - first) / step),
      j = Math.floor(f.d) + span;
    if (i < 0 || i >= sections || j < 0 || j >= 2 * span) return raw;
    const k = (i * stride + j) * 3,
      w = stride * 3;
    function bary(a, b, c) {
      const u = points[b] - points[a],
        v = points[b + 2] - points[a + 2];
      const m = points[c] - points[a],
        n = points[c + 2] - points[a + 2];
      const p = x - points[a],
        q = z - points[a + 2];
      const inv = 1 / (u * n - v * m);
      const r = (p * n - q * m) * inv,
        t = (q * u - p * v) * inv;
      if (r < -0.016 || t < -0.016 || r + t > 1.016) return -Infinity;
      return (1 - r - t) * points[a + 1] + r * points[b + 1] + t * points[c + 1];
    }
    return Math.max(raw, bary(k, k + 3, k + w), bary(k + w + 3, k + w, k + 3));
  }
  return { points, at };
}

export function bridgeLand(stage, road, terrain, ground, biome) {
  const { points } = roof(road, terrain);
  const triangles = [],
    n = points.length / 3;
  const channels = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / stride),
      col = i % stride;
    if (row < sections && col < stride - 1)
      triangles.push(i, i + 1, i + stride, i + stride + 1, i + stride, i + 1);
    const x = points[3 * i],
      z = points[3 * i + 2];
    const d = Math.min(row, sections - row);
    channels[4 * i] = Math.round(255 * (0.96 - 0.31 * smooth(4, 0, d)));
    channels[4 * i + 1] = Math.round(255 * biome(x, z));
    channels[4 * i + 2] = Math.round(
      255 * sat(0.291 + 0.18 * noise(0.11 * x, 0.12 * z) + 0.16 * noise(0.04 * x, 0.05 * z)),
    );
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(points, 3));
  g.setAttribute('hillside', new T.BufferAttribute(channels, 4, true));
  g.setIndex(triangles);
  g.computeVertexNormals();
  const normals = Uint8Array.from(g.attributes.normal.array, (v) => Math.round(127.5 * (v + 1)));
  g.setAttribute('normal', new T.BufferAttribute(normals, 3, true));
  g.computeBoundingSphere();
  const mesh = new T.Mesh(g, ground);
  mesh.layers.enable(5);
  mesh.name = 'Headlands above Oscar Tunnel';
  landStrips(stage, mesh, sections + 1, stride, true);
  return mesh;
}
