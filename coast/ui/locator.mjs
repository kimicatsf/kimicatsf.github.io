import { sights } from '../core/sights.mjs';
import { FIELD } from '../core/field.mjs';
import { LESSONS } from '../core/lessons.mjs';
import { SCALE } from '../core/route.mjs';
import { wrap, clamp, smooth } from '../core/math.mjs';
import {
  plate,
  vignette,
  disc,
  arc,
  poly,
  box,
  rule,
  label,
  milk,
  dark,
  ink,
  glass,
  foam,
  ear,
  honey,
  line,
  tau,
} from './print.mjs';
import { interval } from './scoring.mjs';

export function outskirts(road, s) {
  let current = LESSONS[0],
    best = Infinity;
  for (const lesson of LESSONS) {
    const gap = wrap(s - lesson.from, road.length);
    if (gap < best) {
      current = lesson;
      best = gap;
    }
  }
  return current.id === 8 && s >= 658 ? LESSONS[0] : current;
}
const spot = (ctx, c) => ctx.translate(c.x / SCALE + 13, c.z / SCALE + 34);
function pin(ctx, car, other = false) {
  ctx.save();
  spot(ctx, car);
  disc(ctx, dark, 0, 0, other ? 10.25 : 8.8);
  if (other) {
    ctx.rotate(Math.PI * 0.25);
    box(ctx, ear, -6.2, -6.2, 12.4, 12.4);
  } else disc(ctx, '#' + FIELD[car.entry].colors[0], 0, 0, 6);
  ctx.restore();
}
function roadPrint(ctx, map, r) {
  const main = new Path2D(map.asphalt),
    connector = new Path2D(map.dirt);
  const stroke = (line, color, width) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(line);
  };
  ctx.translate(23, 2);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const path of [main, connector]) {
    stroke(path, '#100e0da0', 14.4);
    stroke(path, '#1e1917d9', 10.4);
  }
  const { leg } = r;
  ctx.globalAlpha = leg ? 0.49 : 1;
  stroke(main, milk, 5.7);
  ctx.setLineDash([7, 7.6]);
  stroke(connector, honey, 5.95);
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  if (leg) {
    const path = new Path2D(map.trace(leg.from, leg.from + leg.length));
    stroke(path, foam, 9);
  }
  for (const q of r.loops) {
    const [x, y] = map.point(q.s);
    const finish = q === r.loops.at(-1);
    ctx.save();
    ctx.translate(x, y);
    if (finish) {
      box(ctx, ink, -7, -9, 14, 18);
      for (let i = 0; i < 2; i++)
        for (let j = 0; j < 3; j++) if ((i + j) % 2 === 0) box(ctx, milk, i * 6 - 6, j * 5.3 - 8, 6, 5.4);
    } else {
      disc(ctx, dark, 0, 0, 6);
      disc(ctx, foam, 0, 0, 3.9);
    }
    ctx.restore();
  }
}
export class Locator {
  constructor(map, r, scale) {
    if (r.mode === 'free') this.stops = sights.map(({ s }) => map.point(s));
    this.tile = plate(395, 221, Math.max(1.05, Math.min(3, scale)), (ctx) => roadPrint(ctx, map, r));
  }
  render(ctx, s, x, y, scale, imperial, info, target = -1) {
    const r = s.race;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    vignette(ctx, 101, 59, 195, 118, 0.48);
    ctx.save();
    ctx.scale(0.55, 0.55);
    ctx.drawImage(this.tile, 0, 0, 395, 221);
    ctx.translate(23, 2);
    for (let i = r.pack.length - 1; i > 0; i--) pin(ctx, r.pack[i]);
    const ghost = s.ghost;
    if (ghost) pin(ctx, ghost, true);
    if (target >= 0 && this.stops) {
      const [u, v] = this.stops[target];
      const dy = v > 87 ? -41 : 41;
      rule(ctx, dark, u, v, u, v + dy, 8);
      rule(ctx, honey, u, v, u, v + dy, 4.1);
      disc(ctx, ink, u, v + dy, 21.6);
      disc(ctx, honey, u, v + dy, 17.9);
      label(ctx, String(target + 1), u, v + dy + 9, 26.1, dark, 'center', 850);
    }
    const car = r.player;
    ctx.save();
    spot(ctx, car);
    ctx.rotate(Math.atan2(car.F.z, car.F.x));
    disc(ctx, ink, 0, 0, 15.7);
    poly(ctx, foam, [20.4, 0, -11.7, 11.1, -7.2, 0, -11.7, -11.1]);
    poly(ctx, milk, [16.9, 0, -7.2, 0, -10.7, -9.7]);
    ctx.restore();
    ctx.restore();
    if (info) {
      const road = r.road;
      const here = car.frame.s;
      const where = outskirts(road, here);
      const gravel = here >= road.gravel;
      const to = gravel ? road.length - here : road.gravel - here;
      const near = to < 123;
      const copy = near ? (gravel ? 'Asphalt' : 'Gravel') + '   ' + interval(to, imperial) : where.place;
      const hue = near ? !gravel : gravel;
      box(ctx, glass, 31, 128, 160, 26, 2);
      box(ctx, hue ? honey : foam, 31, 128, 4, 26);
      label(ctx, copy, 113, 146, 14.3, hue ? honey : milk, 'center', 670, 143);
    }
    ctx.restore();
  }
}
// Local coordinates resolve even if both cars are crossing a bend or a
// driver has spun. A gap in timing distance alone gives the wrong side.
export function alongside(c, other, out = {}) {
  const dx = other.x - c.x,
    dz = other.z - c.z,
    dy = other.y - c.y;
  const u = c.F.x * dx + c.F.z * dz + c.F.y * dy;
  const v = c.R.x * dx + c.R.z * dz + c.R.y * dy;
  const f = other.F;
  out.a = Math.atan2(c.R.x * f.x + c.R.y * f.y + c.R.z * f.z, c.F.x * f.x + c.F.y * f.y + c.F.z * f.z);
  out.x = v;
  out.y = -u;
  out.range = Math.hypot(v, u);
  out.fade = other.ghost || c.ghost ? 0 : smooth(10.6, 6.6, out.range) * smooth(5.1, 2.89, u);
  return out;
}
function radarCar(ctx, color, x, y, a) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  box(ctx, ink, -5.3, -11, 10.6, 22, 3.6);
  box(ctx, color, -4.35, -10.1, 8.7, 20.2, 2.9);
  box(ctx, '#120e0d9c', -3.55, -6.8, 7.1, 3.1, 1);
  box(ctx, '#120e0d8a', -3.6, 5, 7.2, 2.1, 1);
  ctx.restore();
}
export class Radar {
  points = FIELD.map(() => ({}));
  find(r) {
    let alpha = 0;
    const c = r.player;
    if (r.time < 1.3 || r.finished || r.recovering) return 0;
    for (let i = 1; i < r.pack.length; i++) {
      const p = alongside(c, r.pack[i], this.points[i]);
      if (p.fade > alpha) alpha = p.fade;
    }
    return alpha;
  }
  paint(ctx, r, x, y, scale) {
    const alpha = this.find(r);
    if (alpha < 0.01) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;
    disc(ctx, '#120f10a0', 0, 0, 53);
    arc(ctx, line, 53, 0, tau, 1.12);
    rule(ctx, line, -42, 0, 42, 0);
    rule(ctx, line, 0, -42, 0, 42);
    for (let i = 1; i < r.pack.length; i++) {
      const q = this.points[i];
      if (q.range > 10.4 || r.pack[i].ghost) continue;
      ctx.globalAlpha = clamp(alpha * smooth(10.4, 8.6, q.range), 0, 1);
      radarCar(ctx, '#' + FIELD[r.pack[i].entry].colors[0], q.x * 4.73, q.y * 4.73, q.a);
    }
    ctx.globalAlpha = alpha;
    radarCar(ctx, milk, 0, 0, 0);
    poly(ctx, foam, [0, -20, 5, -13, -5, -13]);
    ctx.restore();
  }
}
