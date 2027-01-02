import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Object3D, Vector2, Vector3, Matrix4, Quaternion } from '../coast/vendor/engine.mjs';
import { PawRecord, Starts } from '../coast/pit/trial.mjs';
import { rattle } from '../coast/pit/rattle.mjs';
import { Motion } from '../coast/pit/motion.mjs';
import { channel, cycle, orient, roll } from '../coast/pit/return.mjs';
import { Poses, TOY } from '../coast/pit/pose.mjs';
import { CoatBudget } from '../coast/pit/levels.mjs';
import { roots } from '../coast/pit/velvet.mjs';
import { unpack } from '../coast/pit/cast.mjs';
import { RATE } from '../coast/core/step.mjs';
import { lamps, startSequence } from '../coast/core/race.mjs';

function advance(game, ms, stride = 20) {
  for (let t = game.last + stride; t < ms; t += stride) game.advance(t);
  game.advance(ms);
}
const newGame = () => new Starts(new PawRecord(null));
function lightsOut(game, time = 500, seed = 777) {
  assert.ok(game.begin(time, seed));
  const drop = time + 1 + (1000 * game.duration) / RATE;
  advance(game, drop);
  game.drawn(drop + 4);
  assert.equal(game.stage, 'out');
  return game.out;
}
function play(game, offset, time = 100000, seed = 95) {
  const at = lightsOut(game, time, seed) + game.kimi + offset;
  advance(game, at);
  game.press(at);
  assert.equal(game.stage, 'swing');
  advance(game, at + 1803);
  assert.equal(game.stage, 'score');
}

test('one five-light sequence for the grid and Kimi, with a variable hold and either paw', () => {
  const g = newGame(),
    times = new Set(),
    paws = new Set();
  for (let seed = 0; seed < 128; seed++) {
    const start = 1e5 * seed + 79;
    g.begin(start, Math.imul(seed, 2654435769) >>> 0);
    const countdown = startSequence(Math.imul(seed, 2654435769) >>> 0);
    const visible = new Set();
    for (let tick = 0; tick <= countdown; tick++) {
      g.advance(start + (1000 * (tick + 0.1)) / RATE);
      assert.equal(g.lights, lamps(countdown, tick - countdown));
      if (tick < countdown) visible.add(g.lights);
    }
    assert.deepEqual([...visible], [0, 1, 2, 3, 4, 5]);
    assert.equal(g.stage, 'out');
    assert.ok(g.kimi >= 244 && g.kimi <= 429);
    paws.add(g.side);
    times.add(g.duration);
    g.cancel();
  }
  assert.equal(paws.size, 2);
  assert.ok(times.size > 39);
});

test('time zero is the first submitted dark frame. Early events, held keys and duplicate taps cannot win', () => {
  const g = newGame();
  const out = lightsOut(g);
  g.drawn(out + 77);
  assert.equal(g.out, out);
  assert.equal(g.begin(out + 100, 8), false);
  assert.equal(g.press(out - 1), true);
  assert.equal(g.player, -1);
  assert.equal(g.press(out + 160), false);
  assert.deepEqual(g.points, [0, 1]);
  assert.equal(g.record.best, 0);
  assert.equal(g.begin(out + 441, 7), false);
  advance(g, out + 591);
  assert.equal(g.begin(out + 591, 33), false);
  assert.ok(g.release >= g.first + cycle.returned * 1000);
  advance(g, out + 1211);
  play(g, -38);
  assert.equal(g.record.best, g.kimi - 38);
  assert.deepEqual(g.points, [1, 1]);
  play(g, 0, 2e5);
  assert.equal(g.winner, 'tie');
  assert.deepEqual(g.points, [1, 1]);
  play(g, -50, 3e5);
  assert.deepEqual(g.points, [2, 1]);
  assert.equal(g.record.games, 1);
  assert.equal(g.record.wins, 1);
  assert.equal(g.finished, true);
  g.begin(4e5, 204);
  assert.deepEqual(g.points, [0, 0]);
  assert.ok(g.record.best > 0);
});

test('timeouts belong to Kimi. A hidden tab, slow dark draw or stalled browser costs neither player a point', () => {
  const g = newGame();
  const at = lightsOut(g);
  advance(g, at + 1350);
  assert.equal(g.player, null);
  assert.equal(g.winner, 'kimi');
  advance(g, at + 3600);
  assert.equal(g.record.best, 0);
  for (const mode of ['cancel', 'stall', 'draw', 'tap']) {
    g.begin(1e5, 777);
    if (mode === 'cancel') g.cancel();
    if (mode === 'stall') g.advance(1e5 + 224);
    if (mode === 'tap') g.press(1e5 + 224);
    if (mode === 'draw') {
      advance(g, 1e5 + (1000 * g.duration) / RATE + 1);
      g.drawn(g.out + 89);
    }
    assert.equal(g.stage, 'again');
    assert.deepEqual(g.points, [0, 1]);
  }
  play(g, 129);
  assert.equal(g.record.games, 1);
  assert.equal(g.record.wins, 0);
  assert.deepEqual(g.points, [0, 2]);
});

test('score, best and win survive a reload. Missing or full storage leaves the game playable', () => {
  let saved = '{"best":-5,"wins":9,"games":"four"}';
  const area = { getItem: () => saved, setItem: (_, v) => (saved = v) };
  const g = new Starts(new PawRecord(area));
  assert.equal(g.record.wins, 0);
  assert.equal(g.record.best, 0);
  play(g, -128);
  play(g, -100, 2e5);
  assert.equal(g.record.wins, 1);
  assert.equal(new PawRecord(area).best, g.record.best);
  assert.equal(new PawRecord(area).wins, 1);
  const fail = () => {
    throw Error('no storage');
  };
  const f = new Starts(new PawRecord({ getItem: fail, setItem: fail }));
  play(f, -112);
  play(f, -86, 2e5);
  assert.equal(f.record.wins, 1);
  assert.ok(f.record.best > 0);
});

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
test('the sprung stops move under the ball. Both guides return it to its stand without a jump or residual spin', () => {
  const object = new Object3D();
  const initial = object.quaternion.clone();
  const prev = new Quaternion();
  for (const side of [-1, 1]) {
    let last = roll({}, 0, side),
      maximum = 0,
      turns = 0;
    orient(object, last, side, 0);
    initial.copy(object.quaternion);
    prev.copy(initial);
    for (let i = 1; i <= 3600; i++) {
      const t = i / 3000,
        r = roll({}, t, side);
      assert.ok(dist(last, r) < 0.491);
      assert.ok(r.y >= TOY.y && r.z <= TOY.z + channel.offset + 0.0001);
      if (t > cycle.release) assert.ok(Math.abs(r.x) <= Math.abs(last.x) + 0.0001);
      maximum = Math.max(maximum, Math.abs(r.x));
      assert.ok(Math.abs(Math.max(Math.abs(r.x) - channel.stop, 0) - Math.abs(r.pressed)) < 0.0001);
      orient(object, r, side, 0);
      const change = object.quaternion.clone().multiply(prev.clone().invert());
      // The surface touching the rail has zero horizontal velocity.
      assert.ok(Math.abs(r.x - last.x + 2 * TOY.radius * change.z) < 0.00003);
      assert.ok(Math.abs(r.z - last.z - 2 * TOY.radius * change.x) < 0.00003);
      const angle = object.quaternion.angleTo(prev);
      assert.ok(angle < 0.026);
      turns += angle;
      prev.copy(object.quaternion);
      last = r;
    }
    assert.ok(Math.abs(maximum - channel.stop - cycle.stroke) < 0.01);
    assert.ok(
      Math.abs(turns * TOY.radius * 0.5 - (channel.stop + channel.end - channel.endX + cycle.stroke)) < 0.01,
    );
    assert.ok(dist(last, TOY) < 1e-6);
    assert.ok(initial.angleTo(object.quaternion) < 1e-6);
  }
});

function skeleton() {
  const state = {
    aim: new Vector2(),
    sweep: new Vector2(),
    joints: Array.from({ length: 12 }, () => new Matrix4()),
    squint: 0,
    focus: 0,
    dilation: 0,
  };
  return new Poses(Object.fromEntries(Object.entries(state).map(([key, value]) => [key, { value }])));
}

// Use the released vertices and their actual pair of skinning weights,
// not the centres of the proxy spheres used for soft contact shadows.
function pad(mesh, side) {
  const { position: p, mark: m } = mesh.attributes;
  const points = [],
    arm = side < 0 ? 4 : 5,
    paw = arm + 2,
    a = new Vector3(),
    b = new Vector3();
  for (let i = 0; i < p.count; i++) {
    const j = m.getY(i),
      k = m.getZ(i);
    if (j !== arm && j !== paw && k !== arm && k !== paw) continue;
    const pos = new Vector3().fromBufferAttribute(p, i);
    if (pos.z > 9) points.push({ pos, j, k, t: m.getW(i) / 255 });
  }
  assert.ok(points.length > 100);
  return (poses, ball = TOY) => {
    let squared = Infinity;
    for (const { pos, j, k, t } of points) {
      a.copy(pos).applyMatrix4(poses.joints[j]);
      if (t) a.lerp(b.copy(pos).applyMatrix4(poses.joints[k]), t);
      const r = (ball.x - a.x) ** 2 + (ball.y - a.y) ** 2 + (ball.z - a.z) ** 2;
      if (r < squared) squared = r;
    }
    return Math.sqrt(squared) - TOY.radius;
  };
}
for (const size of ['', 'compact/']) {
  const file = size + 'pit/snow.bin';
  test(
    file + ' carries intact fur, whiskers and paw weights. Each paw meets the ball on the scoring frame',
    () => {
      const raw = gunzipSync(readFileSync(new URL('../coast/media/' + file, import.meta.url)));
      assert.throws(() => unpack(raw.subarray(0, -1)), /Incomplete/);
      const mesh = unpack(raw),
        p = skeleton();
      const { position, mark } = mesh.attributes;
      for (const v of mesh.index.array) assert.ok(v < position.count);
      for (const attr of Object.values(mesh.attributes)) {
        assert.equal(attr.count, position.count);
        assert.ok(attr.array.every(Number.isFinite));
      }
      const parts = new Set();
      for (let i = 0; i < position.count; i++) {
        parts.add(mark.getX(i));
        assert.ok(mark.getY(i) < 12 && mark.getZ(i) < 12);
      }
      for (const id of [0, 2, 3, 4, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16])
        assert.ok(parts.has(id), String(id));
      for (const side of [-1, 1]) {
        const batting = pad(mesh, side),
          resting = pad(mesh, -side);
        let lo = -0.062,
          hi = 0.01;
        for (let i = 0; i < 20; i++) {
          const hit = 0.5 * (lo + hi);
          if (batting(p.at({ side, hit })) > 0) lo = hit;
          else hi = hit;
        }
        assert.ok(Math.abs(lo) < 0.0003, 'contact time ' + lo);
        for (let ms = 0; ms < 1200; ms += 5) {
          const ball = roll({}, ms * 0.001, side);
          const swing = p.at({ hit: ms * 0.001, side });
          assert.ok(batting(swing, ball) > -0.12);
          assert.ok(resting(swing, ball) > 6);
          // A player who anticipated the signal and a very late paw
          // produce the closest possible pass on the return.
          if (ms >= 450) assert.ok(batting(p.at({ hit: (ms - 429) * 0.001, side }), ball) > 6);
        }
      }
    },
  );
}

test('in both motion settings the paw pose and foil departure follow the scoring clock on slow screens', () => {
  for (const reduced of [false, true])
    for (const dt of [1000 / 120, 17, 39, 67]) {
      const motion = new Motion(),
        poses = skeleton(),
        ball = new Object3D();
      const game = newGame();
      const roles = new Set();
      motion.pet(-1, 88);
      for (let t = 0; t < 410; t += dt) motion.track(t, game, reduced, poses, ball);
      motion.lineUp(484);
      game.begin(484, 33);
      for (let t = 484; t <= 7484; t += dt) {
        game.advance(t);
        const state = motion.track(t, game, reduced, poses, ball);
        game.drawn(t);
        if (!reduced) assert.ok(motion.clock > 0);
        else assert.equal(motion.clock, 0);
        assert.ok(poses.joints.every((a) => a.elements.every(Number.isFinite)));
        assert.ok(state.blink >= 0 && state.blink <= 1.00001);
        roles.add(game.stage);
        if (t < game.first) assert.ok(dist(ball.position, TOY) < 1e-6);
        else {
          const reference = roll({}, (t - game.first) * 0.001, game.side);
          assert.ok(dist(ball.position, reference) < 1e-6);
          assert.ok(Math.abs(state.hit - state.ball) < 1e-8);
        }
      }
      assert.deepEqual([...roles], ['red', 'out', 'swing', 'score']);
    }
});

test('the rolling sound follows the slide to the right and comes back to centre at common device rates', () => {
  for (const hz of [32000, 44100, 48000, 96000]) {
    const [l, r] = rattle(hz);
    assert.equal(l.length, r.length);
    assert.ok(l.length / hz > cycle.returned);
    for (const x of [l, r]) {
      assert.ok(x.every((v) => Number.isFinite(v) && Math.abs(v) < 0.94));
      assert.equal(Math.abs(x[0]) + Math.abs(x.at(-1)), 0);
    }
    const power = (x, a, b) =>
      x.subarray(Math.round(a * hz), Math.round(b * hz)).reduce((sum, v) => sum + v * v, 0);
    const ratio = (a, b) => power(r, a, b) / power(l, a, b);
    assert.ok(ratio(0.07, 0.18) > 1.22);
    assert.ok(ratio(0.36, 0.41) > 1.5);
    assert.ok(ratio(0.4, 0.5) < ratio(0.315, 0.345));
    assert.ok(ratio(0.92, 1.068) < 1.12);
    assert.ok(Math.abs(1 - ratio(cycle.returned, cycle.returned + 0.085)) < 1e-6);
    assert.ok(power(r, cycle.buffer, cycle.release) > power(r, 0.278, 0.308));
  }
});

for (const compact of [true, false]) {
  test(
    'continuous fur, stable eyes and independent budget at low frame rate in the ' +
      (compact ? 'small' : 'full') +
      ' garage',
    () => {
      const file = (compact ? 'compact/' : '') + 'pit/snow.bin';
      const raw = gunzipSync(readFileSync(new URL('../coast/media/' + file, import.meta.url)));
      const hair = roots(unpack(raw), compact ? 0.917 : 2.42);
      const cap = hair.instanceCount;
      const { root, uv, mark } = hair.attributes;
      const ends = hair.userData.ends;
      assert.equal(ends[16], cap);
      for (let batch = 0; batch < 16; batch++) {
        assert.ok(Math.abs(ends[batch + 1] - ends[batch] - cap / 16) < 1);
        const parts = new Set();
        for (let k = ends[batch]; k < ends[batch + 1]; k++) {
          assert.ok(root.getX(k) || root.getY(k) || root.getZ(k));
          assert.ok(uv.getX(k) > 0 && uv.getX(k) < 1);
          parts.add(mark.getX(k));
        }
        assert.ok(parts.size >= 6);
      }
      const settings = { value: new Vector3(0.119, 1, 0.328) };
      const kit = { hair: { geometry: hair }, uniforms: { settings } };
      const level = compact ? 2 : 0;
      const parent = { level, target: 60, mode: 'auto' };
      const budget = new CoatBudget(parent, compact);
      const state = { stage: 'rest', lights: 0 };
      assert.equal(budget.sample(0, false, state, kit), 1);
      assert.equal(hair.instanceCount, cap);
      // A deliberately capped idle animation is not a slow GPU.
      for (let i = 1; i <= 145; i++) budget.sample(i * 44, false, state, kit);
      assert.equal(budget.quality.level, level);
      // There is time to reduce quality, but the last lights are up.
      state.stage = 'red';
      state.lights = 4;
      for (let i = 1; i <= 166; i++) assert.equal(budget.sample(6400 + i * 50, true, state, kit), null);
      assert.equal(budget.quality.level, 4);
      assert.equal(hair.instanceCount, cap);
      state.lights = 0;
      state.stage = 'out';
      assert.equal(budget.sample(14800, true, state, kit), null);
      state.stage = 'swing';
      assert.equal(budget.sample(14850, true, state, kit), null);
      state.stage = 'score';
      const scale = budget.sample(14900, true, state, kit);
      assert.ok(scale > 0.6 && scale < 0.71);
      assert.ok(hair.instanceCount > 34000 && hair.instanceCount < cap * 0.34);
      assert.ok(settings.value.x > 0.119);
      assert.deepEqual(parent, { level, target: 60, mode: 'auto' });
      for (const mode of ['ultra', 'sport', 'lite']) {
        const fixed = new CoatBudget({ ...parent, mode }, compact);
        fixed.sample(0, true, state, kit);
        const amount = hair.instanceCount;
        for (let i = 1; i <= 250; i++) assert.equal(fixed.sample(i * 67, true, state, kit), null);
        assert.equal(hair.instanceCount, amount);
      }
    },
  );
}
