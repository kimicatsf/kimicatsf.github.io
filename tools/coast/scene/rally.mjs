// The two transponder loops bracket the return between Kimi's stripes.
// At the uphill transition the timing bridge wears a stretched cover.
// The frame follows two quarter circles and a 17 m lintel. Both faces
// read correctly when the other side appears in the rear-view mirror.
import { timingLoops } from '../../../coast/core/timing.mjs';
import { edge } from '../../../coast/world/kerbside.mjs';
import { paint, tint, STEEL, CONCRETE, TIN } from './kit.mjs';
import { printed } from './press.mjs';
import { cast, relief } from './letters.mjs';
import { mix } from '../../../coast/core/math.mjs';
const { PI, cos, sin } = Math;
const sides = [-1, 1];
const wrap = (colour, fill = 0.074) => paint(colour, 0, 0.548, 0.391, 0.016, fill);
const ocean = wrap(0x224943),
  jade = wrap(0xa5cfbd),
  navy = wrap(0x1a3038),
  tan = wrap(0xf1b659),
  flame = wrap(0xeda4b0);
const cream = wrap(0xfff6e5, 0.114),
  seed = wrap(0x32241b),
  dust = wrap(0x817569);
const alloy = paint(0xb1aba0, STEEL, 0.362, 0.443, 0.56);
const iron = paint(0x595450, TIN, 0.541, 0.624, 0.42);
const base = paint(0x9d9586, CONCRETE, 0.745, 0.711);
const taut = paint(0x343332, 0, 0.671, 0.568);
const eye = paint(0x94fdcc, 0, 0.37, 0.091, 0.08, 2.164);
const corner = 8.42,
  rise = 4.43,
  bore = 1.366,
  web = 2.436;
const centreY = rise + bore + web * 0.5;
const legZ = corner + bore;
const faceX = 0.636;
const round = 0.134;

function path() {
  const rows = [];
  function add(y, z, u, v) {
    rows.push({ y, z, u, v });
  }
  for (const y of [
    -0.036,
    0.621,
    0.718,
    1.043,
    1.126,
    1.353,
    1.496,
    1.834,
    2.372,
    2.92,
    3.402,
    3.907,
    4.164,
    rise,
  ]) {
    add(y, -legZ, 0, -1);
  }
  for (let j = 1; j <= 16; j++) {
    const a = (PI * j) / 32;
    add(rise + bore * sin(a), -corner - bore * cos(a), sin(a), -cos(a));
  }
  const half = rows.slice();
  for (let j = -16; j <= 16; j++) add(rise + bore, (j * corner) / 17, 1, 0);
  for (const t of half.reverse()) add(t.y, -t.z, t.u, -t.v);
  return rows;
}
function surround() {
  const ring = [];
  const arc = (x, y, a) => {
    for (let i = 0; i <= 5; i++) {
      const theta = a + (PI * i) / 10;
      ring.push([x + round * cos(theta), y + round * sin(theta)]);
    }
  };
  arc(-faceX + round, round, PI);
  ring.push([0, 0]);
  arc(faceX - round, round, -PI / 2);
  arc(faceX - round, web - round, 0);
  ring.push([0, web]);
  arc(-faceX + round, web - round, PI / 2);
  return ring;
}
function sleeve(p) {
  const rows = path(),
    section = surround();
  const at = (a, [x, y]) => [x, a.y + a.u * y, a.z + a.v * y];
  for (let i = 0; i < rows.length - 1; i++) {
    const lo = rows[i],
      hi = rows[i + 1];
    const y = 0.5 * (lo.y + hi.y),
      d = Math.abs(0.5 * (lo.z + hi.z));
    let colour =
      y < 0.716 ? navy : y < 1.041 ? jade : y < 1.121 ? tan : y < 1.351 ? ocean : y < 1.49 ? flame : ocean;
    for (let j = 0; j < section.length; j++) {
      const a = section[j],
        b = section[(j + 1) % section.length];
      const x = 0.5 * (a[0] + b[0]),
        k = 0.5 * (a[1] + b[1]);
      const middle = Math.abs(x) > 0.635;
      if (y > rise + 0.01) colour = jade;
      let dye = colour;
      if (k < 0.001) dye = y < 1.49 ? colour : navy;
      else if (k > web - 0.001) dye = colour;
      else if (!middle && k < 0.134) dye = y > rise ? tan : ocean;
      else if (d < corner && middle) dye = x < 0 ? cream : navy;
      else if (d < corner && k > web - 0.13) dye = jade;
      const rough = mix(0.983, 1.018, 0.5 + 0.5 * sin(i * 8.109));
      p.face([at(lo, b), at(hi, b), at(hi, a), at(lo, a)], middle ? dye : tint(dye, rough));
    }
  }
  for (const j of [0, rows.length - 1]) {
    const ring = section.map((pt) => at(rows[j], pt));
    p.face(j ? ring : ring.reverse(), navy);
  }
}

function panels(p) {
  const h = web * 0.5 - round;
  const front = p.pivot(-faceX - 0.014, centreY, 0);
  const back = p.pivot(faceX + 0.014, centreY, 0, PI);
  printed(front, -0.017, 0, 0, 9.392, 'kimi', { wear: 0.284, glow: 0.116, cols: 21 });
  printed(back, -0.017, 0, 0, 9.693, 'coast', { wear: 0.28, glow: 0.091, cols: 21 });
  for (const s of sides) {
    for (const [side, f] of [
      [1, front],
      [-1, back],
    ]) {
      const stripe = (z, w, c, x = 0) => {
        const out = s * corner;
        const a = s * z,
          b = s * (z + 0.89);
        const q = [
          [x, -h, a],
          [x, -h, w ? a + w * s : out],
          [x, h, w ? b + w * s : out],
          [x, h, b],
        ];
        f.face(s < 0 ? q.reverse() : q, c);
      };
      stripe(4.716, 0, side > 0 ? ocean : jade);
      stripe(4.588, 0.081, tan, -0.004);
      stripe(4.804, 0.221, side > 0 ? jade : ocean, -0.011);
      stripe(5.101, 0.076, flame, -0.009);
      relief(f, -0.025, 0.054, s * 6.981, 2.253, side === 1 ? cream : seed, 0.007);
      f.box(-0.012, -0.947, s * 7.009, 0.028, 0.047, 2.452, side === 1 ? jade : ocean);
    }
    const z = (legZ + web * 0.5) * s;
    for (const f of [p, p.pivot(0, 0, 0, PI)]) {
      const q = f.pivot(-faceX - 0.013, 0, z);
      printed(q, -0.014, 3.74, 0, 1.754, 'race', { wear: 0.418, glow: 0.094 });
      printed(q, -0.014, 2.449, 0, 1.347, s > 0 ? 'oscar' : 'sunny', { wear: 0.378, glow: 0.105 });
      q.box(0.003, 3.169, 0, 0.019, 0.021, 1.766, jade);
      for (const dy of [1.23, 4.446])
        for (const d of sides) {
          const hook = q.pivot(-0.019, dy, 0.951 * d);
          hook.box(0, 0, 0, 0.024, 0.097, 0.11, dust);
          hook.tube([-0.02, 0, 0], [0.041, 0, 0], 0.031, alloy, 9);
        }
    }
  }
}

function stake(p, s) {
  const centre = (legZ + web / 2) * s;
  const q = p.pivot(0, 0, centre);
  q.box(0, -0.513, 0, 2.711, 0.915, 2.702, base);
  q.box(0, -0.083, 0, 2.228, 0.162, 2.534, iron);
  q.box(0, 0.041, 0, 1.53, 0.125, 2.515, navy);
  for (const t of sides) {
    const a = [t * 0.639, 5.183, 1.04 * s];
    const b = [t * 4.385, -0.128, 1.182 * s];
    const c = [t * 4.762, -0.276, -0.584 * s];
    q.tube([t * 0.418, 4.979, 0.995 * s], a, 0.109, navy);
    q.tube(a, b, 0.02, taut, 6);
    q.tube([t * 0.655, 4.446, -0.951 * s], c, 0.013, taut, 6);
    for (const [x, y, z] of [b, c]) {
      q.tube([x, -1.334, z], [x, y + 0.144, z], 0.042, alloy);
      q.box(x, y - 0.438, z, 0.717, 0.919, 0.702, base);
      q.box(x, y + 0.058, z, 0.827, 0.074, 0.79, iron);
    }
    for (const d of sides)
      q.tube([t * 0.958, -0.024, d * 1.024], [t * 0.958, 0.071, d * 1.024], 0.058, alloy, 6);
  }
  // Transponder receiver and protected cable at rail level.
  const f = q.pivot(0, 0, s * (-web * 0.5 - 0.044), s * PI * 0.5);
  f.box(0, 1.346, 0, 0.155, 0.964, 0.649, iron);
  f.box(-0.109, 1.408, 0, 0.194, 0.721, 0.396, navy);
  f.box(-0.219, 1.581, 0, 0.032, 0.102, 0.234, eye);
  f.box(-0.212, 1.261, 0, 0.025, 0.312, 0.282, taut);
  f.tube([-0.019, 1.241, 0], [-0.019, -0.116, 0], 0.039, taut);
}

export function rally(town) {
  const p = town.station(
    town.batch('Headlands timing bridge', { to: 458, scale: false, smooth: true, ambient: 0.475 }),
    town.road.gravel,
    0,
  );
  sleeve(p);
  panels(p);
  for (const s of sides) {
    const z = (legZ + 1.155) * s;
    cast(p, -0.658, 4.907, z, '03', 0.414, seed, { weight: 855, spacing: 0.051, depth: 0.012 });
    for (let i = 0; i < 3; i++) {
      const y = 5.517 + 0.387 * i,
        b = legZ + 0.62 - i * 0.109;
      const f = p.pivot(-0.65, y, b * s);
      f.tube([0, 0, 0], [-0.027, 0, 0], 0.119, ocean, 12);
    }
  }
  seam(p);
  shape(p);
  for (const s of sides) stake(p, s);
  reader(p);
}

// The sewn hems sit just proud of the stretched fabric. Use the same
// curve for the braid and the printed area, including the reverse side.
function seam(p) {
  const rows = path();
  for (const t of sides) {
    for (const k of [0.103, web - 0.109]) {
      const offset = t * (faceX + 0.006);
      const at = ({ y, z, u, v }) => [offset, y + u * k, z + v * k];
      for (let j = 1; j < rows.length; j++) {
        const r = rows[j];
        const finish = k < 1 ? (r.y > rise ? tan : navy) : r.y > rise ? ocean : jade;
        p.beam(at(rows[j - 1]), at(r), 0.019, 0.024, finish);
      }
    }
    for (const side of sides) {
      const a = side * (legZ + 1.146);
      p.box(t * 0.645, 4.449, a, 0.016, 0.031, 2.145, seed);
      p.box(t * 0.645, 4.479, a, 0.016, 0.023, 2.145, jade);
    }
  }
}
function sag(z) {
  const x = z / corner;
  return 0.148 * Math.max(0, 1 - x * x) ** 2;
}
function shape(frame) {
  const { p, n } = frame.data;
  const { R, o } = frame;
  for (let i = 0; i < p.length; i += 3) {
    const z = (p[i] - o[0]) * R[0] + (p[i + 2] - o[2]) * R[2];
    const t = z / corner;
    if (Math.abs(t) >= 1) continue;
    p[i + 1] -= sag(z);
    const a = (-0.592 * (1 - t * t) * t) / corner;
    n[i] += R[0] * n[i + 1] * a;
    n[i + 2] += R[2] * n[i + 1] * a;
  }
}

function reader(p) {
  // Downward-facing receivers on an aluminium raceway clear the
  // sight line between the turn at the crest and the rally entry.
  const y = rise + bore - 0.046;
  const at = (z) => [0.061, y - sag(z), z];
  for (let k = 0; k < 24; k++) {
    p.beam(at(corner * (k / 12 - 1)), at(corner * ((k + 1) / 12 - 1)), 0.139, 0.128, iron);
  }
  for (const z of [-6.13, -2.02, 2.02, 6.13]) {
    const q = p.pivot(0.044, y - sag(z), z);
    q.box(0, -0.073, 0, 0.458, 0.115, 0.664, alloy);
    q.box(-0.012, -0.148, 0, 0.396, 0.107, 0.587, taut);
    q.box(-0.063, -0.183, 0, 0.334, 0.079, 0.47, navy);
    q.box(-0.215, -0.151, 0, 0.026, 0.047, 0.171, eye);
    for (const t of sides) q.box(-0.091, -0.228, t * 0.122, 0.227, 0.036, 0.154, iron);
  }
}

// The two smaller timing beams. Match the gate numbers to the *next*
// sector. The dirt sector has the full bridge, the start uses its gantry.
export function transponders(town) {
  const loops = timingLoops(town.road);
  const legs = [];
  for (const i of [0, 2]) {
    const { s } = loops[i];
    const p = town.batch(i ? 'City split' : 'Embarcadero split', { to: 261 });
    for (const side of sides) {
      const e = edge(town.road, s, side);
      const f = p.pivot(...e.at(1.196, 0), Math.atan2(e.fz, e.fx));
      const board = side < 0 || i === 2;
      f.box(0, -0.184, 0, 0.924, 1.222, 1.436, base);
      f.box(0, 0.468, 0, 0.841, 0.172, 1.328, iron);
      f.box(0, 0.886, 0, 0.686, 0.744, 1.153, navy);
      f.box(0, 1.251, 0, 0.643, 0.157, 1.173, alloy);
      const r = f.pivot(0, 1.645, -0.623 * side, side * PI * 0.5);
      r.box(0, 0, 0, 0.172, 0.72, 0.38, iron);
      r.box(-0.121, 0.023, 0, 0.124, 0.508, 0.448, navy);
      r.box(-0.19, 0.052, 0, 0.025, 0.106, 0.278, eye);
      r.box(-0.19, -0.088, 0, 0.025, 0.076, 0.266, taut);
      if (board) {
        legs.push(f);
        for (const t of sides) {
          const q = t < 0 ? f : f.pivot(0, 0, 0, PI);
          cast(q, -0.279, 3.415, 0, '0' + (i + 2), 0.526, seed, {
            weight: 912,
            width: 1.041,
            spacing: 0.021,
            depth: 0.012,
          });
        }
      } else {
        f.box(0, 1.634, 0, 0.541, 0.816, 1.134, ocean);
        f.box(0, 2.067, 0, 0.632, 0.113, 1.212, jade);
      }
    }
  }
  const q = town.repeat('Split markers', legs, { to: 259 });
  q.box(0, 2.73, 0, 0.453, 3.068, 1.165, ocean);
  q.box(0, 3.563, 0, 0.518, 1.101, 1.211, jade);
  q.box(0, 4.138, 0, 0.524, 0.039, 1.236, tan);
  q.box(0, 4.214, 0, 0.566, 0.131, 1.267, navy);
  for (const s of sides) {
    q.box(0, 2.023, s * 0.56, 0.513, 1.814, 0.082, alloy);
    const f = s === 1 ? q : q.pivot(0, 0, 0, PI);
    cast(f, -0.28, 3.911, 0, 'SECTOR', 0.14, ocean, {
      weight: 728,
      width: 0.96,
      spacing: 0.096,
      depth: 0.009,
    });
    relief(f, -0.246, 2.394, 0, 0.796, cream, 0.01);
    for (let j = 0; j < 3; j++)
      f.box(-0.233, 1.528 + 0.111 * j, 0, 0.027, 0.072, 1.042, [tan, flame, cream][j]);
  }
}
