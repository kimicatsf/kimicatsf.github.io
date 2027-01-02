// A still life in the pit lane. Sample the parked car once. The steering
// and sprung head can be posed for the picture without writing to the
// showroom's physics, its engine, the garage turntable or a race tape.
import { METRICS, WHEELBASE } from '../core/formula.mjs';
import { COCKPIT, KITTEN, LID, NOSE } from '../core/options.mjs';
import { RATE } from '../core/step.mjs';
import { MAX_LEAN } from '../core/bobble.mjs';
import { orient } from '../core/alignment.mjs';
import { tanRack } from '../core/scalar.mjs';
import { clamp, wrap, TAU } from '../core/math.mjs';
import { emptyPose, interpolatePose } from './pose.mjs';
import { helmetView, detailView, sparkle } from './gallery.mjs';
import { beauty, compose, frameWidth, mounted } from './framing.mjs';
import { ratios, stops, trim } from './photograph.mjs';
import { expose } from './pupil.mjs';

const rad = TAU / 360;
const angle = (r) => wrap(r / rad + 180, 360) - 180;
const { rack, steeringRatio } = METRICS;
export const lockLimit = Math.round((rack * steeringRatio) / rad);
export const headLimit = Math.floor(MAX_LEAN / rad);
const body = ['car', 'nose', 'tail'];
const helmet = ['helmet', 'crown', 'side'];
const cabin = ['cockpit', 'wheel', 'kimi'];
const start = ['car', 'nose', 'tail', 'helmet', 'cockpit', 'kimi'];

export const portraits = {
  car: 'Car',
  nose: 'Front',
  tail: 'Rear',
  helmet: 'Helmet',
  crown: 'Crown',
  side: 'Profile',
  cockpit: 'Cockpit',
  wheel: 'Wheel',
  kimi: 'Kimi',
};

export class Portrait {
  constructor(exhibit, { imperial = false, reduced = false } = {}) {
    this.garage = true;
    this.imperial = imperial;
    const { session, look, turn, tilt, macro, orbit, lift, zoom } = exhibit;
    const live = session.race.player;
    this.car = interpolatePose(session.road, emptyPose(), live, live, 1);
    for (const [i, w] of this.car.wheels.entries()) {
      const { side, front } = live.wheels[i];
      Object.assign(w, { side, front, axis: { x: 0, y: 0, z: 0 } });
    }
    this.pack = [this.car];
    this.instant = session.race.ticks / RATE;
    this.defaultMode = start[look];
    this.modes = look === LID ? helmet : look >= COCKPIT ? cabin : body;
    this.initial = {
      turn,
      tilt,
      macro,
      orbit,
      lift,
      zoom,
      steer: this.car.steer,
      lean: reduced ? 0 : this.car.lucky.roll,
      nod: reduced ? 0 : this.car.lucky.pitch,
    };
    this.reset();
  }
  reset() {
    this.shape = 0;
    this.ev = 0;
    this.grid = false;
    this.exposure = 0;
    const { steer, lean, nod } = this.initial;
    this.column = clamp((steer * steeringRatio) / rad, -lockLimit, lockLimit);
    this.lean = lean / rad;
    this.nod = nod / rad;
    this.pan = false;
    this.change(this.defaultMode);
  }
  get aspect() {
    const [w, h] = ratios[this.shape];
    return w / h;
  }
  get fNumber() {
    return stops[this.aperture];
  }
  get orbit() {
    return this.mode === 'car' || this.modes === helmet;
  }
  get shotName() {
    return portraits[this.mode];
  }
  get layout() {
    if (this.modes === helmet) return ['yaw', 'tilt', 'zoom', 'roll'];
    if (this.mode === 'car') return ['yaw', 'lift', 'column', 'roll'];
    if (this.mode === 'kimi') return ['lean', 'nod', 'zoom', 'roll'];
    if (this.mode === 'cockpit') return ['column', 'lean', 'nod', 'roll'];
    return ['column', 'dx', 'dy', 'roll'];
  }
  change(mode) {
    this.mode = mode;
    const { turn, tilt, macro, orbit, lift, zoom } = this.initial;
    this.zoom = this.dx = this.dy = this.roll = 0;
    this.aperture = mode === 'cockpit' ? 8 : mode === 'kimi' || mode === 'wheel' ? 6 : mode === 'car' ? 3 : 5;
    if (mode === 'car') {
      this.yaw = angle(orbit);
      this.lift = lift;
      this.zoom = Math.log2(zoom);
    }
    if (this.modes === helmet) {
      this.yaw = mode === 'crown' ? -90 : mode === 'side' ? 0 : angle(turn);
      this.tilt = mode === 'crown' ? 78 : mode === 'side' ? 1 : tilt / rad;
      this.zoom = Math.log2(mode === 'crown' ? 1.194 : mode === 'side' ? 1.12 : macro);
    }
    this.lock = null;
    this.dirty = true;
  }
  get heightAboveRoad() {
    return this.lift + METRICS.sprungHeight;
  }
  // Both axes share one cone of movement. Give the control being
  // dragged priority, then slide the other back to the nearest half degree.
  adjust(k, value) {
    this[k] = value;
    if (k !== 'lean' && k !== 'nod') return;
    const other = k === 'lean' ? 'nod' : 'lean';
    const limit = Math.floor(2 * Math.sqrt(Math.max(0, (MAX_LEAN / rad) ** 2 - value ** 2))) / 2;
    this[other] = clamp(this[other], -limit, limit);
  }
  pose() {
    const c = this.car;
    c.steer = clamp((this.column * rad) / steeringRatio, -rack, rack);
    const tangent = tanRack(c.steer);
    for (const wheel of c.wheels) orient(wheel, tangent, WHEELBASE);
    const lean = this.lean * rad,
      nod = this.nod * rad;
    const scale = MAX_LEAN / Math.max(MAX_LEAN, Math.hypot(lean, nod));
    c.lucky.roll = lean * scale;
    c.lucky.pitch = nod * scale;
  }
  frame(lens, pack, time, dt) {
    const { camera, conditions, film } = lens.stage;
    const c = pack[0];
    const shot = { external: true, shutter: 0, hideGhost: true, cards: sparkle[conditions] ?? 0.78 };
    lens.start('portrait-' + this.mode, dt, time);
    if (this.mode === 'car') {
      shot.plane = beauty(lens, c, {
        angle: this.yaw * rad,
        high: this.lift,
        reach: 6.677,
        ratio: 0.841,
        height: 0.7,
      });
      if (conditions === 'dusk') shot.adjust = 1.14;
    } else if (this.modes === helmet) {
      helmetView(lens, c, shot, {
        turn: this.yaw * rad,
        tilt: this.tilt * rad,
        y: 0.5 - 0.035 * Math.sin(this.tilt * rad),
      });
      shot.plane -= 0.127;
    } else if (this.mode === 'wheel') {
      mounted(lens.pos, c, 0.219, 0, 0.445);
      mounted(lens.aim, c, 0.538, 0.007, 0.293);
      lens.u.copy(c.U);
      const field = frameWidth(camera.aspect, 0.528, lens.pos.distanceTo(lens.aim), 0.86, 0.318);
      shot.plane = compose(lens, field, 0.5, 0.5, 0, 0.025);
      shot.adjust = 1.135;
      shot.cockpit = true;
      shot.cards = 0;
    } else {
      const view =
        this.mode === 'cockpit'
          ? COCKPIT
          : this.mode === 'kimi'
            ? KITTEN
            : this.mode === 'nose'
              ? NOSE
              : NOSE + 1;
      detailView(lens, c, shot, view, view === KITTEN ? { height: 0.888, portion: 0.962, y: 0.435 } : {});
      if (view === KITTEN) shot.plane -= 0.026;
    }
    trim(camera, this);
    this.plane = clamp(this.lock ?? shot.plane, 0.068, 2400);
    if (film.plate) expose(camera, this.mm, this.plane, this.fNumber, film.plate.count);
    shot.plane = this.plane;
    shot.stop = film.plate ? 0 : this.fNumber;
    shot.adjust = (shot.adjust ?? 1) * 2 ** this.ev;
    return shot;
  }
  render(venue) {
    this.pose();
    return venue.render(0, 1, {
      pose: this.pack,
      instant: this.instant,
      director: this,
      imperial: this.imperial,
    });
  }
  drag(x, y, pan = this.pan) {
    if (pan || !this.orbit) {
      this.dx = clamp(this.dx + x, -0.5, 0.5);
      this.dy = clamp(this.dy + y, -0.5, 0.5);
    } else {
      this.yaw = angle(this.yaw * rad + x * 5.72);
      if (this.mode === 'car') this.lift = clamp(this.lift + y * 3.85, -0.111, 4.06);
      else this.tilt = clamp(this.tilt + (y * 1.82) / rad, -4.9, 80);
    }
    this.lock = null;
    this.dirty = true;
  }
}
