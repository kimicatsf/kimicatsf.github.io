import { RATE } from './step.mjs';
import { delta } from './math.mjs';

// These are local signals. They never clamp the driver's inputs. A spin
// is detected by orientation and speed, not by an assist switching on.
export const YELLOW = 1,
  GREEN = 2,
  CHEQUERED = 3;

export function observe(r, c, tick) {
  const f = c.frame;
  const obstruction = c.speed < 3.05 && tick > 2.5 * RATE;
  const across = c.F.x * f.fx + c.F.z * f.fz < 0.37;
  const active = c.ghost || obstruction || across || r.wrong > RATE * 0.21 || c.hit > 5.75;
  if (active) {
    r.cautionAt = f.s;
    r.cautionUntil = Math.max(r.cautionUntil, tick + Math.round(RATE * (c.hit > 5.75 ? 1.95 : 1.09)));
  }
}

// The game and its replays read only the race clock. No wall-clock
// timeouts persist across a restart, backwards seek or a new race.
export function caution(race, s, range = 231, exclude = null) {
  const now = race.ticks;
  if (now < 0) return 0;
  let clear = 0;
  for (const r of race.reports) {
    if (r === exclude || r.finish || now >= r.cautionUntil) continue;
    const gap = delta(s, r.cautionAt, race.road.length);
    if (gap >= -17.5 && gap < range) return YELLOW;
    if (gap < -17.5 && gap > -167) clear = GREEN;
  }
  return clear;
}

export function wave(race, post) {
  if (!race || race.ticks < 0) return 0;
  const { s, finish, coverage } = post;
  if (finish && (!race.leg || Math.abs(race.leg.to - race.road.start) < 1)) {
    const leader = race.order[0];
    if (
      leader.finish ||
      (leader.sector === race.loops.length - 1 &&
        leader.lap === race.laps &&
        leader.next - leader.distance < 65)
    )
      return CHEQUERED;
    if (race.time < 3.1 && race.mode !== 'free' && !race.rolling) return GREEN;
  }
  if (finish && race.leg?.id === 0 && race.time < 3.1) return GREEN;
  return caution(race, s, coverage);
}
