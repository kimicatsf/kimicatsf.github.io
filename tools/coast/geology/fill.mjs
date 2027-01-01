// Some of the coastal scans end at a lip or a clump of soil.
// Sew all exposed edges into the bank so a grazing camera cannot
// see sky through the back. Treat split UVs as a shared 3D edge.
function outline(m) {
  const ix = m.indices,
    p = m.p,
    n = p.length / 3;
  const joined = new Map(),
    id = new Uint32Array(n),
    edges = new Map();
  for (let i = 0; i < n; i++) {
    const key = p
      .slice(3 * i, 3 * i + 3)
      .map((v) => Math.round(v * 65536))
      .join(',');
    if (!joined.has(key)) joined.set(key, i);
    id[i] = joined.get(key);
  }
  for (let i = 0; i < ix.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const a = ix[i + k],
        b = ix[i + ((k + 1) % 3)],
        u = id[a],
        v = id[b];
      const key = Math.max(u, v) * n + Math.min(u, v);
      if (edges.has(key)) edges.delete(key);
      else edges.set(key, [a, b]);
    }
  }
  return edges.values();
}

export function skirts(m, type) {
  const boundary = Array.from(outline(m));
  if (!boundary.length) return;
  const shelf = type === 4;
  // The scan has little neighbouring texel support on the outer
  // edge. Begin the transfer to the rock shader at this contour.
  for (const [a, b] of boundary) {
    m.ink[a * 9 + 4] = m.ink[b * 9 + 4] = 61;
  }
  const core = m.p.length / 3,
    ring = new Map();
  m.p.push(0, -0.45, shelf ? 0 : -0.48);
  m.n.push(0, -1, 0);
  m.ink.push(85, 78, 72, 233, 255, 0, 0, 0, 171);
  m.uv.push(0, 0);
  const indices = Array.from(m.indices);
  function lower(i) {
    if (!ring.has(i)) {
      const [x, y, z] = m.p.slice(i * 3, i * 3 + 3);
      const side = Math.min(1, 2.6 * Math.abs(x));
      const p = shelf
        ? [0.94 * x, -0.49, 0.93 * z]
        : [x * (0.71 + 0.267 * side), Math.max(-0.49, y * 0.571 - 0.124), Math.max(-0.499, 0.37 * z - 0.347)];
      const [a, b, c] = shelf ? [x, -0.1, z] : [x, 0.43 + y, -0.31];
      const d = 1 / Math.hypot(a, b, c);
      ring.set(i, m.p.length / 3);
      m.p.push(...p);
      m.n.push(a * d, b * d, c * d);
      m.ink.push(...m.ink.slice(i * 9, i * 9 + 4), 255, 0, 0, 0, 178);
      m.uv.push(...m.uv.slice(2 * i, 2 * i + 2));
    }
    return ring.get(i);
  }
  for (const [a, b] of boundary) {
    const u = lower(a),
      v = lower(b);
    indices.push(b, a, v, v, a, u, v, u, core);
  }
  m.indices = Uint32Array.from(indices);
}
