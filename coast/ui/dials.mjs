import { shiftPoint, MAX_RPM } from '../core/power.mjs';
import { rate, unit } from './kit.mjs';
import {
  box,
  arc,
  disc,
  label,
  face,
  poly,
  plate,
  vignette,
  milk,
  foam,
  honey,
  ink,
  ear,
  dim,
  paper,
  line,
  glass,
  stop,
  mint,
  tau,
} from './print.mjs';
const start = tau * 0.389,
  turn = tau * 0.722;
const needle = (rpm) => start + (turn * Math.min(rpm, 8000)) / 8000;
const orange = '#ef522d',
  scarlet = '#bb3723';
// An unlit silk screen and a moving needle. Keep the numbers upright,
// and avoid passing a needle through speed, gear or shift lamps.
function screen(ctx) {
  ctx.translate(128, 128);
  vignette(ctx, 0, 2, 128, 128, 0.53);
  disc(ctx, '#1210114d', 0, 0, 109);
  arc(ctx, '#f7e8d885', 109, 0, tau, 0.8);
  const dial = ctx.createLinearGradient(0, -102, 0, 98);
  dial.addColorStop(0, 'rgba(41,36,34,.89)');
  dial.addColorStop(0.51, 'rgba(25,22,21,.76)');
  dial.addColorStop(1, 'rgba(24,21,19,.93)');
  disc(ctx, dial, 0, 0, 106);
  arc(ctx, '#fff5e3a9', 104, 0, tau, 1.2);
  arc(ctx, '#383330', 101, 0, tau, 1.7);
  arc(ctx, '#131111d0', 96, 0, tau, 6.2);
  arc(ctx, '#fcefd948', 91, start, start + turn, 0.94);
  arc(ctx, '#e24d30', 92.3, needle(7150), needle(8000), 6.2);
  arc(ctx, '#b0a89d', 94.9, needle(0), needle(7150), 0.9);
  for (let j = 0; j < 5; j++) {
    const mid = tau * 0.75;
    arc(ctx, '#fff5e333', 101.8, mid - 0.236 + j * 0.097, mid - 0.152 + j * 0.097, 4);
  }
  for (let i = 0; i <= 40; i++) {
    const a = needle(i * 200),
      main = !(i % 5);
    const col = i >= 36 ? (main ? stop : paper) : main ? milk : '#faf1d9c7';
    ctx.save();
    ctx.rotate(a);
    const r = main ? 80 : 85;
    box(ctx, col, r, main ? -1.5 : -0.65, 92 - r, main ? 3 : 1.3);
    ctx.restore();
    if (main) label(ctx, i / 5, 69 * Math.cos(a), 69 * Math.sin(a) + 5, 15.7, col, 'center', 700);
  }
  label(ctx, '×1000', 0, 61, 11.7, '#ded3c0', 'center', 610);
  for (const j of [-1, 1]) {
    ctx.save();
    ctx.scale(j, 1);
    ctx.translate(0, 1);
    arc(ctx, '#342b27', 83.5, 0.802, 1.53, 14.5);
    for (let k = 0; k < 9; k++) {
      const a = 1.516 - k * 0.078;
      arc(ctx, '#61564f', 83.5, a - 0.063, a, 10);
    }
    ctx.restore();
  }
  label(ctx, 'B', -32.5, 61, 11.5, stop, 'center', 740);
  label(ctx, 'T', 32.5, 61, 11.5, mint, 'center', 740);
}
function pedal(ctx, car) {
  for (let i = 0; i < 2; i++) {
    const value = i ? car.throttle : car.brake;
    if (value < 0.001) continue;
    ctx.save();
    if (!i) ctx.scale(-1, 1);
    ctx.translate(0, 1);
    for (let k = 0; k < 9 && k < value * 9; k++) {
      const a = 1.516 - k * 0.078;
      arc(ctx, i ? mint : stop, 83.5, a - 0.063 * Math.min(1, value * 9 - k), a, 10);
    }
    ctx.restore();
  }
}
function signal(c) {
  const e = c.engine;
  if (c.hand > 0.2) return 'HB';
  if (e.absActive > 0.012) return 'ABS';
  if (e.esc > 0.025) return 'ESC';
  if (e.tcCut > 0.025) return 'TC';
  return '';
}
function gear(ctx, c, x, y, w, h) {
  const e = c.engine;
  const warn = e.gear > 0 && e.gear < 6 && e.rpm >= shiftPoint(e.gear) - 119;
  const cutting = e.revCut && !c.staged;
  const red = cutting || warn;
  box(ctx, red ? scarlet : milk, x - w / 2, y - h / 2, w, h, 4.2);
  label(ctx, e.gear < 0 ? 'R' : e.gear, x, y + 0.276 * h, h * 0.797, red ? paper : ink, 'center', 790);
  if (w > 35 && warn && !c.aids.auto) {
    poly(ctx, scarlet, [
      x + w * 0.7,
      y + h * 0.12,
      x + w * 0.93,
      y - h * 0.18,
      x + w * 1.16,
      y + h * 0.12,
      x + w * 0.93,
      y,
    ]);
  }
}
function lamps(ctx, c) {
  const e = c.engine;
  if (e.gear <= 0 || e.gear >= 6) return;
  const delta = shiftPoint(e.gear) - e.rpm;
  if (delta > 1740) return;
  for (let j = 0; j < 5; j++) {
    if (delta > 1700 - j * 395) break;
    const color = delta < 121 ? stop : j === 4 ? stop : j > 1 ? honey : mint;
    const mid = tau * 0.75;
    arc(ctx, color, 101.9, mid - 0.236 + j * 0.097, mid - 0.152 + j * 0.097, 4.4);
  }
}
export class Dial {
  constructor(scale) {
    this.frame = plate(256, 256, Math.max(1.5, Math.min(3, scale * 1.49)), screen);
  }
  paint(ctx, c, x, y, size, imperial) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    ctx.drawImage(this.frame, -128, -128, 256, 256);
    ctx.save();
    ctx.rotate(needle(c.engine.rpm));
    // A counterweight on the outside of the dial leaves the central
    // readout open. The pointer reaches the engraved 200 rpm divisions.
    poly(ctx, '#5c211a', [98, -6.3, 98, 6.3, 75, 0.6]);
    poly(ctx, orange, [98.8, -5.8, 98.8, 5.8, 74, 0]);
    box(ctx, orange, 97, -5.8, 5, 11.6, 1);
    ctx.restore();
    lamps(ctx, c);
    pedal(ctx, c);
    gear(ctx, c, 0, -35.5, 39, 29.5);
    const sig = signal(c);
    if (sig) {
      box(ctx, honey, -51, -44.5, 28, 15, 2);
      label(ctx, sig, -37, -33, 10.7, ink, 'center', 820, 25);
    }
    const speed = String(rate(c.speed, imperial));
    face(ctx, 51, 735);
    ctx.fillStyle = paper;
    ctx.textAlign = 'center';
    ctx.fillText(speed, 0, 20, 100);
    label(ctx, unit(imperial).toUpperCase(), 0, 38, 13.4, foam, 'center', 760);
    ctx.restore();
  }
}
// Compact electroluminescent cluster for portrait, reduced instruments
// and the bonnet strip. The outer edges are independent pedal bars.
export function shortDial(ctx, c, x, y, size, imperial) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  box(ctx, glass, -86, -34, 172, 68, 6);
  const e = c.engine,
    r = Math.min(1, e.rpm / MAX_RPM);
  const alert = e.rpm > shiftPoint(e.gear) - 135;
  for (let i = 0; i < 18; i++) {
    const t = (i + 0.45) / 18;
    const on = r >= t;
    box(ctx, on ? (alert ? stop : t > 0.85 ? honey : foam) : line, -75 + i * 8.4, -26, 6.7, 5);
  }
  box(ctx, line, -74, -12, 37, 36, 3);
  gear(ctx, c, -55.5, 6, 34, 33);
  label(ctx, String(rate(c.speed, imperial)), 1, 19, 37, paper, 'center', 785, 66);
  label(ctx, unit(imperial).toUpperCase(), 55, 9, 13, dim, 'center', 720, 34);
  box(ctx, line, 39, 14, 35, 4);
  box(ctx, line, 39, 21, 35, 4);
  box(ctx, ear, 39, 14, 35 * c.brake, 4);
  box(ctx, mint, 39, 21, 35 * c.throttle, 4);
  ctx.restore();
}
