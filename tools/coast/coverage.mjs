// Optical survey of the actual WebGL scene. A surface can be visible in
// the programmer's projection and still disappear behind a hillside.
// The car writes its own coverage mask into alpha before the display pass.
import assert from 'node:assert/strict';
import { visit } from './browser.mjs';

const dense = process.argv.includes('--dense');
const portrait = process.argv.includes('--portrait');
const [width, height] = portrait ? [240, 516] : [436, 246];
const measure = async ({ step, dists, sky }) => {
  const { Venue } = await import('/coast/view/venue.mjs');
  const { Circuit } = await import('/coast/core/ground.mjs');
  const { Session } = await import('/coast/session.mjs');
  const { Broadcast } = await import('/coast/view/broadcast.mjs');
  const { place } = await import('/coast/core/rig.mjs');
  const { mountList } = await import('/coast/view/locations.mjs');
  const { projected } = await import('/coast/view/framing.mjs');
  const road = new Circuit();
  const venue = new Venue(document.querySelector('canvas'), road, 'ultra');
  await venue.load();
  const { stage } = venue;
  const session = new Session(road, { mode: 'trial' });
  const { race } = session;
  const director = new Broadcast(race);
  const { renderer, film } = stage;
  stage.resize(innerWidth, innerHeight);
  stage.climate(sky);
  venue.attach(session);
  race.ticks = 2215;
  const { width: w, height: h } = film.frame;
  const data = new (film.float ? Uint16Array : Uint8Array)(w * h * 4);
  const opaque = film.float ? 14080 : 96;
  const failure = [];
  let frames = 0,
    substitutes = 0,
    least = 1;
  for (const [i, shot] of mountList.entries()) {
    const next = mountList[(i + 1) % mountList.length];
    const length = (next.s - shot.s + road.length) % road.length;
    const num = Math.ceil(length / step);
    for (let j = 0; j <= num; j++) {
      const s = (shot.s + 0.055 + (j / num) * (length - 0.11)) % road.length;
      for (const d of dists) {
        place(race.player, road, s, d, 40);
        session.cut = true;
        const subject = venue.render(1 / 60, 1, { director })[0];
        const box = projected(venue.lens, subject);
        renderer.readRenderTargetPixels(film.frame, 0, 0, w, h, data);
        frames++;
        const where = { s, d, name: shot.name };
        if (film.float) {
          // All five exponent bits set in a 16-bit float signal NaN
          // or infinity. Just one bad texel can poison a bloom mip.
          for (let k = 0; k < data.length; k++) {
            if ((data[k] & 0x7c00) === 0x7c00) {
              failure.push({ ...where, fault: 'non-finite radiance', k });
              break;
            }
          }
        }
        if (director.arm) {
          substitutes++;
          continue;
        }
        if (shot.inset) continue;
        const left = Math.max(0, Math.floor(w * (box.x - 0.47 * box.width)));
        const bottom = Math.max(0, Math.floor(h * (1 - box.y - 0.43 * box.height)));
        const right = Math.min(w, left + Math.ceil(0.94 * w * box.width));
        const top = Math.min(h, bottom + Math.ceil(0.86 * h * box.height));
        let count = 0;
        for (let y = bottom; y < top; y++)
          for (let x = left; x < right; x++) {
            if (data[(y * w + x) * 4 + 3] > opaque) count++;
          }
        const fill = count / Math.max(1, (top - bottom) * (right - left));
        least = Math.min(fill, least);
        if (fill < 0.31) failure.push({ ...where, fault: 'hidden', fill });
        if (failure.length > 20) throw Error(JSON.stringify(failure.slice(0, 4)));
      }
    }
  }
  const gl = renderer.getContext();
  return { frames, substitutes, least, failure, halfFloat: film.float, error: gl.getError() };
};
const report = await visit(
  (page) =>
    page.evaluate(measure, {
      step: dense ? 4 : 14,
      dists: dense ? [-7.83, -5.95, -2.94, 0, 2.94, 5.95, 7.83] : [-6, 0, 6],
      sky: process.env.SKY || 'fog',
    }),
  { html: '<!doctype html><canvas></canvas>', width, height },
);
console.log(report);
assert.equal(report.error, 0);
assert.equal(report.failure.length, 0);
