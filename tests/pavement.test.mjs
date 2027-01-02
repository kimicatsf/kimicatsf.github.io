import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Circuit } from '../coast/core/ground.mjs';
import { Line, pace } from '../coast/core/line.mjs';
import { pavement } from '../coast/view/asphalt.mjs';
import { Ruts } from '../coast/view/loam.mjs';
import { shoulders } from '../coast/world/chips.mjs';
import { DT } from '../coast/core/step.mjs';
import { patches } from '../coast/view/relief.mjs';
import { ribbonRanges, sparseRibbon } from '../coast/view/ribbon.mjs';
import { Spans, reflectionReach } from '../coast/view/spans.mjs';
import { Reflections } from '../coast/view/rain.mjs';
import { Box3, BufferAttribute, BufferGeometry, Vector3 } from '../coast/vendor/engine.mjs';
import { Sweep } from '../coast/core/sweep.mjs';

const road = new Circuit();
const pieces = pavement(road, pace(new Line(road)));

test('the road has no cracks at changing mesh densities or at the lap seam', () => {
  function row(g, end) {
    const { position, uv } = g.attributes;
    const start = end ? position.count - 1 : 0;
    const stop = uv.getX(start);
    const values = new Set();
    for (let i = start; uv.getX(i) === stop; i += end ? -1 : 1)
      values.add([position.getX(i), position.getY(i), position.getZ(i)].join('/'));
    return values;
  }
  for (const [i, g] of pieces.entries()) {
    const { position, uv, survey, axis } = g.attributes;
    assert.deepEqual(row(g, true), row(pieces[(i + 1) % pieces.length], false));
    assert.ok(g.index.array.every((v) => v < position.count));
    assert.ok(position.count < 65536);
    for (let j = 1; j < position.count; j++) {
      assert.ok(uv.getX(j) > uv.getX(j - 1) || uv.getY(j) >= uv.getY(j - 1));
      assert.ok(survey.getX(j) * 8 > 5.56 && survey.getX(j) * 8 < 7.631);
      assert.ok(axis.getZ(j) * 20 > 7.2 && axis.getZ(j) * 20 < 17);
    }
  }
});
test('the triangles follow the tire model through the gravel, both windrows and both joins', () => {
  let error = 0;
  let worst = 0,
    n = 0,
    material = 0;
  const sample = {};
  for (const g of pieces) {
    const { position, uv, survey } = g.attributes;
    const data = g.index.array;
    for (let k = 0; k < data.length; k += 33) {
      const a = data[k],
        b = data[k + 1],
        c = data[k + 2];
      const s = (uv.getX(a) + uv.getX(b) + uv.getX(c)) / 3;
      const d = (uv.getY(a) + uv.getY(b) + uv.getY(c)) / 3;
      if (s > 7 && s < road.gravel - 7) continue;
      road.at(s, d, sample);
      const h = (position.getY(a) + position.getY(b) + position.getY(c)) / 3;
      const e = Math.abs(h - sample.h);
      const sand = (survey.getZ(a) + survey.getZ(b) + survey.getZ(c)) / 3;
      material = Math.max(material, Math.abs(sand - sample.gravel));
      error += e * e;
      worst = Math.max(worst, e);
      n++;
    }
  }
  assert.ok(n > 16000);
  assert.ok(Math.sqrt(error / n) < 0.005, Math.sqrt(error / n));
  assert.ok(worst < 0.022, worst);
  assert.ok(material < 0.051, material);
});
test('the material binds the live field and restores an earlier race without stale prints', () => {
  const first = new Sweep(road),
    other = new Sweep(road);
  const bed = new Ruts(road);
  const t = bed.map;
  const s = road.gravel + 124.51,
    d = -1.27;
  first.contact({ ground: { s, d, shoulder: 0, gravel: 1 }, load: 4000, u: 31, scrub: 2 }, DT);
  bed.sync(first);
  const at =
    Math.floor((s - bed.layout.x) * bed.layout.z * t.image.height) * t.image.width +
    Math.floor((0.5 + d * bed.layout.y) * t.image.width);
  assert.ok(t.image.data[at] > 0 && first.read(s, d) > 0);
  const version = t.version;
  bed.sync(first);
  assert.equal(version, t.version);
  bed.sync(other);
  assert.equal(t.image.data[at], 0);
  bed.sync(first);
  assert.ok(t.image.data[at] > 0);
  first.restore(other.checkpoint());
  bed.sync(first);
  assert.equal(t.image.data[at], 0);
});

test('the loose verge is grounded on the two soft shoulders and never planted on the racing surface', () => {
  const bed = new Ruts(road);
  const { cuttings, stones, roots, flakes } = shoulders(road, bed);
  assert.ok(roots > 18000 && flakes > 36000);
  const p = {};
  for (const { items } of cuttings) {
    assert.equal(items.length % 12, 0);
    for (let i = 0; i < items.length; i += 12) {
      road.at(items[i + 9], items[i + 8], p);
      assert.ok(p.shoulder > 0.79 && p.gravel > 0.67, [p.s, p.d, p.shoulder, p.gravel].join(' '));
      assert.ok(p.h >= items[i + 1] && p.h - items[i + 1] < 0.09);
      assert.ok(items[i + 6] > 0 && items[i + 6] < 0.71);
    }
  }
  assert.ok(bed.cover.image.data.some((v) => v > 211));
  for (const { items } of stones) {
    assert.equal(items.length % 14, 0);
    for (let i = 0; i < items.length; i += 14) {
      road.at(items[i + 9], items[i + 8], p);
      assert.ok(Math.abs(p.h - items[i + 1]) < 0.004);
      assert.ok(p.d < p.right && p.d > -p.left);
      if (Math.abs(p.d) < 4.5) assert.ok(items[i + 6] < 0.028);
    }
  }
});

// Remove each pair of oppositely oriented half edges. Only the perimeter
// may remain. The distant strips can thin the sides but never the end rows.
function closed(indices, width, first, last, x, y) {
  const count = x.length,
    edges = new Set();
  function insert(a, b) {
    assert.ok(a !== b && a < count && b < count);
    if (edges.delete(b * count + a)) return;
    assert.ok(!edges.has(a * count + b));
    edges.add(a * count + b);
  }
  for (let k = 0; k < indices.length; k += 3) {
    const i = indices[k],
      j = indices[k + 1],
      l = indices[k + 2];
    insert(i, j);
    insert(j, l);
    insert(l, i);
    assert.ok((x[j] - x[i]) * (y[l] - y[i]) > (y[j] - y[i]) * (x[l] - x[i]));
  }
  for (let i = 0; i < width - 1; i++) {
    assert.ok(edges.delete((first + i) * count + first + i + 1));
    assert.ok(edges.delete((last + i + 1) * count + last + i));
  }
  for (const pair of edges) {
    const a = Math.floor(pair / count),
      b = pair % count;
    assert.equal(x[a], x[b]);
    assert.ok(x[a] === 0 || x[a] === width - 1);
  }
}

test('both distant ribbon densities stay closed at their ends and have no interior boundary edges', () => {
  for (const width of [31, 63]) {
    for (const rows of [103, 147, 262, 263]) {
      const a = sparseRibbon(rows, width);
      const count = (rows + 1) * width;
      const x = Float64Array.from({ length: count }, (_, i) => i % width);
      const y = Float64Array.from({ length: count }, (_, i) => Math.floor(i / width));
      assert.ok(a.length < 0.211 * 6 * (width - 1) * rows);
      closed(a, width, 0, rows * width, x, y);
    }
  }
});

test('local curb and shoulder subdivisions leave no gaps as either side switches density', () => {
  // Deliberately include isolated short curbs, a side change without
  // a gap and a dirt transition inside one section.
  const mock = {
    gravel: 42,
    kerbScale: (s, side) => +(side < 0 ? s < 9 || (s >= 21 && s < 25) : (s >= 9 && s < 10) || s >= 28),
  };
  for (const width of [31, 63])
    for (const compact of [true, false]) {
      const n = 111;
      const patch = patches(mock, 0, 62, n, width, compact);
      const { rows, count, detail, regular, remap } = patch;
      const x = new Float64Array(count),
        y = new Float64Array(count);
      for (const r of rows) {
        x.set(r.x, r.start);
        y.fill(r.s, r.start, r.start + r.x.length);
      }
      assert.ok(regular && regular.length < detail.length);
      const matrix = [
        detail,
        regular,
        ...[true, false].map((lamp) => sparseRibbon(n, width, lamp).map((v) => remap[v])),
      ];
      for (const data of matrix) closed(data, width, 0, count - width, x, y);
    }
});

test('the raised curb seen by a nearby driver follows the physical surface on both renderer tiers', () => {
  const f = {};
  for (const compact of [false, true]) {
    let error = 0,
      worst = 0,
      n = 0;
    for (const geometry of compact ? pavement(road, pace(new Line(road)), true) : pieces) {
      const { position, uv } = geometry.attributes;
      // The renderer combines ranges once, after road construction.
      const { g, near, middle, count, distance, reduced, light, depth } = ribbonRanges(geometry.clone());
      assert.equal(light + depth, g.index.count);
      assert.equal(light, distance + (geometry.userData.columns === 63 ? reduced : 0));
      assert.ok(depth >= reduced && depth < count * 0.2);
      assert.equal(middle + count, distance);
      assert.ok(g.index.array.every((id) => id < position.count));
      assert.equal(near, geometry.index.count);
      const data = g.index.array;
      for (let i = 0; i < near; i += 15) {
        const a = data[i],
          b = data[i + 1],
          c = data[i + 2];
        const d = (uv.getY(a) + uv.getY(b) + uv.getY(c)) / 3;
        if (Math.abs(d) < 5.5) continue;
        const s = (uv.getX(a) + uv.getX(b) + uv.getX(c)) / 3;
        road.at(s, d, f);
        if (f.kerb <= 0.3) continue;
        const e = Math.abs(f.h - (position.getY(a) + position.getY(b) + position.getY(c)) / 3);
        error += e * e;
        worst = Math.max(worst, e);
        n++;
      }
    }
    assert.ok(n > 10000);
    assert.ok(Math.sqrt(error / n) < (compact ? 0.0038 : 0.0018));
    assert.ok(worst < (compact ? 0.012 : 0.007));
  }
});

test('each road tier keeps every triangle intersecting a narrow view or the last wet metre', () => {
  const point = new Vector3();
  const triangle = new Box3();
  let kept = 0,
    culled = 0;
  for (const raw of [pieces[0], pieces[12], pieces.at(-2)]) {
    const { g, near, middle, count, distance, reduced, light, depth } = ribbonRanges(raw.clone());
    const pos = g.attributes.position,
      indices = g.index.array;
    const centre = point.fromBufferAttribute(pos, pos.count >> 1).clone();
    const view = {
      position: centre.clone().add(new Vector3(reflectionReach - 1, 1, 0)),
      volume: new Box3().setFromCenterAndSize(centre, new Vector3(70, 50, 60)),
    };
    for (const [start, len] of [
      [0, near],
      [middle, count],
      [distance, reduced],
      [light, depth],
    ]) {
      const spans = new Spans(g, start, len, 137);
      for (const reach of [Infinity, reflectionReach]) {
        const visible = spans.draw(view, g, reach);
        const { start: a, count: n } = g.drawRange;
        assert.equal(visible, n > 0);
        assert.equal(n % 3, 0);
        if (visible) assert.ok(a >= start && a % 3 === 0 && a + n <= start + len);
        for (let i = start; i < start + len; i += 3) {
          if (i >= a && i < a + n) {
            kept++;
            continue;
          }
          triangle.makeEmpty();
          for (let j = 0; j < 3; j++) triangle.expandByPoint(point.fromBufferAttribute(pos, indices[i + j]));
          if (view.volume.intersectsBox(triangle) && triangle.distanceToPoint(view.position) <= reach)
            assert.fail('a clipped triangle could still be visible');
          culled++;
        }
      }
    }
  }
  assert.ok(kept > 10000 && culled > 10000);
});

test('a returning corner stays in one draw, including an edge that crosses the last reflected metre', () => {
  const g = new BufferGeometry();
  const p = [];
  for (const x of [200, 132, 240, 104, 152]) p.push(x - 1, 0, -2, x + 1, 0, -2, x + 1, 0, 2);
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  g.setIndex(Array.from({ length: 15 }, (_, i) => i));
  const spans = new Spans(g, 0, 15, 1);
  const view = {
    position: new Vector3(0, 1, 0),
    volume: new Box3(new Vector3(-250, -10, -10), new Vector3(250, 10, 10)),
  };
  assert.ok(spans.draw(view, g, reflectionReach));
  assert.deepEqual(g.drawRange, { start: 3, count: 9 });
  view.position.x = -300;
  assert.equal(spans.draw(view, g, reflectionReach), false);
  assert.equal(g.drawRange.count, 0);
  assert.ok(spans.draw(view, g));
  assert.deepEqual(g.drawRange, { start: 0, count: 15 });
});

test('wet overlay shares the mesh buffers, keeps its range and masks only an indirect wet main pass', () => {
  const uniforms = {},
    intensity = { value: 1 };
  const indirect = { enabled: true, uniforms: { intensity } };
  const rain = new Reflections({ film: { frame: {}, indirect } }, uniforms, '');
  const { g, near } = ribbonRanges(pieces[0].clone());
  const overlay = rain.coating(g).geometry;
  assert.equal(g.index, overlay.index);
  assert.equal(g.attributes.position, overlay.attributes.position);
  overlay.setDrawRange(0, 12);
  assert.equal(g.drawRange.count, near);
  const mask = (main = true) => {
    rain.prepare({ main });
    return uniforms.roadMask.value;
  };
  assert.equal(mask(), 0);
  rain.wet.value = 1;
  assert.ok(mask() < 0);
  assert.equal(mask(false), 0);
  indirect.enabled = false;
  assert.equal(mask(), 0);
  indirect.enabled = true;
  intensity.value = 0;
  assert.equal(mask(), 0);
});
