import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Scene, Vector4 } from '../coast/vendor/engine.mjs';
import { unpack } from '../coast/world/parcels.mjs';
import { Circuit } from '../coast/core/ground.mjs';
import { Crowd, poseFan, wrist, faceWidth, portrait } from '../coast/world/crowd.mjs';

async function tribunes() {
  const figures = await unpack(gunzipSync(readFileSync(new URL('../coast/media/fans.bin', import.meta.url))));
  return new Crowd({ scene: new Scene(), uniforms: {}, maps: {} }, figures, null);
}
const seats = await tribunes();
const ticketHolders = seats.sections.flatMap((s) => s.attendees);
const attendees = ticketHolders.filter((p) => !p.job);
const crew = ticketHolders.filter((p) => p.job);
const point = [];
const fleet = [new Vector4()];
function approach(fan, z = 0) {
  fleet[0].set(fan.x - 21 * fan.cos - z * fan.sin, fan.z - 21 * fan.sin + z * fan.cos, fan.sin, -fan.cos);
}
test('spectator tickets correspond to distinct seat positions with five camera distances', () => {
  assert.equal(attendees.filter((p) => !p.zone).length, 1663);
  assert.equal(seats.total, 1729);
  assert.equal(new Set(attendees.map((fan) => [fan.x, fan.y, fan.z].join('/'))).size, seats.total);
  assert.equal(seats.batches.length, 5);
  assert.equal(seats.poles.filter((p) => p.design <= 16).length, 18);
  assert.ok(attendees.filter((f) => f.banner >= 0).length > 53);
});

test('eyes turn with a passing driver and the little flag stays in the paw through a replay seek', () => {
  const fan = attendees.find((f) => f.banner >= 0);
  approach(fan, -18);
  poseFan(fan, 13.73, fleet, 1);
  const { pennant, look } = structuredClone(fan);
  approach(fan, 18);
  poseFan(fan, 13.73, fleet, 1);
  assert.ok(fan.look[0] - look[0] > 0.9);
  poseFan(fan, 7.35, fleet, 1);
  assert.notDeepEqual(fan.pennant, pennant);
  approach(fan, -18);
  poseFan(fan, 13.73, fleet, 1);
  assert.deepEqual(fan.pennant, pennant);
  assert.deepEqual(fan.look, look);
  wrist(fan, fan.side, point);
  assert.deepEqual(Array.from(fan.pennant.slice(0, 3)), point.map(Math.fround));
});
test('both two-link arms keep their length as the shoulders lean and gestures change', () => {
  const turn = (a, b, c) => [a * Math.cos(c) - b * Math.sin(c), b * Math.cos(c) + a * Math.sin(c)];
  for (const fan of attendees) {
    approach(fan);
    for (const t of [-3.1, 0, 3.728, 18.23]) {
      poseFan(fan, t, fleet, 1);
      for (const sign of [-1, 1]) {
        const [, bend] = sign === 1 ? fan.right : fan.left;
        const [x, y] = turn(-0.023, 0.407, fan.look[2]);
        const [up, z] = turn(y, sign * 0.197, fan.look[3]);
        const xo = fan.x + (x * fan.cos - z * fan.sin) * fan.height;
        const yo = fan.y + 0.464 + (up + 0.01) * fan.height;
        const zo = fan.z + (x * fan.sin + z * fan.cos) * fan.height;
        const [a, b, c] = wrist(fan, sign, point);
        const r = Math.hypot(a - xo, b - yo, c - zo) / fan.height;
        assert.ok(
          r <= 0.478 &&
            Math.abs(r * r - (0.232 ** 2 + 0.246 ** 2 + 2 * 0.232 * 0.246 * Math.cos(bend))) < 1e-10,
        );
      }
    }
  }
});

test('standing crew keep a two-paw grip on tablets and impact wrenches', () => {
  assert.ok(crew.length >= 87);
  assert.equal(seats.assigned, crew.length);
  assert.equal(seats.crew.length, 5);
  const rot = (a, b, t) => [a * Math.cos(t) - b * Math.sin(t), a * Math.sin(t) + b * Math.cos(t)];
  function body(fan, side) {
    const [a, b, c] = wrist(fan, side, []);
    const [x, z] = rot((a - fan.x) / fan.height, (c - fan.z) / fan.height, -Math.atan2(fan.sin, fan.cos));
    const [h, lateral] = rot((b - fan.y) / fan.height - 0.764, z, -fan.look[3]);
    const [forward, y] = rot(x, h, -fan.look[2]);
    return [forward, y + 0.474, lateral];
  }
  let checks = 0;
  for (const p of crew)
    for (const t of [-4, 0, 0.87, 5.1, 7.111, 18.486]) {
      approach(p, 29 * Math.sin(t));
      poseFan(p, t, fleet, 1);
      assert.ok([...p.left, ...p.right, ...p.look].every(Number.isFinite));
      if (p.job !== 1 && p.job !== 3) continue;
      const a = body(p, -1),
        b = body(p, 1);
      const targets =
        p.job === 1
          ? [
              [-0.341, 0.746, -0.144],
              [-0.341, 0.747, 0.143],
            ]
          : [
              [-0.349, 0.731, -0.103],
              [-0.336, 0.625, 0.128],
            ];
      for (const [i, pos] of [a, b].entries())
        for (const [j, x] of pos.entries()) assert.ok(Math.abs(x - targets[i][j]) < 1e-6);
      checks++;
    }
  assert.ok(checks > 150);
});

test('waterfront guests have clear paths and leave the carriageway free', () => {
  const guests = ticketHolders.filter((p) => p.zone && p.zone <= 5);
  const road = new Circuit();
  assert.deepEqual(
    [1, 2, 3, 4, 5].map((k) => guests.filter((p) => p.zone === k).length),
    [15, 51, 22, 387, 64],
  );
  const layouts = new Set();
  for (let i = 0; i < guests.length; i++) {
    const p = guests[i];
    const a = road.project(p.x, p.z);
    assert.ok(Math.abs(a.d) - (a.d < 0 ? a.left : a.right) > 1.22);
    for (let j = i + 1; j < guests.length; j++) {
      const q = guests[j];
      assert.ok(Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) > 0.68);
    }
    if (p.job === 6) layouts.add(p.wardrobe[2]);
    assert.equal(!!p.job, p.zone > 2);
    if (p.zone === 2) assert.equal(p.banner, -1);
  }
  assert.equal(layouts.size, 4);
});
test('waving flags follow the taller standing rig and stay clear of the driver', () => {
  const guests = crew.filter((p) => p.zone === 4 && p.banner >= 0);
  const road = new Circuit();
  assert.ok(guests.length > 30);
  for (const p of guests)
    for (const time of [0, 0.426, 2.83, 7.24]) {
      approach(p, 0);
      poseFan(p, time, fleet, 1);
      const a = wrist(p, p.side, []);
      assert.deepEqual(Array.from(p.pennant.slice(0, 3)), a.map(Math.fround));
      const f = road.project(a[0], a[2]);
      assert.ok(Math.abs(f.d) - (f.d < 0 ? f.left : f.right) > 0.64);
    }
});

test('one halyard flies Kilo India Mike India, clear of the race flag channel', () => {
  const flags = seats.poles.filter((p) => p.design > 16);
  assert.deepEqual(
    flags.map((p) => p.design),
    [20, 21, 22, 21],
  );
  const [head] = flags;
  assert.ok(head.y > 42);
  for (const [i, f] of flags.entries()) {
    assert.equal(f.x, head.x);
    assert.equal(f.z, head.z);
    assert.equal(f.w, f.h);
    assert.ok(f.h > 1.5 && f.pole - f.h > 0.35);
    if (i) assert.ok(Math.abs(flags[i - 1].y - f.pole - f.y) < 1e-8);
  }
});

test('the California crowd clears the cable slot and both paws stay on the sign throughout a cheer', () => {
  const neighborhood = crew.filter((p) => p.zone >= 6);
  const road = new Circuit();
  assert.equal(neighborhood.length, 204);
  assert.equal(seats.posters.length, 4);
  const counts = [0, 0, 0, 0];
  for (const p of neighborhood) {
    const f = road.project(p.x, p.z);
    assert.ok(f.d < -12.2 || f.d > 19.44);
    if (p.poster == null) continue;
    counts[p.poster]++;
    for (let frame = 0; frame < 97; frame++) {
      approach(p, 44 - frame);
      poseFan(p, frame / 17, fleet, 1);
      const [, , tilt, roll] = p.look;
      const c = Math.cos(tilt),
        s = Math.sin(tilt);
      for (const sign of [-1, 1]) {
        const a = wrist(p, sign, []);
        const x = (a[0] - p.x) / p.height,
          y = (a[1] - p.y) / p.height - 0.764,
          z = (a[2] - p.z) / p.height;
        const u = x * p.cos + z * p.sin,
          v = z * p.cos - x * p.sin;
        const D = Math.cos(roll),
          B = Math.sin(roll);
        const h = y * D + v * B,
          l = v * D - y * B;
        assert.ok(Math.abs(u * c + h * s + 0.343) < 1e-6);
        assert.ok(Math.abs(l - sign * 0.246) < 1e-6);
        assert.ok(Math.abs(h * c - u * s + 0.474 - (0.876 + sign * 0.041)) < 1e-6);
      }
    }
  }
  assert.deepEqual(counts, [3, 2, 1, 2]);
});

// Count connected pieces of the actual audience geometry after packing.
// A disconnected highlight on each eye is easy to lose in a simpler LOD.
function islands(batch, channel, rgb) {
  const g = batch.geometry;
  const { surface, position, finish } = g.attributes;
  const index = g.index.array;
  const pieces = new Map();
  const byte = (x) => Math.round(255 * x);
  const key = (i) => [position.getX(i), position.getY(i), position.getZ(i)].join(',');
  for (let k = 0; k < index.length; k += 3) {
    const i = index[k];
    if (byte(surface.getX(i)) !== 2 || byte(surface.getY(i)) !== channel || byte(surface.getZ(i)) !== 0)
      continue;
    if (rgb && byte(finish.getX(i)) * 65536 + byte(finish.getY(i)) * 256 + byte(finish.getZ(i)) !== rgb)
      continue;
    const ends = [key(i), key(index[k + 1]), key(index[k + 2])];
    const group = new Set(ends);
    for (const e of ends) for (const item of pieces.get(e) ?? []) group.add(item);
    for (const item of group) pieces.set(item, group);
  }
  return Array.from(new Set(pieces.values()), (g) => Array.from(g, (v) => v.split(',').map(Number)));
}

test("Kimi's eyes, bridge freckles and rounded ears survive the compressed crowd meshes", () => {
  for (const group of [seats.batches, seats.crew]) {
    for (const [i, b] of group.entries()) {
      assert.equal(islands(b, 12).length, 2);
      if (i >= 2) {
        assert.equal(islands(b, 14).length, 1);
        assert.equal(islands(b, 9).length, 0);
        continue;
      }
      assert.equal(islands(b, 9).length, 2);
      assert.equal(islands(b, 7).length, 2);
      const glints = islands(b, 8),
        dots = islands(b, 0, 0x785337);
      assert.equal(glints.length, 4);
      assert.equal(dots.length, 6);
      for (const sign of [-1, 1]) {
        assert.equal(glints.filter((shape) => sign * shape[0][2] > 0).length, 2);
        const half = dots.filter((shape) => sign * shape[0][2] > 0);
        assert.equal(half.length, 3);
        const y = half
          .map((points) => points.reduce((t, q) => t + q[1], 0) / points.length)
          .sort((a, b) => a - b);
        assert.ok(y[0] > 1.085 && y[1] - y[0] > 0.005 && y[2] - y[1] < 0.003);
      }
    }
  }
});

test('instanced fan meshes reuse shaded corners without collapsing joint or cap boundaries', () => {
  let total = 0;
  for (const list of [seats.batches, seats.crew]) {
    const {
      attributes: { position, surface },
      index,
    } = list[0].geometry;
    total += position.count;
    assert.ok(position.count < index.count / 3);
    const masks = new Set();
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i);
      const variant = surface.getZ(a);
      masks.add(variant);
      for (let k = i + 1; k < i + 3; k++) {
        const b = index.getX(k);
        assert.equal(surface.getX(a), surface.getX(b));
        assert.equal(variant, surface.getZ(b));
      }
    }
    assert.ok(masks.size >= 4);
  }
  assert.ok(total < 25000);
  assert.ok(readFileSync(new URL('../coast/media/fans.bin', import.meta.url)).length < 245760);
});

test('view depth, zoom and face size choose the two small drawings at the brand thresholds', () => {
  const eye = new Float64Array(16);
  eye[10] = 1;
  const p = { x: 0, y: 0, z: -21.1, height: 1, wardrobe: [0, 0.5, 0] };
  for (const [w, layer] of [
    [7, 1],
    [47.99, 1],
    [48, 2],
    [95.99, 2],
    [96, 0],
    [138, 0],
  ]) {
    const width = faceWidth(p, w * 50, eye);
    assert.ok(Math.abs(width - w) < 1e-10);
    assert.equal(portrait(w), layer);
    assert.equal(faceWidth({ ...p, x: 38 }, w * 50, eye), width);
  }
  eye[6] = -0.6;
  eye[10] = 0.8;
  for (const ticket of [
    { ...p, height: 0.81 },
    { ...p, wardrobe: [2, 0.5, -4] },
  ]) {
    const centre = ticket.wardrobe[2] < 0 ? 1.414 * ticket.height : 0.464 + 0.66 * ticket.height;
    const expected = (422 * ticket.height) / (0.6 * centre - 0.8 * ticket.z);
    assert.ok(Math.abs(faceWidth(ticket, 1000, eye) - expected) < 1e-9);
  }
});
test('the packed stripe coordinates do not interpolate across the seam or stretch at a pole', () => {
  for (const rigs of [seats.batches, seats.crew]) {
    for (let i = 2; i < rigs.length; i++) {
      const {
        attributes: { surface, uv },
        index,
      } = rigs[i].geometry;
      let faces = 0,
        poles = 0;
      for (let k = 0; k < index.count; k += 3) {
        if (Math.round(255 * surface.getY(index.getX(k))) !== 14) continue;
        faces++;
        const ids = [0, 1, 2].map((q) => index.getX(k + q));
        const u = ids.map((v) => uv.getX(v)),
          v = ids.map((v) => uv.getY(v));
        assert.ok(Math.min(...u) >= 0 && Math.max(...u) <= 1);
        assert.ok(Math.max(...u) - Math.min(...u) <= 0.1251);
        assert.ok(Math.max(...v) - Math.min(...v) <= 0.334);
        const cap = v.findIndex((y) => y === 0 || y === 1);
        if (cap >= 0) {
          poles++;
          assert.ok(Math.abs(2 * u[cap] - u[(cap + 1) % 3] - u[(cap + 2) % 3]) < 0.001);
        }
      }
      assert.equal(faces, [168, 48, 32][i - 2]);
      assert.equal(poles, i === 2 ? 28 : 16);
    }
  }
});
test('distant headwear batches follow head yaw and have capacity for all matching tickets', () => {
  assert.equal(seats.headwear.length, 3);
  for (const [level, gear] of seats.headwear.entries()) {
    assert.equal(gear.capacity, ticketHolders.filter((p) => p.wardrobe[0] === level + 1).length);
    const { surface } = gear.geometry.attributes;
    assert.ok(surface.count > 0);
    for (let i = 0; i < surface.count; i++) {
      assert.equal(Math.round(255 * surface.getX(i)), 2);
      assert.equal(Math.round(255 * surface.getZ(i)), level + 1);
    }
  }
  assert.ok(seats.batches[4].geometry.index.count <= 3 * 100);
});
