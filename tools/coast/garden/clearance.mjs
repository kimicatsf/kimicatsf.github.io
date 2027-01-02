import { smooth } from '../../../coast/core/math.mjs';

// Test the actual two meshes. This includes all four corners of each
// transparent branch card and leaves space for wind and suspension travel.
const cache = new WeakMap();
function arrays(g) {
  if (cache.has(g)) return cache.get(g);
  const pos = g.attributes.position.array,
    n = pos.length / 3;
  const result = { pos, ix: g.index.array, edges: new Float32Array(n), heights: new Float32Array(n) };
  cache.set(g, result);
  return result;
}
export function clears(road, models, p, envelope = 0.85, roof = 4.81) {
  const f = road.project(p.x, p.z),
    border = Math.abs(f.d) - (f.d > 0 ? f.right : f.left);
  if (border > 24) return true;
  // A tree on the ridge can stand directly above the tunnel. Still
  // test every crossing triangle against the required headroom.
  if (border < 0.6 && p.y < f.y + roof + 2) return false;
  const cs = Math.cos(p.yaw) * p.width,
    sn = Math.sin(p.yaw) * p.width,
    dir = p.reverse ? -1 : 1;
  const q = {};
  for (const { flags, g } of models) {
    if (flags.species !== p.species) continue;
    const { pos, ix, edges, heights } = arrays(g);
    let range = 0;
    for (let i = 0, j = 0; i < pos.length; i += 3, j++) {
      const x = pos[i],
        z = pos[i + 2] * dir,
        y = pos[i + 1];
      const dx = x * cs - z * sn,
        dz = x * sn + z * cs;
      const t = p.sx * dx + p.sz * dz;
      const extra = Math.max(0, Math.sqrt(x * x + z * z) - 0.82);
      const lift =
        (1 - smooth(0.017, 1.41, y)) *
        (Math.min(t, t * 0.71) - p.height * (0.096 * extra * extra + 0.18 * extra));
      const h = p.y + y * p.height + lift;
      road.project(p.x + dx, p.z + dz, f.s, q);
      const edge = Math.abs(q.d) - (q.d > 0 ? q.right : q.left);
      const rel = h - q.y - q.d * q.bank;
      heights[j] = rel;
      edges[j] = edge;
      if (edge < envelope) {
        if (rel < roof && rel >= -0.13) return false;
        range++;
      }
    }
    if (!range) continue;
    // Conservatively reject a face straddling a corner of the envelope,
    // including long fronds whose ends both miss the opening.
    for (let j = 0; j < ix.length; j += 3) {
      const a = ix[j],
        b = ix[j + 1],
        c = ix[j + 2];
      if (Math.min(edges[a], edges[b], edges[c]) >= envelope) continue;
      if (Math.max(heights[a], heights[b], heights[c]) < -0.13) continue;
      if (Math.min(heights[a], heights[b], heights[c]) < roof) return false;
    }
  }
  return true;
}
