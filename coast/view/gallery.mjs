// The live turntable and the still camera share lens positions and light cards.
// Aim points and clearances are in the sprung frame of the racing car.
import { compose, mounted, frameWidth, shiftFrame } from './framing.mjs';
import { pedestal } from './plinth.mjs';
import { METRICS } from '../core/formula.mjs';
import { COCKPIT, KITTEN } from '../core/options.mjs';
const { sin, cos, min } = Math;
const portraits = [
  null,
  // eye F,R,U and aim F,R,U, width, min height, stop, clip
  [4.227, -1.769, 0.206, 2.302, -0.313, -0.091, 1.862, 0.714, 6.2, 0.048],
  [-3.964, 1.864, 1.104, -1.692, 0.001, 0.293, 1.793, 1.04, 2.86, 0.051],
  null, // Helmet on its own turntable
  [0.134, 0.011, 0.535, 0.541, 0.014, 0.321, 0.708, 0.412, 0, 0.02],
  [0.258, 0.115, 0.52, 0.573, 0.249, 0.33, 0.163, 0.157, 9.1, 0.039],
];
export const sparkle = { sunrise: 0.753, day: 0.37, fog: 0.821, dusk: 0.427 };

export function helmetView(
  lens,
  c,
  shot,
  { tilt, turn, pan = 0, zoom = 1, x = 0.5, y = 0.5, portion = 0.86, height = 0.72 },
) {
  const { forward, right, height: table } = pedestal;
  const distance = 1.525,
    radius = distance * cos(tilt);
  const ahead = 1.55 + 0.059 * pan;
  const up = table - METRICS.sprungHeight - 0.012;
  mounted(lens.aim, c, forward, right, up);
  mounted(lens.pos, c, forward + sin(ahead) * radius, right - cos(ahead) * radius, up + distance * sin(tilt));
  lens.u.copy(c.U);
  const field = frameWidth(lens.stage.camera.aspect, 0.44 / zoom, distance, portion, 0.374 / zoom / height);
  shot.helmetTurn = turn - 1.55;
  shot.plane = compose(lens, field, x, y, 0, 0.047);
  shot.stop = 5.25;
  shot.adjust = 1.13;
  shot.cards *= 1.71;
  return shot;
}
export function detailView(
  lens,
  c,
  shot,
  view,
  { motion = 0, rise = 0, x = 0.5, y = 0.5, portion = 0.854, height = 0.708 },
) {
  const [f, r, h, a, b, d, width, minHeight, n, clip] = portraits[view];
  const inside = view === COCKPIT || view === KITTEN;
  mounted(lens.pos, c, f, r + motion, h + rise);
  mounted(lens.aim, c, a, b, d);
  lens.u.copy(c.U);
  const reach = lens.pos.distanceTo(lens.aim);
  const field = frameWidth(lens.stage.camera.aspect, width, reach, portion, minHeight / height);
  shot.plane = inside
    ? shiftFrame(lens, min(140, field), x, y, clip)
    : compose(lens, min(96, field), x, y, 0, clip);
  shot.stop = n;
  shot.cockpit = inside;
  if (inside) shot.cards = 0;
  if (view === KITTEN) shot.adjust = 1.285;
  if (view === COCKPIT) shot.adjust = 1.087;
  return shot;
}
