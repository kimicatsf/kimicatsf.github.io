export const COLS = 1153,
  ROWS = 769,
  COUNT = COLS * ROWS;

// A square splits into two right triangles. Bisect the long side and
// the two children are similar to the parent. Every midpoint is shared,
// even when its two incident triangles are in different terrain tiles.
export const TILE = 64;
export const LEVELS = Math.log2(TILE) * 2;
const right = TILE,
  bottom = COLS * TILE;

// For reflections, keep all the long edges and only drop points where
// both adjoining triangles are flat enough. An upward displacement
// has a tighter tolerance so the bank cannot cut through the road.
// Visit children before parents across ALL tiles. A retained midpoint
// must remain present on both sides, even at a district boundary.
export function profile({ split, y }) {
  const mask = new Uint8Array(COUNT);
  const levels = Array.from({ length: LEVELS }, () => []);
  function collect(a, b, c, k) {
    const m = (a + b) >> 1;
    if (k === LEVELS || !split[m]) return;
    levels[k].push(a, b, c);
    collect(c, a, m, k + 1);
    collect(b, c, m, k + 1);
  }
  for (let j = 0; j < ROWS - 1; j += TILE)
    for (let i = 0; i < COLS - 1; i += TILE) {
      const a = j * COLS + i,
        b = a + right,
        c = a + bottom;
      collect(c, b, a, 0);
      collect(b, c, c + right, 0);
    }
  for (let k = LEVELS - 1; k >= 0; k--) {
    const t = levels[k];
    for (let i = 0; i < t.length; i += 3) {
      const a = t[i],
        b = t[i + 1],
        c = t[i + 2],
        m = (a + b) >> 1;
      const lift = 0.5 * (y[a] + y[b]) - y[m];
      if (
        k < 5 ||
        lift > 0.23 ||
        lift < -0.41 ||
        (k < LEVELS - 1 && (mask[(a + c) >> 1] || mask[(b + c) >> 1]))
      )
        mask[m] = 1;
    }
  }
  return mask;
}

export function faces(split, col, row, reduced = null) {
  const vertices = [],
    index = new Int32Array((TILE + 1) ** 2);
  const base = row * COLS + col;
  const at = (i) => {
    const local = (i % COLS) + ((i / COLS) | 0) * (TILE + 1);
    if (!index[local]) index[local] = vertices.push(base + i);
    return index[local] - 1;
  };
  function sheet(mask) {
    const triangles = [];
    function walk(a, b, c, depth) {
      const m = (a + b) >> 1;
      if (depth < LEVELS && mask[base + m]) {
        walk(c, a, m, depth + 1);
        walk(b, c, m, depth + 1);
      } else triangles.push(at(a), at(b), at(c));
    }
    walk(bottom, right, 0, 0);
    walk(right, bottom, bottom + right, 0);
    return triangles;
  }
  return { vertices, triangles: sheet(split), coarse: reduced && sheet(reduced) };
}

export function packSplits(split) {
  const bytes = new Uint8Array(Math.ceil(COUNT / 8));
  for (let i = 0; i < COUNT; i++) bytes[i >> 3] |= split[i] << (i & 7);
  return bytes;
}
export function unpackSplits(bytes) {
  if (bytes.length !== Math.ceil(COUNT / 8)) throw new Error('Incorrect split map size');
  const split = new Uint8Array(COUNT);
  for (let i = 0; i < COUNT; i++) split[i] = (bytes[i >> 3] >> (i & 7)) & 1;
  return split;
}
