import { boundary, response } from './boundary.mjs';
import { clamp, hypot, mix, smooth } from './math.mjs';
import { METRICS as C } from './rig.mjs';

const { abs, min, max } = Math;
const IM = 1 / C.mass;
const IZ =
  1 /
  (C.yawInertia +
    C.cornerMass * (2 * (C.front ** 2 + C.back ** 2) + 0.5 * (C.frontTrack ** 2 + C.rearTrack ** 2)));
const W = C.width * 0.5,
  H = (C.nose + C.tail) * 0.5,
  SHIFT = (C.nose - C.tail) * 0.5;
const shell = [
  [C.nose, W - 0.22],
  [C.nose, -W + 0.22],
  [C.nose - 0.29, -W],
  [-C.tail + 0.23, -W],
  [-C.tail, -W + 0.19],
  [-C.tail, W - 0.19],
  [-C.tail + 0.23, W],
  [C.nose - 0.29, W],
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
  // Full-height crash barriers and door contacts oppose horizontal motion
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
  // Latch the contact in the sheet metal's rest frame before separation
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
  const solved = n === 2 && pair(c, contacts[0], contacts[1]);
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
  if (f.left + f.d > 2.7 && f.right - f.d > 2.7) return false;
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

function box(c) {
  const f = (c.hull ??= {});
  const r = 1 / hypot(c.F.x, c.F.z);
  f.u = c.F.x * r;
  f.v = c.F.z * r;
  f.x = c.x + SHIFT * f.u;
  f.z = c.z + SHIFT * f.v;
  return f;
}
const support = (f, u, v) => H * abs(f.u * u + f.v * v) + W * abs(f.u * v - f.v * u);

// Contact between oriented chassis boxes. Find the shallowest separating
// direction, then clip the incident corner to the reference face. Blend
// towards the midpoint for nearly parallel faces to avoid spurious yaw.
export function cars(a, b) {
  if ((a.x - b.x) ** 2 + (a.z - b.z) ** 2 > 23 || abs(a.y - b.y) > 1.65) return false;
  const p = box(a),
    q = box(b);
  const dx = p.x - q.x,
    dz = p.z - q.z;
  let depth = Infinity,
    nx = 0,
    nz = 0,
    reference;
  for (let i = 0; i < 4; i++) {
    const f = i < 2 ? p : q;
    const u = i % 2 === 0 ? f.u : -f.v,
      v = i % 2 === 0 ? f.v : f.u;
    const test = dx * u + dz * v,
      overlap = support(p, u, v) + support(q, u, v) - abs(test);
    if (overlap < 0) return false;
    if (overlap < depth) {
      depth = overlap;
      nx = test < 0 ? -u : u;
      nz = test < 0 ? -v : v;
      reference = f;
    }
  }
  const sign = reference === p ? 1 : -1;
  const incident = reference === p ? q : p;
  const tangentA = p.z * nx - p.x * nz,
    tangentB = q.z * nx - q.x * nz;
  const spanA = support(p, -nz, nx),
    spanB = support(q, -nz, nx);
  const lo = max(tangentA - spanA, tangentB - spanB);
  const hi = min(tangentA + spanA, tangentB + spanB);
  const longitudinal = incident.u * nx + incident.v * nz,
    lateral = incident.u * nz - incident.v * nx;
  const corner =
    (reference === p ? tangentB : tangentA) +
    sign * (-H * Math.sign(longitudinal) * lateral + W * Math.sign(lateral) * longitudinal);
  const mid = 0.5 * (lo + hi);
  const tangent = clamp(
    mid + smooth(0.012, 0.155, min(abs(longitudinal), abs(lateral))) * (corner - mid),
    lo,
    hi,
  );
  const normal = p.x * nx + p.z * nz - support(p, nx, nz) + 0.5 * depth;
  const span = (hi - lo) * 0.375 * (1 - smooth(0.005, 0.107, min(abs(longitudinal), abs(lateral))));
  vehicleImpact(a, b, nx * normal - nz * tangent, nz * normal + nx * tangent, nx, nz, span);
  const shift = 0.5 * depth;
  a.x += nx * shift;
  a.z += nz * shift;
  b.x -= nx * shift;
  b.z -= nz * shift;
  return true;
}

// Hard contacts for the sump guard, sills and cage. Normally all contact is
// through the springs. These points only matter if the chassis bottoms out or
// tips over after an impact. Positions are in body axes, relative to sprung CG.
const guards = [
  [1.95, -0.323, 0.71],
  [1.95, -0.323, -0.71],
  [-2, -0.31, 0.73],
  [-2, -0.31, -0.73],
  [0.07, -0.349, 0.87],
  [0.07, -0.349, -0.87],
  [1.48, 0.24, 0.83],
  [1.48, 0.24, -0.83],
  [-1.56, 0.27, 0.84],
  [-1.56, 0.27, -0.84],
  [0.26, 0.88, 0.59],
  [0.26, 0.88, -0.59],
  [-0.92, 0.86, 0.59],
  [-0.92, 0.86, -0.59],
];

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
  const atRisk = height - 2.12 * abs(F.y) - 0.92 * abs(R.y) < 0.47;
  if (!atRisk && U.y > 0.68) return;
  const o = (c.guardPoint ??= {});
  let depth = 0;
  for (let i = 0; i < (U.y > 0.68 ? 6 : guards.length); i++) {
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
