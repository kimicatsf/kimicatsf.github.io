// Deterministic tests for the actual browser scripts. Run with node --test tests/race.test.cjs.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const text = (name) => fs.readFileSync(path.resolve(__dirname, '..', name), 'utf8');
// art and hud declare vector paths at module load. No DOM, canvas, network or GPU is needed here.
global.Path2D = class {
  moveTo() {}
  lineTo() {}
};
for (const name of [
  'vendor/three.min',
  'art',
  'steering',
  'course',
  'race',
  'playback',
  'hud',
  'ghost',
  'family',
  'timing',
  'records',
]) {
  const file = 'gp/' + name + '.js';
  vm.runInThisContext(text(file), { filename: file });
}
const GP = global.KimiGP;
const course = GP.makeCourse();
const close = (a, b, tol = 1e-8) => assert.ok(Math.abs(a - b) < tol, a + ' vs ' + b);

// Independent reference: flatten the first pair of paths in the public repeat tile.
// Use the SVG's own 240 × 224 units. No copy of the game's control points is needed.
function polygon(d) {
  const tokens = d.match(/[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)/g);
  const result = [];
  function point() {
    return [Number(tokens.shift()), Number(tokens.shift())];
  }
  while (tokens.length) {
    const cmd = tokens.shift();
    if (cmd === 'Z') break;
    if (cmd === 'L' || cmd === 'M') {
      result.push(point());
      continue;
    }
    assert.ok(cmd === 'C' || cmd === 'Q');
    const curve = [result.at(-1), point(), point()];
    if (cmd === 'C') curve.push(point());
    for (let i = 1; i <= 48; i++) {
      const t = i / 48;
      let work = curve;
      while (work.length > 1) {
        work = work.slice(1).map((p, k) => p.map((v, j) => work[k][j] * (1 - t) + v * t));
      }
      result.push(work[0]);
    }
  }
  return result;
}
function inside(points, x, y) {
  let hit = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [x1, y1] = points[i],
      [x2, y2] = points[j];
    if (y1 > y !== y2 > y && x < x1 + ((x2 - x1) * (y - y1)) / (y2 - y1)) hit = !hit;
  }
  return hit;
}
test('the complete driven centerline lies in the two published cheek strokes', () => {
  const paths = Array.from(text('assets/kimi-cheek-tile.svg').matchAll(/<path [^>]*d="([^"]+)"/g));
  const strokes = paths.slice(0, 2).map((m) => polygon(m[1]));
  const { length, frames, scale } = course;
  close(length, 3218.871, 0.001);
  assert.ok(frames.length >= 2500);
  let tip = -Infinity;
  for (const [i, { pos }] of frames.entries()) {
    const x = 50 + 0.405 * (pos.x / scale + 13),
      y = 10 + 0.405 * (pos.z / scale + 34);
    tip = Math.max(x, tip);
    assert.ok(
      strokes.some((poly) => inside(poly, x, y)),
      'outside the mark at ' + i + ' / ' + x + ', ' + y
    );
  }
  assert.ok(tip > 180);
  assert.ok(frames.at(-1).pos.z - frames[0].pos.z > 650, 'left ends must stay open');
});

test('banked frames, map points, lanes and the reverse route agree', () => {
  const map = new GP.MapView(course);
  for (const [i, f] of course.frames.entries()) {
    const d = i * course.gap;
    close(f.dir.length(), 1);
    close(f.right.length(), 1);
    close(f.up.length(), 1);
    close(f.up.dot(f.dir), 0);
    close(f.right.dot(f.up), 0);
    close(f.dir.dot(f.right), 0);
    assert.ok(f.up.y > 0.94 && Math.abs(f.bank) <= 0.205);
    close(course.point(d, 5, 1).distanceTo(course.point(course.length - d, -5, 1, true)), 0);
    close(map.at(d).x, f.pos.x / course.scale + 13);
    close(map.at(d).y, f.pos.z / course.scale + 34);
  }
  const race = new GP.Race(course),
    reverse = new GP.Race(course, 1);
  for (const a of race.items.filter((it) => it.type !== 'yarn')) {
    assert.ok(
      reverse.items.some((b) => a.type === b.type && Math.abs(a.d + b.d - course.length) < 1e-6 && a.x === -b.x)
    );
  }
});

// A controller that uses only steering, brake and pounce. It follows the visible
// pickups and deliberately tests multiple intervals between steering decisions.
function input(r) {
  const p = r.p,
    look = Math.max(7, p.v * 0.25),
    d = p.d + look;
  const bend = r.bend(p.d + look * 0.5);
  let aim = GP.clamp(bend * 390, -4.8, 4.8);
  let next,
    cost = Infinity;
  for (const item of r.items) {
    if (item.d < d - 8 || item.taken || item.type === 'yarn') continue;
    if (item.d > d + 80) break;
    const priority = { seven: 62, pad: 12, ramp: 15 }[item.type] || 0;
    if (item.d - d - priority < cost) {
      cost = item.d - d - priority;
      next = item;
    }
  }
  if (next) aim = GP.mix(next.x, aim, GP.clamp((next.d - d - 10) / 60));
  const turn = ((aim - p.x - p.vx * 0.14) * 4.6 + bend * p.v * p.v * 0.15) / 11.6;
  const yarn = r.items.some(
    (it) => it.type === 'yarn' && it.d > p.d + 8 && it.d < p.d + 48 && Math.abs(p.x - it.x) < 2.5
  );
  const trick = p.air > 0.42 && !p.spinning && p.flight > 1;
  const jump =
    r.charges >= 1 &&
    r.cool === 0 &&
    p.boost < 0.1 &&
    p.air === 0 &&
    p.v > 16 &&
    (r.charges > 1.45 || yarn || Math.abs(bend) < 0.006);
  return {
    steer: Math.abs(turn) > 0.27 ? Math.sign(turn) : 0,
    brake: false,
    pounce: r.ticks === 0 || trick || jump,
  };
}
function drive(mode, interval = 12, strategy = 'pickups', tape = null) {
  const r = new GP.Race(course, mode, tape);
  const recording = new GP.Recording();
  const cars = [r.p, ...r.rivals];
  let controls;
  while (!r.done && r.ticks < 120 * 125) {
    if (r.ticks % interval === 0) {
      controls = input(r);
      if (strategy === 'coast') controls = { steer: 0, brake: false, pounce: false };
      if (strategy === 'pad') {
        controls.steer = GP.quantize(0.86 * controls.steer + Math.sin(r.time * 3) * 0.13);
        controls.brake = r.time > 4 && r.time < 4.56;
      }
    }
    recording.write(r.ticks, controls);
    r.step(controls);
    controls.pounce = false;
    r.queue.length = 0;
    assert.ok(Math.abs(r.p.x) <= GP.EDGE + 0.001);
    assert.ok(r.charges >= 0 && r.charges <= 2);
    for (let i = 0; i < cars.length; i++)
      for (let j = i + 1; j < cars.length; j++) {
        const a = cars[i],
          b = cars[j];
        if (Math.abs(a.d - b.d) < 2.8 && Math.abs(a.lift - b.lift) < 0.88) {
          assert.ok(Math.abs(a.x - b.x) > 1.7, 'car overlap at tick ' + r.ticks);
        }
      }
  }
  assert.ok(r.done);
  return { race: r, recording };
}
test('normal inputs can earn all nine pins, including the night fish target and the solo ghost', () => {
  const record = GP.readRecords({});
  let pb = 0,
    tape;
  for (const [mode, strategy] of [[0], [1], [3], [2, 'coast'], [2]]) {
    const { race } = drive(mode, 12, strategy, tape);
    if (!strategy) assert.equal(race.rank, 1);
    assert.ok(race.time > 40 && race.time < 100);
    GP.award(record, race, pb);
    if (mode === 2) {
      pb = race.time;
      tape = race.tape;
    }
  }
  assert.deepEqual([...record.pins].sort(), GP.pins.map((p) => p.id).sort());
  assert.equal(record.wins, 3);
  assert.equal(record.starts, 5);
  assert.deepEqual(GP.readRecords(record), record);
});
test('an unattended car finishes behind the field, missing the night objective', () => {
  const { race } = drive(3, 12, 'coast');
  const profile = GP.readRecords({});
  GP.award(profile, race, 0);
  assert.equal(race.rank, 7);
  assert.equal(profile.wins, 0);
  assert.ok(race.fish < 77);
  assert.deepEqual(profile.pins, ['flag']);
});
test('full-field finishes, timing interpolation and exact replay after seeking backwards', () => {
  for (const mode of [0, 1, 3]) {
    for (const interval of [12, 23, 30]) {
      const { race, recording } = drive(mode, interval);
      const { p, rivals, time, rank, ticks } = race;
      const snapshot = JSON.stringify([p, rivals, time, rank, ticks]);
      const places = race.standings();
      assert.equal(places.length, 7);
      assert.ok(places.every((row) => Number.isFinite(row.time)));
      assert.equal(places[rank - 1].name, 'Kimi');
      assert.equal(
        GP.sectors(race).reduce((a, b) => a + b, 0),
        Math.floor(time * 1000 + 1e-6)
      );
      assert.deepEqual(places, race.standings());
      assert.equal(snapshot, JSON.stringify([p, rivals, time, rank, ticks]));
      const film = new GP.Playback(race, recording);
      film.seek(29.5);
      film.seek(2);
      film.seek(time);
      assert.equal(film.race.time, time);
      assert.equal(film.race.rank, rank);
      assert.deepEqual(film.race.p, p);
      assert.deepEqual(film.race.rivals, rivals);
      assert.deepEqual(film.race.tape, race.tape);
    }
  }
});
test('a challenge reproduces the complete Time Trial on keyboard or analog controls', () => {
  for (const strategy of ['pickups', 'pad', 'coast']) {
    const { race, recording } = drive(2, strategy === 'pad' ? 2 : 12, strategy);
    const code = GP.packGhost(race, recording);
    assert.ok(code.startsWith('GP77-'));
    const guest = GP.unpackGhost(course, 'https://example.test/race.html#' + code);
    assert.equal(guest.time, race.time);
    assert.deepEqual(guest.tape, race.tape);
    assert.equal(GP.unpackGhost(course, code.slice(0, -2)), null);
    const altered = Buffer.from(code.slice(5), 'base64url');
    altered[4] ^= 1;
    assert.equal(GP.unpackGhost(course, 'GP77-' + altered.toString('base64url')), null);
  }
  for (const bad of ['GP77-', 'GP77-!', 'GP77-A', 'GP77-' + 'a'.repeat(120000), null, {}, '']) {
    assert.equal(GP.unpackGhost(course, bad), null);
  }
});
test('invalid local records are ignored and sector bests never regress', () => {
  const data = { pins: ['flag', 'flag', 'missing'], wins: -12, snacks: 1.52, starts: Infinity };
  const p = { ...GP.readRecords(data), sectors: GP.readSectors([null, {}, ['bad', -45]]) };
  assert.deepEqual(p.pins, ['flag']);
  assert.ok(p.starts === 0 && p.wins === 0 && p.snacks === 0);
  const { race } = drive(2);
  GP.recordSectors(p, race);
  const first = [...p.sectors[2]];
  GP.recordSectors(p, drive(2, 12, 'coast').race);
  assert.ok(first.every((t, i) => t >= p.sectors[2][i]));
});

test('family ghosts use playable recordings, with Oscar revealed by two actual wins', () => {
  const wins = GP.readFamily(['unknown']);
  const [dad, mom, oscar] = GP.family;
  assert.equal(GP.raceFamily(course, wins, oscar), null);
  const trial = { done: true, event: { trial: true }, family: dad, time: dad.time / 1000 + 0.0002 };
  assert.equal(GP.markFamily(wins, trial), false);
  assert.equal(GP.markFamily(wins, { ...trial, family: oscar, time: 52 }), false);
  for (const entry of [mom, dad, oscar]) {
    const run = GP.raceFamily(course, wins, entry);
    assert.ok(run?.tape.length > 5000);
    assert.equal(GP.milliseconds(run.time), entry.time);
    assert.equal(run.family, entry);
    assert.equal(GP.markFamily(wins, { ...trial, time: 56, family: entry, done: false }), false);
    assert.equal(GP.markFamily(wins, { ...trial, family: entry, time: run.time - 0.001 }), true);
    assert.equal(GP.markFamily(wins, { ...trial, family: entry, time: run.time - 0.01 }), false);
  }
  assert.deepEqual(GP.readFamily([...wins, 'oscar', 'fake']), ['sunny', 'kiki', 'oscar']);
});

test('the wheel, speedometer and race stats agree across units and gear changes', () => {
  assert.equal(GP.speedText(0, false), 0);
  assert.equal(GP.speedText(25, false), 90);
  assert.equal(GP.speedText(25, true), 56);
  assert.equal(GP.speedText(1609.344 / 36, true), 100);
  assert.equal(GP.gearIndex(0), 0);
  for (let n = 1; n <= 6; n++) {
    const change = 5 + n * 12;
    assert.equal(GP.gearIndex(change - 0.01), n - 1);
    assert.equal(GP.gearIndex(change), n);
  }
});

test('the static page loads every game module once and bundles its renderer dependencies', () => {
  const html = text('race.html');
  const scripts = Array.from(html.matchAll(/<script src="(gp\/[^"?]+)(?:\?[^"]*)?" defer>/g), (m) => m[1]);
  const files = fs
    .readdirSync(path.resolve(__dirname, '../gp'))
    .filter((f) => f.endsWith('.js'))
    .map((f) => 'gp/' + f);
  assert.equal(scripts[0], 'gp/vendor/three.min.js');
  assert.equal(scripts[1], 'gp/art.js');
  assert.equal(scripts.at(-1), 'gp/game.js');
  assert.deepEqual(scripts.slice(1).sort(), files.sort());
  for (const file of files) {
    const source = text(file);
    new vm.Script(source, { filename: file });
    for (const [, name] of source.matchAll(/\bT\.([A-Z]\w*|mergeGeometries)\b/g)) {
      assert.ok(name in GP.T, file + ' needs three.' + name);
    }
    for (const [, clip] of source.matchAll(/['"]((?:gp\/audio|assets)\/[\w.-]+\.mp3)['"]/g)) {
      assert.ok(fs.statSync(path.resolve(__dirname, '..', clip)).size > 1000, 'missing ' + clip);
    }
  }
  for (const id of html.matchAll(/<use href="#([^"]+)"/g)) {
    assert.ok(html.includes('id="' + id[1] + '"'), 'missing icon ' + id[1]);
  }
  assert.ok(html.includes('href="race-classic.html"'));
  assert.ok(text('race-classic.html').includes('href="race.html"'));
});

test('blind spots follow the driver in reverse, with no warning for clear air or a jump', () => {
  for (const mode of [0, 1]) {
    const race = new GP.Race(course, mode);
    const [left, near, far] = race.rivals;
    assert.equal(GP.alongside(race, -1), undefined);
    assert.equal(GP.alongside(race, 1), undefined);
    Object.assign(left, { x: -3, d: -4 });
    Object.assign(near, { x: 2.3, d: 1 });
    Object.assign(far, { x: 3.1, d: -6.2 });
    assert.equal(GP.alongside(race, 1), near);
    assert.equal(GP.alongside(race, -1), left);
    near.lift = 3;
    assert.equal(GP.alongside(race, 1), far);
    far.d = 4;
    assert.equal(GP.alongside(race, 1), undefined);
  }
});

test('sector callouts compare each stretch with its own best using the timing sheet precision', () => {
  const bests = [18050, 18200, 17000];
  const r = { splits: [], time: 0 };
  assert.equal(GP.sectorDelta(r, bests), null);
  r.splits.push(18.0278);
  r.time = 18.3;
  assert.equal(GP.sectorDelta(r, bests), -23);
  r.time = 21;
  assert.equal(GP.sectorDelta(r, bests), null);
  r.splits.push(36.2495);
  r.time = 37;
  assert.equal(GP.sectorDelta(r, [0, 0, 0]), null);
  assert.equal(GP.sectorDelta(r, bests), 22);
  r.splits.push(53.11);
  r.time = 53.11;
  assert.equal(GP.sectorDelta(r, bests), null);
});

test('the offline copy declares UTF-8, includes both games, audio, fonts and licenses, and refuses to overwrite', () => {
  const { execFileSync } = require('node:child_process');
  const root = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'kimi-offline-'));
  const page = path.join(root, 'Play.html');
  const pack = () =>
    execFileSync(process.execPath, [path.resolve(__dirname, '../tools/pack-race.mjs'), page], { stdio: 'pipe' });
  try {
    pack();
    const html = fs.readFileSync(page, 'utf8');
    assert.equal(html.charCodeAt(0), 0xfeff);
    for (const token of [
      'charset="utf-8"',
      'id="old-race"',
      'id="grand-prix"',
      'THREE-LICENSE.txt',
      'DMSans-OFL.txt',
      'Fraunces-OFL.txt',
      'data:font/woff2;base64,',
      '←',
      '→',
      'Driver’s view',
    ]) {
      assert.ok(html.includes(token), 'missing ' + token);
    }
    assert.ok((html.match(/data:audio\/mpeg;base64,/g) || []).length >= 7);
    assert.ok(!/(?:src=["']|url\(["'])(?:assets\/|gp\/|https?:)/.test(html));
    assert.ok(!html.includes('gp/audio/'));
    assert.throws(pack, /EEXIST/);
  } finally {
    fs.rmSync(page, { force: true });
    fs.rmdirSync(root);
  }
});
