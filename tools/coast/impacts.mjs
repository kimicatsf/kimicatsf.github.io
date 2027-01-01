// Deterministic stress test for banked impacts and wall containment.
// node tools/coast/impacts.mjs 10000
import { makeCar, place } from '../../coast/core/rig.mjs';
import { Circuit } from '../../coast/core/ground.mjs';
import { step, RATE } from '../../coast/core/step.mjs';
import { TAU, randomStream } from '../../coast/core/math.mjs';
import { ratioFor } from '../../coast/core/power.mjs';

const road = new Circuit(),
  runs = Number(process.argv[2]) || 250,
  rand = randomStream(77);
let strikes = 0,
  largestRotation = 0,
  peakWheelLoad = 0;
for (let i = 0; i < runs; i++) {
  const s = i < 12 ? 1370 + i * 10 : rand() * road.length;
  const car = makeCar(),
    pack = [car],
    cmd = [{ throttle: rand() < 0.5 ? 0 : 1, steer: rand() * 2 - 1 }];
  const speed = 12 + rand() * 57,
    heading = (rand() < 0.5 ? -1 : 1) * (rand() ** 2 * 1.4 + 0.09);
  place(car, road, s, 0, speed, heading);
  const e = car.engine;
  e.gear = speed < 24 ? 2 : speed < 37 ? 3 : speed < 45 ? 4 : speed < 54 ? 5 : 6;
  e.omega = car.wheels[0].spin * ratioFor(e.gear);
  e.rpm = (e.omega * 60) / TAU;
  let hit = 0;
  for (let tick = 0; tick < 1.85 * RATE; tick++) {
    step(pack, road, cmd);
    const f = car.frame;
    hit = Math.max(hit, car.hit);
    largestRotation = Math.max(largestRotation, Math.abs(car.wu));
    for (const w of car.wheels) peakWheelLoad = Math.max(peakWheelLoad, w.load);
    if (
      !Number.isFinite(car.x + car.speed + f.d) ||
      car.speed > speed + 25 ||
      Math.abs(car.vy) > 20 ||
      car.U.y < 0.6 ||
      f.d > f.right + 0.1 ||
      f.d < -f.left - 0.1
    ) {
      throw Error('Impact regression ' + JSON.stringify({ i, s, speed, heading, cmd, tick }));
    }
  }
  if (hit > 0) strikes++;
}
console.log({ runs, strikes, largestRotation, peakWheelLoad });
