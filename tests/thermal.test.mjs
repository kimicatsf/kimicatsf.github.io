import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AIR, CAPACITY, brakePower, conditioned, exchange, padBite } from '../coast/core/thermal.mjs';
import { WHEEL_INERTIA } from '../coast/core/tire.mjs';
import { Race } from '../coast/core/race.mjs';
import { DT } from '../coast/core/step.mjs';
import { Circuit } from '../coast/core/ground.mjs';
import { rolling } from '../tools/coast/measure.mjs';

const close = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const joules = (t) => Object.keys(CAPACITY).reduce((e, k) => e + CAPACITY[k] * (t[k] - AIR), 0);

test('brake work respects lock and the last fraction of a turn in either direction', () => {
  const dt = DT / 3;
  for (const sign of [-1, 1]) {
    const w = { spin: 0, driveTorque: 0, load: 0, rolling: 0, fx: 0, brakeTorque: 1940 };
    assert.equal(brakePower(w, 0, dt), 0);
    close(brakePower(w, sign, dt) * dt, 0.5 * WHEEL_INERTIA);
    const before = 46 * sign;
    w.spin = before - (sign * w.brakeTorque * dt) / WHEEL_INERTIA;
    close(brakePower(w, before, dt) * dt, 0.5 * WHEEL_INERTIA * (before ** 2 - w.spin ** 2));
    w.brakeTorque = 0;
    assert.equal(brakePower(w, before, dt), 0);
  }
});

test('heat into disc and pads equals stored energy plus convection and radiation', () => {
  const t = conditioned(),
    dt = DT / 3;
  const original = joules(t);
  let sum = 0,
    face = 0;
  for (let i = 0; i < 360 * 24; i++) {
    const power = i < 3 * 360 ? 178000 : 0;
    exchange(t, power, 38, 34, true, dt);
    sum += dt * (power - t.sink);
    face = Math.max(t.face, face);
    assert.ok(t.sink > 0);
    if (i === 210) assert.ok(t.face > t.disc + 84);
  }
  close(sum, joules(t) - original, 0.001);
  assert.ok(t.face < face - 100 && t.disc > 200 && t.caliper > 64);
});

test('brake ducts and rotor rotation both matter, a stopped car cools at rest', () => {
  const corner = (flow, spin) => {
    const t = conditioned();
    for (let i = 0; i < 120 * 55; i++) exchange(t, 0, flow, spin, true, DT);
    return t.disc;
  };
  const still = corner(0, 0);
  assert.ok(still < 149 && still > AIR);
  assert.ok(corner(31, 0) < still - 10);
  assert.ok(corner(0, 31) < still - 9);
  assert.ok(corner(31, 31) < corner(31, 0));
  const cold = { face: AIR, disc: AIR, caliper: AIR };
  exchange(cold, 0, 60, 60, false, DT);
  close(joules(cold), 0);
  assert.ok(padBite(AIR) < padBite(300));
  close(padBite(300), padBite(714));
  assert.ok(padBite(995) < 0.62 && padBite(995) > 0.5);
});

function stop(abs = true, gravel = 0) {
  const { c, tick } = rolling({ gravel, aids: { abs } }, 100);
  let brake = 0,
    rubber = 0,
    locked = 0,
    peakFront = 0,
    peakRear = 0;
  for (let i = 0; i < 10 / DT && c.speed > 0.1; i++) {
    tick({ brake: 1 });
    for (const w of c.wheels) {
      if (w.front) peakFront = Math.max(peakFront, w.temp.face);
      else peakRear = Math.max(peakRear, w.temp.face);
      brake += DT * w.temp.power;
      rubber += DT * w.heat;
      if (w.spin === 0 && w.u > 6) {
        locked++;
        assert.ok(w.temp.power < 23000);
      }
    }
  }
  assert.ok(c.speed <= 0.1);
  const [l, r, b] = c.wheels.map((w) => w.temp);
  close(l.face, r.face, 0.04);
  // A locked front stops dissipating energy in the rotor.
  if (abs) assert.ok(peakFront > peakRear + (gravel ? 5 : 14) && l.disc > b.disc);
  else assert.ok(peakRear > peakFront && b.disc > l.disc);
  return { brake, rubber, locked, front: l.disc };
}
test('wheel lock diverts energy from the pads to the contact patches', () => {
  const a = stop(),
    b = stop(false),
    g = stop(true, 1);
  assert.equal(a.locked, 0);
  assert.ok(b.locked > 420);
  assert.ok(a.brake > 227000 && a.brake < 255000);
  assert.ok(a.brake > b.brake * 3.3 && b.rubber > a.rubber * 7);
  assert.ok(a.front > g.front + 4 && g.rubber > a.rubber * 1.25);
});

test('a tow retains the heat of each corner', () => {
  const race = new Race(new Circuit(), { mode: 'free' });
  for (let j = 0; j < 4; j++) race.player.wheels[j].temp.face = 150 + j * 61;
  assert.ok(race.reset());
  for (let j = 0; j < 4; j++) assert.equal(race.player.wheels[j].temp.face, 150 + j * 61);
});
