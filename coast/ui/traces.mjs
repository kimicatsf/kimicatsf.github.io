import { clamp, mix } from '../core/math.mjs';
import { box, rule, label, milk, honey, foam, ear } from './print.mjs';

const x1 = (x) => x;
const pct = (x) => x * 100;
const degrees = (x) => (x * 180) / Math.PI;
export function configuration(channel, imperial, reference, traffic = false) {
  const miles = imperial;
  const temp = (x) => (miles ? x * 1.8 + 32 : x);
  const heat = miles ? '°F' : '°C';
  const pressure = (x) => (miles ? x * 14.5037738 : x);
  if (channel === 5)
    return [
      ['Water', 'mm', 'frontFilm', x1, foam, 2, 'rearFilm'],
      ['Damp', '%', 'frontDamp', pct, milk, 0, 'rearDamp'],
      ['Lift', '%', 'frontLift', pct, honey, 1, 'rearLift'],
      ['Grip loss', '%', 'frontLoss', pct, ear, 1, 'rearLoss'],
    ];
  if (channel === 4) {
    const velocity = miles ? 'mph' : 'km/h';
    const wind = (x) => x * (miles ? 2.23693629 : 3.6);
    const unit = miles ? 'lbf' : 'N';
    const force = (x) => (miles ? x * 0.224808943 : x);
    return [
      ['Tailwind', velocity, 'tailwind', wind, foam, 1],
      ['Crosswind', velocity, 'crosswind', wind, milk, 1],
      traffic ? ['Draft', '%', 'relief', pct, honey, 1] : ['Drag', unit, 'aeroDrag', force, honey, 0],
      ['Downforce', unit, 'downforce', force, ear, 0],
    ];
  }
  if (channel === 3)
    return [
      ['Lateral', 'μ', 'frontGrip', x1, foam, 2, 'rearGrip'],
      ['Used', '%', 'frontUse', pct, milk, 0, 'rearUse'],
      [
        'Scrub',
        miles ? 'mph' : 'km/h',
        'frontScrub',
        (x) => x * (miles ? 2.23693629 : 3.6),
        honey,
        1,
        'rearScrub',
      ],
      ['Grit', '%', 'frontGrit', pct, ear, 0, 'rearGrit'],
    ];
  if (channel === 2)
    return [
      ['Tread', heat, 'frontTread', temp, foam, 1, 'rearTread'],
      ['Pressure', miles ? 'psi' : 'bar', 'frontPressure', pressure, milk, miles ? 1 : 2, 'rearPressure'],
      ['Discs', heat, 'frontDisc', temp, honey, 0, 'rearDisc'],
      ['Load', 'kN', 'frontLoad', (x) => x * 0.001, ear, 1, 'rearLoad'],
    ];
  if (channel === 1)
    return [
      ['Road line', miles ? 'ft' : 'm', 'line', (x) => x * (miles ? 3.280839895 : 1), milk, 1],
      ['Steering', '°', 'steer', degrees, foam, 1],
      ['Lateral', 'g', 'lateral', x1, honey, 2],
      ['Accel.', 'g', 'forward', x1, ear, 2],
    ];
  return [
    ['Speed', miles ? 'mph' : 'km/h', 'speed', (x) => x * (miles ? 2.23693629 : 3.6), milk, 0],
    ['Throttle', '%', 'throttle', pct, foam, 0],
    ['Brake', '%', 'brake', pct, ear, 0],
    reference ? ['Gap', 's', 'gap', x1, honey, 3] : ['Gear', '', 'gear', x1, honey, 0],
  ];
}
const { min, max, abs, floor, ceil } = Math;
function chooseStep(d) {
  const scale = 10 ** floor(Math.log10(max(d, 0.0001)));
  const div = d / scale;
  return scale * (div <= 1 ? 1 : div <= 2 ? 2 : div <= 2.5 ? 2.5 : div <= 5 ? 5 : 10);
}
function range(v) {
  if (['throttle', 'brake', 'frontGrit', 'frontDamp'].includes(v.key)) return [0, 100];
  if (v.key === 'frontFilm') return [0, max(1, 0.5 * ceil(v.hi * 2))];
  if (v.key === 'frontLift' || v.key === 'frontLoss') return [0, max(5, 5 * ceil(v.hi / 5))];
  if (v.key === 'relief') return [0, max(2, 2 * ceil(v.hi / 2))];
  if (v.key === 'frontUse') return [0, Math.max(100, 10 * Math.ceil(v.hi / 10))];
  if (v.key === 'frontGrip') return [0, Math.max(1.4, Math.ceil(10 * v.hi) / 10)];
  if (v.key === 'gear') return [min(0, v.lo), max(6, v.hi)];
  if (v.key === 'speed') return [0, 10 * ceil(v.hi / 10)];
  if (['line', 'steer', 'lateral', 'forward', 'tailwind', 'crosswind'].includes(v.key)) {
    const peak = max(0.26, abs(v.hi), abs(v.lo));
    const unit = chooseStep(peak / 6);
    const bound = ceil(peak / unit) * unit;
    return [-bound, bound];
  }
  let bottom = v.lo,
    top = v.hi;
  if (['downforce', 'aeroDrag'].includes(v.key)) {
    const step = chooseStep(max(1, (max(0, top) - min(0, bottom)) / 7));
    return [floor(min(0, bottom) / step) * step, ceil(max(step, top) / step) * step];
  }
  if (v.key === 'gap') {
    bottom = min(bottom, 0);
    top = max(top, 0);
  }
  const minStep = v.key === 'frontPressure' ? 0.004 : 0.1;
  const step = chooseStep(max((top - bottom) / 7, minStep));
  const edge = step * 0.06;
  return [floor((bottom - edge) / step) * step, ceil((top + edge) / step) * step];
}

export function lines(desk, imperial, size) {
  const [start, end] = desk.bounds;
  const { lap, reference, channel } = desk;
  const n = clamp(ceil(size), 120, 8192);
  const specs = configuration(channel, imperial, reference, desk.source.race.pack.length > 1);
  const list = specs.map(([title, unit, key, convert, ink, digits, other]) => ({
    title,
    unit,
    key,
    convert,
    ink,
    digits,
    other,
    values: new Float32Array(n + 1),
    overlay: other || (reference && key !== 'gap') ? new Float32Array(n + 1) : null,
    lo: Infinity,
    hi: -Infinity,
  }));
  const a = {},
    b = {},
    f = {};
  const loose = new Uint8Array(n + 1);
  for (let i = 0; i <= n; i++) {
    const d = mix(start, end, i / n);
    lap.at(d, a);
    if (reference && (channel < 2 || channel === 4)) reference.at(d, b);
    loose[i] = Number(a.s >= lap.road.gravel);
    a.gap = a.time - b.time;
    for (const row of list) {
      const { key, convert, values, overlay, other } = row;
      const y = (values[i] = convert(a[key]));
      let z = y;
      if (overlay) z = overlay[i] = convert(other ? a[other] : b[key]);
      row.lo = min(row.lo, y, z);
      row.hi = max(row.hi, y, z);
      if (key === 'line') {
        const width = convert(lap.road.frame(a.s, f).half);
        (row.edge ??= new Float32Array(n + 1))[i] = width;
        row.hi = max(row.hi, width);
      }
    }
  }
  for (const v of list) {
    const [lo, hi] = range(v);
    v.bottom = lo;
    v.top = hi;
    if (hi === lo) v.top = lo + 1;
  }
  return { list, start, end, loose, n };
}
export const portion = (a, y) => clamp((a.top - y) / (a.top - a.bottom), 0, 1);
export function digits(row, value) {
  if (row.key === 'gear' && value < 0) return 'R';
  const sign =
    value < 0 && abs(value) >= 0.5 / 10 ** row.digits
      ? '−'
      : row.key === 'gap' && value >= 0.5 / 10 ** row.digits
        ? '+'
        : '';
  return sign + abs(value).toFixed(row.digits);
}
const grad = '#fff6e518',
  guide = '#fff6e544',
  axis = '#dfd5c7b8';

export function inkTrace(canvas, desk, imperial) {
  const { width: w, height: h } = canvas.getBoundingClientRect();
  if (w < 3 || h < 4) return;
  const scale = clamp(devicePixelRatio, 1, 2.25);
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(canvas.width / w, canvas.height / h);
  const graph = lines(desk, imperial, min(6600, Math.max(900, w * 3.1)));
  const { list, n, loose, start, end } = graph;
  const small = h < 292;
  const size = clamp(min(w * 0.0175, h * 0.034), small ? 9 : 10, 17);
  const axisWidth = clamp(w / 18, 31, 56);
  const width = w - axisWidth - 2;
  const left = axisWidth;
  const step = h / 4;
  const padding = clamp(step * 0.113, 3.85, 19);
  ctx.textBaseline = 'middle';
  let marked = -1;
  for (let i = 0; i <= n + 1; i++) {
    if (loose[i]) {
      if (marked === -1) marked = i;
    } else if (marked !== -1) {
      const x = left + (width * marked) / n,
        b = (width * (min(n, i) - marked)) / n;
      box(ctx, '#f0b6500d', x, 0, b, h);
      box(ctx, '#f0b65084', x, 0, b, 1.93);
      marked = -1;
    }
  }
  for (let i = 0; i <= 10; i++) {
    const x = left + (width * i) / 10;
    rule(ctx, i === 0 || i === 10 ? guide : grad, x, 0, x, h);
  }
  const lineWidth = clamp(w * 0.0023, 1.3, 2.34);
  for (let i = 0; i < 4; i++) {
    const v = list[i];
    const top = step * i + padding;
    const height = step - 2 * padding;
    const y = (p) => top + height * portion(v, p);
    for (const tick of [0, 0.5, 1]) {
      const t = top + height * tick;
      rule(ctx, grad, left, t, w - 2, t);
      if (tick === 0.5) continue;
      const value = tick === 1 ? v.bottom : v.top;
      const span = v.top - v.bottom;
      const decimals =
        span < 0.02 ? 3 : span < 0.23 ? 2 : span < 2 || Math.abs(Math.round(value) - value) > 1e-4 ? 1 : 0;
      const str = value.toFixed(decimals).replace('-', '−');
      label(ctx, str, left - 6, t, size, axis, 'right', 570, axisWidth - 7);
    }
    if (v.top > 0 && v.bottom < 0) rule(ctx, guide, left, y(0), w - 2, y(0));
    const loop = (values, opacity, dash = false, weight = 1, negate = 1) => {
      const line = new Path2D();
      line.moveTo(left, y(negate * values[0]));
      for (let j = 1; j <= n; j++) {
        const x = left + (width * j) / n;
        if (v.key === 'gear' && values[j] !== values[j - 1]) line.lineTo(x, y(values[j - 1]));
        line.lineTo(x, y(values[j] * negate));
      }
      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.lineCap = ctx.lineJoin = 'round';
      ctx.strokeStyle = dash ? (v.other ? ear : '#dfd5c7') : v.other ? foam : v.ink;
      ctx.lineWidth = lineWidth * weight;
      if (dash) {
        ctx.setLineDash([2.43 * lineWidth, 2.51 * lineWidth]);
        const tone = ctx.strokeStyle,
          size = ctx.lineWidth;
        ctx.strokeStyle = '#191716';
        ctx.lineWidth = size + 1.45;
        ctx.stroke(line);
        ctx.strokeStyle = tone;
        ctx.lineWidth = size;
      }
      ctx.stroke(line);
      if (!dash && weight === 1 && !v.other && ['speed', 'brake', 'throttle'].includes(v.key)) {
        line.lineTo(w - 2, y(v.bottom));
        line.lineTo(left, y(v.bottom));
        line.closePath();
        ctx.fillStyle = v.ink;
        ctx.globalAlpha = v.key === 'brake' ? 0.13 : 0.078;
        ctx.fill(line);
      }
      ctx.restore();
    };
    if (v.edge) {
      loop(v.edge, 0.25, false, 0.77);
      loop(v.edge, 0.25, false, 0.77, -1);
    }
    loop(v.values, 1);
    if (v.overlay) loop(v.overlay, v.other ? 0.96 : 0.8, true, 0.83);
    if (i < 3) rule(ctx, '#fff6e51c', 0, (i + 1) * step, w, (i + 1) * step);
  }
  const x = (d) => left + ((d - start) / (end - start)) * width;
  for (const s of desk.sections) {
    if (s.start <= start || s.start >= end) continue;
    const u = x(s.start);
    rule(ctx, '#fff6e545', u, 0, u, 4);
    rule(ctx, '#fff6e535', u, h - 4, u, h);
  }
  if (desk.highlight.issue && desk.highlight.point >= start && desk.highlight.point <= end) {
    const u = x(desk.highlight.point);
    ctx.setLineDash([3, 4]);
    rule(ctx, ear, u, 0, u, h);
  }
  return { left, width, padding, step, graph };
}
