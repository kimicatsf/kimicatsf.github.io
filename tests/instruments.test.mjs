import test from 'node:test';
import assert from 'node:assert/strict';
import { Circuit } from '../coast/core/ground.mjs';
import { drivingGuide, Line } from '../coast/core/line.mjs';
import { Race } from '../coast/core/race.mjs';
import { DT, RATE } from '../coast/core/step.mjs';
import { interval, classify, deltaTime } from '../coast/ui/scoring.mjs';
import { alongside, Radar, outskirts } from '../coast/ui/locator.mjs';
import { banner, starting, callout, BrakingCue } from '../coast/ui/prompts.mjs';
import { touches } from '../coast/ui/thumbs.mjs';
const road = new Circuit();
test('car distances on the running order are signed lengths, ghost gaps are equal-distance times', () => {
  assert.equal(interval(-14.8, false, true), '−15 m');
  assert.equal(interval(30.48, true, true), '+100 ft');
  assert.equal(interval(1610, true), '1.0 mi');
  assert.equal(interval(27.9, false), '28 m');
  const race = new Race(road);
  assert.deepEqual(
    classify(race).map((q) => q.rank),
    [4, 5, 6],
  );
  assert.equal(classify(race).at(-1), race.you);
  const s = { race, target: { timeAt: (d) => Math.max(0, d / 40) } };
  assert.equal(deltaTime(s), 0);
  race.ticks = RATE * 74;
  race.you.distance = 3000;
  assert.equal(deltaTime(s), -1);
  race.you.finish = 77.2;
  assert.ok(Math.abs(deltaTime(s) - 2.2) < 1e-10);
  race.you.penalty = true;
  assert.equal(deltaTime(s), null);
});
test('the radar is body-relative and never warns for noncolliding or recovered cars', () => {
  const r = new Race(road);
  const { player: c } = r;
  const radar = new Radar();
  const place = (x, y) => {
    const other = r.pack[1];
    for (const k of ['x', 'y', 'z']) other[k] = c[k] + c.R[k] * x + c.F[k] * y;
    return other;
  };
  assert.equal(radar.find(r), 0);
  r.ticks = 4 * RATE;
  const q = place(3, -2);
  const a = alongside(c, q);
  assert.ok(Math.abs(a.x - 3) + Math.abs(a.y - 2) < 1e-8);
  assert.equal(radar.find(r), 1);
  q.ghost = true;
  assert.equal(radar.find(r), 0);
  q.ghost = false;
  c.ghost = true;
  assert.equal(radar.find(r), 0);
  c.ghost = false;
  place(-4, 7);
  assert.equal(radar.find(r), 0);
  place(-2.2, 0.2);
  assert.equal(radar.find(r), 1);
  place(0, -27);
  assert.equal(radar.find(r), 0);
});
test('the map labels the starting grid and the surface approaches in driving order', () => {
  for (const [at, name] of [
    [0, 'Cliff road'],
    [241, 'Alamo Square'],
    [845, 'Presidio'],
    [1262, 'Golden Gate'],
    [2224, 'Embarcadero'],
    [2550, 'Oscar Tunnel'],
    [3205, 'Point Bonita'],
    [3560, 'Headlands'],
  ])
    assert.equal(outskirts(road, at).place, name);
});
test('controls, countdown, wrong way, recovery and yellow flags take precedence over tips', () => {
  const r = new Race(road);
  const g = { session: { race: r }, device: 'touch', p: { hud: 'full', touch: 'auto' } };
  assert.equal(touches(g), true);
  g.device = 'pad';
  assert.equal(touches(g), false);
  g.p.touch = 'on';
  assert.equal(touches(g), true);
  assert.equal(starting(r), true);
  assert.equal(starting(new Race(road, { mode: 'free' })), false);
  assert.equal(callout(g), null);
  r.ticks = RATE * 6;
  assert.equal(starting(r), true);
  r.firstThrottle = true;
  assert.equal(starting(r), false);
  assert.equal(callout(g), null);
  r.reports[1].cautionAt = r.you.station + 102;
  r.reports[1].cautionUntil = RATE * 8;
  assert.equal(callout(g)[0], 'Car ahead');
  r.you.wrong = RATE;
  assert.equal(callout(g)[0], 'Wrong way');
  r.reset();
  assert.equal(callout(g)[0], 'Returning to road');
});
test('a visual brake prompt tracks a falling speed plan, never commands the car', () => {
  const r = new Race(road, { mode: 'free' }),
    c = r.player;
  const g = {
    session: { race: r },
    p: { guide: true, hud: 'full' },
    drive: {
      venue: {
        profile: {
          at(s, out) {
            out.speed = s > c.frame.s + 33 ? 26 : 42;
          },
        },
      },
    },
  };
  const cue = new BrakingCue();
  c.u = 46;
  const before = structuredClone(c);
  for (let i = 0; i < 20; i++) cue.tick(g, DT);
  assert.equal(cue.urge, 1);
  assert.deepEqual(c, before);
  c.u = 25;
  for (let i = 0; i < 35; i++) cue.tick(g, DT);
  assert.equal(cue.urge, 0);
  c.u = 42;
  g.p.guide = false;
  cue.tick(g, 0.21);
  assert.equal(cue.urge, 0);
  g.p.guide = true;
  g.session.braking = true;
  cue.tick(g, 0.21);
  assert.equal(cue.urge, 0);
});

test('the warning and road chevrons use the wet approach speed before Fort Point', () => {
  const profile = drivingGuide(new Line(road));
  function first(wet, speed) {
    const r = new Race(road, { mode: 'free', wet });
    const g = { session: { race: r }, p: { guide: true, hud: 'full' }, drive: { venue: { profile } } };
    const cue = new BrakingCue();
    const u = (r.player.u = speed / 3.6);
    for (let s = 1090; s < 1450; s++) {
      r.player.frame.s = s;
      cue.tick(g, 1 / u);
      if (cue.urge > 0.45) {
        const plan = wet ? r.sweep.water.guide : profile;
        assert.equal(cue.here.speed, plan.at(s + u * 0.52).speed);
        assert.equal(cue.next.speed, plan.at(s + u * 1.19).speed);
        return s;
      }
    }
    throw Error('No warning');
  }
  for (const speed of [110, 120, 130, 140, 150, 160, 170]) {
    const seconds = ((first(false, speed) - first(true, speed)) * 3.6) / speed;
    assert.ok(seconds > 0.8 && seconds < 1.45);
  }
  const firstSheet = new Race(road, { mode: 'free', wet: true }).sweep.water;
  const other = new Race(road, { mode: 'free', wet: true }).sweep.water;
  assert.equal(firstSheet.guide, other.guide);
  assert.notEqual(firstSheet.pages, other.pages);
});
test('five illustrated lamps match the start gantry through throttle changes and release', () => {
  const race = new Race(road, { mode: 'trial' }),
    frames = [];
  const g = { session: { race }, p: { reduced: true }, device: 'touch', hud: { touch: true } };
  const draw = () => {
    const out = { text: [], arcs: [], red: 0 };
    const ctx = new Proxy(
      {
        globalAlpha: 1,
        fillText(t) {
          out.text.push(t);
        },
        arc(x, y, r) {
          out.arcs.push([x, y, r]);
        },
        fill() {
          if (this.fillStyle === '#ff4036') out.red++;
        },
      },
      { get: (s, k) => s[k] ?? (() => {}) },
    );
    banner(ctx, g, 0, 0, 1, true);
    return out;
  };
  while (race.ticks < 0) {
    if (race.lights === frames.length) {
      const f = draw();
      assert.equal(f.red, race.lights);
      assert.deepEqual(f.text, ['Hold throttle']);
      if (frames.length) assert.deepEqual(f.arcs, frames[0].arcs);
      race.player.throttle = 1;
      const ready = draw();
      assert.deepEqual(ready.arcs, f.arcs);
      assert.deepEqual(ready.text, ['Hold steady']);
      race.player.throttle = 0;
      frames.push(f);
    }
    race.tick();
  }
  assert.equal(frames.length, 6);
  assert.equal(frames[0].arcs.length, 15);
  assert.equal(draw().red, 0);
  assert.deepEqual(draw().text, ['Lights out!', 'Hold throttle']);
  race.tick({ throttle: 1 });
  assert.deepEqual(draw().text, ['Lights out!']);
});
