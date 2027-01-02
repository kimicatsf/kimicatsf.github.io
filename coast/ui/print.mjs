// Shared drawing vocabulary for the timing sheet, dials and course notes.
// All dimensions are in the caller's local coordinates.
export const milk = '#fff6e5',
  sable = '#32241b',
  foam = '#a5cfbd',
  ear = '#efa2af',
  honey = '#f0b650',
  dark = '#1d1918',
  rim = '#121112',
  paper = '#fff9ed',
  dim = '#eadfcd',
  ink = '#201c1b',
  line = '#fff6e548',
  thin = '#fff6e59e',
  glass = 'rgba(21,18,18,.84)',
  mint = '#9de6c5',
  stop = '#ff8170';
export const tau = Math.PI * 2;
export function box(ctx, c, x, y, w, h, r = 0) {
  ctx.fillStyle = c;
  if (!r) return ctx.fillRect(x, y, w, h);
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}
export function disc(ctx, c, x, y, r) {
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, tau);
  ctx.fill();
}
export function arc(ctx, c, r, a, b, w, reverse = false) {
  ctx.strokeStyle = c;
  ctx.beginPath();
  ctx.arc(0, 0, r, a, b, reverse);
  ctx.lineWidth = w;
  ctx.stroke();
}
export function rule(ctx, c, x, y, u, v, w = 1) {
  ctx.strokeStyle = c;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(u, v);
  ctx.lineWidth = w;
  ctx.stroke();
}
export function poly(ctx, c, points) {
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.closePath();
  ctx.fillStyle = c;
  ctx.fill();
}
export function stripes(ctx, x, y, h = 16, step = 9) {
  for (const color of [foam, honey, ear]) {
    const d = h * 0.4;
    poly(ctx, color, [x, y + h, x + d, y, x + d + step * 0.79, y, x + step * 0.79, y + h]);
    x += step;
  }
}
export function face(ctx, size, weight = 650, family = 'DM') {
  ctx.font = weight + ' ' + size + 'px ' + family + ',sans-serif';
}
export function label(
  ctx,
  text,
  x,
  y,
  size,
  color = milk,
  align = 'left',
  weight = 650,
  width = 1024,
  family = 'DM',
) {
  face(ctx, size, weight, family);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(text, x, y, width);
}
// The club's variable face uses proportional figures. Set lap times on
// fixed centres so a moving numeral can't shake the entire time display.
export function digits(ctx, text, right, y, size, color = paper, weight = 700, step = 0.614, max = 360) {
  face(ctx, size, weight);
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  const full = size * step;
  if (text.length * full > max) {
    ctx.fillText(text, right - max * 0.5, y, max);
    return max;
  }
  let x = right;
  for (let i = text.length - 1; i >= 0; i--) {
    const c = text[i],
      w = c === '.' || c === ':' ? 0.445 * full : full;
    ctx.fillText(c, x - w * 0.5, y, full * 1.06);
    x -= w;
  }
  return right - x;
}
export function vignette(ctx, x, y, w, h, amount = 0.6) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w, h);
  const g = ctx.createRadialGradient(0, 0, 0.09, 0, 0, 1);
  g.addColorStop(0, 'rgba(10,8,9,' + amount + ')');
  g.addColorStop(1, 'rgba(10,8,9,0)');
  box(ctx, g, -1, -1, 2, 2);
  ctx.restore();
}
export function plate(w, h, scale, draw) {
  const frame = document.createElement('canvas');
  frame.width = Math.ceil(w * scale);
  frame.height = Math.ceil(h * scale);
  const ctx = frame.getContext('2d');
  ctx.scale(frame.width / w, frame.height / h);
  draw(ctx);
  return frame;
}
