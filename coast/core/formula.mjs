// Formula 77. One set of hard points for the dynamics, contact envelope,
// driver model, wheel animation and the offline car builder. SI units.
// F points forward, U up, R to the driver's right. Axle distances are
// positive lengths measured from the sprung centre of mass.
export const FRONT = Object.freeze({
  width: 0.238,
  free: 0.305,
  roll: 0.299,
  inertia: 0.77,
  stiffness: 193000,
  damping: 632,
  wheelRate: 66500,
  antiRoll: 11600,
  bump: 2410,
  rebound: 3260,
});
export const REAR = Object.freeze({
  width: 0.302,
  free: 0.315,
  roll: 0.308,
  inertia: 0.959,
  stiffness: 216000,
  damping: 689,
  wheelRate: 78000,
  antiRoll: 10300,
  bump: 2770,
  rebound: 3670,
});
export const METRICS = Object.freeze({
  mass: 690,
  cornerMass: 22,
  sprungHeight: 0.326,
  front: 1.64,
  back: 1.26,
  frontTrack: 1.575,
  rearTrack: 1.53,
  nose: 2.739,
  tail: 2.051,
  width: 1.84,
  rollInertia: 103,
  yawInertia: 582,
  pitchInertia: 565,
  rim: 0.3556,
  rotor: 0.278,
  rotorWidth: 0.022,
  rack: 0.36,
  steeringRatio: 7.7, // column angle / central rack angle
  floor: 0.067,
  wingHeight: 0.105,
  bias: 0.565,
});
export const WHEELBASE = METRICS.front + METRICS.back;
export const SPRUNG = METRICS.mass - 4 * METRICS.cornerMass;
export const AERO = Object.freeze({
  drag: 0.772,
  downforce: 1.67,
  front: 0.47,
  dragArm: 0.088,
  crossArm: 0.066,
});
export const axleSpec = (front) => (front ? FRONT : REAR);

// Open wheels are the widest structure. Include both wing tips in
// wall impacts and narrow the tail across the rear crash structure.
export const BODY_OUTLINE = Object.freeze(
  [
    [METRICS.nose, 0.411],
    [METRICS.nose, -0.411],
    [METRICS.nose - 0.126, -0.867],
    [METRICS.front + 0.166, -METRICS.width * 0.5],
    [-METRICS.back - 0.189, -METRICS.width * 0.5],
    [-METRICS.tail, -0.535],
    [-METRICS.tail, 0.535],
    [-METRICS.back - 0.189, METRICS.width * 0.5],
    [METRICS.front + 0.166, METRICS.width * 0.5],
    [METRICS.nose - 0.126, 0.867],
  ].map(Object.freeze),
);
