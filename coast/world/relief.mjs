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

export function faces(split, col, row) {
  const vertices = [],
    triangles = [],
    index = new Int32Array((TILE + 1) ** 2);
  const base = row * COLS + col;
  const at = (i) => {
    const local = (i % COLS) + ((i / COLS) | 0) * (TILE + 1);
    if (!index[local]) index[local] = vertices.push(base + i);
    return index[local] - 1;
  };
  function walk(a, b, c, depth) {
    const m = (a + b) >> 1;
    if (depth < LEVELS && split[base + m]) {
      walk(c, a, m, depth + 1);
      walk(b, c, m, depth + 1);
    } else triangles.push(at(a), at(b), at(c));
  }
  walk(bottom, right, 0, 0);
  walk(right, bottom, bottom + right, 0);
  return { vertices, triangles };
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
