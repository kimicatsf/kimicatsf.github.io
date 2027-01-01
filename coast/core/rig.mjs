import { atan2, atan, sin, cos, tanRack } from './scalar.mjs';
import { hypot, TAU, wrap } from './math.mjs';
import { FREE_RADIUS, TIRE_RATE, TIRE_DAMPING, ROLL_RADIUS, WHEEL_INERTIA, tire } from './tire.mjs';
import { wornDepth } from './rubber.mjs';
import { conditioned, updateThermal } from './thermal.mjs';
import { freshAir } from './wake.mjs';
import { drive, makeEngine } from './power.mjs';

// Body axes F, U, R form a right-handed frame (forward, up, driver's right).
// The origin is the sprung centre of mass. Wheel assemblies are point masses
// guided along U with their own travel, hub velocity and spin.
export const METRICS = Object.freeze({
  mass: 1260,
  cornerMass: 36,
  sprungHeight: 0.514,
  front: 1.204,
  back: 1.371,
  frontTrack: 1.623,
  rearTrack: 1.607,
  nose: 2.08,
  tail: 2.16,
  width: 1.89,
  radius: FREE_RADIUS,
  tireWidth: 0.242,
  rollInertia: 391,
  yawInertia: 1365,
  pitchInertia: 1305,
});
const C = METRICS;
const W = C.cornerMass,
  MS = C.mass - 4 * W,
  L = C.front + C.back;
const IF = C.rollInertia,
  IU = C.yawInertia,
  IR = C.pitchInertia;
const { max, abs, sqrt } = Math;
const g = 9.80665;
const vector = () => ({ x: 0, y: 0, z: 0 });
const put = (v, x, y, z) => {
  v.x = x;
  v.y = y;
  v.z = z;
  return v;
};
const dot = (v, x, y, z) => v.x * x + v.y * y + v.z * z;
const cross = (v, a, b) => put(v, a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
function unit(v) {
  const r = 1 / sqrt(dot(v, v.x, v.y, v.z));
  v.x *= r;
  v.y *= r;
  v.z *= r;
}

function wheel(index) {
  const front = index < 2;
  const side = index % 2 ? 1 : -1;
  const preload = (MS * g * (front ? C.back : C.front)) / (2 * L);
  return {
    front,
    side,
    l: front ? C.front : -C.back,
    d: side * (front ? C.frontTrack : C.rearTrack) * 0.5,
    radius: ROLL_RADIUS,
    recession: 0,
    rest: FREE_RADIUS - C.sprungHeight - (preload + W * g) / TIRE_RATE,
    preload,
    temp: conditioned(),
    rate: front ? 51800 : 45900,
    bar: front ? 15100 : 9850,
    forward: vector(),
    right: vector(),
    hub: vector(),
    ground: {},
    height: 0,
    q: 0,
    dq: 0,
    load: preload + W * g,
    spring: preload,
    spin: 0,
    rotation: 0,
    steer: 0,
    abs: 1,
    ex: 0,
    ey: 0,
    v: 0,
    u: 0,
    fx: 0,
    fy: 0,
    driveTorque: 0,
    brakeTorque: 0,
    slip: 0,
    angle: 0,
    utilization: 0,
    scrub: 0,
    heat: 0,
    vertical: 0,
    bias: 0,
  };
}

export function makeCar(options = {}) {
  return {
    F: vector(),
    U: vector(),
    R: vector(),
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    wf: 0,
    wu: 0,
    wr: 0,
    u: 0,
    v: 0,
    h: 0,
    speed: 0,
    forwardG: 0,
    rightG: 0,
    verticalG: 1,
    throttle: 0,
    brake: 0,
    hand: 0,
    steer: 0,
    staged: false,
    wake: 0,
    trail: freshAir(),
    hit: 0,
    wallHit: 0,
    scrape: 0,
    wheels: [0, 1, 2, 3].map(wheel),
    engine: makeEngine(),
    frame: {},
    matrix: new Float64Array(25),
    accel: new Float64Array(5),
    aids: { abs: true, tc: true, auto: true, esc: false, ...options },
  };
}

export function velocity(c) {
  c.u = dot(c.F, c.vx, c.vy, c.vz);
  c.v = dot(c.R, c.vx, c.vy, c.vz);
  c.h = dot(c.U, c.vx, c.vy, c.vz);
  c.speed = hypot(c.u, c.v);
}

// Spawn on the plane through the four patches. For a rutted stage this
// avoids throwing the car into the air because the centre sample hit a bump.
export function place(c, road, s, d = 0, speed = 0, heading = 0) {
  const f = road.at(s, d, c.frame);
  const yaw = atan2(f.fz, f.fx) + heading;
  const fx = cos(yaw),
    fz = sin(yaw);
  c.wheels = [0, 1, 2, 3].map(wheel);
  const ws = c.wheels;
  for (const w of ws) {
    road.contact(f.px + fx * w.l - fz * w.d, f.pz + fz * w.l + fx * w.d, s, w.ground);
    w.spin = speed / ROLL_RADIUS;
  }
  const [a, b, k, l] = ws.map((w) => w.ground.h);
  const rise = (a + b - (k + l)) / (2 * L);
  const across = 0.5 * ((b - a) / C.frontTrack + (l - k) / C.rearTrack);
  const zero = ((a + b) * C.back + (k + l) * C.front) / (2 * L);
  put(c.F, fx, rise, fz);
  unit(c.F);
  put(c.R, -fz, across, fx);
  cross(c.U, c.R, c.F);
  unit(c.U);
  cross(c.R, c.F, c.U);
  c.x = f.px + c.U.x * C.sprungHeight;
  c.y = zero + c.U.y * C.sprungHeight;
  c.z = f.pz + c.U.z * C.sprungHeight;
  c.vx = c.F.x * speed;
  c.vy = c.F.y * speed;
  c.vz = c.F.z * speed;
  c.wf = c.wu = c.wr = 0;
  c.engine = makeEngine();
  c.wake = 0;
  c.trail.count = c.trail.time = 0;
  c.throttle = c.brake = c.hand = c.steer = c.hit = c.wallHit = c.scrape = 0;
  c.forwardG = c.rightG = 0;
  c.verticalG = 1;
  velocity(c);
  // The first rendered grid pose and a recovery can precede the next
  // integration step. Initialise the hub origins and contact normals too.
  contacts(c, road, null);
  return c;
}

function contacts(c, road, sweep) {
  const { F, U, R, wf, wu, wr, wheels } = c;
  const tangent = tanRack(c.steer);
  for (let i = 0; i < 4; i++) {
    const w = wheels[i],
      l = w.l,
      d = w.d,
      y = (w.height = w.rest + w.q);
    const hub = w.hub;
    put(
      hub,
      c.x + F.x * l + U.x * y + R.x * d,
      c.y + F.y * l + U.y * y + R.y * d,
      c.z + F.z * l + U.z * y + R.z * d,
    );
    // The belt smooths local variations in effective rolling radius.
    // Radial support still feels the full depth of a flat spot.
    const depth = (w.recession = wornDepth(w.temp, w.rotation));
    const radius = (w.radius = ROLL_RADIUS - 0.81 * w.temp.wear - 0.19 * depth);
    const a = road.contact(hub.x - U.x * radius, hub.z - U.z * radius, w.ground.s, w.ground);
    w.swept = sweep && a.gravel > 0.001 ? sweep.read(a.s, a.d) * a.gravel * (1 - a.shoulder * 0.83) : 0;
    const nx = a.nx,
      ny = a.ny,
      nz = a.nz;
    const penetration = FREE_RADIUS - depth - radius * dot(U, nx, ny, nz) - (hub.y - radius * U.y - a.h) * ny;
    // Rigid velocity at the bottom of the wheel, excluding its spin.
    // A rounded tire rolls onto its shoulder under severe camber. Apply
    // forces at the support point, so a normal impulse passes through the
    // wheel centre instead of adding an artificial roll moment.
    const aF = (w.offsetF = -radius * dot(F, nx, ny, nz));
    const aU = (w.offsetU = -radius * dot(U, nx, ny, nz));
    const aR = (w.offsetR = -radius * dot(R, nx, ny, nz));
    const u = c.u + wu * (d + aR) - wr * (y + aU);
    const h = c.h + wr * (l + aF) - wf * (d + aR) + w.dq;
    const v = c.v + wf * (y + aU) - wu * (l + aF);
    const vx = F.x * u + U.x * h + R.x * v,
      vy = F.y * u + U.y * h + R.y * v,
      vz = F.z * u + U.z * h + R.z * v;
    const normalSpeed = nx * vx + ny * vy + nz * vz;
    w.load = penetration > 0 ? max(0, TIRE_RATE * w.temp.rate * penetration - TIRE_DAMPING * normalSpeed) : 0;
    // Ackermann geometry. Positive right steer gives the right wheel the
    // smaller turning circle. Project rolling direction onto local pavement.
    w.steer = w.front ? atan(tangent / (1 - (tangent * d) / L)) : 0;
    const cs = cos(w.steer),
      sn = sin(w.steer);
    const tx = F.x * cs + R.x * sn,
      ty = F.y * cs + R.y * sn,
      tz = F.z * cs + R.z * sn;
    const projection = tx * nx + ty * ny + tz * nz;
    const f = w.forward,
      r = w.right;
    put(f, tx - projection * nx, ty - projection * ny, tz - projection * nz);
    unit(f);
    put(r, f.y * nz - f.z * ny, f.z * nx - f.x * nz, f.x * ny - f.y * nx);
    w.u = dot(f, vx, vy, vz);
    w.v = dot(r, vx, vy, vz);
    const damper = w.dq * (w.dq > 0 ? 3540 : 4860) * (0.46 + 0.54 / (1 + (w.dq / 0.55) ** 2));
    const stop = max(0, w.q - 0.076) ** 2 * 2.85e6 - max(0, -w.q - 0.1) ** 2 * 2.6e6;
    w.spring = w.preload + w.q * w.rate + damper + (w.q - wheels[i ^ 1].q) * w.bar + stop;
  }
}

// Solve a 5×5 symmetric positive definite system in-place using Cholesky.
// Only the lower triangle is written. Body heave decouples because each
// upright can move freely in the U direction.
function solve(m, b) {
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j <= i; j++) {
      let a = m[5 * i + j];
      for (let k = 0; k < j; k++) a -= m[5 * i + k] * m[5 * j + k];
      m[5 * i + j] = i === j ? sqrt(a) : a / m[6 * j];
    }
    for (let j = 0; j < i; j++) b[i] -= m[5 * i + j] * b[j];
    b[i] /= m[6 * i];
  }
  for (let i = 4; i >= 0; i--) {
    for (let j = i + 1; j < 5; j++) b[i] -= m[5 * j + i] * b[j];
    b[i] /= m[6 * i];
  }
}

function rotate(c, dt) {
  const { F, U, R } = c;
  const x = c.wf * dt,
    y = c.wu * dt,
    z = c.wr * dt;
  // Exponential map of the angular increment in body coordinates.
  const t2 = x * x + y * y + z * z;
  const a = t2 < 1e-5 ? 1 - t2 / 6 : sin(sqrt(t2)) / sqrt(t2);
  const b = t2 < 1e-5 ? 0.5 - t2 / 24 : (1 - cos(sqrt(t2))) / t2;
  const f = 1 - b * (y * y + z * z),
    u = a * z + b * x * y,
    r = -a * y + b * x * z;
  const p = a * y + b * x * z,
    q = -a * x + b * y * z,
    h = 1 - b * (x * x + y * y);
  const fx = F.x * f + U.x * u + R.x * r,
    fy = F.y * f + U.y * u + R.y * r,
    fz = F.z * f + U.z * u + R.z * r;
  put(R, F.x * p + U.x * q + R.x * h, F.y * p + U.y * q + R.y * h, F.z * p + U.z * q + R.z * h);
  put(F, fx, fy, fz);
  unit(F);
  cross(U, R, F);
  unit(U);
  cross(R, F, U);
}

// 14 degrees of freedom. Six for the chassis, four suspension coordinates and
// four wheel spins. Newton–Euler in the chassis frame, with gravity added back
// in the inertial frame. Eliminate the vertical wheel accelerations first.
// This leaves each unsprung mass contributing inertia in F and R only.
export function integrate(c, road, dt, sweep = null) {
  velocity(c);
  contacts(c, road, sweep);
  drive(c, dt);
  const { F, U, R, wf, wu, wr, wheels, matrix: m, accel: b } = c;
  const angular = wf * wf + wu * wu + wr * wr;
  m.fill(0);
  m[0] = m[6] = C.mass;
  m[12] = IF;
  m[18] = IU;
  m[24] = IR;
  // Air resistance and a rear-biased underfloor/wing combination. Keep the
  // force on the body: it changes suspension travel and tire loads.
  // In the disturbed air behind a car, both drag and downforce fall.
  // The nose loses more than the tail. Balance shifts slightly rearward.
  const drag = -0.5 * 1.21 * 0.862 * abs(c.u) * c.u * (1 - 0.216 * c.wake);
  const side = -0.5 * 1.21 * 2.78 * abs(c.v) * c.v;
  let lift = -0.5 * 1.21 * 0.69 * max(0, c.u) ** 2 * (1 - 0.267 * c.wake);
  b[0] = drag;
  b[1] = side;
  b[2] = (IU - IR) * wu * wr;
  b[3] = (IR - IF) * wr * wf + 0.17 * side;
  b[4] = (IF - IU) * wf * wu - (0.25 + 0.165 * c.wake) * lift - 0.068 * drag;
  for (let i = 0; i < 4; i++) {
    const w = wheels[i],
      l = w.l,
      d = w.d,
      y = w.height;
    const a = w.ground,
      forward = w.forward,
      right = w.right,
      spin = w.spin;
    tire(w, dt);
    updateThermal(w, spin, c.speed * (1 - 0.193 * c.wake), dt);
    w.rotation = wrap(w.rotation + dt * w.spin, TAU);
    const x = a.nx * w.load + forward.x * w.fx + right.x * w.fy;
    const up = a.ny * w.load + forward.y * w.fx + right.y * w.fy;
    const z = a.nz * w.load + forward.z * w.fx + right.z * w.fy;
    const ff = dot(F, x, up, z),
      fu = dot(U, x, up, z),
      fr = dot(R, x, up, z);
    const proj = wf * l + wu * y + wr * d;
    // Acceleration terms independent of generalized acceleration:
    // omega × (omega × arm) + 2 omega × relative velocity.
    const df = wf * proj - angular * l - 2 * wr * w.dq;
    const dr = wr * proj - angular * d + 2 * wf * w.dq;
    w.bias = wu * proj - angular * y;
    w.vertical = (fu - w.spring) / W;
    const ax = ff - W * df,
      az = fr - W * dr;
    const spinTorque = ((w.spin - spin) * WHEEL_INERTIA) / dt;
    b[0] += ax;
    b[1] += az;
    lift += w.spring;
    b[2] += y * az - d * w.spring + w.offsetU * fr - w.offsetR * fu - sin(w.steer) * spinTorque;
    b[3] += d * ax - l * az + w.offsetR * ff - w.offsetF * fr;
    b[4] += l * w.spring - y * ax + w.offsetF * fu - w.offsetU * ff + cos(w.steer) * spinTorque;
    // m += W * (Jf'Jf + Jr'Jr), with Jf = [1 0 0 d -y],
    // Jr = [0 1 y -l 0]. The products are accumulated by hand.
    m[11] += W * y;
    m[12] += W * y * y;
    m[15] += W * d;
    m[16] -= W * l;
    m[17] -= W * y * l;
    m[18] += W * (d * d + l * l);
    m[20] -= W * y;
    m[23] -= W * y * d;
    m[24] += W * y * y;
  }
  solve(m, b);
  const af = b[0],
    ar = b[1],
    au = lift / MS,
    rf = b[2],
    ru = b[3],
    rr = b[4];
  for (let i = 0; i < 4; i++) {
    const w = wheels[i];
    w.dq += dt * (w.vertical - au + rf * w.d - rr * w.l - w.bias);
    w.q += dt * w.dq;
  }
  c.forwardG = af / g;
  c.rightG = ar / g;
  c.verticalG = au / g;
  c.vx += dt * (af * F.x + ar * R.x + au * U.x);
  c.vy += dt * (af * F.y + ar * R.y + au * U.y - g);
  c.vz += dt * (af * F.z + ar * R.z + au * U.z);
  c.x += c.vx * dt;
  c.y += c.vy * dt;
  c.z += c.vz * dt;
  c.wf += rf * dt;
  c.wu += ru * dt;
  c.wr += rr * dt;
  rotate(c, dt);
}

export function synchronize(c, road) {
  velocity(c);
  road.project(c.x, c.z, c.frame.s, c.frame);
  return c;
}
