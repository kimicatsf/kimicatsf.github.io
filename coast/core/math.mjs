// SI units. Angles are in radians. Horizontal coordinates are x (east on the
// drawing) and z (down the page). Yaw increases clockwise when viewed from above.
export const G = 9.80665,
  TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const sat = (v) => clamp(v, 0, 1);
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = (x) => x * x * (3 - 2 * x);
export const smooth = (a, b, v) => ease(sat((v - a) / (b - a)));
export const band = (s, a, b, c, d) => smooth(a, b, s) * smooth(d, c, s);
export const approach = (a, b, step) => a + clamp(b - a, -step, step);
export const softZero = (x, margin) => Math.sign(x) * Math.max(0, Math.abs(x) - margin);
export const wrap = (s, length) => s - length * Math.floor(s / length);
export const delta = (a, b, length) => b - a - length * Math.round((b - a) / length);
export const turn = (a, b) => delta(a, b, TAU);
export const hypot = (x, z) => Math.sqrt(x * x + z * z);
export function randomStream(seed) {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Periodic C2 interpolant with nonuniform spacing. The linear system for the
// second derivatives is strictly diagonally dominant, even at the join.
export function spline(nodes, values, period) {
  const n = nodes.length;
  const h = nodes.map((t, i) => (i + 1 < n ? nodes[i + 1] : period + nodes[0]) - t);
  const v = values.map((p, i) => (values[(i + 1) % n] - p) / h[i]);
  const dd = new Float64Array(n);
  for (let j = 0; j < 40; j++) {
    for (let i = 0; i < n; i++) {
      const m = i === 0 ? n - 1 : i - 1;
      dd[i] = (6 * (v[i] - v[m]) - h[m] * dd[m] - h[i] * dd[(i + 1) % n]) / (2 * (h[m] + h[i]));
    }
  }
  return (s, o = {}) => {
    const t = wrap(s - nodes[0], period) + nodes[0];
    let i = 0,
      hi = n;
    while (hi > i + 1) {
      const k = (i + hi) >> 1;
      if (nodes[k] > t) hi = k;
      else i = k;
    }
    const j = (i + 1) % n;
    const u = (t - nodes[i]) / h[i],
      b = 1 - u;
    o.p =
      values[i] * b + values[j] * u + ((dd[i] * (b * b * b - b) + dd[j] * (u * u * u - u)) * h[i] * h[i]) / 6;
    o.v = v[i] + (h[i] / 6) * (dd[i] * (1 - 3 * b * b) + dd[j] * (3 * u * u - 1));
    o.a = dd[i] * b + dd[j] * u;
    return o;
  };
}

export const hermite = (a, b, va, vb, t, h) =>
  a + t * (va * h + t * (3 * (b - a) - (2 * va + vb) * h + t * (2 * (a - b) + (va + vb) * h)));
