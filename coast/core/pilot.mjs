import { G, clamp, hypot, mix, sat, smooth } from './math.mjs';

export class Pilot {
  constructor(plan) {
    this.plan = plan;
    this.here = {};
    this.point = {};
    this.target = {};
    this.cmd = {};
  }

  run(car, offset = 0, limit = Infinity) {
    const { plan, here, point, target, cmd } = this;
    const { line } = plan;
    const { s } = car.frame,
      v = car.speed;
    line.at(s, here);
    // Aim with the velocity vector, not just the bonnet. The slip expected
    // at a loaded rear axle is a feedforward reference for countersteering.
    const preview = clamp(5 + 0.42 * v, 5, 22);
    line.at(s + preview / here.scale, point);
    const dx = point.x - offset * point.fz - car.x,
      dz = point.z + offset * point.fx - car.z;
    const length = hypot(dx, dz);
    const path = Math.atan2(dz, dx);
    const velocity = Math.atan2(car.vz, car.vx);
    const face = Math.atan2(car.F.z, car.F.x);
    const beta = Math.atan2(car.v, Math.max(3, car.u));
    const toward = path - (v > 2 ? velocity : face);
    const k = (2 * Math.sin(toward)) / Math.max(2, length);
    const lateral = (v * v * k) / G;
    const slip = 1.371 * k - lateral / (17.3 - 10.95 * here.loose);
    cmd.rack =
      Math.atan(2.575 * k) +
      (0.018 + 0.016 * here.loose) * lateral +
      0.1 * (v * k + car.wu) +
      0.84 * (beta - slip) * smooth(3, 9, v);
    plan.at(s + (0.155 * v) / here.scale, target);
    const speed = Math.min(target.speed, limit);
    const demand = clamp(
      1.85 * (speed - v) +
        Math.min(0, target.accel) * 0.71 +
        Math.max(0, target.accel) * 0.92 +
        G * here.grade +
        0.15 +
        0.000405 * v * v,
      -14,
      12,
    );
    const power = Math.min(8.92, 156 / Math.max(3, v));
    cmd.throttle = sat((demand + 0.43) / (power + 0.43));
    cmd.brake = sat((-demand - 0.6) / mix(13.7, 10.8, here.loose));
    return cmd;
  }
}
