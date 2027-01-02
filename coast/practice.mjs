import { DT, RATE } from './core/step.mjs';
import { delta } from './core/math.mjs';
import { segment } from './core/telemetry.mjs';

// The selector and the timing beams must agree even when the car crosses
// a beam between simulation ticks. The rolling hand-off uses the nearest tick.
export function referenceRun(source, leg) {
  const cut = leg.id ? Math.round(source.timeAt(leg.start) * RATE) : 0;
  const offset = cut * DT;
  return { cut, offset, trace: segment(source.trace, leg, offset) };
}

// Reuse Kiki Dee's complete run, including the two seconds before the
// section. Restore the running car and road together. Never set a car's
// speed, gear or tire state by hand. A replay contains the same controls
// and an independent snapshot, so it needs no special playback shortcut.
export function rehearse(r, source) {
  const { road, leg, rolling } = r;
  if (!source?.tape || source.tape.road !== road || source.tape.options.mode !== 'trial')
    throw Error('Missing reference lap');
  const tape = source.tape;
  if (!!tape.options.wet !== r.wet) throw Error('Practice surface differs from reference');
  const { cut, offset, trace } = referenceRun(source, leg);
  const duration = trace.duration;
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
    // Preserve elapsed runoff time and the tracks left by the lead-in
    // along with the car's wet tread, visor and tear-off phase.
    if (r.wet) r.sweep.water.restore(lead.sweep.water.checkpoint());
    r.transfer.restore(lead.transfer.checkpoint());
    r.flyby = lead.flyby - offset;
    for (let i = 0; i < lead.flights.length; i++) r.flights[i] = lead.flights[i] - offset;
  }
  return {
    cut,
    aids,
    duration,
    reference: source,
    trace,
    timeAt: trace.timeAt,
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
