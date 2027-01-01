// Nine Lives divides one lap into adjoining timed runs. Station zero is
// on the gravel-to-asphalt join, so the eighth leg wraps before the flag.
import { wrap } from './math.mjs';
import { START } from './route.mjs';

export const LESSONS = [
  {
    from: START,
    name: 'Lights out',
    place: 'Presidio',
    focus: 'Launch',
    rain: 'Feed in the power as the lights go out. Cross the white grid boxes with the wheel straight.',
    tip: 'Hold the throttle through the red lights. Make one smooth left as you pass the stands.',
  },
  {
    from: 1180,
    name: 'Fort Point',
    place: 'Golden Gate',
    focus: 'Hairpin',
    rain: 'Brake under the bridge. Grip drops again in the open. Leave room for the puddle on the left at the exit.',
    tip: 'Use the distance boards under the bridge. Brake on the left, then turn right as you let the brake out.',
  },
  {
    from: 1586,
    name: 'Flight of the gulls',
    place: 'The bluffs',
    focus: 'Weight transfer',
    rain: 'Ease off before the second right. Keep your inside wheels clear of the wet kerb.',
    tip: 'Let the car settle over the crest. Ease off before the second right and squeeze the throttle on exit.',
  },
  {
    from: 2106,
    name: 'Last ferry',
    place: 'Embarcadero',
    focus: 'Speed',
    rain: 'Stay off the far right on the waterfront. Water collects beside the wall before the tunnel.',
    tip: 'Start on the left. Let the bend take you toward the water and keep the car straight through the tunnel mouth.',
  },
  {
    from: 2448,
    name: 'Oscar in the dark',
    place: 'Oscar Tunnel',
    focus: 'Blind exit',
    rain: 'Finish braking under cover. Ease the wheel left before the front tires meet the rain again.',
    tip: 'Lift inside the tunnel. Look for the left kerb in the daylight, then open the steering as you climb.',
  },
  {
    from: 2830,
    name: 'The missing stripe',
    place: 'Point Bonita',
    focus: 'Surface change',
    rain: 'Slow down on the climb. Let the car roll across the join before you ask it to turn on gravel.',
    tip: 'Brake before the gravel arch. Ease off as the front tires hit dirt and leave room for the long right.',
  },
  {
    from: 3398,
    name: 'Down to the sea',
    place: 'Headlands',
    focus: 'Loose braking',
    rain: 'Brake on the left before the right tightens. Water gathers in the ruts on the inside.',
    tip: 'Slow early for the tightening right. Release the brake before the steep drop into the left.',
  },
  {
    from: 3780,
    name: 'Back on the ink',
    place: 'Cliff road',
    focus: 'Traction',
    rain: 'Keep the power steady over the ruts. Even on asphalt your tires still carry wet grit.',
    tip: 'Keep a little throttle through the gravel bend. Straighten the wheels before asking for full power.',
  },
  {
    from: 135,
    name: 'One last pounce',
    place: 'Alamo Square',
    focus: 'Linked bends',
    rain: 'Round off the first right. Keep the left tires off the slick paint as you turn back toward the grid.',
    tip: 'Brake early going downhill. Sacrifice the first right to set up the last left and a fast exit onto the grid.',
  },
].map((entry, i, all) => Object.freeze({ ...entry, id: i, to: all[(i + 1) % all.length].from }));
Object.freeze(LESSONS);

export function course(road, index) {
  const part = LESSONS[index];
  if (!part) throw Error('Unknown stage');
  const start = wrap(part.from - road.start, road.length);
  const length = wrap(part.to - part.from, road.length);
  return { ...part, start, length, goal: start + length };
}
