import { Session } from '../session.mjs';
import { Spring } from './camera.mjs';
import { clamp } from '../core/math.mjs';
import { place } from '../core/rig.mjs';
import { Standstill } from '../core/bench.mjs';
import { rock } from '../core/bobble.mjs';
import { RATE, DT } from '../core/step.mjs';
import { beauty, compose, mounted, frameWidth, shiftFrame } from './framing.mjs';

import { pedestal } from './plinth.mjs';
import { METRICS } from '../core/formula.mjs';
import { COCKPIT, KITTEN, LID, LOOKS, steers } from '../core/options.mjs';
export { LOOKS };
const portraits = [
  null,
  // eye F,R,U and aim F,R,U, width, min height, stop, clip
  [4.227, -1.769, 0.206, 2.302, -0.313, -0.091, 1.862, 0.714, 6.2, 0.048],
  [-3.964, 1.864, 1.104, -1.692, 0.001, 0.293, 1.793, 1.04, 2.86, 0.051],
  null, // Helmet on its own turntable
  [0.134, 0.011, 0.535, 0.541, 0.014, 0.321, 0.708, 0.412, 0, 0.02],
  [0.258, 0.115, 0.52, 0.573, 0.249, 0.33, 0.163, 0.157, 9.1, 0.039],
];

const { sin, min } = Math;
const heroAngle = -0.893;
const sparkle = { sunrise: 0.753, day: 0.37, fog: 0.821, dusk: 0.427 };
const names = ['angle', 'rise', 'ratio', 'bias', 'slant', 'pan', 'pivot', 'high', 'zoom'];

export class Exhibit {
  constructor(road, scheme = 0) {
    this.session = new Session(road, { mode: 'free', scheme });
    this.scheme = scheme;
    this.look = 0;
    this.garage = false;
    this.springs = Object.fromEntries(names.map((x) => [x, new Spring()]));
    this.seconds = 0;
    this.cursorX = 0;
    this.cursorY = 0;
    this.reset();
    this.resetStand();
    const r = this.session.race;
    const c = place(r.player, road, 1780.6, 1.12, 0, 0.997);
    this.test = new Standstill(c);
    r.you.replace(c.frame.s);
    this.rack = 0;
    this.test.steer(0.143);
    // Let the spring settle on the banked surface before the first photograph.
    for (let step = 0; step < 2 * RATE; step++) rock(c.lucky, c, DT);
    this.sway = 0;
    this.balance = 0;
    this.tick(0);
  }
  get inside() {
    return this.look === COCKPIT || this.look === KITTEN;
  }
  resetStand() {
    this.turn = 0.365;
    this.tilt = 0.068;
    this.macro = 0.957;
  }
  reset() {
    if (this.look === LID) return this.resetStand();
    this.orbit = -1.31;
    this.lift = 0.953;
    this.zoom = 1;
  }
  panel(open, view = 0) {
    if (open && !this.garage) {
      this.reset();
      this.resetStand();
    }
    if (!open && this.garage) this.test.reset();
    this.garage = open;
    const next = open ? clamp(view, 0, LOOKS.length - 1) : 0;
    if (this.look !== next) {
      this.rack = 0;
      this.test.steer(steers(next) || next === KITTEN ? 0 : 0.143);
      this.look = next;
    }
    this.cursorX = this.cursorY = 0;
  }
  cursor(u, v) {
    this.cursorX = clamp(u - 0.5, -0.5, 0.5);
    this.cursorY = clamp(v - 0.5, -0.5, 0.5);
  }
  drag(dx, dy) {
    if (this.look === LID) {
      this.turn += dx * 5.72;
      this.tilt = clamp(this.tilt + dy * 1.82, -0.086, 1.149);
      return;
    }
    this.orbit += dx * 5.72;
    this.lift = clamp(this.lift + dy * 3.85, -0.111, 4.06);
  }
  dolly(steps) {
    const ratio = 2 ** (steps * 0.196);
    if (this.look === LID) this.macro = clamp(this.macro * ratio, 0.83, 1.81);
    else this.zoom = clamp(this.zoom * ratio, 0.79, 1.65);
  }
  pet(sign = 1) {
    const { lucky } = this.session.race.player;
    lucky.ws = sign * 6.46;
    lucky.wp = -4.65;
    this.sway = 2 * RATE;
    this.balance = 0;
  }
  tick(dt, reduced = false) {
    const { race } = this.session;
    if (steers(this.look) && this.rack !== race.player.steer) this.test.steer(this.rack, clamp(dt, 0, 0.093));
    if (!reduced) this.seconds += clamp(dt, 0, 0.093);
    race.ticks = Math.round((123 + this.seconds) * RATE);
    if (this.sway > 0) {
      const c = race.player;
      this.balance += clamp(dt, 0, 0.093) * RATE;
      while (this.sway > 0 && this.balance >= 1) {
        rock(c.lucky, c, DT);
        this.sway--;
        this.balance--;
      }
    }
  }
  frame(lens, cars, t, dt, options) {
    const c = cars[0];
    const { camera, conditions } = lens.stage;
    const { aspect } = camera;
    const mobile = options.stack ?? aspect < 1.06;
    const cut = lens.start('show-' + this.look, dt, t) || options.reduced;
    const shot = { shutter: 0, cards: sparkle[conditions] ?? 0.78, external: true };
    const follow = (key, val, w = 12, cyclic = false) =>
      this.springs[key].update(val, w, lens.dt, cut, cyclic);
    const phase = options.reduced ? 0 : this.seconds;
    const u = options.reduced ? 0 : follow('pan', this.cursorX, 5);
    const v = options.reduced ? 0 : follow('high', this.cursorY, 5);
    const fit = options.fit ?? {};
    if (this.look === LID) {
      const { forward, right, height } = pedestal;
      const tilt = follow('rise', this.tilt, 15);
      const distance = 1.525,
        radius = distance * Math.cos(tilt);
      const ahead = 1.55 + 0.059 * u;
      const up = height - METRICS.sprungHeight - 0.012;
      mounted(lens.aim, c, forward, right, up);
      mounted(
        lens.pos,
        c,
        forward + sin(ahead) * radius,
        right - Math.cos(ahead) * radius,
        up + distance * sin(tilt),
      );
      lens.u.copy(c.U);
      const zoom = follow('zoom', this.macro);
      const field = frameWidth(
        aspect,
        0.44 / zoom,
        distance,
        mobile ? 0.87 : (fit.portion ?? 0.554),
        0.374 / zoom / (mobile ? (fit.height ?? 0.367) : 0.663),
      );
      shot.helmetTurn = follow('angle', this.turn, 17, true) - 1.55;
      shot.plane = compose(
        lens,
        field,
        mobile ? 0.5 : (fit.across ?? 0.661),
        mobile ? (fit.pivot ?? 0.433) : 0.49,
        0,
        0.047,
      );
      shot.stop = 5.25;
      shot.adjust = 1.13;
      shot.cards *= 1.71;
      return shot;
    }
    if (this.look) {
      const [f, r, h, a, b, d, width, minHeight, n, clip] = portraits[this.look];
      const inside = this.inside;
      const orbit = inside ? 0.03 : 0.107;
      const motion = options.reduced ? 0 : orbit * (0.38 * sin(phase * 0.45) + u);
      mounted(lens.pos, c, f, r + motion, h + v * orbit * 0.36);
      mounted(lens.aim, c, a, b, d);
      lens.u.copy(c.U);
      const reach = lens.pos.distanceTo(lens.aim);
      const field = frameWidth(
        aspect,
        width,
        reach,
        mobile ? 0.866 : (fit.portion ?? 0.559),
        mobile ? (minHeight * 0.594) / (fit.height ?? 0.38) : minHeight / 0.651,
      );
      const x = follow('bias', mobile ? 0.5 : (fit.across ?? 0.656), 19);
      const y = follow('pivot', mobile ? (fit.pivot ?? 0.434) : 0.49, 19);
      shot.plane = inside
        ? shiftFrame(lens, min(140, field), x, y, clip)
        : compose(lens, min(96, field), x, y, 0, clip);
      shot.stop = n;
      shot.cockpit = inside;
      if (inside) shot.cards = 0;
      if (this.look === KITTEN) shot.adjust = 1.285;
      if (this.look === COCKPIT) shot.adjust = 1.087;
      return shot;
    }
    const gallery = this.garage;
    const swing = gallery ? 0 : 0.028 * sin(phase * 0.323) + 0.011 * sin(phase * 0.124) + u * 0.027;
    const angle = follow('angle', gallery ? this.orbit : heroAngle + swing, gallery ? 14 : 10, true);
    const vertical = follow(
      'rise',
      gallery ? Math.max(-0.111, this.lift) : 0.889 + 0.039 * sin(phase * 0.41) + v * 0.066,
      gallery ? 15 : 8,
    );
    const reach = 6.677 + (gallery ? 0 : 0.087 * sin(phase * 0.344));
    const factor = follow('zoom', gallery ? this.zoom : 1);
    const proportion = gallery ? (fit.portion ?? 0.557) : 0.558;
    const ratio = follow('ratio', mobile ? (gallery ? 0.832 : 0.879) : proportion, 9);
    const x = follow('bias', mobile ? 0.5 : gallery ? (fit.across ?? 0.668) : 0.657, 10);
    const y = follow(
      'pivot',
      mobile ? (gallery ? (fit.pivot ?? 0.432) : 0.469) : gallery ? 0.494 : 0.588,
      11,
    );
    const roll = follow('slant', gallery ? 0 : -0.024, 12);
    const height = mobile ? (gallery ? (fit.height ?? 0.365) : 0.316) : gallery ? 0.546 : 0.517;
    const zoomed = ratio * factor;
    shot.plane = beauty(lens, c, {
      angle,
      reach,
      high: vertical,
      x,
      y,
      ratio: zoomed,
      height: height * factor,
      roll,
    });
    shot.stop = gallery ? 2.15 : 1.659;
    if (conditions === 'dusk') shot.adjust = 1.14;
    return shot;
  }
}
