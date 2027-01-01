// Near, ordinary and distant road topologies share vertex and material
// data. The two ends stay at the same regular spacing in every view.
import * as T from '../vendor/engine.mjs';
import { eachView, fixedBounds } from './instances.mjs';

export function sparseRibbon(rows, width) {
  const fine = width === 63;
  const full = Array.from({ length: width }, (_, i) => i);
  const center = (width - 1) / 2;
  // Preserve the kerb crest, seal and outer edge on each shoulder.
  const offsets = fine ? [5, 11, 17, 20, 22, 24, 27, 30, 31] : [2, 4, 6, 8, 10, 12, 14, 15];
  const sparse = [
    ...offsets
      .slice()
      .reverse()
      .map((d) => center - d),
    center,
    ...offsets.map((d) => center + d),
  ];
  const count = Math.ceil(rows / (fine ? 7 : 4));
  const indices = new Uint16Array(6 * ((count - 1) * (sparse.length - 1) + width - 1));
  let cursor = 0,
    start = 0,
    a = full;
  for (let segment = 1; segment <= count; segment++) {
    const end = Math.round((segment * rows) / count) * width;
    const b = segment === count ? full : sparse;
    let i = 0,
      j = 0;
    // Advance the nearest edge midpoint. This makes the same diagonal
    // as the full mesh when both rows have the same samples.
    while (i < a.length - 1 || j < b.length - 1) {
      indices[cursor++] = start + a[i];
      if (j === b.length - 1 || (i < a.length - 1 && a[i] + a[i + 1] <= b[j] + b[j + 1])) {
        indices[cursor++] = start + a[++i];
        indices[cursor++] = end + b[j];
      } else {
        indices[cursor++] = end + b[j + 1];
        indices[cursor++] = end + b[j++];
      }
    }
    start = end;
    a = b;
  }
  return indices;
}

export function ribbonRanges(g) {
  const { columns, intervals, remap, regular } = g.userData;
  const { array, count } = g.index;
  const far = sparseRibbon(intervals, columns);
  const middle = count,
    distance = middle + (regular?.length ?? 0);
  const combined = new Uint16Array(distance + far.length);
  combined.set(array);
  if (regular) {
    combined.set(regular, middle);
    for (let k = 0; k < far.length; k++) far[k] = remap[far[k]];
  }
  combined.set(far, distance);
  g.setIndex(new T.BufferAttribute(combined, 1));
  g.setDrawRange(0, count);
  delete g.userData.remap;
  delete g.userData.regular;
  return {
    g,
    near: count,
    middle: regular ? middle : 0,
    count: regular?.length ?? count,
    distance,
    reduced: far.length,
  };
}

export function roadDetail(stage, root) {
  for (const mesh of root.children) fixedBounds(stage, mesh);
  const sections = root.children.map((mesh) => ribbonRanges(mesh.geometry));
  eachView(stage, (view) => {
    if (!view.camera.layers.test(root.children[0].layers)) return;
    const lens = Math.max(1, view.camera.projectionMatrix.elements[5] * 0.52);
    const radius = view.probe ? 13 : view.mirror ? 36 : view.main ? 220 * view.detail * lens : 120;
    const close = view.main || view.near ? 46 * view.detail * lens : 0;
    for (const { g, count, near, middle, distance, reduced } of sections) {
      const s = g.boundingSphere;
      const d2 = view.position.distanceToSquared(s.center);
      if (d2 > (s.radius + radius) ** 2) g.setDrawRange(distance, reduced);
      else if (close > 0 && d2 < (s.radius + close) ** 2) g.setDrawRange(0, near);
      else g.setDrawRange(middle, count);
    }
  });
}
