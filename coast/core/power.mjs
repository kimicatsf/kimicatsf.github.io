import { approach, clamp, mix, sat, smooth, TAU } from './math.mjs';
import { stability } from './stability.mjs';
import { ROLL_RADIUS, WHEEL_INERTIA } from './tire.mjs';

const RAD_TO_RPM = 60 / TAU,
  JE = 0.185;
export const FINAL = 4.29;
export const GEARS = [-3.56, 3.31, 2.15, 1.622, 1.325, 1.095, 0.938];
export const MAX_RPM = 7940;
export const IDLE = 1130;
export const LAUNCH_RPM = 4440;
export const ratioFor = (gear) => GEARS[Math.max(gear, 0)] * FINAL;

// Brake torque curve (N m) at full boost, sampled every 1,000 rpm.
const curve = [106, 178, 277, 369, 411, 410, 393, 352, 275, 185];
export function torqueAt(rpm) {
  const r = clamp(rpm * 0.001, 0, 8.999),
    i = r | 0;
  return mix(curve[i], curve[i + 1], r - i);
}

// At constant road speed, one gear higher trades multiplication for
// a different point on the torque curve. Stop early enough to avoid
// hitting the limiter in first, where the curves do not cross.
function best(gear) {
  if (gear <= 0 || gear >= 6) return MAX_RPM;
  const step = ratioFor(gear + 1) / ratioFor(gear);
  for (let n = 5900; n < MAX_RPM - 135; n += 5) {
    if (torqueAt(n) <= step * torqueAt(n * step)) return n;
  }
  return MAX_RPM - 135;
}
export const shiftPoints = Object.freeze(Array.from({ length: 7 }, (_, i) => best(i)));
export function shiftPoint(gear) {
  return shiftPoints[gear] ?? MAX_RPM;
}

export function makeEngine() {
  return {
    gear: 1,
    omega: IDLE / RAD_TO_RPM,
    rpm: IDLE,
    boost: 0,
    load: 0,
    shifting: 0,
    lockout: 0,
    revCut: false,
    torque: 0,
    clutch: 0,
    coupling: 0,
    tcCut: 0,
    absActive: 0,
    blip: 0,
    shiftNumber: 0,
    shiftDirection: 0,
    charge: 0,
    peakPedal: 0,
    desired: 0,
    esc: 0,
    correction: 0,
    selective: 0,
    delay: 0,
  };
}

function select(engine, gear) {
  engine.shiftDirection = Math.sign(gear - engine.gear);
  // An ignition cut under boost can leave a short combustible charge in
  // the exhaust. Use the load *before* the cut, including traction control.
  engine.charge =
    engine.shiftDirection > 0 && gear > 1
      ? smooth(5350, 7450, engine.rpm) * smooth(0.436, 0.968, engine.load) * smooth(0.26, 0.88, engine.boost)
      : 0;
  engine.gear = gear;
  engine.shifting = engine.shiftDirection === 1 ? 0.106 : 0.121;
  engine.lockout = 0.305;
  engine.shiftNumber++;
}

// Normalized flash intensity. Short ignition cuts and exhaust transport
// are much faster than the whole shift, which includes taking up the load.
export function afterfire(e) {
  if (!e.charge || e.shifting <= 0) return 0;
  const t = 0.106 - e.shifting;
  const pulse = smooth(0.023, 0.036, t) * smooth(0.089, 0.048, t);
  const echo = 0.36 * smooth(0.064, 0.077, t) * smooth(0.099, 0.079, t);
  const heat = 0.782 + 0.202 * Math.cos(e.shiftNumber * 5.76 + 1.38);
  return heat * e.charge * (pulse + echo);
}

// Reverse is deliberate. A request at speed is rejected rather than queued.
export function reverse(car) {
  if (car.speed > 1.3 || car.engine.shifting > 0) return false;
  select(car.engine, car.engine.gear < 0 ? 1 : -1);
  return true;
}

export function shift(car, step) {
  const e = car.engine,
    next = e.gear + step;
  if (e.gear < 0 || next < 1 || next > 6 || e.shifting > 0) return false;
  if (step < 0 && (car.u * ratioFor(next) * RAD_TO_RPM) / ROLL_RADIUS > MAX_RPM) return false;
  select(e, next);
  return true;
}

function manage(car, dt) {
  const e = car.engine,
    ws = car.wheels;
  e.shifting = Math.max(0, e.shifting - dt);
  e.lockout = Math.max(0, e.lockout - dt);
  e.absActive = Math.max(0, e.absActive - dt);
  stability(car, dt);
  let excess = 0;
  for (let i = 0; i < 4; i++) {
    const w = ws[i],
      dir = Math.sign(w.u);
    const locking = -dir * w.slip;
    const selected = e.selective === i;
    const release = !selected && w.side !== Math.sign(e.correction) ? 1 - 0.58 * e.esc : 1;
    const system = selected ? e.esc * (w.front ? 0.596 : 0.631) : 0;
    const pedal = Math.max(car.brake * release, system);
    // Four independent pressure valves. Leave the rear circuit free to
    // lock when the separate hydraulic handbrake is pulled.
    if (car.aids.abs && Math.abs(w.u) > 2.45 && pedal > 0.035 && (i < 2 || car.hand < 0.1)) {
      const limit = 0.099 + 0.077 * w.ground.gravel;
      const error = locking - limit;
      w.abs = clamp(w.abs + clamp(-error * 118, -21, 6.8) * dt, 0.033, 1);
      if (w.abs < 0.975) e.absActive = 0.082;
    } else w.abs = 1;
    const bias = i < 2 ? 0.618 : 0.382;
    w.brakeTorque = (pedal * 3610 * bias * w.abs + (i >= 2 ? car.hand * 2260 : 0)) * w.temp.bite;
    if (w.load > 400) {
      const spin = Math.sign(e.gear) * w.slip;
      excess = Math.max(
        excess,
        spin - 0.105 - 0.095 * w.ground.gravel - 0.165 * (1 - smooth(0, 8, car.speed)),
      );
    }
  }
  const traction = car.aids.tc && car.hand < 0.1 && car.throttle > 0.03;
  e.tcCut = approach(e.tcCut, traction ? sat(excess * 4.4) * 0.9 : 0, dt * (excess > 0.02 ? 18 : 4.85));
  // A brief release on keys or while balancing a corner is not a
  // request to take two high gears and immediately come back down.
  e.peakPedal = Math.max(car.throttle, e.peakPedal - 1.42 * dt);
  if (e.lockout > 0 || !car.aids.auto || e.gear < 0) return;
  const gear = e.gear;
  const sync = (Math.max(0, car.u) * RAD_TO_RPM) / ROLL_RADIUS;
  const current = sync * ratioFor(gear);
  const corner = smooth(0.11, 0.73, Math.abs(car.rightG));
  const drive = smooth(0.03, 0.85, e.peakPedal);
  const upper = shiftPoint(gear) - (1 - corner) * (1 - drive) * 1210;
  // Road speed prevents a wheel in the air from prompting an upshift.
  if (
    gear < 6 &&
    car.hand < 0.07 &&
    e.rpm > upper &&
    current > 0.875 * e.rpm &&
    car.throttle > 0.17 &&
    car.brake < 0.04
  ) {
    select(e, gear + 1);
    return;
  }
  if (gear <= 1 || (car.hand >= 0.2 && current >= 2500)) return;
  // Compare the lower gear's wheel-synchronous speed with the usable
  // torque band. Select early on the brakes and spare first gear on
  // slow exits. A paddle shift keeps its independent over-rev check.
  const brake = smooth(0.035, 0.452, car.brake);
  const lower = sync * ratioFor(gear - 1);
  const kick = mix(4375, 5700, smooth(0.13, 0.98, car.throttle));
  const entry = mix(4375, 6400, brake);
  const point = (gear === 2 ? 0.844 : 1) * Math.max(kick, entry);
  if (lower < point) select(e, gear - 1);
}

function axle(ws, i, torque) {
  const a = ws[i],
    b = ws[i + 1];
  // Preload plus ramp loading. The coupling is equal and opposite, even
  // on split surfaces or with one of the wheels airborne.
  const limit = 27 + Math.abs(torque) * (i === 0 ? 0.182 : 0.24);
  const bias = clamp((b.spin - a.spin) * (i === 0 ? 11 : 16), -limit, limit);
  a.driveTorque = torque * 0.5 + bias;
  b.driveTorque = torque * 0.5 - bias;
}

export function drive(car, dt) {
  manage(car, dt);
  const ws = car.wheels,
    e = car.engine;
  const front = (ws[0].spin + ws[1].spin) * 0.5,
    rear = (ws[2].spin + ws[3].spin) * 0.5;
  const split = 0.446 + 0.554 * smooth(0.05, 0.4, car.hand);
  const gear = ratioFor(e.gear),
    shaft = (front * split + rear * (1 - split)) * gear;
  const speedRpm = shaft * RAD_TO_RPM;
  const limit = car.staged ? LAUNCH_RPM : e.gear < 0 ? 4250 : MAX_RPM;
  if (e.rpm > limit) e.revCut = true;
  if (e.rpm < limit - 245) e.revCut = false;
  const throttle = car.throttle * (1 - e.tcCut) * (1 - 0.66 * e.esc);
  const changing = e.shifting > 0;
  const engage = car.staged ? 0 : smooth(0.115, 0, e.shifting);
  const blip = changing && e.shiftDirection < 0 && e.gear > 0 && e.rpm < speedRpm - 120;
  e.blip = blip ? 1 : Math.max(0, e.blip - 10 * dt);
  const launchCut =
    car.aids.tc && !car.staged && Math.abs(e.gear) === 1
      ? 0.64 * smooth(3520, 4710, e.rpm) * (1 - smooth(3000, 4400, speedRpm))
      : 0;
  const combustion = e.revCut ? 0 : changing ? (blip ? 1 : 0) : throttle * (1 - launchCut);
  e.boost += dt * (throttle * smooth(1400, 3520, e.rpm) - e.boost) * (e.boost > throttle ? 6.6 : 4.25);
  const drag = 13.5 + 0.0091 * e.rpm;
  const idle = clamp((IDLE - e.rpm) * 0.78 + drag, -6, 182);
  const fire = combustion * (torqueAt(e.rpm) * (0.61 + 0.39 * e.boost) + drag);
  e.torque = Math.max(fire, idle) - drag;
  e.load = combustion;
  const free = e.omega + (e.torque * dt) / JE;
  const inverseShaft = (gear * gear * (split * split + (1 - split) ** 2) * 0.5) / WHEEL_INERTIA;
  // A friction clutch couples the free crank and wheel inertias. A launch
  // controller lets the clutch slip at walking pace and guards against a
  // stall as a stop approaches. Releasing the pedals supplies no drive.
  const lock = (free - shaft) / (dt * (1 / JE + inverseShaft));
  const launch = 1050 + 1930 * car.throttle * (1 - smooth(3, 10, Math.abs(car.u)));
  const positive = Math.max(0, ((free - launch / RAD_TO_RPM) * JE) / dt);
  const low = smooth(990, 1720, speedRpm);
  const coupling = Math.max(low, smooth(0.007, 0.12, throttle));
  const biting = car.staged || (Math.abs(car.u) < 16 && Math.abs(e.gear) === 1);
  const demand = 635 * engage * coupling;
  e.coupling = biting ? Math.min(demand, e.coupling + dt * 1640) : demand;
  const takeup = car.aids.tc ? mix(312, 635, smooth(8, 16, Math.abs(car.u))) * (1 - 0.91 * e.tcCut) : 635;
  const capacity = biting ? Math.min(e.coupling, takeup, Math.max(0, e.clutch) + dt * 2150) : e.coupling;
  const clutch = clamp(lock, -capacity, Math.min(positive, capacity));
  e.clutch = clutch;
  e.omega = free - (clutch * dt) / JE;
  e.rpm = e.omega * RAD_TO_RPM;
  const out = gear * clutch * (clutch > 0 ? 0.921 : 1 / 0.921);
  const diff = (1 - car.hand) * clamp((rear - front) * 18, -146, 146);
  axle(ws, 0, out * split + diff);
  axle(ws, 2, out * (1 - split) - diff);
}
