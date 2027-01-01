import { boundary, response } from './boundary.mjs';
import { clamp, hypot, mix, smooth } from './math.mjs';
import { METRICS as C } from './rig.mjs';

const { abs, min, max } = Math;
const IM = 1 / C.mass;
const IZ =
  1 /
  (C.yawInertia +
    C.cornerMass * (2 * (C.front ** 2 + C.back ** 2) + 0.5 * (C.frontTrack ** 2 + C.rearTrack ** 2)));
const W = C.width * 0.5;
// Open wheels are the widest structure. Include both wing tips in
// wall impacts and narrow the tail across the rear crash structure.
const shell = [
  [C.nose, 0.411],
  [C.nose, -0.411],
  [C.nose - 0.126, -0.867],
  [C.front + 0.166, -W],
  [-C.back - 0.189, -W],
  [-C.tail, -0.535],
  [-C.tail, 0.535],
  [-C.back - 0.189, W],
  [C.front + 0.166, W],
  [C.nose - 0.126, 0.867],
];
const yawRate = (c) => -(c.wf * c.F.y + c.wu * c.U.y + c.wr * c.R.y);
// Use the mean pavement plane for the barrier. A level-only impulse on
// a steep slope would leave the pre-impact vertical velocity unopposed.
function heightComponent(c, nx, nz) {
  const f = c.frame;
  const slope = (f.dy + (f.dbank || 0) * f.d) / max(0.3, 1 - f.k * f.d);
  return slope * (f.fx * nx + f.fz * nz) + f.bank * (f.fx * nz - f.fz * nx);
}
const inverse = (c, rx, rz, nx, nz) =>
  IM * (1 + heightComponent(c, nx, nz) ** 2) + (rx * nz - rz * nx) ** 2 * IZ;
const pointSpeed = (c, x, z, nx, nz) =>
  c.vx * nx + c.vz * nz + c.vy * heightComponent(c, nx, nz) + yawRate(c) * (x * nz - z * nx);

function apply(c, x, z, ix, iz) {
  c.vx += ix * IM;
  c.vz += iz * IM;
  c.vy += heightComponent(c, ix, iz) * IM;
  // Full-height crash barriers and wheel contacts oppose horizontal motion
  // through the midline. Apply the angular impulse about the vertical axis.
  const spin = (x * iz - z * ix) * IZ;
  c.wf -= spin * c.F.y;
  c.wu -= spin * c.U.y;
  c.wr -= spin * c.R.y;
}

function record(c, x, z, speed, wall, nx = 0, nz = 0, change = speed, slide = 0, peer = -1, span = 0) {
  if (speed <= c.hit) return;
  c.hit = speed;
  c.hitX = c.x + x;
  c.hitZ = c.z + z;
  c.wallHit = wall;
  c.hitNX = nx;
  c.hitNZ = nz;
  c.deltaV = change;
  c.slide = slide;
  // Latch the contact in the composite's rest frame before separation
  // or the next substep changes the centre of mass or heading.
  const f = 1 / hypot(c.F.x, c.F.z),
    u = c.F.x * f,
    v = c.F.z * f;
  const patch = (c.patch ??= {});
  patch.x = u * z - v * x;
  patch.z = -u * x - v * z;
  patch.nx = u * nz - v * nx;
  patch.nz = -u * nx - v * nz;
  patch.peer = peer;
  patch.span = span;
  patch.clearance = 0;
}

function vehicleImpact(a, b, x, z, nx, nz, span) {
  const sx = x - a.x,
    sz = z - a.z,
    tx = x - b.x,
    tz = z - b.z;
  const normal = pointSpeed(a, sx, sz, nx, nz) - pointSpeed(b, tx, tz, nx, nz);
  if (normal >= 0) return;
  const restitution = smooth(1.6, 6.2, -normal) * 0.13;
  const j = (-(1 + restitution) * normal) / (inverse(a, sx, sz, nx, nz) + inverse(b, tx, tz, nx, nz));
  apply(a, sx, sz, j * nx, j * nz);
  apply(b, tx, tz, -j * nx, -j * nz);
  const tangent = pointSpeed(a, sx, sz, -nz, nx) - pointSpeed(b, tx, tz, -nz, nx);
  const maxDrag = j * 0.26;
  const t = clamp(-tangent / (inverse(a, sx, sz, -nz, nx) + inverse(b, tx, tz, -nz, nx)), -maxDrag, maxDrag);
  apply(a, sx, sz, -t * nz, t * nx);
  apply(b, tx, tz, t * nz, -t * nx);
  const change = hypot(j, t) * IM;
  record(a, sx, sz, -normal, 0, nx, nz, change, tangent, b.entry, span);
  record(b, tx, tz, -normal, 0, -nx, -nz, change, tangent, a.entry, span);
}

// Solve both bumper corners and a shared sliding direction together.
// K couples the two normal impulses. Eliminate these first, then enforce
// the tangential speed or the sliding limit on the resultant. A square
// impact must not acquire yaw from the order of the bumper corners.
function pair(c, p, q) {
  const cross = IM * (p.nx * q.nx + p.nz * q.nz + p.up * q.up) + p.arm * q.arm * IZ;
  const determinant = p.K * q.K - cross * cross;
  if (determinant < 1e-11) return false;
  const x = 0.5 * (p.xArm + q.xArm),
    z = 0.5 * (p.zArm + q.zArm);
  const factor = 1 / hypot(p.nx + q.nx, p.nz + q.nz);
  const tx = -(p.nz + q.nz) * factor,
    tz = (p.nx + q.nx) * factor;
  const up = heightComponent(c, tx, tz),
    arm = x * tz - z * tx;
  const Kpt = IM * (p.nx * tx + p.nz * tz + p.up * up) + p.arm * arm * IZ;
  const Kqt = IM * (q.nx * tx + q.nz * tz + q.up * up) + q.arm * arm * IZ;
  const u = p.target + p.closing,
    v = q.target + q.closing;
  const Jp = (q.K * u - v * cross) / determinant,
    Jq = (p.K * v - u * cross) / determinant;
  const a = (q.K * Kpt - Kqt * cross) / determinant,
    b = (p.K * Kqt - Kpt * cross) / determinant;
  const Kt = inverse(c, x, z, tx, tz) - Kpt * a - Kqt * b;
  if (Kt <= 1e-8) return false;
  let slide = -(pointSpeed(c, x, z, tx, tz) + Kpt * Jp + Kqt * Jq) / Kt;
  const limit = min(p.drag, q.drag);
  if (abs(slide) > limit * (Jp + Jq - (a + b) * slide)) {
    const sign = limit * Math.sign(slide);
    const d = 1 + sign * (a + b);
    if (d <= 0) return false;
    slide = (sign * (Jp + Jq)) / d;
  }
  const left = Jp - a * slide,
    right = Jq - b * slide;
  // One corner unloading changes the active set. Fall back to the
  // unilateral projection, which also handles bevels and curved rails.
  if (left <= 0 || right <= 0 || abs(slide) > limit * (left + right) + 1e-5) return false;
  p.normal = left;
  q.normal = right;
  p.shear = q.shear = slide * factor;
  apply(c, p.xArm, p.zArm, p.nx * left, p.nz * left);
  apply(c, q.xArm, q.zArm, q.nx * right, q.nz * right);
  apply(c, x, z, tx * slide, tz * slide);
  return true;
}

// Additional oblique contacts can unload a neighbouring corner. Limit
// the accumulated impulse at each point, allowing a later iteration to
// release an earlier one. Its friction cone changes with normal impulse.
function constrain(c, a) {
  const x = a.xArm,
    z = a.zArm,
    nx = a.nx,
    nz = a.nz;
  const vn = pointSpeed(c, x, z, nx, nz);
  const j = max(-a.normal, (a.target - vn) / a.K);
  a.normal += j;
  apply(c, x, z, j * nx, j * nz);
  const vt = pointSpeed(c, x, z, -nz, nx);
  const limit = a.drag * a.normal;
  const hold = clamp(a.shear - vt / a.T, -limit, limit);
  const t = hold - a.shear;
  a.shear = hold;
  apply(c, x, z, -t * nz, t * nx);
  return abs(j) + abs(t);
}

// A near head-on impact sees both the nose and the curved plane of
// the wing. Solve the active pair simultaneously and reject it if it
// would send any other point through the wall. Starting at the deepest
// contacts also preserves left/right symmetry for a one-tip collision.
function patchPair(c, contacts, n) {
  if (n < 2) return false;
  if (n === 2) return pair(c, contacts[0], contacts[1]);
  for (let i = 1; i < n; i++) {
    const a = contacts[i];
    let k = i;
    while (k > 0 && contacts[k - 1].gap > a.gap) {
      contacts[k] = contacts[k - 1];
      k--;
    }
    contacts[k] = a;
  }
  const { vx, vy, vz, wf, wu, wr } = c;
  for (let i = 0; i < n - 1; i++)
    for (let j = i + 1; j < n; j++) {
      const a = contacts[i],
        b = contacts[j];
      if (!pair(c, a, b)) continue;
      let ok = true;
      for (let k = 0; k < n; k++) {
        if (k === i || k === j) continue;
        const p = contacts[k];
        if (pointSpeed(c, p.xArm, p.zArm, p.nx, p.nz) < p.target - 0.0001) {
          ok = false;
          break;
        }
      }
      if (ok) return true;
      c.vx = vx;
      c.vy = vy;
      c.vz = vz;
      c.wf = wf;
      c.wu = wu;
      c.wr = wr;
      a.normal = a.shear = b.normal = b.shear = 0;
    }
  return false;
}

function manifold(c, contacts, n, side, depth) {
  for (let i = 0; i < n; i++) {
    const a = contacts[i];
    const x = (a.xArm = a.px - c.x),
      z = (a.zArm = a.pz - c.z);
    const { nx, nz } = a;
    const { low, high, drag, interval } = response(boundary(a.s, side));
    a.closing = -pointSpeed(c, x, z, nx, nz);
    a.along = pointSpeed(c, x, z, -nz, nx);
    a.arm = x * nz - z * nx;
    a.up = heightComponent(c, nx, nz);
    a.drag = drag;
    const bounce = mix(low, high, smooth(3, 25, a.closing)) * smooth(0.62, 3.2, a.closing);
    // A corner just behind the leading edge only contributes when it
    // would close its remaining gap during the same short impact.
    const separation = max(0, a.gap + depth - 0.00035);
    const compliance = interval * max(0.001, 1 - smooth(0.088, 0.18, separation));
    a.target = bounce * a.closing - separation / compliance;
    a.K = inverse(c, x, z, nx, nz);
    a.T = inverse(c, x, z, -nz, nx);
    a.normal = 0;
    a.shear = 0;
  }
  const solved = patchPair(c, contacts, n);
  for (let pass = 0; !solved && pass < 26; pass++) {
    let change = 0;
    for (let i = 0; i < n; i++) change += constrain(c, contacts[i]);
    if (change < 0.001) break;
  }
  let force = 0,
    x = 0,
    z = 0,
    nx = 0,
    nz = 0,
    speed = 0,
    slide = 0,
    second = 0,
    ix = 0,
    iz = 0;
  for (let i = 0; i < n; i++) {
    const a = contacts[i],
      j = a.normal;
    if (!(j > 0)) continue;
    x += a.xArm * j;
    z += a.zArm * j;
    nx += a.nx * j;
    nz += a.nz * j;
    ix += a.nx * j - a.nz * a.shear;
    iz += a.nz * j + a.nx * a.shear;
    speed = max(speed, a.closing);
    slide += a.along * j;
    second += j * (a.xArm * a.xArm + a.zArm * a.zArm);
    force += j;
  }
  if (force > 0) {
    const inv = 1 / force;
    // RMS radius of the active contact points. A square hit spreads
    // force across the bumper. A single loaded corner gives zero.
    const span = Math.sqrt(max(0, second * inv - (x * x + z * z) * inv * inv));
    record(c, x * inv, z * inv, speed, side, nx * inv, nz * inv, hypot(ix, iz) * IM, slide * inv, -1, span);
    c.scrape = max(c.scrape, abs(slide * inv) * min(1, force * 0.02));
  }
}

// Sample the beveled crash structure against the two actual offset curves.
// Using the barrier derivative matters where a shoulder opens or narrows.
export function walls(c, road) {
  const f = road.project(c.x, c.z, c.frame.s, c.frame);
  if (f.left + f.d > 3.02 && f.right - f.d > 3.02) return false;
  const side = f.d < 0 ? -1 : 1;
  const contacts = (c.wallPoints ??= shell.map(() => ({})));
  const norm = 1 / hypot(c.F.x, c.F.z),
    u = c.F.x * norm,
    v = c.F.z * norm;
  let n = 0,
    touching = false,
    maxDepth = 0,
    nx = 0,
    nz = 0;
  for (let i = 0; i < shell.length; i++) {
    const l = shell[i][0],
      d = shell[i][1];
    const x = c.x + u * l - v * d,
      z = c.z + v * l + u * d;
    const a = road.project(x, z, f.s, contacts[n]);
    const edge = side > 0 ? a.right : a.left;
    const depth = a.d * side - edge;
    if (depth < -0.18) continue;
    a.gap = -depth;
    if (a.gap <= 0.00035) touching = true;
    const dh = (side > 0 ? a.dright : a.dleft) / max(0.24, 1 - a.k * a.d);
    const scale = 1 / Math.sqrt(1 + dh * dh);
    a.nx = (a.fz * side + a.fx * dh) * scale;
    a.nz = (-a.fx * side + a.fz * dh) * scale;
    a.px = x;
    a.pz = z;
    if (depth * scale > maxDepth) {
      maxDepth = depth * scale;
      nx = a.nx;
      nz = a.nz;
    }
    n++;
  }
  if (!touching) return false;
  // Limit the patch relative to the first point to touch. Otherwise the
  // solver would include a deeper row of the bumper at the end of a fast
  // substep but exclude it at the same approach angle one tick earlier.
  for (let i = n - 1; i >= 0; i--) {
    if (contacts[i].gap + maxDepth <= 0.18) continue;
    const far = contacts[i];
    contacts[i] = contacts[--n];
    contacts[n] = far;
  }
  const before = c.hit;
  manifold(c, contacts, n, side, maxDepth);
  c.x += nx * maxDepth;
  c.z += nz * maxDepth;
  if (c.hit > before) {
    c.hitX += nx * maxDepth;
    c.hitZ += nz * maxDepth;
    const o = road.project(c.hitX, c.hitZ, f.s, (c.wallFoot ??= {}));
    const ground = road.surface ? road.surface(o, o.d) : o.h;
    const patch = c.patch;
    patch.clearance = C.sprungHeight + (ground - c.y - patch.x * c.R.y + patch.z * c.F.y) / max(0.55, c.U.y);
  }
  return true;
}

// Test the same convex outline against other cars as against the rails.
// A rectangular box would stop a chasing front wing on the empty air
// beside the narrower rear wing. Edges run clockwise in the F,R plane.
const range2 = 4 * max(...shell.map(([l, d]) => l * l + d * d));
const planes = shell.map(([l, d], i) => {
  const [x, z] = shell[(i + 1) % shell.length];
  const length = hypot(l - x, d - z);
  return [(d - z) / length, (x - l) / length];
});
const hull = () => ({
  x: new Float64Array(shell.length),
  z: new Float64Array(shell.length),
  u: 0,
  v: 0,
  lo: 0,
  hi: 0,
});
const leader = hull(),
  follower = hull(),
  axis = { depth: 0, x: 0, z: 0, plane: 0 };
function project(c, out) {
  const scale = 1 / hypot(c.F.x, c.F.z);
  const u = (out.u = c.F.x * scale),
    v = (out.v = c.F.z * scale);
  for (let i = 0; i < shell.length; i++) {
    const l = shell[i][0],
      d = shell[i][1];
    out.x[i] = c.x + u * l - v * d;
    out.z[i] = c.z + v * l + u * d;
  }
}
function clips(p, q, dir) {
  for (let i = 0; i < planes.length; i++) {
    const [l, d] = planes[i];
    const x = p.u * l - p.v * d,
      z = p.v * l + p.u * d;
    const edge = p.x[i] * x + p.z[i] * z;
    let support = Infinity;
    for (let j = 0; j < q.x.length; j++) support = min(support, q.x[j] * x + q.z[j] * z);
    const depth = edge - support;
    if (depth < 0) return false;
    if (depth < axis.depth) {
      axis.depth = depth;
      axis.x = x * dir;
      axis.z = z * dir;
      axis.plane = (edge - 0.5 * depth) * dir;
    }
  }
  return true;
}
// Clip both hulls to the common plane and use the centre of the
// overlapping patch. The small tolerance blends a near-parallel pair
// into a full contact instead of kicking the car at one wing tip.
function contactSpan(p, nx, nz, plane, sign) {
  let lo = Infinity,
    hi = -Infinity;
  let i = p.x.length - 1;
  let h = sign * (p.x[i] * nx + p.z[i] * nz - plane) - 0.003;
  let t = p.z[i] * nx - p.x[i] * nz;
  for (i = 0; i < p.x.length; i++) {
    const y = sign * (p.x[i] * nx + p.z[i] * nz - plane) - 0.003;
    const u = p.z[i] * nx - p.x[i] * nz;
    if (y <= 0) {
      lo = min(lo, u);
      hi = max(hi, u);
    }
    if (h > 0 !== y > 0) {
      const r = t + ((u - t) * h) / (h - y);
      lo = min(lo, r);
      hi = max(hi, r);
    }
    h = y;
    t = u;
  }
  p.lo = lo;
  p.hi = hi;
}
export function cars(a, b) {
  if ((a.x - b.x) ** 2 + (a.z - b.z) ** 2 > range2 || abs(a.y - b.y) > 1.65) return false;
  project(a, leader);
  project(b, follower);
  axis.depth = Infinity;
  if (!clips(leader, follower, -1) || !clips(follower, leader, 1)) return false;
  const { x: nx, z: nz, depth, plane } = axis;
  contactSpan(leader, nx, nz, plane, 1);
  contactSpan(follower, nx, nz, plane, -1);
  const lo = max(leader.lo, follower.lo),
    hi = min(leader.hi, follower.hi);
  const t = (lo + hi) * 0.5;
  vehicleImpact(a, b, nx * plane - nz * t, nz * plane + nx * t, nx, nz, max(0, hi - lo) * 0.375);
  const shift = 0.5 * depth;
  a.x += nx * shift;
  a.z += nz * shift;
  b.x -= nx * shift;
  b.z -= nz * shift;
  return true;
}

// Heights in the model are measured from the static ground plane.
// The reference in the solver is the sprung centre of mass.
const guards = [];
function skid(l, h, d) {
  for (const side of [-1, 1]) guards.push([l, h - C.sprungHeight, d * side]);
}
skid(C.nose - 0.147, C.wingHeight, 0.833);
skid(0.77, C.floor, 0.507);
skid(-0.861, C.floor + 0.014, 0.644);
skid(-C.back - 0.516, 0.113, 0.392);
const lower = guards.length;
skid(C.front, 0.574, 0.851);
skid(-C.back, 0.59, 0.864);
skid(0.534, 0.89, 0.172);
skid(-0.347, 1.01, 0.127);
skid(-C.tail + 0.174, 0.878, 0.529);

function groundImpulse(c, l, h, d, nx, ny, nz, maxImpulse) {
  const { F, U, R } = c;
  const u = nx * F.x + ny * F.y + nz * F.z,
    v = nx * U.x + ny * U.y + nz * U.z,
    r = nx * R.x + ny * R.y + nz * R.z;
  const x = h * r - d * v,
    y = d * u - l * r,
    z = l * v - h * u;
  const rate = c.vx * nx + c.vy * ny + c.vz * nz + c.wf * x + c.wu * y + c.wr * z;
  if (rate >= 0) return 0;
  const inertia = IM + (x * x) / C.rollInertia + y * y * IZ + (z * z) / C.pitchInertia;
  const j = min(-rate / inertia, maxImpulse);
  c.vx += j * nx * IM;
  c.vy += j * ny * IM;
  c.vz += j * nz * IM;
  c.wf += (j * x) / C.rollInertia;
  c.wu += j * y * IZ;
  c.wr += (j * z) / C.pitchInertia;
  return j;
}

export function skidPlate(c, road) {
  const { F, U, R, frame: f } = c;
  const height = c.y - f.y - f.bank * f.d;
  const atRisk = height - C.nose * abs(F.y) - W * abs(R.y) < C.sprungHeight + 0.08;
  if (!atRisk && U.y > 0.68) return;
  const o = (c.guardPoint ??= {});
  let depth = 0;
  for (let i = 0; i < (U.y > 0.68 ? lower : guards.length); i++) {
    const l = guards[i][0],
      h = guards[i][1],
      d = guards[i][2];
    const x = l * F.x + h * U.x + d * R.x,
      y = l * F.y + h * U.y + d * R.y,
      z = l * F.z + h * U.z + d * R.z;
    if (height + y > 0.46) continue;
    road.contact(c.x + x, c.z + z, f.s, o);
    const overlap = o.h - c.y - y;
    if (overlap < 0) continue;
    depth = max(depth, overlap);
    const j = groundImpulse(c, l, h, d, o.nx, o.ny, o.nz, Infinity);
    if (j > 0) {
      const vx = c.vx + c.wf * (U.x * -d + R.x * h) + c.wu * (F.x * d - R.x * l) + c.wr * (U.x * l - F.x * h);
      const vz = c.vz + c.wf * (U.z * -d + R.z * h) + c.wu * (F.z * d - R.z * l) + c.wr * (U.z * l - F.z * h);
      const vy = -(vx * o.nx + vz * o.nz) / o.ny;
      const length = Math.sqrt(vx * vx + vy * vy + vz * vz);
      if (length > 0.01) groundImpulse(c, l, h, d, -vx / length, -vy / length, -vz / length, j * 0.54);
      record(c, x, z, j * IM, 0);
    }
  }
  c.y += depth * 0.66;
}
