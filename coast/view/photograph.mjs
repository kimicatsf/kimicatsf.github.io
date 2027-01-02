import { clamp, wrap, TAU, smooth } from '../core/math.mjs';
import { PORTALS, RADIUS, SPRING, RISE } from '../core/bore.mjs';
import { Broadcast, onCar } from './broadcast.mjs';
import { spot } from './finish.mjs';
import { expose } from './pupil.mjs';
import { airborne, overPresidio, kiteControls } from './bluff.mjs';
import { Moment } from './moment.mjs';
import { compose, projected, frameWidth } from './framing.mjs';

const { sin, cos, tan, atan, sqrt, min, max, abs, round } = Math;
const DEG = TAU / 360;
export const stops = [1.4, 2, 2.8, 4, 5.6, 8, 11, 16, 0];
export const times = [0, 1000, 500, 250, 160, 125, 80, 60, 40];
export const ratios = [
  [16, 9],
  [3, 2],
  [1, 1],
  [4, 5],
  [9, 16],
];
export const shapes = ratios.map((size) => size.join('∶'));

// Keep the orbit in the cleared strip. As a car approaches the wall,
// shorten the boom and swing the tip upward to protect the view of the
// car. Leave the roll control independent of banking and body roll.
function crane(lens, c, pack, { yaw, height, reach }) {
  const { road, pos, aim, u } = lens;
  const a = yaw * DEG,
    l = cos(a),
    r = sin(a);
  let x = c.F.x * l + c.R.x * r,
    z = c.F.z * l + c.R.z * r;
  const length = sqrt(x * x + z * z);
  x /= length;
  z /= length;
  const point = {};
  const room = (d) => {
    road.contact(c.x + d * x, c.z + d * z, c.frame.s, point);
    return min(point.left + point.d, point.right - point.d) > 0.51;
  };
  let far = reach;
  if (!room(reach)) {
    let lo = 0,
      hi = reach;
    for (let j = 0; j < 12; j++) {
      const d = 0.5 * (lo + hi);
      if (room(d)) lo = d;
      else hi = d;
    }
    far = max(0.067, lo);
    room(far);
  }
  const high = max(height, 0.162);
  let h = point.h + high;
  // Maintain a little distance from a wall and the car, then raise
  // the lens over the roll structure of an adjacent driver when needed.
  h = max(h, c.y - 0.86 + 4.63 * smooth(4.98, 0.35, far));
  const px = c.x + x * far,
    pz = c.z + z * far;
  for (const other of pack) {
    if (other === c || other.ghost || other.hidden) continue;
    const dx = px - other.x,
      dz = pz - other.z;
    const along = abs(dx * other.F.x + dz * other.F.z);
    const across = abs(dx * other.R.x + dz * other.R.z);
    const overlap = smooth(3.9, 2.43, along) * smooth(2.42, 1.23, across);
    if (overlap > 0) h += max(0, other.y + 1.32 - h) * overlap;
  }
  if (point.s > PORTALS[0] - 3.1 && point.s < PORTALS[1] + 3.1) {
    const ceiling = point.y + SPRING + RISE * sqrt(max(0, 1 - (point.d / RADIUS) ** 2));
    h = min(h, ceiling - 0.53);
  }
  pos.set(px, h, pz);
  aim.set(c.x, c.y + 0.146, c.z);
  u.set(0, 1, 0);
  return { arm: far, high: h - point.h, range: pos.distanceTo(aim) };
}
function orbit(lens, pack, settings) {
  const c = pack[settings.focus];
  const { aspect } = lens.stage.camera;
  const { range, arm, high } = crane(lens, c, pack, settings);
  const angle = settings.yaw * DEG;
  let field = frameWidth(aspect, 3.02 + 1.59 * abs(sin(angle)), range, 0.681, 2.163);
  let px = 0.5,
    py = 0.549;
  // Fit the actual silhouette with safe space for type to be cropped
  // later. Zoom and off-centre framing are applied after the fit.
  for (let i = 0; i < 3; i++) {
    compose(lens, field, px, py);
    const p = projected(lens, c);
    const ratio = clamp(max(p.width / 0.694, p.height / 0.653), 0.4, 2.3);
    field = clamp((2 * atan(tan(field * 0.5 * DEG) * ratio)) / DEG, 5, 113);
    px = clamp(0.5 + (px - p.x) / ratio, 0.31, 0.69);
    py = clamp(0.548 + (py - p.y) / ratio, 0.36, 0.7);
  }
  const plane = compose(lens, field, px, py);
  settings.span = arm;
  settings.lift = high;
  const reach = ((abs(sin(angle)) * 1.01 + abs(cos(angle)) * 2.12) * arm) / range + 0.24;
  return { plane: max(0.8, plane - 0.646 * reach), external: true, track: true, focus: settings.focus };
}
// Zoom the actual projection. This preserves the placement of an
// offset subject, including the existing replay camera's composition.
export function trim(camera, settings) {
  const { aspect } = camera;
  const az = tan(camera.fov * 0.5 * DEG);
  const zoom = 2 ** settings.zoom;
  const va = clamp(az / zoom, 0.014, 1.89);
  camera.fov = (2 * atan(va)) / DEG;
  camera.rotateZ(settings.roll * DEG);
  camera.rotateY(atan(2 * settings.dx * va * aspect));
  camera.rotateX(atan(2 * settings.dy * va));
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  settings.mm = 27 / (va * max(1, aspect));
}

export class Photograph {
  constructor(
    session,
    {
      tick = session.tape.count,
      focus = 0,
      seat = 'chase',
      fromReplay = false,
      imperial = false,
      reduced = false,
    } = {},
  ) {
    this.moment = new Moment(session, tick);
    this.focus = focus;
    this.imperial = imperial;
    this.reduced = reduced;
    this.director = new Broadcast(session.race);
    this.director.lock = this.director.setup(this.car, this.moment.time);
    this.primary = seat;
    this.defaultMode = fromReplay ? 'view' : 'orbit';
    this.modes = ['orbit', 'view'];
    if (!fromReplay || seat !== 'cinema') this.modes.push('cinema');
    if (overPresidio(this.car.frame.s)) this.modes.push('kite');
    this.reset();
  }
  reset() {
    this.shape = 0;
    this.aperture = 3;
    this.shutter = 4;
    this.ev = 0;
    this.grid = false;
    this.pan = false;
    this.change(this.defaultMode);
  }
  get aspect() {
    const [w, h] = ratios[this.shape];
    return w / h;
  }
  get exposure() {
    return times[this.shutter];
  }
  get fNumber() {
    return stops[this.aperture];
  }
  get orbit() {
    return this.mode === 'orbit' || this.mode === 'kite';
  }
  get car() {
    return this.moment.centre[this.focus];
  }
  get shotName() {
    if (this.mode === 'kite') return 'Fetch · Presidio';
    if (this.mode === 'view' && this.primary !== 'cinema') return null;
    return this.director.lock.shot.name;
  }
  change(mode) {
    this.mode = mode;
    const pack = this.moment.centre;
    const c = this.car;
    const o = spot(this.moment.road, [c, ...pack.filter((x) => x !== c)]);
    this.bearing = -4;
    this.climb = -9;
    this.boom = 39;
    this.yaw = round(o.angle / DEG);
    this.height = max(0.2, round((0.55 + o.high) * 100) * 0.01);
    this.reach = round(o.reach * 10) * 0.1;
    this.zoom = this.dx = this.dy = this.roll = 0;
    this.lock = null;
    this.dirty = true;
  }
  frame(lens, pack, time, dt, options = {}) {
    let shot;
    if (this.orbit) {
      lens.start('photo', dt, time);
      shot =
        this.mode === 'kite' ? airborne(lens, this.post, this.moment.time, this) : orbit(lens, pack, this);
    } else {
      const seat = this.mode === 'cinema' ? 'cinema' : this.primary;
      if (seat === 'cinema' || onCar[seat]) {
        // Keep the same coverage interval throughout the exposure.
        shot = this.director.frame(lens, pack, time, dt, options, this.focus, seat);
      } else {
        shot = { ...lens.drive(pack[this.focus], seat, time, dt, options), focus: this.focus };
        if (shot.cockpit) shot.plane = 14;
        else if (shot.forwardMount) shot.plane = 7;
        else shot.plane = max(0.85, lens.pos.distanceTo(pack[this.focus]) - 1.19);
      }
    }
    trim(lens.stage.camera, this);
    this.plane = clamp(this.lock ?? shot.plane ?? 11, 0.26, 2400);
    const plate = lens.stage.film.plate;
    if (plate) expose(lens.stage.camera, this.mm, this.plane, this.fNumber, plate.count);
    return {
      ...shot,
      plane: this.plane,
      stop: plate ? 0 : this.fNumber,
      shutter: 0,
      adjust: 2 ** this.ev,
      hideGhost: true,
      external: true,
    };
  }
  render(venue, offset = 0) {
    const { moment: m, imperial, reduced } = this;
    if (this.mode === 'kite') this.post = venue.fetch.post;
    return venue.render(0, 1, {
      pose: m.sample(offset),
      instant: m.seconds,
      director: this,
      imperial,
      reduced,
    });
  }
  drag(x, y, pan = this.pan) {
    if (pan) {
      this.dx = clamp(this.dx + x, -0.5, 0.5);
      this.dy = clamp(this.dy + y, -0.5, 0.5);
    } else if (this.mode === 'kite') {
      const { bearing: b, climb: c } = kiteControls;
      this.bearing = clamp(this.bearing - 128 * x, b[1], b[2]);
      this.climb = clamp(this.climb + 98 * y, c[1], c[2]);
    } else {
      if (!this.orbit) this.change('orbit');
      this.yaw = wrap(this.yaw - 253 * x + 180, 360) - 180;
      this.height = clamp(this.height + 9.3 * y, 0.18, 11);
    }
    this.lock = null;
    this.dirty = true;
  }
}
