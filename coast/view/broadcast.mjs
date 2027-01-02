import { METRICS } from '../core/formula.mjs';
import { RATE } from '../core/step.mjs';
import { clamp, smooth, mix, sat, wrap, delta } from '../core/math.mjs';
import { mountList, startList } from './locations.mjs';
import { mounted, frameWidth, compose } from './framing.mjs';
import { Vector3 } from '../vendor/engine.mjs';

const { sqrt, max, abs } = Math;
const offset = new Vector3();
const slide = (a, b, t) => a.map((x, i) => mix(x, b[i], t));
const lerp = (x, p) => (Array.isArray(x) ? mix(x[0], x[1], p) : x);

// In track space a location is chainage, right of centre, height above
// centre. A helicopter line between two locations is straight in world
// space, even if the circuit underneath turns back on itself.
export function marker(road, point, out = new Vector3()) {
  const [s, d, h] = point,
    f = road.frame(s);
  return out.set(f.x - f.fz * d, f.y + h, f.z + f.fx * d);
}
function transform(lens, point, to, t) {
  marker(lens.road, point, lens.pos);
  if (to) lens.pos.lerp(marker(lens.road, to, offset), t);
}

// Convert the velocity vector to screen direction. A pan leads the car
// by a fraction of the picture. Compression and lead change gradually
// through the pass, independently of monitor refresh.
function outside(lens, c, shot, p, options) {
  const { pos, u, aim, r, f } = lens;
  const { aspect } = lens.stage.camera;
  const motion = options.reduced ? 0 : 1;
  transform(lens, shot.at, shot.to, p);
  aim.set(c.x, c.y + 0.149, c.z);
  u.set(0, 1, 0);
  f.subVectors(aim, pos).normalize();
  r.crossVectors(f, u).normalize();
  const d = max(0.6, aim.distanceTo(pos));
  const v = clamp((c.vx * r.x + c.vz * r.z) / max(8, c.speed), -1, 1);
  const trend = lens.ease('lean', v, 17);
  const y = lerp(shot.y ?? 0.553, p),
    x = lerp(shot.x ?? 0.5, p);
  const size = lerp(shot.width, p);
  // At long range, a limited zoom allows the vehicle to grow in frame.
  // Near the tripod the field opens out before the pan accelerates.
  const field = sqrt(size * size + (d * (shot.grow ?? 0.11)) ** 2);
  const h = max(3.04, 0.51 * field),
    w = field * clamp(aspect / 1.78, 0.631, 1.22);
  const fov = clamp(frameWidth(aspect, w, d, 1, h), 1.5, 91);
  const lead = clamp(trend * (shot.lead ?? 0.136), -0.165, 0.165) * motion;
  const align = clamp(0.5 + (x - 0.5) * motion - lead, 0.29, 0.71);
  const tilt = lerp(shot.roll ?? 0, p);
  const plane = compose(lens, fov, align, y, tilt * motion, clamp(d * 0.018, 0.094, 1.24));
  lens.keepVisible(c);
  return {
    plane: max(0.5, plane - 0.736),
    stop: shot.stop ?? 4.75,
    track: true,
    cameraVelocity: shot.to ? null : stationary,
  };
}
const stationary = Object.freeze({ x: 0, y: 0, z: 0 });

// Is there room for the chase truck? Project a narrow beam from the
// subject to the eye against every other driver's oriented outline.
// A blocked camera cuts to a view over the wing. Cars stay on their lines.
function blocked(road, c, pack, pos) {
  const edge = road.contact(pos.x, pos.z, c.frame.s);
  if (
    pos.y < edge.h + 0.143 ||
    pos.y > edge.h + 5.19 ||
    edge.d < 0.28 - edge.left ||
    edge.d > edge.right - 0.28
  )
    return true;
  for (const other of pack) {
    if (other === c || other.hidden || other.ghost || abs(other.x - c.x) > 16 || abs(other.z - c.z) > 16)
      continue;
    for (let j = 1; j <= 12; j++) {
      const k = j / 12;
      const x = mix(c.x, pos.x, k) - other.x,
        z = mix(c.z, pos.z, k) - other.z;
      if (mix(c.y + 0.169, pos.y, k) > other.y + 0.913) continue;
      const along = x * other.F.x + z * other.F.z;
      if (
        along > -METRICS.tail - 0.096 &&
        along < METRICS.nose + 0.096 &&
        abs(x * other.R.x + z * other.R.z) < 0.5 * METRICS.width + 0.213
      )
        return true;
    }
  }
  return false;
}
function gantry(lens, c) {
  mounted(lens.pos, c, -1.841, -0.282, 1.24);
  mounted(lens.aim, c, 2.91, 0.09, 0.44);
  lens.u.copy(c.U);
  const aspect = lens.stage.camera.aspect;
  return {
    plane: compose(lens, frameWidth(aspect, 4.49, 4.35, 1, 2.59)),
    stop: 0,
    cameraVelocity: cMotion(c),
  };
}
function cMotion(c) {
  return { x: c.vx, y: c.vy, z: c.vz };
}
function chase(lens, c, shot, p, options) {
  const { aspect } = lens.stage.camera;
  const portrait = clamp((1.52 - aspect) * 0.79, 0, 1);
  const scale = 1 + 0.21 * portrait;
  const { eye, to, aim = [0, 0, 0.15], pan } = shot;
  const at = to ? slide(eye, to, p) : eye;
  const goal = pan ? slide(aim, pan, p) : aim;
  mounted(lens.pos, c, ...at);
  mounted(lens.aim, c, ...goal);
  lens.u.copy(c.U);
  if (!shot.fixed) {
    lens.u.lerp(straight, 0.61).normalize();
    lens.pos.y += 0.211 * portrait;
  }
  const dist = lens.aim.distanceTo(lens.pos);
  const span = lerp(shot.width, p);
  const field = frameWidth(aspect, span * scale, dist, 1, shot.height ?? span * 0.51);
  const plane = compose(
    lens,
    clamp(field, 8, 105),
    lerp(shot.x ?? 0.5, p) + (shot.panPortrait ?? 0) * portrait,
    lerp(shot.y ?? 0.531, p),
    options.reduced ? 0 : lerp(shot.roll ?? 0, p),
    0.044,
  );
  if (!shot.inset && !shot.fixed) lens.keepVisible(c);
  return { plane: max(0.16, plane - (shot.pull ?? 0.63)), stop: shot.stop ?? 4, cameraVelocity: cMotion(c) };
}
const straight = new Vector3(0, 1, 0);
export function pick(road, s, list = mountList) {
  let i = list.length - 1;
  while (i >= 0 && s < list[i].s) i--;
  if (i < 0) i = list.length - 1;
  const shot = list[i],
    next = list[(i + 1) % list.length];
  const length = wrap(next.s - shot.s, road.length) || road.length;
  return { shot, p: sat(wrap(s - shot.s, road.length) / length) };
}
export const onCar = {
  roof: { name: 'Rear deck', roof: true },
  tail: {
    name: 'Wing',
    eye: [-0.829, 0.02, 1.029],
    aim: [-5.72, 0.035, 0.015],
    width: 7.04,
    y: 0.51,
    fixed: true,
    pull: 0,
    stop: 0,
  },
  helmet: {
    name: 'Helmet',
    eye: [0.819, 0.278, 0.477],
    aim: [0.25, 0.087, 0.442],
    width: 1.05,
    y: 0.51,
    fixed: true,
    playerOnly: true,
    pull: 0,
    stop: 0,
  },
  shoulder: {
    name: 'Shoulder',
    eye: [-0.557, 0.696, 0.732],
    aim: [1.31, 0.03, 0.282],
    width: 2.534,
    panPortrait: 0.195,
    y: 0.51,
    fixed: true,
    playerOnly: true,
    pull: 0,
    stop: 0,
  },
  upright: {
    name: 'Front tire',
    eye: [0.775, 0.546, 0.163],
    aim: [1.57, 0.549, 0.05],
    width: 1.446,
    y: 0.51,
    fixed: true,
    pull: 0,
    stop: 0,
  },
  sill: {
    name: 'Sidepod',
    eye: [-0.823, -1.087, 0.154],
    aim: [1.25, -0.966, -0.028],
    width: 3.52,
    y: 0.5,
    fixed: true,
    pull: 0,
    stop: 0,
  },
};

// Switch only at the coverage boundaries. If a car stalls on one,
// require a small retreat before cutting back to the last camera.
export class Broadcast {
  constructor(race) {
    this.race = race;
    this.road = race.road;
    this.programme = mountList;
    this.previous = null;
    this.arm = null;
  }
  setup(c, time) {
    const { race, road } = this;
    const s = c.frame.s;
    if (
      (race.mode === 'prix' || race.mode === 'sprint' || race.mode === 'trial' || race.leg?.id === 0) &&
      time < 1.74
    ) {
      const starting = time < -1.26;
      const p = starting
        ? sat((time + race.duration / RATE) / (race.duration / RATE - 1.26))
        : sat((time + 1.26) / 3);
      return { shot: startList[+!starting], p };
    }
    return pick(road, s, this.programme);
  }
  frame(lens, pack, time, dt, options, focus = 0, mode = 'cinema') {
    const c = pack[focus];
    let { shot, p } = onCar[mode] ? { shot: onCar[mode], p: 0.5 } : (this.lock ?? this.setup(c, time));
    const last = this.previous;
    if (shot !== last && last?.s != null && shot.s != null && lens.last === this.key) {
      const a = delta(last.s, c.frame.s, this.road.length);
      if (a < 0 && a > -0.96) {
        shot = last;
        p = 0;
      }
    }
    const key = 'film-' + mode + '-' + focus + '-' + shot.name;
    const cut = lens.start(key, dt, time);
    if (cut) {
      this.arm = null;
      this.clearAt = null;
    }
    this.previous = shot;
    this.key = key;
    let details;
    p = mix(p, smooth(0, 1, p), shot.curve ?? 0.135);
    if (shot.eye) {
      details = chase(lens, c, shot, p, options);
      const obstructed = blocked(this.road, c, pack, lens.pos);
      // Restore a sidepod camera after a close pass. In the
      // automatic edit stick to one angle until the next planned cut.
      if (obstructed) this.clearAt = time + 1.18;
      else if (this.arm && mode !== 'cinema' && time >= this.clearAt) {
        lens.stage.film.cut = true;
        this.arm = null;
      }
      if (this.arm === 'roof' || obstructed) {
        if (!this.arm) lens.stage.film.cut = true;
        this.arm = 'roof';
        details = gantry(lens, c);
      }
    } else if (shot.roof) details = gantry(lens, c);
    else details = outside(lens, c, shot, p, options);
    return {
      ...details,
      overShoulder: !this.arm && mode === 'shoulder',
      external: true,
      focus,
      cameraKey: this.arm ? key + '-' + this.arm : key,
    };
  }
}
