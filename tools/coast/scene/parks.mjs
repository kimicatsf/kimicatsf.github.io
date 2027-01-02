import { randomStream, TAU } from '../../../coast/core/math.mjs';

// Keep positions in the same parcel as the adjacent blocks. A quarter
// metre seen across this inlet is a small fraction of a display pixel.
export function sapling(frame, x, z, height, species, r) {
  const p = frame.pos(x, 0, z);
  const parks = (frame.data.flags.parks ??= []);
  parks.push(
    [...p, height]
      .map((v) => Math.round(v * 4))
      .concat((species + 1) * (r() < 0.5 ? -1 : 1), Math.floor(256 * r())),
  );
}

export function wood(frame, x, z, height, radius, seed, count = 7) {
  const r = randomStream(seed);
  const broad = r() < 0.45;
  const angle = r() * TAU;
  const type = broad ? [2, 3, 4, 7, 7, 7] : [0, 1, 2, 3, 3, 4, 4];
  // The grove rises from the edge towards one dominant stem. Open
  // trunks and windblown crowns keep light between neighbouring stands.
  for (let i = 0; i < count; i++) {
    const t = angle + 2.39996 * i;
    const f = Math.sqrt(i / count);
    const u = x + Math.cos(t) * f * radius;
    const v = z + Math.sin(t) * f * radius;
    const tree = type[Math.floor(r() * type.length)];
    const h = height * (1 - 0.39 * f) * (0.746 + 0.492 * r());
    sapling(frame, u, v, h, tree, r);
  }
}

// The triangulated peninsula can be several metres lower than the
// analytic surface between survey points. Root the tree in the mesh.
export function groundSurvey({ p, indices }) {
  const map = new Map();
  const tile = (x) => Math.floor(x / 54);
  const key = (a, b) => a * 8192 + b;
  for (let i = 0; i < indices.length; i += 3) {
    const a = 3 * indices[i],
      b = 3 * indices[i + 1],
      c = 3 * indices[i + 2];
    const x = p[a],
      z = p[a + 2],
      y = p[a + 1];
    const u = p[b] - x,
      v = p[b + 2] - z,
      s = p[c] - x,
      t = p[c + 2] - z;
    const det = u * t - v * s;
    if (det >= -1e-6) continue;
    const dy = p[b + 1] - y,
      dz = p[c + 1] - y;
    const face = (px, pz) => {
      const h = ((px - x) * t - (pz - z) * s) / det;
      const k = ((pz - z) * u - (px - x) * v) / det;
      if (h < -1e-6 || k < -1e-6 || h + k > 1.000001) return -Infinity;
      return y + dy * h + dz * k;
    };
    for (let j = tile(x + Math.min(0, u, s)); j <= tile(x + Math.max(0, u, s)); j++)
      for (let k = tile(z + Math.min(0, v, t)); k <= tile(z + Math.max(0, v, t)); k++) {
        const id = key(j, k);
        if (!map.has(id)) map.set(id, []);
        map.get(id).push(face);
      }
  }
  return (x, z) => {
    let y = -Infinity;
    for (const hit of map.get(key(tile(x), tile(z))) ?? []) y = Math.max(y, hit(x, z));
    return y;
  };
}

export function rootParks(town) {
  const find = (name) => town.batches.find((b) => b.name === name);
  const island = find('Yerba Buena Island');
  const west = groundSurvey(find('Peninsula')),
    east = groundSurvey(island);
  for (const b of town.batches) {
    if (!b.flags.parks) continue;
    const soil = b === island ? east : west;
    b.flags.parks = b.flags.parks.filter((tree) => {
      const [x, , z, h, id] = tree;
      const y = soil(x * 0.25, z * 0.25);
      if (y < 2.02) return false;
      const base = [0.257, 0.266, 0.176, 0.147, 0.154, 0.119, 0.11, 0.206][Math.abs(id) - 1];
      tree[1] = Math.floor(4 * y - base * h);
      return true;
    });
  }
}
