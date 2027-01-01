// One full standing-start Time Trial. Generate discrete key states at
// quarter-second intervals on Node. Drive the shipped game with DOM key
// transitions on the same physics ticks, leaving its real RAF, clock,
// graphics settings, dashboard, ghost and audio running.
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

const { seq, summary } = keys();
const quality = process.env.QUALITY || 'auto';
const seat = process.env.SEAT || 'chase';
const sky = process.env.SKY || 'fog';

async function trial(page) {
  await open(page);
  await page.waitForFunction(ready);
  await action(page, 'events');
  await action(page, 'select-trial');
  await page.waitForFunction(() => window.club.previewLap?.time > 0, null, { timeout: 12500 });
  await page.evaluate(
    async ({ seq, quality, seat, sky }) => {
      const g = window.club;
      Object.assign(g.p, { quality, seat, sky });
      g.drive.apply();
      await g.launch('trial');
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
      });
      const press = () => {
        const r = s.race;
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
        if (r.live) {
          if (r.player.brake > 0.3) hits.braking++;
          if (Math.abs(r.player.steer) > 0.04) hits.cornering++;
        }
      };
      s.stepHooks.push(press);
      press();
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
    { seq, quality, seat, sky },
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
      valid: !!g.journal.readLap(false),
      pedals: hits.braking,
      steering: hits.cornering,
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
  assert.equal(end.time, summary.time);
  assert.equal(end.hits, 0);
  assert.equal(end.coach, false);
  assert.ok(end.valid && end.pedals > 700 && end.steering > 2800 && end.edges > 120);
  assert.equal(end.err, 0);
}
await visit(trial, {
  file: 'coast.html',
  width: Number(process.env.W) || 1920,
  height: Number(process.env.H) || 1080,
});
