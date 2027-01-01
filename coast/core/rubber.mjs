import { exp } from './scalar.mjs';
import { FRONT } from './formula.mjs';
import { TAU, clamp, smooth } from './math.mjs';

export const SLICES = 16;
export const RESERVE = 0.0054; // usable thickness of the compound, metres
const MASK = SLICES - 1;
const { abs, min, max, round, sqrt } = Math;
export const CAPACITY = Object.freeze({ crown: 535, tread: 2910, belt: 8920, liner: 1320 });
const AMBIENT_BAR = 1.01325;
export const AMBIENT = 16;
const linePressure = (temp) => (1.54 + AMBIENT_BAR) * ((temp + 273.15) / (AMBIENT + 273.15)) - AMBIENT_BAR;
export const SERVICE = linePressure(43);

export function rubber() {
  return {
    crown: 59,
    tread: 61,
    belt: 54,
    liner: 43,
    sections: new Float64Array(SLICES).fill(59),
    cut: new Float64Array(SLICES),
    grit: new Float64Array(SLICES),
    coverage: 0,
    wear: 0,
    flat: 0,
    peak: 0,
    patch: 59,
    pressure: SERVICE,
    grip: 1,
    rate: 1,
    elastic: 1,
    resistance: 1,
    input: 0,
    loss: 0,
    heating: 0,
  };
}

// A little less tread stiffness with increasing temperature. Pressure
// comes from absolute temperature of a fixed mass of gas. All pressures
// exposed to the rest of the game are gauge values in bar.
export function response(t) {
  const { tread, patch, liner } = t;
  const pressure = (t.pressure = linePressure(liner));
  const core = clamp(pressure - SERVICE, -0.49, 0.61);
  const cold = 1 - smooth(15, 50, tread),
    hot = smooth(88, 146, tread);
  const flash = smooth(130, 246, patch);
  const shoulder = 1 - smooth(1.34, 1.62, pressure);
  const crown = smooth(1.995, 2.431, pressure);
  t.grip =
    1 -
    0.136 * cold -
    0.173 * hot -
    0.074 * flash -
    0.057 * shoulder -
    0.062 * crown -
    0.118 * smooth(0.00026, RESERVE, t.wear);
  t.elastic = 1 + 0.061 * cold - 0.096 * hot + 0.079 * core;
  t.rate = 1 + 0.216 * core;
  t.resistance = 1 - 0.286 * core;
}

// Depth lost under the contact patch, measured inward from the original
// radius. Keep the same continuous support as the thermal footprint.
function footprint(samples, rotation) {
  const spot = rotation * (SLICES / TAU);
  const mid = round(spot),
    s = spot - mid;
  const m = 0.75 - s * s,
    r = 0.5 * (0.5 + s) ** 2;
  return m * samples[mid & MASK] + r * samples[(mid + 1) & MASK] + (1 - m - r) * samples[(mid - 1) & MASK];
}
export function wornDepth(t, rotation) {
  return footprint(t.cut, rotation);
}
export function residue(t, rotation) {
  return t.coverage > 0 ? footprint(t.grit, rotation) : 0;
}

// A tread segment can touch the road again one revolution later. In a
// lock-up only the segments in the footprint scrub clean. Use the exact
// solution of dC/ds = k (target - C) so a fast slide cannot overshoot.
// These rates per metre are tuneable properties of the fictional tire.
function exchange(t, index, target, exposure) {
  const old = t.grit[index];
  const change = (target - old) * (1 - exp(-exposure));
  t.grit[index] += change;
  t.coverage += change / SLICES;
}

function abrade(t, bin, depth) {
  const delta = min(RESERVE - t.cut[bin], depth);
  t.cut[bin] += delta;
  t.wear += delta / SLICES;
  t.peak = max(t.peak, t.cut[bin]);
}

// Let material points rotate through a finite footprint. This quadratic
// kernel integrates to unity across three adjacent bins, including at
// the wrap. Keep hot patches tied to their place on the circumference.
export function treadHeat(t, w, air, airSpeed, rimSpeed, rimHeat, dt) {
  const { crown, tread, belt, liner, sections } = t;
  const spot = (w.rotation + 0.5 * w.spin * dt) * (SLICES / TAU);
  const mid = round(spot),
    s = spot - mid;
  const i = mid & MASK,
    l = (mid - 1) & MASK,
    r = (mid + 1) & MASK;
  const wi = 0.75 - s * s,
    wr = 0.5 * (0.5 + s) ** 2,
    wl = 1 - wi - wr;
  const left = sections[l],
    midTemp = sections[i],
    right = sections[r];
  const patch = wi * midTemp + wl * left + wr * right;
  const { gravel, shoulder } = w.ground;
  const loose = max(gravel, shoulder);
  if (w.load > 0 && (loose > 0 || t.coverage > 0)) {
    const dirt = gravel + (1 - gravel) * shoulder;
    const target = dirt * (1 - 0.51 * (w.swept || 0));
    const scrub = w.scrub || 0;
    const rate = (0.047 + 0.57 * target) * rimSpeed + (0.224 + 0.15 * target) * scrub;
    const exposure = SLICES * dt * rate * sqrt(min(1.9, w.load / (w.reference ?? 1692)));
    if (exposure > 0) {
      exchange(t, i, target, wi * exposure);
      exchange(t, l, target, wl * exposure);
      exchange(t, r, target, wr * exposure);
      if (target === 0 && t.coverage < 1e-6) {
        t.coverage = 0;
        t.grit.fill(0);
      }
    }
  }
  const contact = min(0.039, (1.44e-5 * w.load) / t.pressure);
  // A locked wheel holds one hot piece against fresh road. A spinning
  // wheel presents new rubber. On loose soil some work moves aggregate.
  const ratio = sqrt((0.67 + rimSpeed) / (0.67 + abs(w.u)));
  const share = (0.63 * ratio) / (0.63 * ratio + 1);
  const retained = 1 - 0.87 * smooth(205, 320, patch);
  const slip = w.heat * share * (1 - 0.62 * loose) * retained;
  const cycling = min(0.0119, 0.91 * w.rolling) * w.load * rimSpeed;
  const mixSpeed = sqrt(0.49 * airSpeed + 0.51 * rimSpeed);
  const roadSpeed = sqrt(0.64 * airSpeed + 0.36 * rimSpeed);
  const roadK = contact * (260 + 163 * roadSpeed) * (1 - 0.52 * loose);
  const damp = w.damp || 0;
  const ground = 26 - 3.7 * loose - damp * (8 - 2.96 * loose);
  const surfaceAir = 0.423 * (10.4 + 4.25 * mixSpeed) + damp * (1.91 + 2.8 * mixSpeed);
  const wallAir = 0.357 * (9.9 + 3.49 * mixSpeed);
  const road = roadK * (patch - ground);
  const airLoss = surfaceAir * (crown - air);
  const wall = wallAir * (belt - air);
  // Liner includes inflation air and a fraction of the rim and is slow
  // to follow the more exposed tread and steel belt.
  const intoTread = 116 * (crown - tread);
  const intoBelt = 32 * (tread - belt);
  const intoAir = 14.3 * (belt - liner);
  const intoWheel = 3.07 * (liner - air);
  // More rubber and carcass material in the wider driven tire.
  const capacityScale =
    ((w.width ?? FRONT.width) * (w.freeRadius ?? FRONT.free)) / (FRONT.width * FRONT.free);
  const scale = dt / (CAPACITY.crown * capacityScale);
  for (let j = 0; j < SLICES; j++) {
    const temp = sections[j];
    sections[j] += scale * (116 * (tread - temp) + surfaceAir * (air - temp));
  }
  sections[i] += scale * SLICES * wi * (slip - roadK * (midTemp - ground));
  sections[l] += scale * SLICES * wl * (slip - roadK * (left - ground));
  sections[r] += scale * SLICES * wr * (slip - roadK * (right - ground));
  t.crown = crown + scale * (slip - airLoss - road - intoTread);
  t.tread += (dt * (intoTread + 0.235 * cycling - intoBelt)) / (CAPACITY.tread * capacityScale);
  t.belt += (dt * (0.765 * cycling + intoBelt - wall - intoAir)) / (CAPACITY.belt * capacityScale);
  t.liner += (dt * (intoAir + rimHeat - intoWheel)) / (CAPACITY.liner * capacityScale);
  t.patch = wi * sections[i] + wl * sections[l] + wr * sections[r];
  // Wear is an empirical conversion from sliding work to thickness lost.
  // A stationary hot patch abrades faster. Gravel spends more work in
  // moving the surface and is less likely to erase a single strip.
  if (w.heat > 1) {
    const smear = 1 + 2.18 * smooth(108, 231, patch);
    const abrasion = w.heat * dt * SLICES * (1.89e-10 / capacityScale) * smear * (1 - 0.55 * loose);
    abrade(t, i, wi * abrasion);
    abrade(t, l, wl * abrasion);
    abrade(t, r, wr * abrasion);
    t.flat = max(0, t.peak - t.wear);
  }
  t.input = slip + cycling + rimHeat;
  t.heating = slip;
  t.loss = airLoss + road + wall + intoWheel;
  response(t);
}
