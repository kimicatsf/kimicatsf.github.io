// View-dependent displacement for WebGL 2. Build one survey and three
// compatible index ranges. The extra rows stay local to the raised strips
// so a change in curb detail never has to split the whole carriageway.
// Integer coordinates refer to the ordinary cross section, fractions to
// new samples of the physical surface between its regular columns.

const open = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
function band(centre, sign, start, steps, depth) {
  const x = [];
  for (let j = 0; j < steps.length; j++) {
    for (let k = 0; k < steps[j]; k++) x.push(centre + sign * (start + j + k / steps[j]));
  }
  x.push(centre + sign * (start + steps.length));
  if (sign < 0) x.reverse();
  return { lo: x[0], hi: x.at(-1), x, depth };
}

function pattern(width, compact) {
  const fine = width === 63,
    centre = (width - 1) / 2;
  const curb = (sign) =>
    band(centre, sign, fine ? 20 : 8, compact ? [1, 2, 2, 2] : [2, 3, 4, 3], compact ? 3 : 4);
  // On the dirt the largest displacement is at the banks left by the
  // grader. Sharpen their profile and sample their ripples twice as often.
  const banks = compact
    ? []
    : [-1, 1].map((sign) => band(centre, sign, 17, [2, 2, 1, 1, 2, 2, 2, 2, 2, 2], 2));
  return [[], [curb(-1)], [curb(1)], banks];
}

function rowSpec(width, zones) {
  const x = [],
    base = [];
  for (let j = 0; j < width; j++) {
    base.push(x.length);
    x.push(j);
    for (const z of zones) if (j >= z.lo && j < z.hi) for (const v of z.x) if (v > j && v < j + 1) x.push(v);
  }
  return { x, base };
}

// The two rows may be different at a level boundary. Walking both sets
// of samples in order makes the transition a closed strip with no T joins.
function zip(put, a, ax, b, bx) {
  let i = 0,
    j = 0;
  while (i + 1 < ax.length || j + 1 < bx.length) {
    if (j + 1 === bx.length || (i + 1 < ax.length && ax[i] + ax[i + 1] <= bx[j] + bx[j + 1])) {
      put(a + i, a + i + 1, b + j);
      i++;
    } else {
      put(a + i, b + j + 1, b + j);
      j++;
    }
  }
}

// One coarse edge faces two, three or four fine edges. Fan each half
// to its nearer endpoint and close the middle with one last triangle.
function side(put, outerA, outerB, rim, reverse) {
  const mid = (rim.length - 1) >> 1;
  for (let j = 0; j + 1 < rim.length; j++) {
    const p = j < mid ? outerA : outerB;
    if (reverse) put(p, rim[j + 1], rim[j]);
    else put(p, rim[j], rim[j + 1]);
  }
  if (reverse) put(outerA, outerB, rim[mid]);
  else put(outerA, rim[mid], outerB);
}

export function patches(road, from, to, n, width, compact = false) {
  const variants = pattern(width, compact),
    layout = variants.map((b) => rowSpec(width, b));
  const station = (i) => from + (to - from) * (i / n);
  const zone = open(n, (i) => {
    const s = station(i + 0.5);
    if (width === 63 && (s < 6 || s > road.gravel - 6)) return 3;
    if (road.kerbScale(s, -1) > 0) return 1;
    if (road.kerbScale(s, 1) > 0) return 2;
    return 0;
  });
  const refined = zone.some((id) => variants[id].length);
  const rows = [],
    regular = [],
    strips = [];
  let count = 0;
  function add(i, x) {
    const start = count;
    count += x.length;
    rows.push({ s: station(i), start, x });
    return start;
  }
  // The first and last rows are always ordinary cross sections, shared
  // exactly even by neighbours at different levels or across the lap seam.
  for (let i = 0; i <= n; i++) {
    const row = layout[zone[i] && zone[i] === zone[i - 1] ? zone[i] : 0];
    const start = add(i, row.x);
    regular.push({ start, x: row.x, base: row.base });
    if (i === n) break;
    const spans = variants[zone[i]].map((b) => ({ ...b, at: [] }));
    strips.push(spans);
    if (!spans.length) continue;
    for (let k = 1; k < spans[0].depth; k++) for (const b of spans) b.at.push(add(i + k / b.depth, b.x));
  }
  if (count > 65535) throw Error('Road section exceeds 16-bit indices');
  const remap = refined ? new Uint16Array((n + 1) * width) : null;
  if (refined)
    for (let i = 0; i <= n; i++) {
      const r = regular[i];
      for (let j = 0; j < width; j++) remap[i * width + j] = r.start + r.base[j];
    }
  // All new vertices are internal, so each adds exactly two triangles.
  const detail = new Uint16Array(6 * (count - n - width));
  const middle = refined ? new Uint16Array(6 * n * (width - 1)) : null;
  let offset = 0,
    m = 0;
  const put = (x, y, z) => {
    detail[offset++] = x;
    detail[offset++] = y;
    detail[offset++] = z;
  };
  for (let i = 0; i < n; i++) {
    const a = regular[i],
      b = regular[i + 1],
      bands = strips[i];
    for (let j = 0; j < width - 1; j++) {
      const a0 = a.start + a.base[j],
        a1 = a.start + a.base[j + 1],
        b0 = b.start + b.base[j],
        b1 = b.start + b.base[j + 1];
      if (refined) {
        middle[m++] = a0;
        middle[m++] = a1;
        middle[m++] = b0;
        middle[m++] = a1;
        middle[m++] = b1;
        middle[m++] = b0;
      }
      if (bands.length && bands.some((w) => j >= w.lo - 1 && j <= w.hi)) continue;
      put(a0, a1, b0);
      put(a1, b1, b0);
    }
    for (const w of bands) {
      const { lo, hi, x, at } = w;
      const al = a.start + a.base[lo],
        ah = a.start + a.base[hi];
      const bl = b.start + b.base[lo],
        bh = b.start + b.base[hi];
      side(put, al - 1, bl - 1, [al, ...at, bl], false);
      side(put, ah + 1, bh + 1, [ah, ...at.map((v) => v + x.length - 1), bh], true);
      let start = al,
        prev = a.x.slice(a.base[lo], a.base[hi] + 1);
      for (const s of at) {
        zip(put, start, prev, s, x);
        start = s;
        prev = x;
      }
      zip(put, start, prev, bl, b.x.slice(b.base[lo], b.base[hi] + 1));
    }
  }
  if (offset !== detail.length) throw Error('Unclosed refinement strip');
  return { remap, regular: middle, detail, rows, count };
}
