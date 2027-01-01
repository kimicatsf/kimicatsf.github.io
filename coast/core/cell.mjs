// Shared with the Blender jig. All hard points in metres, right,
// forward and up from the static ground plane. The WebGL basis maps
// (x, y, z) to (x, z, -y). The physics origin is the sprung centre.
import { G } from './math.mjs';
import { METRICS as m, SPRUNG, WHEELBASE, FRONT, REAR } from './formula.mjs';

const axle = (fore, spec) => {
  const sprung = (SPRUNG * (fore ? m.back : m.front)) / (2 * WHEELBASE);
  const height = spec.free - (G * (sprung + m.cornerMass)) / spec.stiffness;
  return Object.freeze({
    ...spec,
    x: (fore ? m.frontTrack : m.rearTrack) * 0.5,
    y: fore ? m.front : -m.back,
    z: height,
  });
};

export const JIG = Object.freeze({
  front: axle(true, FRONT),
  rear: axle(false, REAR),
  helmet: [0, 0.231, 0.799],
  eyes: [0, 0.215, 0.827],
  // The chassis reference for the column, followed by dimensions and
  // pivots expressed in the steering wheel's own tilted frame.
  rim: [0, 0.553, 0.607],
  tilt: -0.262,
  grip: 0.122,
  paddle: [0.043, 0.049, 0],
  lever: [0.033, 0.048, -0.041],
  screen: [0, -0.0238, 0.022],
  display: [0.1024, 0.0576],
  indicator: 0.066,
  shoulder: [0.146, 0.142, 0.548],
  mirror: [0.421, 0.748, 0.7],
  charm: [0.249, 0.571, 0.579],
  charmScale: 0.755,
  headlamp: [0.799, 2.545, 0.166],
  taillamp: [0.539, -2.057, 0.842],
  rain: [0, -2.033, 0.342],
  exhaust: [0, -1.824, 0.491],
  cab: 0.874,
  wing: [0.547, -1.804, 0.905],
});

// Rest positions before suspension, stabilization, screen framing and
// speed offsets. Lead is also the front/rear blend for the wheel mics.
// Keep the point order used by both the Blender jig and the audio rig.
export const MOUNTS = Object.freeze({
  chase: { at: [0, -6.24, 1.938], lead: 0 },
  low: { at: [0, -5.48, 1.41], lead: 0.14 },
  hood: { at: [0, -0.029, 1.121], lead: 0.53 },
  driver: { at: JIG.eyes, lead: 0.63 },
  bumper: { at: [0, 2.649, 0.325], lead: 1 },
});
