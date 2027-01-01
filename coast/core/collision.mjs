import { clamp, hypot, smooth } from './math.mjs';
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

function record(c, x, z, speed, wall) {
  if (speed <= c.hit) return;
  c.hit = speed;
  c.hitX = c.x + x;
  c.hitZ = c.z + z;
  c.wallHit = wall;
}

function resolve(a, b, x, z, nx, nz, wall, first) {
  const sx = x - a.x,
    sz = z - a.z,
    tx = b ? x - b.x : 0,
    tz = b ? z - b.z : 0;
  const normal = pointSpeed(a, sx, sz, nx, nz) - (b ? pointSpeed(b, tx, tz, nx, nz) : 0);
  if (normal >= 0) return;
  const restitution = first ? smooth(1.6, 6.2, -normal) * (b ? 0.13 : 0.16) : 0;
  const j =
    (-(1 + restitution) * normal) / (inverse(a, sx, sz, nx, nz) + (b ? inverse(b, tx, tz, nx, nz) : 0));
  apply(a, sx, sz, j * nx, j * nz);
  if (b) apply(b, tx, tz, -j * nx, -j * nz);
  const tangent = pointSpeed(a, sx, sz, -nz, nx) - (b ? pointSpeed(b, tx, tz, -nz, nx) : 0);
  const maxDrag = j * (b ? 0.26 : 0.36);
  const t = clamp(
    -tangent / (inverse(a, sx, sz, -nz, nx) + (b ? inverse(b, tx, tz, -nz, nx) : 0)),
    -maxDrag,
    maxDrag,
  );
  apply(a, sx, sz, -t * nz, t * nx);
  if (b) apply(b, tx, tz, t * nz, -t * nx);
  record(a, sx, sz, -normal, wall);
  if (b) record(b, tx, tz, -normal, 0);
  else a.scrape = max(a.scrape, abs(tangent) * min(1, j * 0.02));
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
    if (depth < -0.00035) continue;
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
  if (!n) return false;
  for (let pass = 0; pass < (n > 1 ? 5 : 1); pass++) {
    for (let i = 0; i < n; i++) {
      const a = contacts[i];
      resolve(c, null, a.px, a.pz, a.nx, a.nz, side, pass === 0);
    }
  }
  c.x += nx * maxDepth;
  c.z += nz * maxDepth;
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
  resolve(a, b, nx * normal - nz * tangent, nz * normal + nx * tangent, nx, nz, 0, true);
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
