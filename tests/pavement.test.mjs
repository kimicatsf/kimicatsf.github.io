import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Circuit } from '../coast/core/ground.mjs';
import { Line, pace } from '../coast/core/line.mjs';
import { pavement } from '../coast/view/asphalt.mjs';
import { Ruts } from '../coast/view/loam.mjs';
import { shoulders } from '../coast/world/chips.mjs';
import { DT } from '../coast/core/step.mjs';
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

import { sparseRibbon } from '../coast/view/ribbon.mjs';
test('both distant ribbon densities stay closed at their ends and have no interior boundary edges', () => {
  for (const width of [31, 63]) {
    for (const rows of [103, 147, 262, 263]) {
      const a = sparseRibbon(rows, width);
      const vertices = (rows + 1) * width;
      const edges = new Set();
      function insert(i, j) {
        assert.ok(i !== j && i < vertices && j < vertices);
        if (edges.delete(j * vertices + i)) return;
        assert.ok(!edges.has(i * vertices + j));
        edges.add(i * vertices + j);
      }
      assert.ok(a.length < 0.211 * 6 * (width - 1) * rows);
      for (let k = 0; k < a.length; k += 3) {
        const i = a[k],
          j = a[k + 1],
          l = a[k + 2];
        insert(i, j);
        insert(j, l);
        insert(l, i);
        const x = (n) => n % width,
          y = (n) => Math.floor(n / width);
        assert.ok((x(j) - x(i)) * (y(l) - y(i)) > (y(j) - y(i)) * (x(l) - x(i)));
      }
      for (let i = 0; i < width - 1; i++) {
        const last = rows * width + i;
        assert.ok(edges.delete(i * vertices + i + 1));
        assert.ok(edges.delete((last + 1) * vertices + last));
      }
      for (const pair of edges) {
        const a = Math.floor(pair / vertices) % width,
          b = (pair % vertices) % width;
        assert.equal(a, b);
        assert.ok(a === 0 || a === width - 1);
      }
    }
  }
});
