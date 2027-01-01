import { DT, RATE } from './core/step.mjs';
import { delta } from './core/math.mjs';

// Reuse Kiki Dee's complete run, including the two seconds before the
// section. Restore the running car and road together. Never set a car's
// speed, gear or tire state by hand. A replay contains the same controls
// and an independent snapshot, so it needs no special playback shortcut.
export function rehearse(r, source) {
  const { road, leg, rolling } = r;
  if (!source?.tape || source.tape.road !== road || source.tape.options.mode !== 'trial')
    throw Error('Missing reference lap');
  const tape = source.tape;
  const cut = rolling ? Math.round(source.timeAt(leg.start) * RATE) : 0;
  const offset = cut * DT;
  const duration = source.timeAt(leg.goal) - offset;
  const input = {},
    aids = { ...r.player.aids };
  let start = 0;
  if (rolling) {
    const head = tape.player();
    start = cut + head.race.duration;
    const lead = head.seek(start - r.duration);
    const car = (r.player = r.pack[0] = structuredClone(lead.player));
    r.you.station = car.frame.s;
    r.you.distance = r.you.start = delta(leg.from, car.frame.s, road.length);
    r.sweep.restore(lead.sweep.checkpoint());
    r.transfer.restore(lead.transfer.checkpoint());
    for (let i = 0; i < lead.flights.length; i++) r.flights[i] = lead.flights[i] - offset;
  }
  return {
    cut,
    duration,
    reference: source,
    timeAt(distance) {
      if (rolling && distance <= 0) return 0;
      return distance >= leg.length ? duration : source.timeAt(leg.start + distance) - offset;
    },
    at(tick) {
      if (tick <= 0 || tick * DT >= duration) return null;
      return source.at(cut + tick);
    },
    control(cmd) {
      if (rolling && r.ticks < 0) {
        tape.input(start + r.ticks, input, r.player.aids);
        return input;
      }
      if (rolling && r.ticks === 0) Object.assign(r.player.aids, aids);
      return cmd;
    },
  };
}
