import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Circuit } from '../coast/core/ground.mjs';
import { decodeTerrain, HeightField, COLS, ROWS, COUNT, STEP, WEST, NORTH } from '../coast/world/height.mjs';
import { TILE, faces, profile } from '../coast/world/relief.mjs';
import { chop, littoral } from '../coast/world/swell.mjs';

const bytes = gunzipSync(readFileSync(new URL('../coast/media/headlands.bin', import.meta.url)));
const terrain = decodeTerrain(bytes);
const road = new Circuit();

const reduced = profile(terrain);
const reflection = new HeightField(terrain.y, reduced);
test('packed survey leaves clearance along the entire road including the barriers', () => {
  assert.equal(terrain.y.length, COUNT);
  assert.equal(terrain.split.length, COUNT);
  assert.throws(() => decodeTerrain(bytes.subarray(0, -1)), /Incorrect/);
  const f = {};
  let margin = Infinity,
    mirrorMargin = Infinity;
  for (let s = 0; s < road.length; s += 0.28) {
    road.frame(s, f);
    for (const d of [-f.left, -f.half, -3, -1, 0, 1, 3, f.half, f.right]) {
      const p = road.at(s, d, f);
      const delta = p.h - terrain.at(p.px, p.pz);
      margin = Math.min(margin, delta);
      mirrorMargin = Math.min(mirrorMargin, p.h - reflection.at(p.px, p.pz));
    }
  }
  assert.ok(margin > 0.18, 'clearance ' + margin);
  assert.ok(mirrorMargin > 0.15, 'mirror clearance ' + mirrorMargin);
});

test('adjacent tiles close exactly and prop heights use the actual triangles', () => check(terrain));
test('profile for reflections shares the vertices of the full tiles with no open edges', () =>
  check(reflection));
function check(field) {
  const edges = new Map();
  let area = 0,
    visible = 0;
  function pair(a, b) {
    const key = Math.min(a, b) * COUNT + Math.max(a, b);
    edges.set(key, (edges.get(key) ?? 0) + (a < b ? 1 : -1));
  }
  for (let r = 0; r < ROWS - 1; r += TILE)
    for (let col = 0; col < COLS - 1; col += TILE) {
      const { vertices, triangles: full, coarse } = faces(terrain.split, col, r, reduced);
      const triangles = field === reflection ? coarse : full;
      if (field === reflection) {
        assert.deepEqual(vertices, faces(terrain.split, col, r).vertices);
        assert.ok(coarse.length <= full.length);
      }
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
        const y = field.at(WEST + ((x + u + p) * STEP) / 3, NORTH + ((z + v + q) * STEP) / 3);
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
  assert.ok(visible < (field === reflection ? 51000 : 155000));
}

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
      const style = attr[i + 5];
      if (style === 19)
        assert.match(
          name,
          /^(Main span |Lincoln approach|Arch deck|San Francisco side span|Marin side span)/,
        );
      else if (style === 20) assert.match(name, /^Golden Gate • /);
      else assert.ok(style <= 10, name);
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
import { kerbMeshes } from '../coast/world/rail-geometry.mjs';
import { edge, sections, boundary, railHeight } from '../coast/world/kerbside.mjs';

test('the physical walls trace both rendered rails continuously through the hairpin and dirt joins', () => {
  let maxError = 0,
    peak = 0;
  const runs = [[], []],
    nearest = {},
    end = {};
  const tiles = kerbMeshes(road);
  for (let tile = 0; tile < tiles.length; tile++) {
    const { metal } = tiles[tile];
    const { position, surface, uv } = metal.attributes;
    const hint = ((tile + 0.5) * road.length) / tiles.length;
    for (let j = 0; j < position.count; j += 4) {
      const id = Math.round(255 * surface.getW(j));
      const y = uv.getY(j),
        y1 = uv.getY(j + 2);
      // Select one row of the throughgoing rail face, excluding the
      // recesses, intermediate laps in the steel, caps and support posts.
      const test =
        id === 0 || id === 7 || id === 8
          ? 0.17
          : id === 3
            ? 0.13
            : id === 4
              ? 0.284
              : id === 1
                ? y > 0.45
                  ? 0.53
                  : 0.152
                : null;
      if (test === null || Math.abs(y - test) > 0.00001 || y1 - y < 0.03) continue;
      const x = position.getX(j),
        z = position.getZ(j);
      const u = position.getX(j + 1),
        v = position.getZ(j + 1);
      road.project(x, z, hint, nearest);
      road.project(x, z, nearest.s, nearest);
      road.project(u, v, nearest.s, end);
      const side = Math.sign(nearest.d);
      const start = nearest.s > road.length - 0.0005 ? nearest.s - road.length : nearest.s;
      const finish = end.s < 0.0005 ? end.s + road.length : end.s;
      if (finish - start < 0.1 || finish - start > 5) continue;
      runs[side > 0 ? 1 : 0].push([start, finish]);
      for (const t of [0, 0.25, 0.5, 0.75, 1]) {
        const f = road.project(x + t * (u - x), z + t * (v - z), start + t * (finish - start), nearest);
        const err = Math.abs(side > 0 ? f.d - f.right : f.d + f.left);
        if (err > maxError) {
          maxError = err;
          peak = f.s;
        }
      }
    }
  }
  for (const run of runs) {
    run.sort((a, b) => a[0] - b[0]);
    let end = 0;
    for (const [a, b] of run) {
      assert.ok(Math.abs(a - end) < 0.001, 'disconnected guard at ' + [a, end]);
      end = b;
    }
    assert.ok(Math.abs(end - road.length) < 0.001);
  }
  assert.ok(maxError < 0.026, 'guard face error ' + maxError + ' m at ' + peak);
  for (const side of [-1, 1]) {
    for (const [s] of sections(side)) assert.ok(railHeight(boundary(s, side)) > 0.7);
    assert.deepEqual(edge(road, 0, side).at(0, 0.5), edge(road, road.length, side).at(0, 0.5));
  }
});

import { PerspectiveCamera, Vector3 } from '../coast/vendor/engine.mjs';
import { nearRadius } from '../coast/view/instances.mjs';
import { Sight } from '../coast/world/sight.mjs';
import { randomStream } from '../coast/core/math.mjs';

test('near-plane clearance encloses the mirror, cube and shifted camera corners', () => {
  for (const [fov, aspect, near, x, y] of [
    [29.8, 2, 0.42, 0, 0],
    [90, 1, 0.44, 0, 0],
    [70, 2.3, 0.04, 0.012, -0.017],
    [50, 0.53, 0.15, -0.8, 0.29],
  ]) {
    const camera = new PerspectiveCamera(fov, aspect, near, 1000);
    camera.projectionMatrix.elements[8] += x;
    camera.projectionMatrix.elements[9] += y;
    const inverse = camera.projectionMatrix.clone().invert();
    let expected = 0;
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        expected = Math.max(expected, new Vector3(a, b, -1).applyMatrix4(inverse).length());
    const radius = nearRadius(camera);
    assert.ok(Math.abs(expected - radius) < 1e-8);
    if (fov === 29.8) assert.ok(radius < 0.49 && radius > 0.48);
  }
});

test('every occluded box has all four upper corners covered in both terrain meshes', () => {
  const profile = new Sight(terrain, reflection);
  const rand = randomStream(33219);
  let hidden = 0,
    visible = 0;
  for (let i = 0; i < 1350; i++) {
    const e = road.frame(road.length * rand());
    const x0 = e.x,
      y0 = e.y + 0.83 + rand() * 7.6,
      z0 = e.z;
    profile.set(x0, y0, z0, 0.49, !!(i % 2));
    const x = 1548 * rand(),
      z = -67 + 981 * rand(),
      y = Math.max(2, terrain.at(x, z) + rand() * 21);
    const rx = 0.44 + rand() * 41,
      rz = 0.53 + rand() * 32;
    if (!profile.hidden(x, y, z, rx, rz)) {
      visible++;
      continue;
    }
    hidden++;
    for (const mesh of [terrain, reflection])
      for (const endX of [x - rx, x + rx])
        for (const endZ of [z - rz, z + rz]) {
          const dx = endX - x0,
            dy = y - y0,
            dz = endZ - z0;
          const primary = Math.abs(dx) - rx > Math.abs(dz) - rz;
          // Independently sample both sets of grid crossings on this ray.
          const ray = (start, length) => {
            const sign = Math.sign(length);
            if (sign === 0) return false;
            for (let p = STEP * Math.round(start / STEP); ; p += sign * STEP) {
              const f = (p - start) / length;
              if (f >= 1) break;
              if (f <= 0) continue;
              if (mesh.at(x0 + f * dx, z0 + f * dz) > y0 + dy * f + 0.158) return true;
            }
            return false;
          };
          const yes = primary ? ray(x0, dx) || ray(z0, dz) : ray(z0, dz) || ray(x0, dx);
          assert.ok(yes, 'uncovered corner at ' + i);
        }
  }
  assert.ok(hidden > 217 && visible > 260, [hidden, visible].join('/'));
  assert.equal(profile.set(-996, 31, 0), false);
  assert.equal(profile.set(715, 300, 394, 9), false);
  assert.equal(profile.set(715, terrain.at(715, 394), 394), false);
  assert.equal(profile.hidden(50, 3, 27, 2, 1), false);
});

test('headlight depth strips share rail vertices without altering the painted walls or lamp bake', () => {
  const full = kerbMeshes(road);
  const live = kerbMeshes(road, true);
  let detail = 0,
    lamp = 0;
  assert.equal(full.length, live.length);
  for (let i = 0; i < live.length; i++) {
    const data = live[i].metal;
    const ref = full[i].metal;
    const { faces, shadow } = data.userData;
    assert.ok(shadow > 0);
    assert.equal(data.drawRange.start, 0);
    assert.equal(data.drawRange.count, faces);
    assert.equal(faces, ref.index.count);
    assert.equal(faces + shadow, data.index.count);
    assert.deepEqual(data.index.array.subarray(0, faces), ref.index.array);
    assert.ok(data.index.array.subarray(faces).every((j) => j < data.attributes.position.count));
    detail += faces;
    lamp += shadow;
  }
  assert.ok(lamp < detail * 0.2);
});
