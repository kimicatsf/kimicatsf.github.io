import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Circuit } from '../coast/core/ground.mjs';
import { place, makeCar } from '../coast/core/rig.mjs';
import { RATE, DT } from '../coast/core/step.mjs';
import { Session, Replay } from '../coast/session.mjs';
import { Eddies, soil, rubber, jet, life } from '../coast/view/emission.mjs';
import { Veil } from '../coast/view/veil.mjs';
import { unit, V } from '../coast/view/stage.mjs';
import { Matrix4 } from '../coast/vendor/engine.mjs';
const road = new Circuit();

test('lifted wheels, slow rolling and staged cars cannot create dust. Loose gravel and hot locked tires can', () => {
  const car = place(makeCar(), road, 3492, 0, 31);
  const e = new Eddies(),
    race = { pack: [car], ticks: 0 };
  const w = car.wheels[0];
  assert.equal(soil(w), 1);
  w.swept = 0.83;
  assert.ok(soil(w) < 0.55);
  car.staged = true;
  e.step(race);
  car.staged = false;
  car.speed = 1;
  e.step(race);
  car.speed = 30;
  w.load = 0;
  e.step(race);
  assert.equal(e.length, 0);
  w.load = 3137;
  e.step(race);
  assert.equal(e.length, 1);
  w.scrub = 26;
  w.heat = 67000;
  assert.equal(rubber(w), 0);
  w.ground.gravel = 0;
  assert.equal(soil(w), 0);
  assert.equal(rubber(w), 1);
  race.ticks = 4;
  e.step(race);
  assert.equal(e.length, 2);
  const list = e.develop(0.1);
  assert.equal(list[0].smoke, 0);
  assert.equal(list[1].smoke, 1);
  assert.ok(list[0].radius > 1 && list[0].mass > 0);
  race.ticks = RATE * 3;
  car.ghost = true;
  e.step(race);
  assert.equal(e.length, 0);
});

test('a full field at 120 Hz is bounded. No cell blends between unrelated simulations', () => {
  const pack = Array.from({ length: 7 }, () => place(makeCar(), road, 3518, 0, 25));
  const e = new Eddies();
  for (let t = 0; t < 3500; t++) {
    e.step({ pack, ticks: t });
    if (t % 51 === 0) {
      for (const p of e.develop(DT * t)) {
        assert.ok(p.cell >= p.layer && p.cell < p.layer + 15);
        assert.ok(Number.isFinite(p.cx + p.cy + p.cz + p.turn + p.mass));
      }
    }
  }
  assert.ok(e.length >= 7 * RATE * life && e.length < 2300);
  assert.ok(e.list.length < 2300);
  e.reset();
  assert.equal(e.develop(30).length, 0);
});

test('dust position and mass are invariant to video frame rate and replay seeks', () => {
  const s = new Session(road, { mode: 'free' });
  place(s.race.player, road, 3293, 0, 24);
  s.race.you.replace(s.race.player.frame.s);
  const render = (session) => {
    const e = new Eddies();
    session.stepHooks.push((r) => e.step(r));
    session.resetHooks.push(() => e.reset());
    return () =>
      structuredClone(
        e
          .develop(session.race.time)
          .map(({ cx, cy, cz, mass, turn, cell }) => [cx, cy, cz, mass, turn, cell]),
      );
  };
  const take = render(s);
  for (let i = 0; i < 467; i++) s.tick({ throttle: 0.52 });
  const frame = take();
  assert.ok(frame.length > 70);
  for (let i = 0; i < 402; i++) s.tick({ brake: 1 });
  const replay = new Replay(s),
    again = render(replay);
  replay.seek(467);
  assert.deepEqual(again(), frame);
  replay.seek(854);
  replay.seek(417);
  for (let i = 417; i < 467; i++) {
    replay.tick();
    if (i % 3 === 2) again();
  }
  assert.deepEqual(again(), frame);
});

test('dust attenuates the road behind the cloud in light space. It cannot shade the light source', () => {
  const u = { veil: unit(null), casting: unit(0), windBasis: unit(new Matrix4()) };
  const cloud = new Veil(u);
  const sun = V(0.834, 0.221, -0.518).normalize(),
    origin = V(123, 45, -74);
  const list = [{ cx: 123, cy: 45, cz: -74, radius: 11, mass: 1.18 }];
  cloud.update(list, sun, origin, V());
  assert.equal(u.casting.value, 1);
  const { width: w, height: h, depth: d, data } = cloud.texture.image;
  const read = (steps, y = 0) => {
    const q = origin.clone().addScaledVector(sun, steps);
    q.y += y;
    q.applyMatrix4(u.windBasis.value);
    return data[Math.floor(w * q.x) + Math.floor(h * q.y) * w + Math.floor(d * q.z) * w * h];
  };
  assert.ok(read(-11) > 40);
  assert.equal(read(11), 0);
  assert.equal(read(-11, 7), 0);
  cloud.update([], sun, origin, V());
  assert.equal(u.casting.value, 0);
});

test('spray depends on actual depth, load and tread speed. On damp gravel it carries silt', () => {
  const c = place(makeCar(), road, 900, 0, 30);
  const w = c.wheels[0];
  const e = new Eddies();
  const race = { ticks: 0, pack: [c] };
  w.damp = 1;
  assert.equal(jet(w, 30), 0);
  w.water = 0.64;
  const high = jet(w, 30);
  const spin = w.spin;
  w.spin = 0;
  assert.equal(jet(w, 0), 0);
  assert.ok(jet(w, 10) < high && jet(w, 10) > 0);
  w.spin = spin;
  w.load = 0;
  assert.equal(jet(w, 30), 0);
  w.load = 3200;
  w.water = 0.11;
  assert.ok(jet(w, 30) < high);
  w.water = 1.56;
  assert.ok(jet(w, 30) > high);
  e.step(race);
  assert.equal(e.length, 1);
  const a = e.develop(0.248)[0];
  assert.equal(a.water, 1);
  assert.equal(a.smoke + a.mud, 0);
  w.ground.gravel = 1;
  e.step(race);
  const b = e.develop(0.248)[1];
  assert.equal(b.mud, 1);
  assert.ok(b.duration < life);
  e.reset();
  c.staged = true;
  e.step(race);
  assert.equal(e.length, 0);
});
