import { sights } from '../core/sights.mjs';
import { FIELD } from '../core/field.mjs';
import { LESSONS } from '../core/lessons.mjs';
import { SCALE } from '../core/route.mjs';
import { wrap } from '../core/math.mjs';
import { Lookout } from '../core/nearby.mjs';
export { alongside } from '../core/nearby.mjs';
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
  stop,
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

// Miniature plan of the open wheels, wings, tub and airbox. Dimensions
// here are in local dial units at five per metre. Rotate about the mass
// centre, not the middle of the wheelbase.
const body = [
  -4.34, -13.3, -1.65, -13.7, 1.65, -13.7, 4.34, -13.3, 4.34, -11.43, 1.18, -11.43, 1.75, -5.5, 3.23, -2.71,
  2.8, 2.73, 1.27, 6.62, 1.27, 8.05, 3.2, 8.05, 3.2, 10.26, -3.2, 10.26, -3.2, 8.05, -1.27, 8.05, -1.27, 6.62,
  -2.8, 2.73, -3.23, -2.71, -1.75, -5.5, -1.18, -11.43, -4.34, -11.43,
];
const path = [0, -21, 4.55, -15.65, -4.55, -15.65];
function radarCar(ctx, color, x, y, a) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  rule(ctx, color, -4, -8.2, 4, -8.2, 0.98);
  rule(ctx, color, -4, 6.3, 4, 6.3, 0.98);
  for (let i = -1; i <= 1; i += 2) {
    box(ctx, color, 3.85 * i - 0.82, -10.25, 1.64, 4.1, 0.49);
    box(ctx, color, 3.58 * i - 1.01, 4.09, 2.02, 4.24, 0.58);
  }
  poly(ctx, color, body);
  disc(ctx, ink, 0, -1.42, 1.71);
  ctx.restore();
}

function wedge(ctx, x, alpha) {
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.moveTo(x - 6.2, -9);
  ctx.lineTo(x, 0);
  ctx.lineTo(x - 6.2, 9);
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#1c1513c6';
  ctx.stroke();
  ctx.lineWidth = 3.68;
  ctx.strokeStyle = ctx.fillStyle;
  ctx.stroke();
}
function lamps(ctx, side, x, y, k) {
  if (side.single < 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, Math.abs(k));
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.fillStyle = side.double > 0.52 ? stop : honey;
  wedge(ctx, 0, side.single);
  if (side.double > 0.01) wedge(ctx, -9, side.double);
  ctx.restore();
}
export class Radar extends Lookout {
  find(r, rear = false) {
    // Holding Look back moves the camera ahead of the car facing
    // the driver. Align the inset and side cues to that view.
    this.rear = rear;
    if (r.time < 0 || r.finished || r.recovering) return 0;
    return this.scan(r.pack);
  }
  edges(ctx, x0, x1, y, k, left = true, right = true) {
    if (left) lamps(ctx, this.rear ? this.right : this.left, x0, y, -k);
    if (right) lamps(ctx, this.rear ? this.left : this.right, x1, y, k);
  }
  paint(ctx, r, x, y, scale, alpha = this.find(r)) {
    if (alpha < 0.01) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    if (this.rear) ctx.rotate(Math.PI);
    ctx.globalAlpha = alpha;
    disc(ctx, '#191414d9', 0, 0, 53);
    arc(ctx, line, 52.4, 0, tau, 1.2);
    rule(ctx, line, -31, 0, 31, 0);
    rule(ctx, line, 0, -45, 0, 45);
    for (let i = 1; i < r.pack.length; i++) {
      const q = this.points[i];
      if (q.fade < 0.01) continue;
      // Keep fast closing traffic at the outer ring until in scale.
      const k = Math.min(5, 39.1 / Math.max(0.01, q.range));
      ctx.globalAlpha = q.fade;
      radarCar(ctx, '#' + FIELD[r.pack[i].entry].colors[0], q.x * k, q.y * k, q.a);
    }
    ctx.globalAlpha = alpha;
    radarCar(ctx, milk, 0, 0, 0);
    poly(ctx, foam, path);
    ctx.restore();
  }
}
