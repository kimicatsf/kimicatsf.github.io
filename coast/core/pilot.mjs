import { atan2, atan, sin } from './scalar.mjs';
import { G, clamp, hypot, mix, sat, smooth } from './math.mjs';

export class Pilot {
  constructor(plan) {
    this.plan = plan;
    this.here = {};
    this.point = {};
    this.target = {};
    this.cmd = {};
  }

  run(car, offset = 0, limit = Infinity, approach = null) {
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
    const path = atan2(dz, dx);
    const velocity = atan2(car.vz, car.vx);
    const face = atan2(car.F.z, car.F.x);
    const beta = atan2(car.v, Math.max(3, car.u));
    const toward = path - (v > 2 ? velocity : face);
    const requested = (2 * sin(toward)) / Math.max(2, length);
    const limitK = (G * mix(1.065, 0.61, here.loose)) / Math.max(v * v, 25);
    const k = approach ? clamp(requested, -limitK, limitK) : requested;
    const lateral = (v * v * k) / G;
    const slip = 1.371 * k - lateral / (17.3 - 10.95 * here.loose);
    cmd.rack =
      atan(2.575 * k) +
      (0.018 + 0.016 * here.loose) * lateral +
      (approach ? 0.157 : 0.1) * (v * k + car.wu) +
      0.84 * (beta - slip) * smooth(3, 9, v);
    if (approach) {
      target.speed = approach.speed;
      target.accel = approach.accel;
    } else plan.at(s + (0.155 * v) / here.scale, target);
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
    if (approach) {
      // Trail off the brakes as the front wheels take a set. A sustained
      // mismatch between yaw rate and target curvature calls for less brake
      // pressure before asking the fronts to catch a slide.
      const betaError = Math.abs(beta - slip);
      const yaw = Math.abs(v * k + car.wu);
      const confidence = 1 - smooth(0.09, 0.325, betaError + 0.17 * yaw);
      const used = Math.min(1, Math.abs(lateral) / mix(1.13, 0.648, here.loose));
      const reserve = Math.sqrt(Math.max(0.0625, 1 - used * used));
      if (v > 6) {
        cmd.brake = Math.min(cmd.brake, (0.08 + reserve * 0.756) * confidence + 0.027);
        cmd.throttle = Math.min(cmd.throttle, 0.42 + 0.85 * confidence);
      }
    }
    return cmd;
  }
}
