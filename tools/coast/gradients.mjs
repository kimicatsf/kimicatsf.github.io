// Stop, set the rear handbrake, release it, launch forward, stop again,
// use reverse to reposition, then select first. Run on the same crowned,
// banked and corrugated geometry as a race, including both surface seams.
import { pathToFileURL } from 'node:url';
import { Circuit } from '../../coast/core/ground.mjs';
import { makeCar, place } from '../../coast/core/rig.mjs';
import { RATE, step } from '../../coast/core/step.mjs';
import { delta } from '../../coast/core/math.mjs';

export function hillStart(road, s, d = 0) {
  const car = place(makeCar({ esc: true }), road, s, d),
    pack = [car];
  let hit = 0,
    yaw = 0,
    travel = 0,
    limit = 0;
  function advance(n, cmd) {
    const controls = [cmd];
    for (let i = 0; i < Math.round(n * RATE); i++) {
      step(pack, road, controls);
      hit = Math.max(hit, car.hit);
      yaw = Math.max(yaw, Math.abs(car.wu));
      travel = Math.max(travel, Math.abs(delta(s, car.frame.s, road.length)));
      limit = Math.max(limit, Math.abs(car.frame.d - d));
    }
  }
  const run = { s, d, grade: road.frame(s).dy, dirt: road.loose(s, d) };
  advance(2.15, { brake: 1 });
  run.held = car.speed;
  const x = car.x,
    z = car.z;
  advance(2.2, { hand: 1 });
  run.parked = car.speed;
  run.creep = Math.hypot(car.x - x, car.z - z);
  advance(1.5, {});
  run.roll = car.u;
  advance(1.25, { throttle: 0.93 });
  run.ahead = car.u;
  advance(2.5, { brake: 1 });
  run.stopped = car.speed;
  advance(1 / RATE, { brake: 1, reverse: true });
  advance(0.31, { brake: 1 });
  run.reverse = car.engine.gear;
  advance(1.02, { throttle: 0.78 });
  run.back = car.u;
  advance(2.25, { brake: 1 });
  run.still = car.speed;
  advance(1 / RATE, { brake: 1, reverse: true });
  run.first = car.engine.gear;
  return { ...run, hit, yaw, travel, limit };
}

export function excursion(spacing = 20) {
  if (!Number.isFinite(spacing) || spacing < 1) throw Error('Spacing must be at least one metre');
  const road = new Circuit(),
    rows = [];
  const stations = new Set([road.gravel, road.gravel - 1.4, road.gravel + 1.4, road.length - 1.4, 1.4]);
  for (let s = 0; s < road.length; s += spacing) stations.add(s);
  for (const s of stations)
    for (const d of [-0.61, 0, 0.61]) rows.push(hillStart(road, s, road.frame(s).half * d));
  return rows;
}

export function verifyStart(r) {
  const fail = (reason) => {
    throw Error(reason + ' at ' + r.s + ' m, offset ' + r.d + ' m');
  };
  if (!Object.values(r).every(Number.isFinite)) fail('Bad value');
  if (r.held > 0.001 || r.parked > 0.001 || r.creep > 0.025) fail('Failed to hold');
  // On shallow cambers the local ripples and rolling resistance can
  // exceed the force down the nominal slope.
  if (Math.abs(r.grade) >= 0.05 && r.roll * Math.sign(r.grade) > -0.038) fail('No roll down the hill');
  if (r.hit || r.ahead < 1 || r.back > -0.9 || r.reverse !== -1 || r.first !== 1)
    fail('Failed to change direction');
  if (r.stopped > 0.005 || r.still > 0.005) fail('Failed to stop');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const spacing = process.argv.slice(2).find((s) => s !== '--json');
  const rows = excursion(Number(spacing ?? 20));
  for (const run of rows) verifyStart(run);
  if (process.argv.includes('--json')) console.log(JSON.stringify(rows));
  else {
    console.log(rows.length, 'hill starts. Worst results over the lap');
    for (const name of [
      'grade',
      'held',
      'parked',
      'creep',
      'roll',
      'ahead',
      'stopped',
      'reverse',
      'back',
      'still',
      'first',
      'hit',
      'yaw',
      'travel',
      'limit',
    ]) {
      const extreme = (sign) => rows.reduce((a, b) => (sign * a[name] > sign * b[name] ? a : b));
      const low = extreme(-1),
        high = extreme(1);
      console.log(
        name,
        low[name].toFixed(6),
        'at',
        low.s.toFixed(1),
        'to',
        high[name].toFixed(6),
        'at',
        high.s.toFixed(1),
      );
    }
  }
}
