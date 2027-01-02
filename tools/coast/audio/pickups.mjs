// Compute propagation lengths at build time. Keep them fixed during a
// camera cut so switching cameras won't shift the pitch of a running car.
import { JIG, MOUNTS } from '../../../coast/core/cell.mjs';
const scoop = [0, 0, 0.899];
const dogs = [0, JIG.rear.y, 0.337];
const pipe = JIG.exhaust;
const ground = [0, pipe[1], -pipe[2]];
const distance = ([x, y, z], [u, v, w]) => Math.hypot(x - u, y - v, z - w);
const route = (via, ear) => distance(scoop, via) + distance(via, ear);
export function pickups() {
  return ['chase', 'low', 'hood', 'bumper'].map((name) => {
    const { at, lead } = MOUNTS[name];
    // The intake scatters off the rear plane or off the mirror backs.
    // A pair of off-centre paths adds some width to the nominally
    // centred source. A single additional return comes from the road.
    const edge = at[1] < -3 ? JIG.wing : JIG.mirror;
    const lengths = [
      distance(at, pipe),
      distance(at, scoop),
      distance(at, dogs),
      distance(at, ground),
      route(edge, [0.093, at[1], at[2]]),
      route(edge, [-0.093, at[1], at[2]]),
    ];
    if ((Math.max(...lengths) * 96000) / 343 >= 2047) throw Error('Extend pickup delay line for ' + name);
    return [lead, ...lengths];
  });
}
