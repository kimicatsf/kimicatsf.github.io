// The web's trigonometric functions and noninteger powers are allowed to
// round differently in different engines. A ghost can drift a car width by
// the finish from one changed bit on the grid. Use the same operations for
// the bounded ranges inside the simulation. Rendering uses native Math.
//
// Angles here are finite radians, up to about 30,000 for road detail.
// Split pi/2 into high and low pieces so the first product is exact.
const { PI, abs, round } = Math;
const HALF = PI / 2;
const HI = Math.floor(HALF * 0x8000000) / 0x8000000;
const LO = HALF - HI + 6.123233995736766e-17;

// Maclaurin polynomials in x² after reduction to [-pi/4, pi/4].
// Group terms to keep the dependency chains short.
function sine(x) {
  const z = x * x,
    q = z * z;
  const a = 1 - z / 6;
  const b = 1 / 120 - z / 5040;
  const c = 1 / 362880 - z / 39916800;
  const d = 1 / 6227020800 - z / 1307674368000;
  return x * (a + q * (b + q * (c + q * d)));
}
function cosine(x) {
  const z = x * x,
    q = z * z;
  const a = 1 - z / 2;
  const b = 1 / 24 - z / 720;
  const c = 1 / 40320 - z / 3628800;
  const d = 1 / 479001600 - z / 87178291200 + q / 20922789888000;
  return a + q * (b + q * (c + q * d));
}
export function sin(x) {
  if (abs(x) <= PI / 4) return sine(x);
  const k = round(x / HALF),
    t = x - HI * k - LO * k;
  const y = k & 1 ? cosine(t) : sine(t);
  return k & 2 ? -y : y;
}
export function cos(x) {
  if (abs(x) <= PI / 4) return cosine(x);
  const k = round(x / HALF),
    t = x - HI * k - LO * k;
  const y = k & 1 ? sine(t) : cosine(t);
  return (k + 1) & 2 ? -y : y;
}

// Only for steering angles up to 0.555 rad, beyond the mechanical stop.
export const tanRack = (x) => sine(x) / cosine(x);

// Reduce with reciprocal and angle subtraction to |t| <= sqrt(2)-1.
export function atan(x) {
  const u = abs(x),
    a = u > 1 ? 1 / u : u;
  const fold = a > 0.4142135623730951;
  const t = fold ? (a - 1) / (a + 1) : a;
  const z = t * t,
    q = z * z;
  const A = 1 - z / 3 + q * (1 / 5 - z / 7);
  const B = 1 / 9 - z / 11 + q * (1 / 13 - z / 15);
  const C = 1 / 17 - z / 19 + q * (1 / 21 - z / 23);
  const D = 1 / 25 - z / 27 + q * (1 / 29 - z / 31);
  const E = 1 / 33 - z / 35 + q / 37;
  const p = q * q;
  const r = t * (A + p * (B + p * (C + p * (D + p * E)))) + (fold ? PI / 4 : 0);
  const v = u > 1 ? HALF - r : r;
  return x < 0 ? -v : v;
}
export function atan2(y, x) {
  if (x > 0) return atan(y / x);
  if (x < 0) return atan(y / x) + (y < 0 ? -PI : PI);
  return y === 0 ? 0 : y < 0 ? -HALF : HALF;
}

const LN2 = 0.6931471805599453;
// Damping, bank smoothing and fractional powers of normalized controls
// and loads only. exp(-38) is below the simulation's useful resolution.
export function exp(x) {
  if (x < -38) return 0;
  const k = round(x / LN2),
    t = x - k * LN2;
  const z = t * t,
    q = z * z;
  const a = 1 + t + z * (0.5 + t / 6);
  const b = 1 / 24 + t / 120 + z * (1 / 720 + t / 5040);
  const c = 1 / 40320 + t / 362880 + z * (1 / 3628800 + t / 39916800);
  const d = 1 / 479001600 + t / 6227020800 + z / 87178291200;
  const y = a + q * (b + q * (c + q * d));
  if (!k) return y;
  const v = abs(k);
  const scale = v > 30 ? (1 << 30) * (1 << (v - 30)) : 1 << v;
  return k > 0 ? y * scale : y / scale;
}

export function tanh(x) {
  const y = exp(-2 * abs(x)),
    m = (1 - y) / (1 + y);
  return x < 0 ? -m : m;
}

// Positive real x, or zero with positive exponent. Normalize to the
// closest power of two and use log(x) = 2 atanh((x-1)/(x+1)).
export function power(x, y) {
  if (x === 0) return 0;
  if (!Number.isFinite(x) || x < 0) return NaN;
  let k = 0;
  while (x < 0.7071067811865476) {
    x *= 2;
    k--;
  }
  while (x > 1.4142135623730951) {
    x *= 0.5;
    k++;
  }
  const v = (x - 1) / (x + 1),
    z = v * v,
    q = z * z;
  const a = 1 + z / 3 + q * (1 / 5 + z / 7);
  const b = 1 / 9 + z / 11 + q * (1 / 13 + z / 15);
  const c = 1 / 17 + z / 19 + q / 21;
  const p = q * q;
  return exp(y * (k * LN2 + 2 * v * (a + p * (b + p * c))));
}
