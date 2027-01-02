// Intersect the foot of each trunk with the actual outcrop triangles.
// Work only once during layout. A collision with a substantial boulder
// at any of the three distances would sever the trunk as the view moves.
export function ledges(stones, models) {
  const size = 28;
  const cells = new Map();
  for (const p of stones) {
    if (p.y + p.radius < 2.6 || p.radius < 0.48) continue;
    for (let i = Math.floor((p.x - p.radius) / size); i <= Math.floor((p.x + p.radius) / size); i++)
      for (let j = Math.floor((p.z - p.radius) / size); j <= Math.floor((p.z + p.radius) / size); j++) {
        const key = i * 256 + j;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(p);
      }
  }
  const cache = new WeakMap();
  function survey(p) {
    if (cache.has(p)) return cache.get(p);
    const { X, Y, Z } = p;
    const result = [];
    for (let i = 0; i < 3; i++) {
      const { g } = models[3 * p.type + i];
      const pts = g.attributes.position.array,
        index = g.index.array;
      const coordinates = new Float32Array(pts.length);
      for (let j = 0; j < pts.length; j += 3)
        for (let k = 0; k < 3; k++)
          coordinates[j + k] = X[k] * pts[j] + Y[k] * pts[j + 1] + Z[k] * pts[j + 2];
      result.push({ coordinates, index });
    }
    cache.set(p, result);
    return result;
  }
  return (x, z, minY = -1e3) => {
    const list = cells.get(Math.floor(x / size) * 256 + Math.floor(z / size));
    if (!list) return minY;
    let highest = minY;
    for (const p of list) {
      const u = x - p.x,
        v = z - p.z,
        r = p.radius;
      if (p.y + r < highest || u * u + v * v > r * r) continue;
      for (const { coordinates: t, index } of survey(p)) {
        for (let i = 0; i < index.length; i += 3) {
          const a = 3 * index[i],
            b = 3 * index[i + 1],
            c = 3 * index[i + 2];
          const ax = t[a],
            az = t[a + 2];
          if ((u > ax && u > t[b] && u > t[c]) || (u < ax && u < t[b] && u < t[c])) continue;
          const bx = t[b] - ax,
            bz = t[b + 2] - az;
          const cx = t[c] - ax,
            cz = t[c + 2] - az;
          const den = bx * cz - bz * cx;
          if (Math.abs(den) < 1e-10) continue;
          const m = ((u - ax) * cz - (v - az) * cx) / den;
          const n = ((v - az) * bx - (u - ax) * bz) / den;
          if (m < 0 || n < 0 || m + n > 1) continue;
          const y = p.y + t[a + 1] * (1 - m - n) + m * t[b + 1] + n * t[c + 1];
          if (y > highest) highest = y;
        }
      }
    }
    return highest;
  };
}

// A spiral fixes positions deterministically without advancing the seed
// stream for other trees. Search a narrow annulus first to keep the
// openings along the shore, then try a smaller tree at the wood's edge.
export function transplant(plan, road, terrain, at) {
  const round = (x) => Math.round(x * 32) / 32;
  let moved = 0,
    gaps = 0;
  for (const p of plan) {
    if (at(round(p.x), round(p.z), p.y) < p.y + 1.159) continue;
    const atRoad = road.project(p.x, p.z);
    let best = Infinity,
      patch = null;
    for (let i = 1; i <= 470; i++) {
      const r = 0.962 * Math.sqrt(i);
      if (r >= best) break;
      const a = i * 2.39996322973 + p.yaw;
      const x = round(p.x + Math.cos(a) * r),
        z = round(p.z + Math.sin(a) * r);
      const q = road.project(x, z, atRoad.s);
      const side = Math.sign(atRoad.d),
        gap = q.d * side - (side > 0 ? q.right : q.left);
      if (gap < 3.17 || gap > 63 || q.s < 384 || (q.s > 1972 && q.s < 2622) || q.s > 4041) continue;
      const y = terrain.at(x, z),
        slope = terrain.slope(x, z);
      if (y < 4.26 || slope > 0.621 || at(x, z, y) > y + 0.438) continue;
      const scale = r > 14 ? 0.698 : r > 8 ? 0.863 : 1;
      const width = p.width * scale,
        height = p.height * scale;
      let overlap = false;
      for (const t of plan) {
        if (t === p || t.gap) continue;
        if ((t.x - x) ** 2 + (t.z - z) ** 2 < (2.881 * (width + t.width)) ** 2) {
          overlap = true;
          break;
        }
      }
      if (overlap) continue;
      const cost = r + (1 - scale) * 3 + 1.905 * slope + 0.672 * Math.max(0, 3.982 + width * 4 - gap);
      if (cost >= best) continue;
      const d = 2.231 * width;
      let blocked = 0;
      for (let j = 0; j < 5; j++) {
        const a = p.yaw + j * 1.256637061;
        const u = x + Math.cos(a) * d,
          v = z + Math.sin(a) * d;
        if (at(u, v, y) > y + 2.77 * height) blocked++;
      }
      if (cost + blocked * 3.33 >= best || blocked > 2) continue;
      best = cost + blocked * 3.33;
      patch = {
        x,
        y: y - 0.153 * height,
        z,
        height,
        width,
        sx: (terrain.at(x + d, z) - terrain.at(x - d, z)) / (2 * d),
        sz: (terrain.at(x, z + d) - terrain.at(x, z - d)) / (2 * d),
      };
    }
    if (patch) {
      Object.assign(p, patch);
      moved++;
    } else {
      p.gap = true;
      gaps++;
    }
  }
  return { moved, gaps };
}
