import {
  box,
  disc,
  rule,
  label,
  digits,
  stripes,
  poly,
  milk,
  glass,
  paper,
  honey,
  line,
  mint,
  foam,
  stop,
  dim,
  tau,
} from './print.mjs';

// A contact patch in the tire's own rolling frame. One common scale on
// both axes and all four corners keeps a lightly loaded wheel small.
// fx runs forward on the road. Canvas coordinates increase downwards.
export function forcePoint(w, out = {}) {
  const inTouch = w.load >= 3;
  out.x = inTouch ? w.fy : 0;
  out.y = inTouch ? -w.fx : 0;
  out.width = inTouch ? w.load * w.adhesionY : 0;
  out.height = inTouch ? w.load * w.adhesionX : 0;
  out.use = inTouch ? w.utilization : 0;
  out.abs = w.abs < 0.975;
  return out;
}
export function surfaceAt(w) {
  const a = w.ground;
  if (w.load < 3) return 'Air';
  if (a.kerb > 0.4) return 'Curb';
  if (a.shoulder > 0.5) return 'Verge';
  if (a.gravel >= 0.5) return 'Gravel';
  return 'Asphalt';
}
export function surfaceName(c) {
  const a = surfaceAt(c.wheels[0]);
  for (let j = 1; j < 4; j++) if (surfaceAt(c.wheels[j]) !== a) return 'Mixed';
  return a === 'Air' ? 'Airborne' : a;
}
const amber = '#ffbf56',
  ground = '#141314';
const color = (p) => (p.use >= 0.96 ? stop : p.use >= 0.84 ? amber : mint);
const force = 6300;
export class Patches {
  points = [{}, {}, {}, {}];
  read(c) {
    let full = force;
    for (let i = 0; i < 4; i++) {
      const p = forcePoint(c.wheels[i], this.points[i]);
      full = Math.max(full, p.width, p.height);
    }
    this.limit = full;
    return this;
  }
  draw(ctx, x, y, i) {
    const p = this.points[i];
    const k = 32 / this.limit;
    const col = color(p);
    ctx.save();
    ctx.translate(x, y);
    // Hairlines indicate equal increments of force. Rescale all four
    // gauges together for bumps and impacts above the ordinary range.
    const tick = k * 2000 * Math.max(1, Math.ceil(this.limit / 12800));
    for (let j = 0; j < 2; j++) {
      rule(ctx, '#fff6e551', -33, 0, 33, 0);
      for (let d = tick; d < 32; d += tick) {
        rule(ctx, line, -d, -2, -d, 2);
        rule(ctx, line, d, -2, d, 2);
      }
      ctx.rotate(Math.PI / 2);
    }
    ctx.rotate(-Math.PI);
    if (p.width > 0 && p.height > 0) {
      ctx.beginPath();
      ctx.ellipse(0, 0, p.width * k, p.height * k, 0, 0, tau);
      ctx.fillStyle = col + '2d';
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = p.use >= 0.96 ? 2.6 : 1.42;
      ctx.stroke();
      const dx = p.x * k,
        dy = p.y * k;
      rule(ctx, col, 0, 0, dx, dy, 2.7);
      disc(ctx, ground, dx, dy, 4.45);
      disc(ctx, paper, dx, dy, 3.18);
    } else {
      rule(ctx, honey, -4, -4, 4, 4, 2);
      rule(ctx, honey, -4, 4, 4, -4, 2);
    }
    ctx.restore();
  }
}

function coupe(ctx, c, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(0.89, 0.89);
  ctx.beginPath();
  ctx.moveTo(-12, 47);
  ctx.bezierCurveTo(-20, 43, -19, 29, -16, 14);
  ctx.lineTo(-16, -23);
  ctx.bezierCurveTo(-16, -46, -12, -47, 0, -47);
  ctx.bezierCurveTo(12, -47, 16, -46, 16, -23);
  ctx.lineTo(16, 14);
  ctx.bezierCurveTo(19, 29, 20, 43, 12, 47);
  ctx.closePath();
  ctx.fillStyle = '#e4d7bf3a';
  ctx.fill();
  ctx.lineWidth = 1.25;
  ctx.strokeStyle = '#fff6e591';
  ctx.stroke();
  poly(ctx, ground, [-14, -25, 0, -29, 14, -25, 10, -12, -10, -12]);
  poly(ctx, ground, [-10, 17, 10, 17, 14, 31, -14, 31]);
  box(ctx, foam, -19, 39, 38, 2);
  label(ctx, '77', 0, 7.4, 14.5, milk, 'center', 850);
  for (let i = 0; i < 4; i++) {
    const w = c.wheels[i];
    ctx.save();
    ctx.translate(w.side * 18, w.front ? -30 : 30);
    ctx.rotate(w.steer);
    box(ctx, ground, -4.7, -9, 9.4, 18, 2.2);
    box(ctx, w.load < 3 ? line : w.abs < 0.975 ? honey : paper, -3, -7.6, 6, 15.2, 1.25);
    ctx.restore();
  }
  if (c.brake > 0.02 || c.hand > 0.02) {
    box(ctx, stop, -14, 43, 9, 3);
    box(ctx, stop, 5, 43, 9, 3);
  }
  ctx.restore();
}

function acceleration(ctx, x, y, g, side) {
  const col = side ? foam : g < -0.025 ? stop : mint;
  ctx.save();
  ctx.translate(x + 7, y - 5.5);
  if (!side) ctx.rotate(-Math.PI / 2);
  rule(ctx, Math.abs(g) < 0.005 ? line : col, -7, 0, 7, 0, 2);
  if (Math.abs(g) >= 0.005) {
    ctx.scale(Math.sign(g), 1);
    poly(ctx, col, [9, 0, 2.2, -5, 2.2, 5]);
  }
  ctx.restore();
  digits(ctx, Math.abs(g).toFixed(2), x + 60, y, 17, paper, 720, 0.62, 42);
  label(ctx, 'g', x + 63, y - 1, 13.7, dim);
}

// The live drawing shares the footprint of the circuit plan. Replay
// adds measured loads, utilization, tire compound and rotor temperatures.
export const WIDTH = 200,
  HEIGHT = 196,
  DETAIL = 368;
export function instrumentFrame(view, touch) {
  const { w, h, wide, scale: u, size: q, left, bottom, top, padTop } = view;
  if (!touch) {
    const k = Math.min(u, (w - 28) / 440);
    return { x: left, y: bottom - HEIGHT * k, k, compact: false };
  }
  const y = top + (wide ? 175 : 89) * q;
  const space = Math.min(padTop - y - 9, bottom - y);
  const compact = space < HEIGHT * q || h < 495 || (w < 480 && h < 660);
  const k = Math.min(q, (w - left * 2) / 525, Math.max(0.32, space / (compact ? 144 : HEIGHT)));
  const across = (w >= 490 && w >= h * 0.84) || y + (compact ? 144 : HEIGHT) * k + 117 * u > padTop;
  const radarX = across ? left + WIDTH * k + 64 * u : left + 58 * u;
  const radarY = across ? y + 59 * u : y + (compact ? 144 : HEIGHT) * k + 61 * u;
  return { x: left, y, k, compact, radarX, radarY };
}

export function gauges(ctx, c, meter, detail = false, compact = false) {
  meter.read(c);
  box(ctx, glass, 0, 0, WIDTH, compact ? 144 : detail ? DETAIL : HEIGHT, 6);
  if (compact) {
    ctx.save();
    ctx.translate(0, -27);
  } else {
    stripes(ctx, 12, 9, 10, 6.5);
    label(ctx, detail ? 'TIRES' : 'GRIP', 40, 19, 13.3, milk, 'left', 800);
    label(ctx, surfaceName(c).toUpperCase(), 188, 19, 12.4, honey, 'right', 760, 91);
    rule(ctx, line, 12, 28, 188, 28);
  }
  for (let i = 0; i < 4; i++) meter.draw(ctx, i % 2 ? 157 : 43, i < 2 ? 64 : 135, i);
  coupe(ctx, c, 100, 100);
  if (compact) {
    ctx.restore();
    return;
  }
  rule(ctx, line, 12, 170, 188, 170);
  acceleration(ctx, 13, 189, c.rightG, true);
  acceleration(ctx, 116, 189, c.forwardG, false);
  if (!detail) return;
  rule(ctx, line, 12, 199, 188, 199);
  rows(ctx, c, meter);
}
function rows(ctx, c, meter) {
  for (let j = 0; j < 2; j++) {
    const y = 215 + j * 73;
    label(ctx, j ? 'REAR' : 'FRONT', 11, y, 11.6, foam, 'left', 800);
    label(ctx, 'Load', 96, y, 11.7, dim, 'right');
    label(ctx, 'Tread', 145, y, 11.7, dim, 'right');
    label(ctx, 'Disc', 187, y, 11.7, dim, 'right');
    for (let k = 0; k < 2; k++) {
      const i = 2 * j + k,
        w = c.wheels[i],
        p = meter.points[i],
        dy = y + 21 + k * 21;
      label(ctx, k ? 'R' : 'L', 11, dy, 13.8, p.abs ? honey : paper, 'left', 740);
      label(
        ctx,
        p.width ? (100 * p.use).toFixed(0) + '%' : 'Air',
        58,
        dy,
        13.8,
        p.width ? color(p) : honey,
        'right',
        760,
        35,
      );
      digits(ctx, (w.load / 1000).toFixed(2), 96, dy, 13.5, paper, 670, 0.59, 34);
      label(ctx, Math.round(w.temp.tread) + '°', 145, dy, 13.5, paper, 'right', 670, 42);
      label(ctx, Math.round(w.temp.disc) + '°', 187, dy, 13.5, paper, 'right', 670, 40);
    }
    rule(ctx, line, 12, y + 52, 188, y + 52);
  }
  label(ctx, 'Grip used    /    kN    /    °C', 100, 359, 12.2, dim, 'center', 610);
}
