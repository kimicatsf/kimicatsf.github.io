// Near, ordinary and distant road topologies share vertex and material
// data. The two ends stay at the same regular spacing in every view.
import * as T from '../vendor/engine.mjs';
import { Spans, reflectionReach } from './spans.mjs';
import { eachView, fixedBounds } from './instances.mjs';

export function sparseRibbon(rows, width, lamp = false) {
  const fine = width === 63;
  const full = Array.from({ length: width }, (_, i) => i);
  const center = (width - 1) / 2;
  // Preserve the kerb crest, seal and outer edge on each shoulder.
  const offsets = fine
    ? lamp
      ? [3, 6, 9, 12, 15, 18, 20, 22, 24, 27, 30, 31]
      : [5, 11, 17, 20, 22, 24, 27, 30, 31]
    : [2, 4, 6, 8, 10, 12, 14, 15];
  const sparse = [
    ...offsets
      .slice()
      .reverse()
      .map((d) => center - d),
    center,
    ...offsets.map((d) => center + d),
  ];
  const count = Math.ceil(rows / (fine ? (lamp ? 3 : 7) : 4));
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
  // The lamp sees gravel almost edge-on. Retain extra cross sections in
  // the loose surface so that a hollow cannot become a false shadow.
  const lamp = columns === 63 ? sparseRibbon(intervals, columns, true) : null;
  const middle = count,
    distance = middle + (regular?.length ?? 0);
  const light = distance + far.length;
  const combined = new Uint16Array(light + (lamp?.length ?? 0));
  combined.set(array);
  if (regular) {
    combined.set(regular, middle);
    for (const strip of lamp ? [far, lamp] : [far])
      for (let k = 0; k < strip.length; k++) strip[k] = remap[strip[k]];
  }
  combined.set(far, distance);
  if (lamp) combined.set(lamp, light);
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
    light: lamp ? light : distance,
    depth: lamp?.length ?? far.length,
  };
}

export function roadDetail(stage, root, rain) {
  const sections = root.children.map((mesh) => {
    fixedBounds(stage, mesh);
    const { g, near, middle, count, distance, reduced, light, depth } = ribbonRanges(mesh.geometry);
    const size = g.userData.columns === 63 ? 512 : 240;
    const close = new Spans(g, 0, near, size);
    const normal = middle ? new Spans(g, middle, count, size) : close;
    const far = new Spans(g, distance, reduced, 64);
    const lamp = light === distance ? far : new Spans(g, light, depth, 96);
    return { mesh, g, close, normal, far, lamp, coating: rain.coating(g) };
  });
  eachView(stage, (view) => {
    if (!view.camera.layers.test(root.children[0].layers)) return;
    rain.prepare(view);
    const lens = Math.max(1, view.camera.projectionMatrix.elements[5] * 0.52);
    const radius = view.probe ? 13 : view.mirror ? 36 : view.main ? 220 * view.detail * lens : 120;
    // Twelve small headlight maps can cover the same piece of road on
    // the grid. These need neither tread detail nor the visible curbs.
    const beam = view.projector && stage.quality === 'lite';
    const close = view.main || view.near ? 46 * view.detail * lens : 0;
    for (const section of sections) {
      const { g, mesh, coating } = section;
      if (view.main) coating.visible = false;
      if (!mesh.visible) continue;
      const s = g.boundingSphere;
      const d2 = view.position.distanceToSquared(s.center);
      let spans = section.normal;
      if (beam) spans = section.lamp;
      else if (d2 > (s.radius + radius) ** 2) spans = section.far;
      else if (close > 0 && d2 < (s.radius + close) ** 2) spans = section.close;
      if (!spans.draw(view, g)) {
        mesh.visible = false;
        view.hidden.push(mesh);
      } else if (view.main && rain.wet.value) {
        coating.visible = spans.draw(view, coating.geometry, reflectionReach);
      }
    }
  });
}
