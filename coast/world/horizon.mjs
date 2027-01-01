import * as T from '../vendor/engine.mjs';
import { eachView } from '../view/instances.mjs';
import { TAU } from '../core/math.mjs';
import { waves } from './seaway.mjs';

// Group a circular mesh by angle. A view crossing north must still be
// one draw. Repeat the strip index, never the surface vertices.
const sections = 20;
const half = Math.PI / sections;
const reach = 1 / Math.cos(half);
const directions = Array.from({ length: sections }, (_, i) => {
  const a = i * 2 * half;
  return { x: Math.cos(a), z: Math.sin(a), u: Math.cos(a + half) * reach, v: Math.sin(a + half) * reach };
});
// The horizontal excursion is bounded by .47 times the vertical one,
// with a maximum amplitude gain of 1.06 on the open-ocean side.
const height = waves.reduce((n, w) => n + w.amplitude, 0) * 1.06;
const margin = height * Math.hypot(1, 0.47) + 0.01;

// Does ANY radius in this sector have a chance to clear every plane?
// At unit radius the arc is enclosed by the chord and the intersection
// of its endpoint tangents. Test the highest plane value over all three
// corners. The added margin also covers wave crests and bowing.
function visible(i, planes, origin, radius) {
  const a = directions[i],
    b = directions[(i + 1) % sections];
  let lo = 0,
    hi = radius;
  for (const p of planes) {
    const { x, z } = p.normal;
    const slope = Math.max(x * a.x + z * a.z, x * b.x + z * b.z, x * a.u + z * a.v);
    const d = p.distanceToPoint(origin) + margin;
    if (slope > 0) lo = Math.max(lo, -d / slope);
    else if (slope < 0) hi = Math.min(hi, -d / slope);
    else if (d < 0) return false;
    if (lo > hi) return false;
  }
  return true;
}

export function horizonArc(view, origin, radius, range) {
  let run = 0,
    prefix = 0,
    longest = 0,
    start = 0;
  for (let i = 0; i < sections; i++) {
    if (visible(i, view.planes, origin, radius)) {
      run = 0;
      continue;
    }
    if (prefix === i) prefix++;
    if (++run > longest) {
      longest = run;
      start = i + 1;
    }
  }
  if (prefix < sections && prefix + run > longest) {
    longest = prefix + run;
    start = prefix;
  }
  range.start = start % sections;
  range.count = sections - longest;
  return range;
}

export function waterSurface(stage, mesh) {
  const g = mesh.geometry;
  const circle = 160,
    rings = 97,
    p = new Float32Array(3 + 3 * circle * rings);
  const length = (step) => 3 * (circle / step) * (1 + 2 * ((rings - 1) / step));
  const indices = new Uint16Array(2 * (length(1) + length(2)));
  let cursor = 3;
  let radius = 0;
  for (let j = 0; j < rings; j++) {
    radius = 2 + 1.51 * j + 0.0202 * j * j + 0.0000011 * j ** 4 + 0.00000000000086 * j ** 8;
    for (let i = 0; i < circle; i++) {
      const a = (i / circle) * TAU;
      p[cursor++] = radius * Math.cos(a);
      p[cursor++] = 0;
      p[cursor++] = radius * Math.sin(a);
    }
  }
  cursor = 0;
  const tri = (a, b, c) => {
    indices[cursor++] = a;
    indices[cursor++] = b;
    indices[cursor++] = c;
  };
  function sheet(step) {
    const first = cursor;
    const ring = circle * step;
    for (let i = 0; i < circle; i += step) {
      for (let j = 0; j < rings; j += step) {
        const k = 1 + j * circle + i,
          n = 1 + j * circle + ((i + step) % circle);
        if (!j) tri(0, n, k);
        else {
          tri(k - ring, n - ring, k);
          tri(k, n - ring, n);
        }
      }
    }
    const last = cursor;
    indices.copyWithin(last, first, last);
    cursor += last - first;
    return { first, stride: (last - first) / sections };
  }
  const full = sheet(1),
    small = sheet(2);
  g.setAttribute('position', new T.BufferAttribute(p, 3));
  g.setIndex(new T.BufferAttribute(indices, 1));
  g.setDrawRange(full.first, sections * full.stride);
  const range = {};
  eachView(stage, (view) => {
    if (!mesh.layers.test(view.camera.layers)) return;
    horizonArc(view, mesh.position, radius, range);
    const { first, stride } = view.main ? full : small;
    g.setDrawRange(first + range.start * stride, range.count * stride);
  });
}

// The far coast and tunnel roof have large bounding spheres. Keep
// the single draw but restrict it to strips that intersect the lens.
// The roof was surveyed along the road, the distant coast across it.
export function landStrips(stage, mesh, width, depth, roof = false) {
  const g = mesh.geometry;
  const positions = g.attributes.position;
  const strips = [],
    count = g.index.count;
  const coarse = [];
  const point = new T.Vector3();
  const stride = 12;
  for (let i = 0; i < width - 1; i += stride) {
    const from = i * depth;
    const end = Math.min(i + stride, width - 1);
    const box = new T.Box3();
    for (let j = from; j < (end + 1) * depth; j++) box.expandByPoint(point.fromBufferAttribute(positions, j));
    // Secondary views have at most a few dozen pixels of hillside.
    // Always include both limiting rows. Every strip shares its boundary.
    const near = i * (depth - 1) * 6;
    const far = count + coarse.length;
    for (let x = i; x < end; x += 3) {
      const x0 = x * depth,
        x1 = Math.min(end, x + 3) * depth;
      for (let y = 0; y < depth - 1; y += 3) {
        const t = Math.min(depth - 1, y + 3);
        if (roof) coarse.push(x0 + y, x0 + t, x1 + y, x1 + t, x1 + y, x0 + t);
        else coarse.push(x0 + y, x1 + y, x0 + t, x0 + t, x1 + y, x1 + t);
      }
    }
    strips.push({ box, near, far });
  }
  const all = new Uint16Array(count + coarse.length);
  all.set(g.index.array);
  all.set(coarse, count);
  g.setIndex(new T.BufferAttribute(all, 1));
  g.setDrawRange(0, count);
  eachView(stage, (view) => {
    if (!mesh.layers.test(view.camera.layers)) return;
    const { volume } = view;
    let a = 0,
      b = strips.length;
    while (a < b && !volume.intersectsBox(strips[a].box)) a++;
    if (a === b) {
      g.setDrawRange(0, 0);
      return;
    }
    while (b > a && !volume.intersectsBox(strips[b - 1].box)) b--;
    // A car may be in the shade of the tunnel mouth even with the
    // sun low in the sky. Use its exact contour for the shadow map.
    const exact = view.main || (roof && !reflected(view));
    const key = exact ? 'near' : 'far';
    const start = strips[a][key];
    const stop = b < strips.length ? strips[b][key] : exact ? count : all.length;
    g.setDrawRange(start, stop - start);
  });
}

export function reflected(view) {
  return view.probe || view.mirror || view.bay;
}
