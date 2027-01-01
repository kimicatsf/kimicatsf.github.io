import { test } from 'node:test';
import assert from 'node:assert/strict';
import { orient, reaction, SETUP } from '../coast/core/alignment.mjs';
import { tire, pneumatic } from '../coast/core/tire.mjs';
import { DT, SUBSTEPS } from '../coast/core/step.mjs';
import { steps, transient, keyTap } from '../tools/coast/handling.mjs';
import { rolling } from '../tools/coast/measure.mjs';
import { METRICS as C } from '../coast/core/rig.mjs';
const near = (v, w, e = 1e-9) => assert.ok(Math.abs(v - w) < e, v + ' vs ' + w);

function patch(gravel, degrees, lean, speed = 27) {
  const { c } = rolling({ gravel }, 100);
  const w = c.wheels[0],
    R = w.radius;
  w.inclination = Math.sin((lean * Math.PI) / 180);
  w.u = speed;
  w.v = -Math.tan((degrees * Math.PI) / 180) * Math.abs(speed);
  w.load = 3050;
  for (let i = 0; i < 168; i++) {
    w.spin = w.u / R;
    w.driveTorque = Math.sign(speed) * 3050 * (gravel ? 0.026 : 0.0135) * R;
    tire(w, DT / SUBSTEPS);
  }
  return w;
}
test('mirrored setup and steering move the outer front into the corner. Rolling axes stay tangent to the bank', () => {
  const { c, tick } = rolling({ grade: -0.06, cross: 0.081 }, 72);
  const [l, r, back, other] = c.wheels;
  near(r.camber, SETUP.front.camber);
  near(l.camber, -r.camber);
  near(r.inclination, -l.inclination, 1e-8);
  near(back.steer, -other.steer);
  assert.ok(other.steer < 0 && other.steer > -0.003);
  const initial = l.camber;
  for (let i = 0; i < 36; i++) tick({ rack: 0.071, throttle: 0.23 });
  assert.ok(l.q > r.q && l.camber > initial && l.steer < r.steer);
  for (const w of c.wheels) {
    const { nx, ny, nz } = w.ground,
      f = w.forward;
    near(f.x * nx + f.y * ny + f.z * nz, 0);
    near(f.x * f.x + f.y * f.y + f.z * f.z, 1);
    const a = w.axis;
    near(a.x * a.x + a.y * a.y + a.z * a.z, 1);
  }
});
test('camber produces force while rolling in either direction. No static sideways thrust', () => {
  for (const g of [0, 1]) {
    const a = patch(g, 0, 2),
      b = patch(g, 0, -2),
      c = patch(g, 0, 2, -27);
    near(a.fy, -b.fy);
    near(a.fy, c.fy);
    assert.ok(a.fy > (g ? 30 : 130) && a.fy < (g ? 72 : 216));
    assert.ok(a.align < 0 && c.align > 0);
    const still = patch(g, 0, 2, 0);
    near(still.fy, 0);
    near(still.align, 0);
  }
});
test('the contact patch loses self-aligning torque before lateral force saturates', () => {
  near(pneumatic(0), 1);
  near(pneumatic(3), 0);
  near(pneumatic(8), 0);
  for (const g of [0, 1]) {
    const a = patch(g, 1, 0),
      b = patch(g, 4, 0),
      c = patch(g, g ? 14 : 9, 0),
      d = patch(g, 24, 0);
    assert.ok(a.fy < b.fy && b.fy < c.fy && c.fy > d.fy);
    assert.ok(a.align < b.align && b.align > c.align && d.align === 0);
    assert.ok(a.trail > b.trail && b.trail > c.trail && c.trail > d.trail);
    near(a.align, -patch(g, 1, 0, -27).align);
  }
});
test('axle precession is perpendicular to the body rate. A steering step reacts the change in spin axis', () => {
  const { c } = rolling({}, 103);
  const b = new Float64Array(5),
    w = c.wheels[0];
  const dt = DT / SUBSTEPS,
    L = C.front + C.back;
  orient(w, 0, L);
  c.wf = 0.071;
  c.wu = -0.668;
  c.wr = -0.209;
  reaction(b, c, w, w.spin, dt);
  assert.ok(Math.abs(b[2]) > 45);
  near(c.wf * b[2] + c.wu * b[3] + c.wr * b[4], 0);
  b.fill(0);
  c.wf = c.wu = c.wr = 0;
  const old = { ...w.axis },
    s = w.spin;
  orient(w, 0.016, L);
  w.spin += 0.11;
  reaction(b, c, w, s, dt);
  for (let i = 0; i < 3; i++) {
    const k = 'xyz'[i];
    near(b[i + 2] * dt, w.inertia * (w.spin * w.axis[k] - s * old[k]));
  }
});

test('step steer has a progressive limit in both directions, and the loose surface runs wider', () => {
  const peak = [];
  for (const gravel of [0, 1]) {
    const right = steps({ gravel });
    const left = steps({ gravel, sign: -1 });
    assert.equal(left.length, right.length);
    for (let j = 1; j < right.length; j++) {
      const r = right[j],
        q = left[j];
      near(q.g, r.g, 0.0005);
      near(q.radius, r.radius, 0.018);
      near(q.beta, r.beta, 0.016);
      assert.ok(Math.abs(r.speed - 20) < 0.047);
    }
    const p = right.reduce((a, b) => (b.g > a.g ? b : a));
    peak.push(p);
    assert.ok(p.g > right.at(-1).g + 0.008);
    assert.ok(p.understeer > 0 && p.light > 460);
  }
  assert.ok(peak[0].g > 1.2 && peak[0].g < 1.32);
  assert.ok(peak[1].g > 0.62 && peak[1].g < 0.69);
  assert.ok(peak[1].radius > 1.8 * peak[0].radius);
});
test('pedal changes at constant steer transfer load and rotate the car. Stability control limits rotation', () => {
  for (const gravel of [0, 1]) {
    const coast = transient({ gravel }),
      bias = transient({ gravel, brake: 0.24 });
    const safe = transient({ gravel, brake: 0.24, esc: true });
    const floor = transient({ gravel, gas: 1 });
    const slide = transient({ gravel, hand: 1, esc: true });
    assert.ok(floor.speed > coast.speed && coast.speed > bias.speed);
    assert.ok(bias.front > coast.front && coast.front > floor.front);
    // In this constant-steer test the driven rear tires have to
    // divide their grip between acceleration and lateral force.
    const catchSlide = transient({ gravel, gas: 1, esc: true });
    assert.ok(floor.yaw > coast.yaw && floor.maxSlide > 2.2 * coast.maxSlide);
    assert.ok(catchSlide.maxSlide < (gravel ? 0.46 : 0.84) * floor.maxSlide);
    assert.ok(safe.maxSlide < bias.maxSlide);
    if (gravel) assert.ok(bias.yaw < coast.yaw);
    else assert.ok(bias.yaw > coast.yaw);
    assert.ok(slide.rotation > 89 && slide.maxSlide > 82);
  }
});
test('a high-speed key release settles without a second lateral lurch', () => {
  for (const v of [32, 48, 54]) {
    const tap = keyTap({ v, ticks: 12 });
    const hold = keyTap({ v, ticks: 72 });
    assert.ok(tap.deflection > 0.131 && tap.deflection < 0.283);
    assert.ok(hold.peak > 1.15 + (v - 32) * 0.01 && hold.peak < 1.37 + (v - 32) * 0.014);
    assert.ok(hold.reverse > -0.125 && hold.settled < 0.615);
    assert.ok(hold.angle > tap.angle);
  }
});
