import { FIELD } from '../core/field.mjs';
import { EVENTS } from '../core/race.mjs';
import { clamp, sat } from '../core/math.mjs';
import { timer, gap, two } from './kit.mjs';
import { rivalName } from './events.mjs';
import {
  label,
  box,
  rule,
  poly,
  stripes,
  digits,
  ink,
  glass,
  paper,
  foam,
  mint,
  ear,
  dim,
  milk,
  honey,
  line,
} from './print.mjs';

const colors = FIELD.map((car) => '#' + car.colors[0]);
export function interval(m, imperial, signed = false) {
  const n = Math.abs(m);
  const sign = signed ? (m < -0.001 ? '−' : '+') : '';
  if (imperial) return sign + (n > 1207 ? (n / 1609.344).toFixed(1) + ' mi' : Math.round(n / 0.3048) + ' ft');
  return sign + (n > 999 ? (n * 0.001).toFixed(1) + ' km' : Math.round(n) + ' m');
}
export function deltaTime(s) {
  const { race: r, target } = s;
  const y = r.you;
  if (!target || y.penalty) return null;
  return (y.finish || Math.max(0, r.time)) - target.timeAt(y.distance);
}
export function classify(r, cut = 3) {
  const k = clamp(r.you.rank - 1 - Math.floor(cut / 2), 0, Math.max(0, r.players.length - cut));
  return r.order.slice(k, k + cut);
}
const sash = (ctx, color, x, y, w, h) => {
  const end = x + w,
    d = h * 0.29;
  poly(ctx, color, [x, y, end, y, end - d, y + h, x, y + h]);
};
function standing(ctx, r, p, wide) {
  const y = r.you;
  sash(ctx, glass, 0, 0, 214, 51);
  sash(ctx, milk, 0, 0, 100, 51);
  label(ctx, 'P', 10, 35, 18.3, ink, 'left', 780);
  label(ctx, y.rank, 37, 39, 37, ink, 'center', 800);
  label(ctx, '/ ' + r.players.length, 67.5, 35, 17.3, ink, 'center', 690);
  label(ctx, 'LAP', 109, 31, 15, foam, 'left', 780);
  label(ctx, y.lap, 153, 34, 23, paper, 'center', 760);
  label(ctx, '/ ' + r.laps, 179, 32, 16.5, dim, 'center', 650);
  if (!wide) return;
  const next = classify(r);
  const grid = r.ticks < 0;
  for (let i = 0; i < next.length; i++) {
    const q = next[i];
    const person = FIELD[q.entry];
    const me = q === y;
    const top = 54 + i * 29,
      fill = me ? foam : '#1d1918cc',
      primary = me ? ink : paper;
    box(ctx, fill, 0, top, 189, 28);
    box(ctx, me ? milk : colors[q.entry], 0, top, 4, 28);
    label(ctx, q.rank, 18, top + 19.7, 15, primary, 'center', 780);
    label(ctx, person.name, 33, top + 19.7, 15.4, primary, 'left', me ? 780 : 620);
    const diff = me
      ? 'YOU'
      : grid
        ? '#' + person.no
        : q.finish
          ? 'FIN'
          : interval(y.distance - q.distance, p.imperial, true);
    label(ctx, diff, 179, top + 19.6, me ? 12.8 : 14.1, me ? ink : dim, 'right', me ? 760 : 590, 69);
  }
}
function running(ctx, g, wide) {
  const { session: s } = g;
  const { race: r } = s,
    { you: y, leg } = r;
  const name = leg ? 'RUN ' + two(leg.id + 1) + ' / 09' : r.mode === 'trial' ? 'TIME TRIAL' : 'LAP ' + y.lap;
  sash(ctx, glass, 0, 0, wide ? 216 : 172, 44);
  stripes(ctx, 12, 13, 18, 9);
  label(ctx, name, 57, 29, 18.2, milk, 'left', 780, wide ? 135 : 98);
  if (!wide) return;
  let copy, tag;
  if (leg) {
    copy = leg.name;
    tag = leg.place;
  } else if (s.target) {
    copy = rivalName(s.options.versus ?? s.options.rival);
    tag = 'Ghost   ' + timer(s.target.duration);
  } else {
    const lap = y.best !== Infinity ? y.best : g.hud.best;
    copy = EVENTS[r.mode].name;
    tag = lap ? 'Best   ' + timer(lap) : r.mode === 'free' ? 'Open practice' : 'Solo run';
  }
  if (leg || r.mode === 'free' || s.target) {
    box(ctx, glass, 0, 47, 189, 55, 2);
    label(ctx, copy, 13, 69, 17.4, paper, 'left', 690, 165);
    label(ctx, tag, 13, 92, 14.6, foam, 'left', 630, 165);
  } else {
    box(ctx, glass, 0, 47, 189, 35, 2);
    label(ctx, tag, 13, 70, 16, foam, 'left', 640, 163);
  }
}
function mark(ctx, g, x, top) {
  const { session: s } = g;
  const { race: r } = s;
  if (s.rewinds) {
    box(ctx, honey, x, top, 132, 23, 2);
    label(ctx, 'PRACTICE', x + 66, top + 16.3, 13, ink, 'center', 770);
    return;
  }
  if (!s.usedCoach && !r.you.penalty) return;
  const invalid = r.you.penalty && (s.target || r.mode === 'trial' || r.leg);
  if (!invalid && !s.usedCoach) return;
  box(ctx, invalid ? ear : honey, x, top, 132, 23, 2);
  label(ctx, invalid ? 'TIME INVALID' : 'BRAKE COACH', x + 66, top + 16.3, 13, ink, 'center', 770);
}
export function board(ctx, g, x, y, scale, wide = true) {
  const { race: r } = g.session;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (r.players.length > 1) standing(ctx, r, g.p, wide);
  else running(ctx, g, wide);
  const height = wide
    ? r.players.length > 1
      ? 143
      : r.leg || r.mode === 'free' || g.session.target
        ? 106
        : 86
    : r.players.length > 1
      ? 55
      : 48;
  mark(ctx, g, 0, height);
  ctx.restore();
}
function segments(ctx, r, x, y, w) {
  const you = r.you;
  const n = r.loops.length,
    hole = 4,
    piece = (w - hole * (n - 1)) / n;
  for (let i = 0; i < n; i++) {
    const xi = x + i * (piece + hole);
    box(ctx, line, xi, y, piece, 3);
    const base = (r.loops[i - 1]?.at || 0) + (you.lap - 1) * r.road.length;
    const dist = r.loops[i].at - (r.loops[i - 1]?.at || 0);
    const v = sat((you.distance - base) / dist);
    if (v > 0) box(ctx, r.loops[i].code === 'DIRT' ? honey : foam, xi, y, piece * v, 3);
  }
}
function ahead(ctx, s) {
  const value = deltaTime(s);
  if (value == null) return;
  const good = value < -0.005,
    bad = value > 0.005;
  const dir = good ? mint : bad ? ear : milk;
  const text = Math.abs(value) >= 100 ? '99.9+' : gap(Math.abs(value) < 0.005 ? 0 : value, 2);
  box(ctx, glass, -181, 57, 181, 34, 2);
  const middle = -134;
  box(ctx, line, -168, 73, 68, 3);
  box(ctx, dir, middle, 71, -33 * clamp(value, -1, 1), 7);
  rule(ctx, milk, middle, 67, middle, 82, 1.5);
  digits(ctx, text, -11, 81.5, 20.8, dir, 720, 0.623, 84);
}
function recent(ctx, r) {
  const y = r.you;
  const last = y.splits.at(-1);
  if (!last || r.time - last.at > 3.4 || r.finished) return false;
  const lap = last.sector === r.loops.length - 1;
  const prefix = lap ? 'LAP ' + last.lap : r.loops[last.sector].code;
  const t = lap ? last.lapTime : last.time;
  const prev = y.splits.at(-1 - r.loops.length);
  const faster = prev && (lap ? prev.lapTime : prev.time) > t;
  box(ctx, glass, -181, 57, 181, 34, 2);
  label(ctx, prefix, -169, 80, 14, paper, 'left', 750, 59);
  digits(ctx, timer(t, true), -11, 81, 19.6, faster ? mint : prev ? ear : foam, 720, 0.61, 102);
  return true;
}
export function stopwatch(ctx, g, right, top, scale, wide = true) {
  const { session: s } = g;
  const r = s.race;
  const time = r.you.finish || Math.max(0, r.time - r.you.lastLap);
  ctx.save();
  ctx.translate(right, top);
  ctx.scale(scale, scale);
  box(ctx, glass, -181, 0, 181, 51, 3);
  const stamp = timer(time);
  if (stamp.length === 8) {
    ctx.save();
    ctx.translate(-156, 23);
    ctx.lineCap = 'round';
    ctx.strokeStyle = foam;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 1.45, 8.55, 0, 2 * Math.PI);
    ctx.stroke();
    rule(ctx, foam, -2.5, -9.6, 2.5, -9.6, 1.8);
    rule(ctx, foam, 7, -5, 9, -7, 1.8);
    rule(ctx, foam, 0, 1.45, 3.3, -2.3, 1.8);
    ctx.restore();
  }
  digits(ctx, stamp, -13, 33, 27.5, paper, 705, 0.623, 155);
  segments(ctx, r, -166, 41, 151);
  if (s.target) ahead(ctx, s);
  else if (wide) recent(ctx, r);
  ctx.restore();
}
