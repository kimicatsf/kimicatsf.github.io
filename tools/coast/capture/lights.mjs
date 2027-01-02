// Scripted button presses through the normal input handlers. The game
// still owns the random draw, physics, contact clock, score and prize.
// Capture the composited browser tab so the DOM and WebGL stay together.
import assert from 'node:assert/strict';
import { writeFileSync, appendFileSync } from 'node:fs';
import { visit } from '../browser.mjs';
import { action, open, ready } from '../menu.mjs';
import { WORDS } from '../../../coast/sound/snapshot.mjs';
import { mix } from './sound.mjs';

const [file] = process.argv.slice(2);
if (!file) throw Error('Pass an output prefix outside the website');
const phone = !!process.env.TOUCH;
const width = Number(process.env.W) || (phone ? 390 : 1920);
const height = Number(process.env.H) || (phone ? 844 : 1080);
const format = process.env.LOSSLESS ? 'png' : 'jpeg';
const target = file + (format === 'png' ? '.pngs' : '.mjpg');
const stride = Number(process.env.STRIDE) || 1;
const context = phone
  ? { hasTouch: true, isMobile: true, deviceScaleFactor: Number(process.env.DPR) || 2 }
  : {};
const fps = 60;
const events = [];
const result = await visit(
  async (page, errors) => {
    const channel = await page.context().newCDPSession(page);
    await open(page);
    await page.waitForFunction(ready);
    await action(page, 'garage');
    await action(page, 'pounce');
    await page.waitForFunction(
      () => window.club.pit?.root.dataset.start === 'rest' && window.club.audio.output,
    );
    await page.mouse.move(2, 2);
    await page.evaluate(
      async ({ phone, fps }) => {
        const g = window.club,
          q = g.pit;
        const a = g.audio;
        cancelAnimationFrame(g.frame);
        await document.fonts.ready;
        // Pin presentation to exact frame boundaries. A slow encoder must
        // never lengthen a reaction, skip a pose, or alter a result.
        let time = 1e7,
          frame = -1;
        Object.defineProperty(performance, 'now', { value: () => time });
        q.woke = time;
        g.controls.use(phone ? 'touch' : 'keys');
        q.view.motion.clock = 0;
        q.view.motion.stamp = null;
        q.view.motion.sighted = -Infinity;
        const sounds = [],
          buffers = [],
          seen = new Map(),
          reports = [];
        let ambience = null;
        a.emit = (buffer) => {
          if (!seen.has(buffer)) {
            seen.set(buffer, buffers.length);
            buffers.push([
              buffer.sampleRate,
              Array.from(buffer.getChannelData(0)),
              buffer.numberOfChannels > 1 ? Array.from(buffer.getChannelData(1)) : null,
            ]);
          }
          if (frame >= 0) sounds.push([frame, seen.get(buffer)]);
        };
        a.cue('purr');
        await a.purr;
        a.purring = 0;
        a.output = (packet) => {
          if (packet instanceof Float32Array) ambience = Array.from(packet);
          else if (packet === null || packet === 0) ambience = null;
        };
        const plans = [
          [7, 25],
          [7777, 15],
          [6, 20],
        ];
        let round = 0,
          start = 142,
          press = Infinity,
          swung = Infinity,
          prize = Infinity;
        const $ = (key) => g.dom.surface.querySelector('[data-act="' + key + '"]');
        function tap(b) {
          if (!b || b.hidden || b.disabled) throw Error('Missing control on frame ' + frame);
          b.click();
        }
        function challenge(seed) {
          const random = Math.random;
          try {
            if (seed !== undefined) Math.random = () => seed / 2 ** 32;
            if (!phone) {
              const key = { key: 'w', code: 'KeyW', bubbles: true, cancelable: true };
              document.body.dispatchEvent(new KeyboardEvent('keydown', key));
              document.body.dispatchEvent(new KeyboardEvent('keyup', key));
            } else if (q.game.open) {
              const { x, y } = q.view.project(q.view.ball.position);
              const touch = {
                isPrimary: true,
                pointerType: 'touch',
                button: 0,
                bubbles: true,
                cancelable: true,
                clientX: x * innerWidth,
                clientY: y * innerHeight,
              };
              q.field.dispatchEvent(new PointerEvent('pointerdown', touch));
              q.field.dispatchEvent(new PointerEvent('pointerup', touch));
            } else tap($('punch'));
          } finally {
            Math.random = random;
          }
        }
        window.shoot = () => {
          time = 1e7 + (1000 * ++frame) / fps;
          const game = q.game;
          let log = '';
          if (frame === 35) tap($('stroke'));
          if (frame === start) {
            challenge(plans[round][0]);
            log = 'start ' + (round + 1);
          }
          if (frame === press) challenge();
          if (frame === prize) tap($('prize'));
          if (frame === prize + 64) tap($('pet'));
          g.step(time);
          if (g.failed || q.failed) throw Error('Capture stopped');
          if (frame >= start && game.open && game.stage === 'out' && press === Infinity)
            press = frame + plans[round][1];
          if (frame === press) {
            if (game.stage !== 'swing') throw Error('Missed the ball');
            const report = {
              frame,
              start,
              out: press - plans[round][1],
              player: game.player,
              kimi: game.kimi,
              paw: game.side,
              points: game.points.slice(),
              winner: game.winner,
            };
            reports.push(report);
            log = JSON.stringify(report);
            press = Infinity;
            swung = frame;
            if (++round < plans.length) start = frame + 139;
            else {
              if (game.points[0] !== 2) throw Error('Test driver lost');
              prize = swung + 155;
            }
          }
          return { frame, log, prize, done: frame >= prize + 182, ambience };
        };
        window.logs = () => ({
          sounds,
          buffers,
          reports,
          volume: a.volume,
          prize,
          rate: fps,
          earned: g.drive.venue.fleet.player.nodes.Lucky.userData.trophy,
          frames: frame + 1,
        });
      },
      { phone, fps },
    );
    // Chromium can report the emulated CSS viewport from the CDP
    // surface even when the page has a higher devicePixelRatio. Scale
    // the clip from measured pixels and verify the actual output.
    const scale = context.deviceScaleFactor ?? 1;
    const pixelWidth = Math.round(width * scale),
      pixelHeight = Math.round(height * scale);
    const check = async (clip) => {
      const png = Buffer.from(
        (
          await channel.send('Page.captureScreenshot', {
            format: 'png',
            fromSurface: true,
            optimizeForSpeed: true,
            clip,
          })
        ).data,
        'base64',
      );
      return [png.readUInt32BE(16), png.readUInt32BE(20)];
    };
    const [initial] = await check();
    const clip = { x: 0, y: 0, width, height, scale: pixelWidth / initial };
    assert.deepEqual(await check(clip), [pixelWidth, pixelHeight]);
    console.log('Frame size', pixelWidth, pixelHeight);
    const start = Date.now();
    const packets = [];
    let total = 0;
    while (true) {
      const { frame, log, ambience, done } = await page.evaluate(() => window.shoot());
      if (log) console.log(frame, log);
      if (ambience) packets.push([frame, ambience]);
      if (!(frame % stride)) {
        const snapshot = await channel.send('Page.captureScreenshot', {
          format,
          fromSurface: true,
          clip,
          optimizeForSpeed: true,
          ...(format === 'jpeg' ? { quality: 97 } : {}),
        });
        const bytes = Buffer.from(snapshot.data, 'base64');
        if (!frame) writeFileSync(target, bytes);
        else appendFileSync(target, bytes);
        total++;
      }
      if (!(frame % 240))
        console.log('frame', frame, 'seconds to record', Math.round((Date.now() - start) * 0.001));
      if (done) break;
    }
    const log = await page.evaluate(() => window.logs());
    assert.deepEqual(errors, []);
    assert.ok(log.earned);
    assert.ok(log.sounds.length >= 26);
    console.log('captured', total, format, 'frames,', log.sounds.length, 'cues');
    events.push(...packets);
    return { ...log, pixelWidth, pixelHeight };
  },
  { width, height, context },
);

const { buffers, ...meta } = result;
writeFileSync(file + '.json', JSON.stringify({ ...meta, width, height, stride, phone }, null, 2));
const count = meta.frames * 800;
const stereo = new Float32Array(2 * count);
if (events.length) {
  const offset = events[0][0],
    raw = new Float32Array((meta.frames - offset) * WORDS);
  for (const [frame, packet] of events) {
    assert.equal(packet.length, WORDS);
    raw.set(packet, (frame - offset) * WORDS);
  }
  writeFileSync(file + '.states', raw);
  const ambient = mix(file + '.states');
  stereo.set(ambient, 1600 * offset);
}
for (const [frame, index] of meta.sounds) {
  const [rate, source, r] = buffers[index];
  for (let i = 0, k = 800 * frame; k < count; k++, i++) {
    const u = (i * rate) / 48000,
      j = Math.floor(u);
    if (j >= source.length - 1) break;
    const sample = source[j] + (source[j + 1] - source[j]) * (u - j);
    stereo[2 * k] += sample;
    stereo[2 * k + 1] += r ? r[j] + (r[j + 1] - r[j]) * (u - j) : sample;
  }
}
let peak = 0;
for (let k = 0; k < count; k++) {
  const gain = meta.volume * Math.min(1, (count - k) / 14700);
  for (let c = 0; c < 2; c++) {
    const sample = (stereo[k * 2 + c] *= gain);
    peak = Math.max(peak, Math.abs(sample));
  }
}
assert.ok(peak > 0.02 && peak < 1);
writeFileSync(file + '.f32', stereo);
console.log('Game sound, 48 kHz stereo. Peak', peak.toFixed(3));
