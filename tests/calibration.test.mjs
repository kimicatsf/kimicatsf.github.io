import assert from 'node:assert/strict';
import test from 'node:test';
import { Calibration, WheelInput, validate } from '../coast/core/calibration.mjs';
import { Driver } from '../coast/core/input.mjs';
import { LOCK } from '../coast/core/step.mjs';

function device(index, id, axes, n = 10) {
  return {
    index,
    id,
    mapping: '',
    connected: true,
    axes,
    buttons: Array.from({ length: n }, () => ({ value: 0, pressed: false })),
  };
}
function controls() {
  const rim = device(2, 'Wheel', [0.2, 0, -0.03]),
    feet = device(4, 'Pedals', [-1, -1, 1]);
  const pads = [null, null, rim, null, feet];
  const wizard = new Calibration(pads);
  const move = (port, i, x, button = false) => stroke(wizard, pads, pads[port], i, x, button);
  const learn = () => {
    move(2, 2, 0.79);
    move(2, 2, -0.97);
    move(4, 0, 0.92);
    move(4, 2, -0.52);
    assert.equal(wizard.done, true);
    return JSON.parse(JSON.stringify(validate(wizard.setup)));
  };
  return { wizard, rim, feet, pads, move, learn };
}

function stroke(ctrl, pads, dev, i, x, button = false) {
  let t = 10;
  const apply = (value) => {
    if (button) dev.buttons[i].value = value;
    else dev.axes[i] = value;
    return ctrl.poll(pads, (t += 25));
  };
  const base = button ? dev.buttons[i].value : dev.axes[i];
  for (let k = 0; k <= 20; k++) assert.ok(!apply(base + ((x - base) * k) / 20));
  for (let k = 18; k > 0; k -= 2) assert.ok(!apply(base + ((x - base) * k) / 20));
  for (let k = 0; k < 5; k++) assert.ok(!apply(base));
  return apply(base);
}
const near = (a, b, tol = 0.002) => assert.ok(Math.abs(a - b) < tol, a + ' vs ' + b);
test('two separate controllers, asymmetric steering and inverted brake work through one profile', () => {
  const { pads, rim, feet, learn } = controls();
  const setup = learn();
  const drive = new WheelInput(setup);
  drive.poll(pads);
  assert.deepEqual([...drive.reserved], [2, 4]);
  assert.ok(drive.armed);
  const r = drive.readings;
  feet.axes[0] = -0.04;
  feet.axes[2] = 0.24;
  rim.axes[2] = 0.38;
  drive.poll(pads);
  near(r.steer, -0.5);
  near(r.throttle, 0.5);
  near(r.brake, 0.5);
  rim.axes[2] = -0.5;
  feet.axes[2] = -1;
  drive.poll(pads);
  near(r.steer, 0.5);
  near(r.throttle, 0.5);
  near(r.brake, 1);
  rim.axes[2] = -0.03;
  feet.axes[0] = -0.999;
  feet.axes[2] = 0.98;
  drive.poll(pads);
  assert.ok(!drive.active);
  assert.equal(r.steer, 0);
  assert.equal(r.brake, 0);
  assert.equal(r.throttle, 0);
});
test('wheel travel stays linear across speed and surface and uses the physical rack stops', () => {
  const { learn, pads, rim } = controls(),
    drive = new WheelInput(learn()),
    driver = new Driver();
  drive.poll(pads);
  for (const [x, goal] of [
    [-0.97, 1],
    [1, -1],
    [0.38, -0.5],
    [-0.03, 0],
  ]) {
    rim.axes[2] = x;
    drive.poll(pads);
    const reading = { ...drive.readings, wheel: true };
    near(driver.sample({ u: 68 }, reading).rack, LOCK * goal);
    near(driver.sample({ u: 0 }, reading).rack, LOCK * goal);
  }
});
test('opposite halves of the same axis can be gas and brake, but cannot be counted twice', () => {
  const dev = device(0, 'Legacy', [0, 0.07]),
    pads = [dev];
  const c = new Calibration(pads);
  for (const [i, x] of [
    [0, -1],
    [0, 1],
    [1, 0.92],
  ])
    assert.equal(stroke(c, pads, dev, i, x), true);
  assert.equal(stroke(c, pads, dev, 1, 0.92), false);
  assert.equal(stroke(c, pads, dev, 1, -0.94), true);
  const w = new WheelInput(c.setup);
  w.poll(pads);
  dev.axes[1] = 1;
  w.poll(pads);
  assert.equal(w.readings.brake, 0);
  assert.equal(w.readings.throttle, 1);
  dev.axes[1] = -1;
  w.poll(pads);
  assert.equal(w.readings.brake, 1);
  assert.equal(w.readings.throttle, 0);
  assert.equal(validate({ ...c.setup, brake: c.setup.throttle }), null);
});
test('disconnection interrupts drive once, changing index works, pressing a pedal on connection does not move the car', () => {
  const { pads, rim, feet, learn } = controls(),
    w = new WheelInput(learn());
  feet.axes[0] = 1;
  w.poll(pads);
  assert.ok(!w.armed && w.attached);
  feet.axes[0] = -1;
  w.poll(pads);
  assert.ok(w.armed);
  feet.axes[0] = 1;
  w.poll(pads);
  assert.equal(w.readings.throttle, 1);
  pads[2] = null;
  w.poll(pads);
  assert.ok(!w.armed && !w.attached && w.lost);
  assert.equal(w.readings.throttle, 0);
  w.poll(pads);
  assert.ok(!w.lost);
  rim.index = 1;
  pads[1] = rim;
  w.poll(pads);
  assert.ok(!w.armed && w.attached);
  feet.axes[0] = -1;
  w.poll(pads);
  assert.ok(w.armed);
  feet.axes[0] = NaN;
  w.poll(pads);
  assert.ok(!w.armed && w.lost);
});

test('paddle assignment follows the actual button, edges do not repeat and rebinding moves it', () => {
  const { learn, pads, rim } = controls(),
    a = learn();
  const option = (key, before = a) => {
    const bind = new Calibration(pads, before, key);
    assert.ok(stroke(bind, pads, rim, 5, 1, true));
    return bind.setup;
  };
  const b = option('downshift'),
    w = new WheelInput(b);
  assert.ok(!a.downshift);
  w.poll(pads);
  rim.buttons[5].value = 1;
  w.poll(pads);
  assert.deepEqual(w.edges, ['downshift']);
  w.poll(pads);
  assert.deepEqual(w.edges, []);
  rim.buttons[5].value = 0;
  w.poll(pads);
  const remap = option('upshift', b);
  assert.ok(!remap.downshift && b.downshift);
  w.assign(remap);
  w.poll(pads);
  rim.buttons[5].value = 1;
  w.poll(pads);
  assert.deepEqual(w.edges, ['upshift']);
  w.poll(pads);
  assert.deepEqual(w.edges, []);
});
test('axes do not swap places with digital buttons or an identical second unit', () => {
  const { pads, rim, feet } = controls();
  feet.id = rim.id;
  const c = new Calibration(pads);
  assert.ok(stroke(c, pads, rim, 2, -1));
  assert.ok(stroke(c, pads, rim, 2, 1));
  assert.ok(stroke(c, pads, feet, 3, 1, true));
  assert.ok(stroke(c, pads, feet, 4, 1, true));
  const w = new WheelInput(c.setup);
  w.poll(pads);
  assert.ok(w.armed);
  feet.buttons[4].value = 0.37;
  w.poll(pads);
  near(w.readings.brake, 0.364, 0.002);
  assert.equal(w.readings.throttle, 0);
  pads[4] = null;
  w.poll(pads);
  assert.ok(!w.attached);
});
test('disconnected inputs, small drift, wrong direction and rest bounce never advance the wizard', () => {
  const { rim, pads, wizard, move } = controls();
  assert.equal(move(2, 2, 0.03), false);
  assert.equal(move(2, 2, 0.95), true);
  assert.equal(move(2, 2, 0.33), false);
  assert.equal(move(2, 0, -0.9), false);
  assert.equal(wizard.step, 'right');
  rim.axes[2] = -0.55;
  wizard.poll(pads, 0);
  rim.axes[2] = -0.029;
  wizard.poll(pads, 250);
  rim.axes[2] = -0.5;
  wizard.poll(pads, 350);
  rim.axes[2] = -0.03;
  assert.equal(wizard.poll(pads, 410), false);
  rim.connected = false;
  assert.equal(wizard.poll(pads, 650), false);
  assert.match(wizard.hint, /disconnected/);
});
test('invalid storage cannot inject a command, invert a sign or force a stuck input', () => {
  const { learn } = controls(),
    a = learn();
  for (const c of [
    null,
    {},
    undefined,
    1,
    { steer: true, throttle: true, brake: true },
    { ...a, steer: { ...a.steer, left: a.steer.end } },
    { ...a, brake: { ...a.brake, channel: -1 } },
    { ...a, throttle: { ...a.throttle, end: NaN } },
    { ...a, pause: a.steer },
    { ...a, throttle: a.steer },
    { ...a, brake: a.throttle },
    { ...a, steer: { ...a.steer, rest: 0.926 } },
  ])
    assert.equal(validate(c), null);
  assert.deepEqual(validate({ ...a, reset: { ...a.steer } }), a);
});

test('bind another switch after changing USB ports without duplicating the rim', () => {
  const { learn, rim, pads } = controls(),
    profile = learn();
  pads[2] = null;
  pads[1] = rim;
  rim.index = 1;
  const c = new Calibration(pads, profile, 'upshift');
  assert.ok(stroke(c, pads, rim, 2, 1, true));
  const input = new WheelInput(c.setup);
  input.poll(pads);
  assert.equal(input.setup.steer.port, 1);
  assert.ok(input.armed);
  assert.equal(profile.steer.port, 2);
});
test('a separate proportional handbrake uses its measured range without stealing the brake', () => {
  const { learn, feet, pads } = controls(),
    profile = learn();
  const deviceB = device(3, 'Lever', [1]);
  pads[3] = deviceB;
  const c = new Calibration(pads, profile, 'hand');
  assert.ok(!stroke(c, pads, feet, 2, -0.5));
  assert.ok(stroke(c, pads, deviceB, 0, -0.73));
  const input = new WheelInput(c.setup);
  input.poll(pads);
  assert.ok(input.armed);
  deviceB.axes[0] = 0.135;
  input.poll(pads);
  near(input.readings.hand, 0.5);
  assert.equal(input.readings.brake, 0);
});
