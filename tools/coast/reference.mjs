// This same function runs in Node, and as a minified standalone bundle
// inside three browser engines. No renderer or game assets are required.
import { Circuit } from '../../coast/core/ground.mjs';
import { Race } from '../../coast/core/race.mjs';
import { Tape, Ghost } from '../../coast/core/tape.mjs';
import { RATE } from '../../coast/core/step.mjs';

function sample(report, race) {
  if (race.ticks % RATE !== 0) return;
  const state = [race.ticks];
  for (const c of race.pack) {
    state.push(c.x, c.y, c.z, c.vx, c.vy, c.vz, c.F.x, c.F.z, c.engine.rpm, c.engine.gear, c.wake);
    for (const w of c.wheels)
      state.push(w.q, w.spin, w.load, w.temp.patch, w.temp.face, w.water, w.damp, w.lift);
  }
  report.push(state);
}
export function reference({ files, mode, seed, wet = false }) {
  const road = new Circuit();
  const results = {};
  for (const [key, bytes] of Object.entries(files)) {
    const ghost = new Ghost(
      road,
      Uint8Array.from(atob(bytes), (s) => s.charCodeAt(0)),
    );
    const history = [];
    while (ghost.advance()) sample(history, ghost.race);
    const r = ghost.race;
    if (!r.finished || r.you.penalty) throw Error(key + ' failed to finish cleanly');
    results[key] = { finish: r.you.finish, history };
  }
  const field = new Race(road, { mode, seed, level: 1, wet });
  const pad = new Tape(field),
    driver = field.drivers[0];
  driver.grid = field.player.frame.d;
  const history = [];
  let contacts = 0;
  for (let j = 0; j < RATE * (wet ? 222 : 180) * field.laps; j++) {
    const cmd = field.live ? driver.run(field.player, field.pack) : { throttle: 1 };
    pad.advance(field, cmd);
    for (const car of field.pack) if (car.hit > 0.1) contacts++;
    sample(history, field);
    if (field.order.every((r) => r.finish)) break;
  }
  if (!field.order.every((r) => r.finish)) throw Error('Field incomplete');
  const cursor = pad.player();
  const last = cursor.seek(pad.count);
  const finish = field.reports.map((r) => r.finish);
  if (last.reports.some((r, i) => r.finish !== finish[i])) throw Error('Different result on playback');
  results[mode] = { finish, history, contacts };
  return results;
}
