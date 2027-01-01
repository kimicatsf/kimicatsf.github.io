import { detailed } from '../core/options.mjs';
import { RATE } from '../core/step.mjs';
import { caution, YELLOW } from '../core/flags.mjs';
import { sat } from '../core/math.mjs';
import { timer } from './kit.mjs';
import {
  label,
  box,
  disc,
  poly,
  vignette,
  ink,
  paper,
  glass,
  foam,
  honey,
  stop,
  milk,
  sable,
} from './print.mjs';

// Kimi’s 400 × 120 grid artwork. Keep the five columns in sync with the
// physical gantry, even if a refresh skips a frame. No separate UI timer.
function lamps(ctx, lit) {
  ctx.save();
  ctx.translate(-137, -16.5);
  ctx.scale(0.275, 0.275);
  box(ctx, sable, 2, 48, 396, 21, 6);
  const unlit = '#65544e';
  for (let i = 0; i < 5; i++) {
    const x = 44 + i * 78;
    box(ctx, sable, x - 32, 4, 64, 112, 11);
    disc(ctx, unlit, x, 34, 20);
    disc(ctx, sable, x, 34, 17);
    disc(ctx, lit > i ? '#ff4036' : unlit, x, 84, 23);
    if (lit > i) {
      ctx.lineCap = 'round';
      ctx.lineWidth = 3.4;
      ctx.strokeStyle = milk;
      ctx.beginPath();
      ctx.moveTo(x - 12, 82);
      ctx.quadraticCurveTo(x - 11, 73, x - 2, 72);
      ctx.stroke();
    }
  }
  ctx.restore();
}
function keycap(ctx, text, x, w = 27) {
  box(ctx, milk, x, -13, w, 26, 4);
  box(ctx, '#bdae9d', x, -13 + 24, w, 2, 1);
  label(ctx, text, x + w / 2, 5, 15.8, ink, 'center', 800);
}
function launch(ctx, g, r, small) {
  const c = r.player,
    touch = g.hud.touch || g.device === 'wheel',
    pad = g.device === 'pad';
  const ready = c.throttle > 0.36;
  const waiting = r.ticks < 0;
  const keys = pad ? 'RT' : 'W',
    brake = pad ? 'LT' : 'S';
  const long = !small && !touch && !pad;
  if (r.rolling && waiting) {
    box(ctx, glass, -114, -21, 228, 42, 3);
    label(ctx, 'Take over in', -93, 6, 18, milk, 'left', 640);
    label(ctx, (-r.time).toFixed(1) + ' s', 94, 7, 21, honey, 'right', 760);
    return;
  }
  if (!waiting && (r.firstThrottle || ready)) {
    if (!g.p.reduced) ctx.globalAlpha *= sat((0.87 - r.time) / 0.43);
    const width = r.rolling ? 147 : 194;
    poly(ctx, foam, [-0.5 * width + 6, -22, 0.5 * width + 6, -22, 0.5 * width - 6, 22, -0.5 * width - 6, 22]);
    label(ctx, r.rolling ? 'DRIVE' : 'Lights out!', 0, 9, r.rolling ? 28 : 26, sable, 'center', 730);
    return;
  }
  // Do not move the lenses when the driver presses the throttle.
  const w = 288;
  box(ctx, glass, -144, -22, w, 44, 5);
  box(ctx, waiting ? milk : foam, -144, -22, 124, 44, [5, 0, 0, 5]);
  if (waiting) lamps(ctx, r.lights);
  else label(ctx, 'Lights out!', -82, 7, 20, sable, 'center', 700);
  if (ready) {
    label(ctx, 'Hold steady', 62, 6, 18.5, foam, 'center', 650);
  } else if (touch) {
    label(ctx, 'Hold throttle', 62, 6, 18, paper, 'center', 650);
  } else {
    const x = -9;
    label(ctx, 'Hold', x, 6, 16.5, paper, 'left', 650);
    keycap(ctx, keys, x + 45);
    label(ctx, 'to start', x + 81, 6, 16.5, paper, 'left', 650);
  }
  if (long && waiting) {
    box(ctx, glass, -w / 2 - 146, -22, 139, 44, 4);
    keycap(ctx, 'A', -w / 2 - 133);
    keycap(ctx, 'D', -w / 2 - 102);
    label(ctx, 'Steer', -w / 2 - 65, 6, 16, milk, 'left', 620);
    box(ctx, glass, w / 2 + 7, -22, 107, 44, 4);
    keycap(ctx, brake, w / 2 + 19);
    label(ctx, 'Brake', w / 2 + 55, 6, 16, milk, 'left', 620);
  }
}
function flag(ctx, r) {
  const progress = sat((r.cooldown - 0.08) / 0.32);
  ctx.globalAlpha *= sat((1.83 - r.cooldown) / 0.36);
  const message = r.pack.length === 1 ? timer(r.you.finish, r.mode === 'nine') : 'P' + r.you.rank;
  vignette(ctx, 0, 0, 212, 74, 0.52);
  box(ctx, milk, -124, -28, 248, 56, 2);
  for (let i = 0; i < 2; i++) {
    const x = i ? 82 : -124;
    for (let j = 0; j < 3; j++)
      for (let k = 0; k < 4; k++) if (!((k + j + i) % 2)) box(ctx, ink, x + j * 14, -28 + k * 14, 14, 14);
  }
  label(ctx, message, 0, 11, 34, ink, 'center', 800, 142);
  if (progress > 0 && r.pack.length > 1) {
    ctx.globalAlpha *= progress;
    box(ctx, glass, -76, 32, 152, 33, 3);
    label(ctx, timer(r.you.finish), 0, 56, 20, milk, 'center', 720);
  }
}
export function starting(r) {
  return r.time < 0 || (!r.firstThrottle && r.mode !== 'free') || (r.time < 0.88 && r.mode !== 'free');
}
export function banner(ctx, g, x, y, scale, narrow) {
  const r = g.session.race;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (r.finished) flag(ctx, r);
  else if (g.session.remaining) {
    const left = g.session.remaining / RATE;
    box(ctx, glass, -115, -23, 230, 46, 4);
    label(ctx, 'Take over in', -94, 5.5, 18, milk, 'left', 650);
    label(ctx, (Math.ceil(left * 10) / 10).toFixed(1) + ' s', 94, 6.5, 22, honey, 'right', 770);
    box(ctx, foam, -115, 20, 230 * (1 - left / 2), 3);
  } else if (r.ticks - g.session.rejoined < 0.8 * RATE) {
    ctx.globalAlpha *= sat((0.8 - (r.ticks - g.session.rejoined) / RATE) * 3);
    poly(ctx, foam, [-61, -22, 73, -22, 61, 22, -73, 22]);
    label(ctx, 'DRIVE', 0, 9, 26, ink, 'center', 815);
  } else if (starting(r)) launch(ctx, g, r, narrow);
  ctx.restore();
}
export function callout(g) {
  const s = g.session,
    r = s.race,
    y = r.you;
  if (!r.live || starting(r)) return null;
  if (r.recovering > 0) return ['Returning to road', milk];
  if (r.player.ghost) return ['Rejoining', foam];
  if (r.mode !== 'free' && y.wrong > RATE * 0.85) return ['Wrong way', honey];
  if (caution(r, y.station, 235, y) === YELLOW) return ['Car ahead', honey];
  if (!detailed(g.p)) return null;
  if (y.stalled > RATE * 3.95 && r.mode !== 'free') {
    if (r.player.engine.gear < 0) return ['Reverse', milk];
    if (g.hud.touch) return ['Stop and tap R to reverse', milk];
    return [g.device === 'pad' ? 'Y to reverse' : 'R to reverse', milk];
  }
  return null;
}
export function warning(ctx, g, x, y, scale) {
  const message = callout(g);
  if (!message) return;
  const [text, color] = message;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const size = Math.max(113, 11 * text.length + 24);
  box(ctx, glass, -size / 2, -17, size, 34, 3);
  box(ctx, color, -size / 2, -17, 4, 34);
  label(ctx, text, 0, 6, 16.7, color, 'center', 740);
  ctx.restore();
}
// Cue only a braking zone with a genuine drop in target speed. An expert
// carrying more speed than the guide through a straight gets no warning.
export class BrakingCue {
  constructor() {
    this.next = {};
    this.here = {};
    this.urge = 0;
  }
  tick(g, dt) {
    const s = g.session,
      c = s.race.player;
    if (
      !s.race.live ||
      s.remaining ||
      s.race.ticks - s.rejoined < 0.55 * RATE ||
      !g.p.guide ||
      s.braking ||
      c.u < 9 ||
      !detailed(g.p) ||
      s.race.recovering ||
      callout(g) ||
      s.race.you.wrong > 0
    ) {
      this.urge = 0;
      return;
    }
    const profile = s.race.sweep.water?.guide ?? g.drive.venue.profile;
    const at = c.frame.s;
    profile.at(at + Math.max(7, c.u * 0.52), this.here);
    profile.at(at + Math.max(15, c.u * 1.19), this.next);
    const over = c.u - this.here.speed;
    const need = this.here.speed - this.next.speed;
    const backOff = over > -0.8 && need > 2.2 && over + need > 3.1;
    if (backOff) this.urge = Math.min(1, this.urge + dt * 10);
    else this.urge = Math.max(0, this.urge - dt * 5);
  }
  draw(ctx, x, y, scale) {
    if (this.urge <= 0.01) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.globalAlpha = this.urge;
    box(ctx, glass, -54, -15, 108, 30, 2);
    poly(ctx, stop, [-42, -7, -35, -1, -28, -7, -28, -2, -35, 4, -42, -2]);
    label(ctx, 'BRAKE', 9, 6, 16, milk, 'center', 800);
    ctx.restore();
  }
}
