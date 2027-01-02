// Isolate barrier impulses from throttle, tire work and gravity. Use the
// same effective inertia about world vertical as the wall contact model.
// Count separating overlaps too. They must not pull the car back in.
import { Circuit } from '../../coast/core/ground.mjs';
import { randomStream } from '../../coast/core/math.mjs';
import { makeCar, place, METRICS as C } from '../../coast/core/rig.mjs';
import { walls } from '../../coast/core/collision.mjs';

const { cos, sin, abs, max, hypot, PI } = Math;
const half = C.width / 2;
const end = [
  [C.nose, 0.411],
  [C.nose - 0.126, 0.867],
  [C.front + 0.166, half],
  [-C.back - 0.189, half],
  [-C.tail, 0.535],
];
const inertia =
  C.yawInertia +
  C.cornerMass * (2 * (C.front ** 2 + C.back ** 2) + 0.5 * (C.frontTrack ** 2 + C.rearTrack ** 2));
function energy(c) {
  const yaw = c.wf * c.F.y + c.wu * c.U.y + c.wr * c.R.y;
  return 0.5 * (C.mass * (c.vx * c.vx + c.vy * c.vy + c.vz * c.vz) + inertia * yaw * yaw);
}
const road = new Circuit(),
  mark = {};
function penetration(c, side) {
  const norm = hypot(c.F.x, c.F.z),
    u = c.F.x / norm,
    v = c.F.z / norm;
  let depth = -Infinity;
  for (const [l, w] of end) {
    for (let sign = -1; sign <= 1; sign += 2) {
      road.project(c.x + l * u - sign * w * v, c.z + l * v + sign * w * u, c.frame.s, mark);
      depth = max(depth, side * mark.d - (side < 0 ? mark.left : mark.right));
    }
  }
  return depth;
}
const runs = Number(process.argv[2]) || 25000;
const rand = randomStream(338),
  c = makeCar();
let struck = 0,
  maxIntrusion = 0,
  maxGain = 0;
for (let i = 0; i < runs; i++) {
  const side = i % 2 ? -1 : 1,
    station = rand() * road.length;
  const f = road.frame(station),
    yaw = (2 * rand() - 1) * PI;
  const span = max(...end.map(([l, w]) => side * l * sin(yaw) + w * abs(cos(yaw))));
  const depth = 0.001 + rand() * 0.149;
  const d = side * ((side < 0 ? f.left : f.right) - span + depth);
  place(c, road, station, d, 0, yaw);
  for (let j = 0; j < 3; j++) {
    const step = side * (depth - penetration(c, side));
    c.x -= step * f.fz;
    c.z += step * f.fx;
  }
  const u = (rand() - 0.5) * 125,
    v = side * (rand() - 0.07) * 68;
  c.vx = u * f.fx - v * f.fz;
  c.vz = u * f.fz + v * f.fx;
  c.vy = u * f.dy + v * f.bank + 4 * (rand() - 0.5);
  c.wu = (rand() - 0.5) * 23;
  c.wr = (rand() - 0.5) * 3;
  c.wf = (rand() - 0.5) * 4;
  const start = energy(c);
  if (!walls(c, road)) throw Error('Missed contact at ' + station);
  const gain = energy(c) - start;
  const initial = penetration(c, side);
  if (initial > 0.00035) {
    // Curved shoulders can move the active point. Use up to two further
    // position projections as on a subsequent physics step.
    walls(c, road);
    walls(c, road);
  }
  const intrusion = penetration(c, side);
  maxGain = max(maxGain, gain, energy(c) - start);
  maxIntrusion = max(maxIntrusion, intrusion);
  if (c.hit) struck++;
  if (!Number.isFinite(maxGain + intrusion) || maxGain > 0.001 || intrusion > 0.002)
    throw Error(
      JSON.stringify({ i, station, side, depth, initial, intrusion, start, gain, maxGain, yaw, u, v }),
    );
}
console.log({ runs, struck, maxGain, maxIntrusion });
