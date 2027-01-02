import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { challenge } from '../coast/core/tape.mjs';
import { Circuit } from '../coast/core/ground.mjs';
import { Desk, timingCSV } from '../coast/core/desk.mjs';
import { compare } from '../coast/core/debrief.mjs';
import { Session, Replay } from '../coast/session.mjs';
import { testLap } from '../tools/coast/controls.mjs';
import { lines, portion, digits } from '../coast/ui/traces.mjs';
import { gap } from '../coast/ui/kit.mjs';
import { delta } from '../coast/core/math.mjs';
const road = new Circuit(),
  kiki = await challenge(road, gunzipSync(readFileSync(new URL('../coast/media/kiki.bin', import.meta.url))));
const live = new Session(road, { mode: 'trial', target: kiki, rival: 2 });
testLap(road, { session: live, ticks: 30 });
const close = (a, b, eps = 0.0001) => assert.ok(Math.abs(a - b) < eps, a + ' vs ' + b);
test('station cursor, zoom, marker and simulation tick agree across all nine runs', () => {
  const desk = new Desk(live);
  const replay = new Replay(live);
  const start = desk.lesson;
  assert.equal(desk.highlight.focus.lesson, start);
  desk.zoom = true;
  for (let i = 0; i < 9; i++) {
    const s = desk.section;
    assert.ok(desk.d >= s.start && desk.d <= s.end);
    for (const f of [0, 0.108, 0.66, 1]) {
      desk.slide(f);
      assert.equal(desk.section, s);
      close(desk.position, f);
      const { p, delta: gap } = desk.metrics;
      close(gap, p.time - kiki.trace.timeAt(desk.d));
      replay.seek(desk.indexAtPoint);
      assert.ok(desk.canWatch);
      close(delta(replay.race.player.frame.s, p.s, road.length), 0, 0.27);
    }
    desk.turn(1);
  }
  assert.equal(desk.lesson, start);
  assert.equal(desk.d, desk.highlight.point);
  desk.zoom = false;
  desk.locate(300);
  assert.equal(desk.lesson.id, 8);
  desk.locate(4041);
  assert.equal(desk.lesson.id, 7);
  assert.throws(() => compare(live.log.now, kiki.trace, 10));
});
test('all data views include the measured range and match both endpoints', () => {
  const d = new Desk(live);
  for (const imperial of [false, true])
    for (d.channel = 0; d.channel <= 4; d.channel++) {
      for (d.zoom of [false, true]) {
        const { list, n, start, end, loose } = lines(d, imperial, 721);
        assert.ok(loose.includes(1) || d.zoom);
        for (const row of list) {
          assert.ok(row.top > row.bottom);
          close(portion(row, row.top), 0);
          close(portion(row, row.bottom), 1);
          assert.ok(row.values.every((x) => x <= row.top + 0.0001 && x >= row.bottom - 0.0001));
          if (row.overlay)
            assert.ok(row.overlay.every((x) => x <= row.top + 0.0001 && x >= row.bottom - 0.0001));
          if (row.key === 'gap') {
            close(row.values[n], d.lap.at(end).time - d.reference.at(end).time);
            assert.equal(digits(row, -0.0000001), '0.000');
          } else {
            close(row.values[n], row.convert(d.lap.at(end)[row.key]));
            close(row.values[0], row.convert(d.lap.at(start)[row.key]));
          }
        }
      }
    }
  assert.equal(gap(-1e-9), '0.000');
});
test('contact loads, pressure, bulk brake temperatures and tread measurements have physical units', () => {
  const r = live.race;
  const p = live.log.now.at(road.length);
  for (const [name, index] of [
    ['front', 0],
    ['rear', 2],
  ]) {
    const one = r.player.wheels[index],
      two = r.player.wheels[index + 1];
    close(p[name + 'Tread'], 0.5 * (one.temp.tread + two.temp.tread));
    close(p[name + 'Pressure'], 0.5 * (one.temp.pressure + two.temp.pressure));
    close(p[name + 'Disc'], 0.5 * (one.temp.disc + two.temp.disc));
    close(p[name + 'Load'], one.load + two.load, 0.002);
  }
  const text = timingCSV(live.log.now);
  const [labels, ...rows] = text.trim().split('\r\n');
  assert.equal(rows.length, live.log.now.count);
  assert.ok(rows.every((r) => r.split(',').length === labels.split(',').length));
  const last = rows.at(-1).split(',').map(Number);
  close(last[0], road.length);
  close(last[1], r.you.finish);
  close(last[3], p.speed * 3.6);
  const keys = labels.split(',');
  close(last[keys.indexOf('load_rear_N')], p.rearLoad);
  close(last[keys.indexOf('grit_RR_pct')], p.gritRR * 100);
  close(last[keys.indexOf('aero_yaw_right_Nm')], -r.player.air.yaw, 0.00015);
  close(last[keys.indexOf('downforce_N')], -r.player.air.lift, 0.00015);
  close(last[keys.indexOf('drag_N')], -r.player.air.drag, 0.00015);
  close(last[keys.indexOf('wind_right_kmh')], p.crosswind * 3.6);
  close(last[keys.indexOf('wind_tail_kmh')], p.tailwind * 3.6);
  close(last[keys.indexOf('drag_saved_pct')], 0);
  const dusty = live.log.now.at(road.length - road.start - 9),
    clear = live.log.now.at(road.length - road.start + 135);
  assert.ok(dusty.frontGrit > 0.7 && dusty.rearGrit > 0.7 && clear.frontGrit < 0.03 && clear.rearGrit < 0.03);
  assert.ok(clear.frontGrip > dusty.frontGrip * 1.25);
  close(dusty.frontGrit, (dusty.gritFL + dusty.gritFR) / 2);
  close(dusty.rearGrit, (dusty.gritRL + dusty.gritRR) / 2);
  assert.ok(Math.max(dusty.frontUse, dusty.rearUse) <= dusty.usage + 0.00001);
});
test('rolling load and partial circuit share one reference, including the zero-distance wrap', () => {
  const leg = new Session(road, { mode: 'nine', lesson: 7, target: kiki });
  testLap(road, { session: leg, ticks: 24 });
  const d = new Desk(leg);
  assert.ok(d.locate(21) && d.locate(4085));
  assert.ok(!d.locate(500));
  d.turn(1);
  assert.equal(d.lesson.id, 7);
  d.slide(1);
  close(d.metrics.delta, leg.race.you.finish - leg.practice.duration);
});

test('air traces show body-relative wind, clean air in the tunnel and the tow in traffic', () => {
  const d = new Desk(live);
  d.channel = 4;
  const tunnel = d.lap.at(2500 - road.start);
  const gravel = d.lap.at(3380 - road.start);
  close(tunnel.crosswind, 0);
  close(tunnel.tailwind, 0);
  assert.ok(tunnel.aeroDrag > 400 && tunnel.downforce > 290);
  assert.ok(Math.hypot(gravel.crosswind, gravel.tailwind) > 3.2);
  const { list } = lines(d, true, 360);
  assert.deepEqual(
    list.map((r) => r.unit),
    ['mph', 'mph', 'lbf', 'lbf'],
  );
  assert.deepEqual(
    list.map((r) => r.key),
    ['tailwind', 'crosswind', 'aeroDrag', 'downforce'],
  );
  for (const row of list) assert.ok(row.overlay.every(Number.isFinite));
  const data = lines({ ...d, bounds: d.bounds, source: { race: { pack: [{}, {}] } } }, false, 320);
  assert.equal(data.list[2].key, 'relief');
  assert.equal(data.list[2].convert(0.135), 13.5);
  assert.equal(data.list[3].unit, 'N');
});

test('wet keyboard run logs axle films, four contact patches and tread drying in the tunnel', () => {
  const run = new Session(road, { mode: 'free', wet: true, braking: true });
  const result = testLap(road, { session: run, ticks: 30, coach: true });
  const d = new Desk(run);
  assert.ok(d.lap.clean && d.lap.duration > 178 && d.lap.duration < 191);
  assert.equal(result.off, 0);
  assert.equal(result.hit, 0);
  const street = d.lap.at(1999 - road.start);
  const tunnel = d.lap.at(2540 - road.start);
  const exit = d.lap.at(3325 - road.start);
  assert.ok(street.frontFilm > 0.36 && street.rearFilm < street.frontFilm);
  assert.ok(street.frontLoss > 0.23 && street.frontLift > 0.011 && street.frontDamp > 0.55);
  close(street.frontFilm, (street.waterFL + street.waterFR) / 2);
  close(street.rearFilm, (street.waterRL + street.waterRR) / 2);
  close(tunnel.frontFilm, 0);
  close(tunnel.rearLoss, 0);
  close(tunnel.frontDamp, 0);
  assert.ok(exit.rearFilm > 0.37 && exit.rearLoss > 0.08);
  d.channel = 5;
  for (const imperial of [true, false]) {
    const { list } = lines(d, imperial, 360);
    assert.deepEqual(
      list.map((v) => v.unit),
      ['mm', '%', '%', '%'],
    );
    for (const v of list) {
      assert.equal(v.bottom, 0);
      assert.ok(v.hi <= v.top && v.hi > 0 && v.lo >= 0);
      assert.ok(v.other.startsWith('rear') && v.overlay.every(Number.isFinite));
    }
  }
  const row = d.lap.at(d.lap.length);
  const csv = timingCSV(d.lap).trim().split('\r\n');
  const fields = csv[0].split(','),
    data = csv.at(-1).split(',').map(Number);
  for (const suffix of ['FL', 'FR', 'RL', 'RR'])
    close(data[fields.indexOf('film_' + suffix + '_mm')], row['water' + suffix]);
  close(data[fields.indexOf('wet_lateral_loss_rear_pct')], row.rearLoss * 100);
  close(data[fields.indexOf('peak_water_lift_front_pct')], row.frontLift * 100);
});
