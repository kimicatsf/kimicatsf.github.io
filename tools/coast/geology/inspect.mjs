// Offline inspection of every vertex at each level of detail.
// Sampling actual faces avoids treating an empty box corner as rock.
export function measure(road, terrain, models, stone, margin = 1.6) {
  const { x, y, z, X, Y, Z, type, radius } = stone;
  const f = road.project(x, z);
  let gap = Math.abs(f.d) - (f.d > 0 ? f.right : f.left) - radius;
  let low = Infinity,
    high = -Infinity,
    below = 0,
    n = 0;
  let min = Math.min(Math.abs(f.d), 10000),
    hint = f.s;
  let close = {};
  const check = gap < margin;
  if (check) gap = Infinity;
  for (let lod = 0; lod < 3; lod++) {
    const geo = models[3 * type + lod];
    if (geo.flags.type !== type || geo.flags.lod !== lod) throw Error('Wrong geometry');
    const p = geo.g.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) {
      const u = p[i],
        v = p[i + 1],
        w = p[i + 2];
      const a = x + X[0] * u + Y[0] * v + Z[0] * w;
      const b = y + X[1] * u + Y[1] * v + Z[1] * w;
      const c = z + X[2] * u + Y[2] * v + Z[2] * w;
      const d = b - Math.max(0, terrain.at(a, c));
      if (d <= 0) below++;
      if (d < low) low = d;
      if (d > high) high = d;
      n++;
      if (check) {
        const t = road.project(a, c, hint, close);
        const dist = Math.abs(t.d) - (t.d > 0 ? t.right : t.left);
        if (dist < gap) {
          gap = dist;
          min = Math.abs(t.d);
        }
      }
    }
  }
  return { s: f.s, type, d: f.d, span: stone.w, gap, min, low, high, buried: below / n };
}
