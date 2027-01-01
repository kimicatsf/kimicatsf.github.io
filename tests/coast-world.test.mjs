import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Circuit } from '../coast/core/ground.mjs';
import { decodeTerrain, COLS, ROWS, COUNT, STEP, WEST, NORTH } from '../coast/world/height.mjs';
import { TILE, faces } from '../coast/world/relief.mjs';
import { chop, littoral } from '../coast/world/swell.mjs';

const bytes = gunzipSync(readFileSync(new URL('../coast/media/headlands.bin', import.meta.url)));
const terrain = decodeTerrain(bytes);
const road = new Circuit();

test('packed survey leaves clearance along the entire road including the barriers', () => {
  assert.equal(terrain.y.length, COUNT);
  assert.equal(terrain.split.length, COUNT);
  assert.throws(() => decodeTerrain(bytes.subarray(0, -1)), /Incorrect/);
  const f = {};
  let margin = Infinity;
  for (let s = 0; s < road.length; s += 0.28) {
    road.frame(s, f);
    for (const d of [-f.left, -f.half, -3, -1, 0, 1, 3, f.half, f.right]) {
      const p = road.at(s, d, f);
      const delta = p.h - terrain.at(p.px, p.pz);
      margin = Math.min(margin, delta);
    }
  }
  assert.ok(margin > 0.18, 'clearance ' + margin);
});

test('adjacent tiles close exactly and prop heights use the actual triangles', () => {
  const edges = new Map();
  let area = 0,
    visible = 0;
  function pair(a, b) {
    const key = Math.min(a, b) * COUNT + Math.max(a, b);
    edges.set(key, (edges.get(key) ?? 0) + (a < b ? 1 : -1));
  }
  for (let r = 0; r < ROWS - 1; r += TILE)
    for (let col = 0; col < COLS - 1; col += TILE) {
      const { vertices, triangles } = faces(terrain.split, col, r);
      if (vertices.some((t) => terrain.y[t] >= -1.3)) visible += triangles.length / 3;
      for (let i = 0; i < triangles.length; i += 3) {
        const a = vertices[triangles[i]],
          b = vertices[triangles[i + 1]],
          c = vertices[triangles[i + 2]];
        const x = a % COLS,
          z = (a / COLS) | 0,
          u = b % COLS,
          v = (b / COLS) | 0,
          p = c % COLS,
          q = (c / COLS) | 0;
        const determinant = (v - z) * (p - x) - (u - x) * (q - z);
        assert.ok(determinant > 0);
        area += determinant * 0.5;
        pair(a, b);
        pair(b, c);
        pair(c, a);
        const y = terrain.at(WEST + ((x + u + p) * STEP) / 3, NORTH + ((z + v + q) * STEP) / 3);
        const mean = (terrain.y[a] + terrain.y[b] + terrain.y[c]) / 3;
        assert.ok(Math.abs(y - mean) < 0.000001);
      }
    }
  assert.equal(area, (COLS - 1) * (ROWS - 1));
  for (const [key, d] of edges)
    if (d) {
      const a = Math.floor(key / COUNT),
        b = key % COUNT;
      const perimeter =
        b < COLS ||
        a >= COUNT - COLS ||
        (!(a % COLS) && !(b % COLS)) ||
        (a % COLS === COLS - 1 && b % COLS === COLS - 1);
      assert.ok(perimeter && Math.abs(d) === 1, 'unclosed edge ' + [a, b, d]);
    }
  assert.ok(visible < 155000);
});

test('foam banks end offshore and wave slopes have no prevailing bias', () => {
  const atlas = littoral(terrain);
  const waves = chop(128);
  let x = 0,
    z = 0,
    beach = 0;
  for (let k = 0; k < waves.length; k += 4) {
    x += waves[k] - 128;
    z += waves[k + 1] - 128;
  }
  assert.ok((Math.hypot(x, z) * 4) / waves.length < 0.37);
  for (let i = 0; i < COUNT; i++) {
    if (terrain.y[i] > 0) assert.equal(atlas[i * 4 + 1], 0);
    if (atlas[i * 4 + 1] > 0 && atlas[i * 4 + 1] < 18) beach++;
  }
  assert.ok(beach > 3000);
  assert.ok(atlas[(5 * COLS + 5) * 4 + 1] === 255);
});

import { unpack } from '../coast/world/parcels.mjs';
import { throughGate, CROSSING, TOWER, FAR } from '../coast/world/span.mjs';

const precinct = async (name) =>
  unpack(gunzipSync(readFileSync(new URL('../coast/media/' + name + '.bin', import.meta.url))));

test('the gate package decodes with valid faces, material data and baked lighting', async () => {
  const gate = await precinct('gate');
  assert.ok(gate.length > 20);
  let count = 0,
    low = 255,
    high = 0;
  for (const { g, name } of gate) {
    assert.ok(g.boundingSphere.radius > 0, name);
    const { position, uv, axisAO, finish, surface } = g.attributes;
    for (const field of [uv, axisAO, finish, surface]) assert.equal(field.count, position.count);
    for (const index of g.index.array) assert.ok(index < position.count);
    const attr = axisAO.data.array;
    for (let i = 3; i < attr.length; i += 12) {
      low = Math.min(low, attr[i]);
      high = Math.max(high, attr[i]);
      assert.ok(attr[i + 5] <= 10);
    }
    count += g.index.count / 3;
  }
  assert.ok(high > 238 && low < 90);
  assert.ok(count > 50000 && count < 125000);
  const base = throughGate(road),
    a = base(TOWER, 227, 0),
    b = base(FAR, 227, 0);
  assert.ok(Math.abs(Math.hypot(a[0] - b[0], a[2] - b[2]) - 1280) < 0.001);
  for (const [name, center] of [
    ['South tower', a],
    ['Marin tower', b],
  ]) {
    const { g } = gate.find((d) => d.name === name);
    g.computeBoundingBox();
    const t = g.boundingBox;
    assert.ok(t.max.y > 226.9 && t.min.y < 0);
    assert.ok(Math.abs(0.5 * (t.max.x + t.min.x) - center[0]) < 1);
  }
});

test('Fort Point and the anchor piers are clear of the driveable volume', async () => {
  const gate = await precinct('gate');
  const hints = [];
  for (let s = 1030; s < 2120; s += 6) hints.push(road.frame(s));
  const a = {};
  let closest = Infinity;
  for (const { g, name } of gate) {
    const values = g.attributes.position.array;
    for (let i = 0; i < values.length; i += 3) {
      const x = values[i],
        h = values[i + 1],
        z = values[i + 2];
      if (h > 57 || z < -125 || x > 1440) continue;
      let gap = 22 * 22,
        hint;
      for (let j = 0; j < hints.length; j++) {
        const f = hints[j],
          d = (x - f.x) ** 2 + (z - f.z) ** 2;
        if (d < gap) {
          hint = f.s;
          gap = d;
        }
      }
      if (hint === undefined) continue;
      road.project(x, z, hint, a);
      if (h > a.y + 6) continue;
      const distance = a.d < 0 ? -a.d - a.left : a.d - a.right;
      assert.ok(distance > 0.6, [name, x, h, z, distance].join(' '));
      if (Math.abs(a.s - CROSSING) < 140) closest = Math.min(closest, distance);
    }
  }
  assert.ok(closest < 6);
});
