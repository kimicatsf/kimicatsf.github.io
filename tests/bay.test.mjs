import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { groundSurvey } from '../tools/coast/scene/parks.mjs';
import { unpack } from '../coast/world/parcels.mjs';
import { west, SECTION, LONG_SPAN, SIDE_SPAN, mainCable, profile } from '../coast/world/western.mjs';

test('each West Bay suspension reaches its own tower tops and clears the double deck', () => {
  const supports = [SIDE_SPAN, SIDE_SPAN + LONG_SPAN, SECTION + SIDE_SPAN, SECTION + SIDE_SPAN + LONG_SPAN];
  for (const x of supports) {
    assert.ok(Math.abs(mainCable(x) - 154.2) < 1e-6);
    assert.ok(Math.abs(mainCable(x - 0.002) - mainCable(x + 0.002)) < 0.003);
  }
  for (let i = 0; i <= 2 * SECTION; i++) {
    assert.ok(mainCable(i) - profile(i) > 2.95);
    assert.ok(Math.abs(mainCable(i) - mainCable(2 * SECTION - i)) < 1e-7);
  }
  assert.equal(SECTION, 1412);
});

test('packed skyline retains real tower geometry and the static shadow layer', async () => {
  const path = new URL('../coast/media/bay.bin', import.meta.url);
  const data = readFileSync(path);
  assert.ok(data.length < 875000);
  const groups = await unpack(gunzipSync(data));
  let nearest = Infinity,
    triangles = 0;
  const bridge = groups.find(({ name }) => name === 'Bay Bridge').g;
  const high = groups.find(({ name }) => name === 'Financial District').g;
  high.computeBoundingBox();
  assert.ok(Math.abs(high.boundingBox.max.y - 326) < 0.2);
  const saddles = [SIDE_SPAN, SECTION - SIDE_SPAN, SECTION + SIDE_SPAN, 2 * SECTION - SIDE_SPAN].map((x) =>
    west(x, 154.2, 15.76),
  );
  for (const { g, flags } of groups) {
    assert.ok(flags.horizon && flags.water && !flags.cast);
    g.computeBoundingBox();
    nearest = Math.min(nearest, g.boundingBox.min.z);
    triangles += g.index.count / 3;
  }
  for (const [x, y, z] of saddles) {
    const { position: p } = bridge.attributes;
    let min = Infinity;
    for (let i = 0; i < p.count; i++) {
      const d = (x - p.getX(i)) ** 2 + (z - p.getZ(i)) ** 2 + (y - p.getY(i)) ** 2;
      if (d < min) min = d;
    }
    assert.ok(min < 16, 'cable saddle misses its pier');
  }
  assert.ok(nearest > 312);
  assert.ok(triangles < 80000);
});

const scene = async () =>
  unpack(gunzipSync(readFileSync(new URL('../coast/media/bay.bin', import.meta.url))));
test('every shore tree begins below the packed mesh and has a visible crown above it', async () => {
  const groups = await scene();
  const land = (name) => {
    const { g } = groups.find((b) => b.name === name);
    return groundSurvey({ p: g.attributes.position.array, indices: g.index.array });
  };
  const west = land('Peninsula');
  const east = land('Yerba Buena Island');
  let stems = 0;
  const grove = new Set();
  for (const { flags, name } of groups) {
    if (!flags.parks) continue;
    const ground = name === 'Yerba Buena Island' ? east : west;
    for (const [x, y, z, h, id, bits] of flags.parks) {
      const soil = 4 * ground(x * 0.25, z * 0.25);
      assert.ok(Number.isFinite(soil) && soil > 6);
      assert.ok(y < soil && y + 0.34 * h > soil, [name, x, y, z, h, id, soil].join(' '));
      assert.ok(Math.abs(id) <= 8 && id && bits >= 0 && bits < 256);
      grove.add(Math.abs(id));
      stems++;
    }
  }
  assert.ok(stems > 4800 && stems < 6500);
  assert.equal(grove.size, 8);
});
test('low-rise windows fit within a whole number of stories and bays', async () => {
  const materials = new Set();
  let corners = 0;
  for (const { g } of await scene()) {
    const { surface, uv } = g.attributes;
    for (let i = 0; i < uv.count; i++) {
      const id = Math.round(surface.getX(i) * 255);
      if (id < 19 || id >= 26) continue;
      const bays = Math.round(surface.getY(i) * 255);
      const floors = Math.round(surface.getZ(i) * 255);
      assert.ok(bays >= 1 && floors >= 1);
      assert.ok(uv.getX(i) === 0 || uv.getX(i) === bays);
      assert.ok(uv.getY(i) <= 0 || uv.getY(i) === floors);
      materials.add(id);
      corners++;
    }
  }
  assert.ok(corners > 10000);
  assert.equal(materials.size, 7);
});
