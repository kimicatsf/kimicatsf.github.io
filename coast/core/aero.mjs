import { smooth, sat, mix, delta } from './math.mjs';
import { sin } from './scalar.mjs';
import { PORTALS } from './bore.mjs';
import { alphabet, exposure } from './shelter.mjs';

const fetches = exposure.map((s) => Float64Array.from(s, (c) => alphabet.indexOf(c) / 63));
const n = fetches[0].length;
const { abs, max, sqrt } = Math;
const zone = (i, j, t, k, d) => {
  const row = fetches[k];
  const mid = fetches[1];
  return mix(mix(mid[i], mid[j], t), mix(row[i], row[j], t), d);
};
export function openAir(s, d, length) {
  const u = (s * n) / length,
    j = Math.floor(u);
  const cover = smooth(PORTALS[0] - 1.3, PORTALS[0] + 7.8, s) * smooth(PORTALS[1] + 1.3, PORTALS[1] - 7.8, s);
  return (1 - cover) * zone(j & (n - 1), (j + 1) & (n - 1), u - j, d < 0 ? 0 : 2, sat(abs(d) * 0.2));
}

// Wind travels along the bay. Use the same units and direction as
// the flags and sailboats. Three scales of coherent gusts are carried
// through the world rather than rolled separately for each driver.
export function onshore(x, z, t, scale, out) {
  const u = x - 5.32 * t,
    v = z - 1.53 * t;
  const a = sin(0.028 * u + 0.049 * v);
  const b = sin(0.091 * u - 0.013 * v + 0.685);
  const c = sin(0.154 * u + 0.061 * v - 1.135);
  out.x = scale * (5.32 + 1.21 * a + 0.656 * b + 0.266 * c);
  out.z = scale * (1.53 - 0.593 * a + 0.528 * b - 0.277 * c);
}

// Lateral force uses a near-linear slope in yaw at small angles and
// tends to a projected side area broadside. Balance moves rearward at
// large sideslip. Roll acts through the assumed pressure height.
export const DRAG_RELIEF = 0.216;
const pressure = 0.605;
const height = 0.131;
const station = () => ({ x: 0, z: 0, u: 0, v: 0, side: 0, drag: 0, lift: 0, speed: 0 });
export function bodyAir() {
  return {
    front: station(),
    rear: station(),
    elapsed: 0,
    x: 0,
    z: 0,
    drag: 0,
    side: 0,
    lift: 0,
    roll: 0,
    yaw: 0,
    pitch: 0,
  };
}
function axle(p, car, road, a, b, front, dt) {
  const { air, F, R, wake } = car;
  const arm = a.l;
  if (road.wind) {
    const left = a.ground,
      right = b.ground;
    const s = left.s + 0.5 * delta(left.s, right.s, road.length);
    const fraction = openAir(s, 0.5 * (left.d + right.d), road.length);
    road.wind(car.x + arm * F.x, car.z + arm * F.z, air.elapsed + dt * 0.5, fraction, p);
  } else p.x = p.z = 0;
  const u = car.u - car.wr * height - (p.x * F.x + p.z * F.z);
  const v = car.v + car.wf * height - car.wu * arm - (p.x * R.x + p.z * R.z);
  const uu = u * u,
    vv = v * v;
  const yaw = vv / (uu + vv + 0.01);
  const stern = smooth(-3, 6, u);
  const fraction = mix(0.47, 0.612, stern) * (1 - yaw) + 0.5 * yaw;
  const loading = (front ? fraction : 1 - fraction) * (1 - 0.171 * wake);
  const cross = sqrt(3.92 ** 2 * uu + 2.78 ** 2 * vv);
  p.u = u;
  p.v = v;
  p.speed = sqrt(uu + vv) * (1 - 0.193 * wake);
  p.side = -pressure * loading * cross * v;
  // Divide the drag between two stations. At zero yaw in clean air,
  // the lift centre sits 250 mm behind the sprung centre of mass.
  const windage = 1 + (0.236 * yaw) / (yaw + 0.134);
  p.drag = -0.5 * pressure * 0.862 * abs(u) * u * windage * (1 - DRAG_RELIEF * wake);
  const rearArm = -car.wheels[2].l;
  const load = (rearArm - 0.25 - 0.165 * wake) / (car.wheels[0].l + rearArm);
  p.lift =
    -pressure * 0.69 * max(0, u) ** 2 * (front ? load : 1 - load) * (1 - 0.267 * wake) * (1 - 0.61 * yaw);
}
export function aerodynamics(c, road, dt) {
  const { wheels: w, air: q } = c;
  const { front: a, rear: b } = q;
  axle(a, c, road, w[0], w[1], true, dt);
  axle(b, c, road, w[2], w[3], false, dt);
  q.elapsed += dt;
  q.x = 0.5 * (a.x + b.x);
  q.z = 0.5 * (a.z + b.z);
  q.drag = a.drag + b.drag;
  q.side = a.side + b.side;
  q.lift = a.lift + b.lift;
  q.roll = height * q.side;
  q.yaw = -w[0].l * a.side - w[2].l * b.side;
  q.pitch = w[0].l * a.lift + w[2].l * b.lift - 0.068 * q.drag;
  return q;
}
