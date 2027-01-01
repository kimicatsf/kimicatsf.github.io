// A second topology reuses surveyed vertices, normals and racing-line
// attributes. Preserve both ends of every section at full density so a
// neighbour can switch detail independently without opening a crack.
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

export function roadDetail(stage, root) {
  for (const mesh of root.children) fixedBounds(stage, mesh);
  const sections = root.children.map(({ geometry: g }) => {
    const { columns } = g.userData;
    const { array, count } = g.index;
    const far = sparseRibbon(g.attributes.position.count / columns - 1, columns);
    const combined = new Uint16Array(count + far.length);
    combined.set(array);
    combined.set(far, count);
    g.setIndex(new T.BufferAttribute(combined, 1));
    g.setDrawRange(0, count);
    return { g, count, reduced: far.length };
  });
  eachView(stage, (view) => {
    if (!view.camera.layers.test(root.children[0].layers)) return;
    const lens = Math.max(1, view.camera.projectionMatrix.elements[5] * 0.52);
    const radius = view.probe ? 13 : view.mirror ? 36 : view.main ? 220 * view.detail * lens : 120;
    for (const { g, count, reduced } of sections) {
      const s = g.boundingSphere;
      if (view.position.distanceToSquared(s.center) > (s.radius + radius) ** 2)
        g.setDrawRange(count, reduced);
      else g.setDrawRange(0, count);
    }
  });
}
