// One full standing-start Time Trial. Generate discrete key states at
// quarter-second intervals on Node. Drive the shipped game with DOM key
// transitions on the same physics ticks, leaving its real RAF, clock,
// graphics settings, dashboard, ghost and audio running. WET=1 runs a
// six-car Sprint instead. Read a virtual controller once per real
// animation frame, so the exact line and finish time vary with load.
import assert from 'node:assert/strict';
import { Circuit } from '../../coast/core/ground.mjs';
import { Session } from '../../coast/session.mjs';
import { testLap } from './controls.mjs';
import { open, ready, action } from './menu.mjs';
import { visit } from './browser.mjs';

function keys() {
  const road = new Circuit();
  const session = new Session(road, { mode: 'trial', level: 0 });
  const seq = [];
  const summary = testLap(road, {
    session,
    ticks: 30,
    report(r, input) {
      const bits =
        (input.throttle ? 1 : 0) | (input.brake ? 2 : 0) | (input.steer < 0 ? 4 : input.steer > 0 ? 8 : 0);
      seq.push(bits);
    },
  });
  assert.ok(summary.time > 100 && summary.time < 141);
  assert.equal(summary.hit, 0);
  seq.push(0);
  return { seq, summary };
}

const wet = process.env.WET === '1';
const { seq, summary } = wet ? { seq: null, summary: {} } : keys();
const quality = process.env.QUALITY || 'auto';
const seat = process.env.SEAT || 'chase';
const sky = process.env.SKY || (wet ? 'dusk' : 'fog');

async function trial(page) {
  await open(page);
  await page.waitForFunction(ready);
  await action(page, 'events');
  if (!wet) {
    await action(page, 'select-trial');
    await page.waitForFunction(() => window.club.previewLap?.time > 0, null, { timeout: 12500 });
  }
  await page.evaluate(
    async ({ seq, quality, seat, sky, wet }) => {
      const g = window.club;
      const kit = wet ? await import('/tools/coast/capture/tester.mjs') : null;
      const pad = wet ? new kit.TestPad() : null;
      if (wet) {
        pad.connect();
        g.p.steering = 'wheel';
      }
      Object.assign(g.p, { quality, seat, sky, wet });
      g.drive.apply();
      await g.launch(wet ? 'sprint' : 'trial', 77);
      const { session: s, drive: d } = g;
      const keys = ['KeyW', 'KeyS', 'KeyA', 'KeyD'];
      let current = 0;
      const hits = (window.measurement = {
        edges: 0,
        frames: [],
        cost: [],
        levels: new Set(),
        dropped: 0,
        braking: 0,
        cornering: 0,
        pressure: 0,
        peak: 0,
        decel: 0,
        speed: 0,
      });
      const press = () => {
        const next = seq[s.tape.count] || 0;
        for (let i = 0; i < keys.length; i++) {
          const mask = 1 << i;
          if ((next ^ current) & mask) {
            const code = keys[i];
            window.dispatchEvent(
              new KeyboardEvent(next & mask ? 'keydown' : 'keyup', {
                code,
                key: code.slice(-1).toLowerCase(),
                bubbles: true,
                cancelable: true,
              }),
            );
            hits.edges++;
          }
        }
        current = next;
      };
      s.stepHooks.push(() => {
        const r = s.race;
        if (!wet) press();
        if (r.live) {
          // A digital key goes all the way to one. The virtual driver
          // uses light trigger pressure on water and a linear steering
          // axis. Check the deceleration too, excluding the grid hold.
          if (r.player.brake > (wet ? 0.04 : 0.3)) hits.braking++;
          if (Math.abs(r.player.steer) > (wet ? 0.012 : 0.04)) hits.cornering++;
          if (r.ticks > 30 && r.player.speed > 8) {
            hits.pressure += r.player.brake;
            hits.peak = Math.max(hits.peak, r.player.brake);
            hits.speed = Math.max(hits.speed, r.player.speed);
            if (r.player.brake > 0.04) hits.decel = Math.max(hits.decel, -r.player.forwardG);
          }
        }
      });
      if (wet) {
        const driver = new kit.Wheel(s.race, { wait: 78 });
        const poll = g.controls.poll.bind(g.controls);
        g.controls.poll = () => {
          pad.move(driver.read());
          hits.edges++;
          poll();
        };
      } else press();
      const run = d.run.bind(d);
      d.run = (ms) => {
        const start = performance.now(),
          active = g.scene === 'race' && s.race.live;
        run(ms);
        if (!active) return;
        hits.frames.push(start);
        hits.cost.push(performance.now() - start);
        hits.levels.add(d.venue.stage.quality);
        hits.dropped = d.clock.dropped;
      };
    },
    { seq, quality, seat, sky, wet },
  );
  await page.waitForFunction(() => ['lost', 'results', 'paused'].includes(window.club.scene), null, {
    timeout: 215000,
    polling: 250,
  });
  const end = await page.evaluate(() => {
    const g = window.club,
      hits = window.measurement;
    const { frames, cost } = hits;
    const n = frames.length;
    const elapsed = frames.at(-1) - frames[0];
    const step = frames
      .slice(1)
      .map((v, i) => v - frames[i])
      .sort((a, b) => a - b);
    const spread = (a) => [0.5, 0.95, 0.99, 1].map((k) => +a[Math.floor((a.length - 1) * k)]?.toFixed(2));
    return {
      scene: g.scene,
      time: g.session?.race.you.finish,
      hits: g.session?.race.you.impacts,
      coach: g.session?.usedCoach,
      rank: g.session.race.you.rank,
      wet: g.session.race.wet,
      valid: g.session.race.wet ? g.session.log.now.clean : !!g.journal.readLap(false),
      pedals: hits.braking,
      steering: hits.cornering,
      brakeSeconds: hits.pressure / 120,
      peakBrake: hits.peak,
      brakingG: hits.decel,
      topKmh: hits.speed * 3.6,
      audio: g.audio.kind,
      edges: hits.edges,
      levels: [...hits.levels],
      n,
      frames: spread(step),
      cost: spread(cost.sort((a, b) => a - b)),
      fps: +(((n - 1) * 1000) / elapsed).toFixed(2),
      late: step.filter((t) => t > 25).length,
      dropped: hits.dropped,
      err: g.drive.venue.stage.renderer.getContext().getError(),
    };
  });
  console.log({ quality, seat, sky, expected: summary.time, ...end });
  assert.equal(end.scene, 'results');
  assert.equal(end.wet, wet);
  if (wet) assert.ok(end.time > 145 && end.time < 180);
  else assert.equal(end.time, summary.time);
  assert.equal(end.hits, 0);
  assert.equal(end.coach, false);
  assert.ok(end.valid && end.pedals > 700 && end.steering > 2800 && end.edges > 120);
  assert.ok(end.brakeSeconds > 1.6 && end.peakBrake > 0.12 && end.brakingG > 0.44 && end.topKmh > 130);
  assert.equal(end.err, 0);
}
await visit(trial, {
  file: 'race.html',
  width: Number(process.env.W) || 1920,
  height: Number(process.env.H) || 1080,
});
