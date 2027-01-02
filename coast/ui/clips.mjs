import { ClipCamera } from '../view/clip.mjs';
import { clipRange, LENGTHS, PROFILES } from '../core/clip.mjs';
import { RATE } from '../core/step.mjs';
import { clamp } from '../core/math.mjs';
import { download } from './files.mjs';
import { Patches, gauges } from './grip.mjs';
import { back, action, icon, bands, rate, unit, timer } from './kit.mjs';
import { box, poly, label, digits, stripes, milk, foam, ear, line, glass, sable } from './print.mjs';

function graphic(ctx, m, r, imperial, style, meter) {
  if (!style) return;
  const { width: w, height: h } = ctx.canvas;
  const portrait = w < h,
    scale = Math.min(w, h) / (portrait ? 600 : 800);
  const car = r.pack[m.focus],
    entry = m.subject;
  ctx.save();
  ctx.scale(scale, scale);
  const W = w / scale,
    H = h / scale;
  const left = 34,
    top = portrait ? 94 : 30;
  const gear = car.engine.gear;
  ctx.translate(left, top);
  box(ctx, glass, 0, 0, 289, 56, 4);
  poly(ctx, milk, [0, 0, 165, 0, 145, 56, 0, 56]);
  stripes(ctx, 9, 17, 22, 9);
  label(ctx, entry.no, 50, 37, 25, sable, 'left', 870);
  label(ctx, entry.name, 88, 35, 20, sable, 'left', 730, 58);
  digits(ctx, String(rate(car.speed, imperial)), 222, 37, 29, milk, 770, 0.605);
  label(ctx, unit(imperial), 231, 35, 17, foam, 'left', 740);
  ctx.translate(0, 60);
  box(ctx, glass, 0, 0, 289, 52, 4);
  label(ctx, gear === -1 ? 'R' : gear || 'N', 26, 37, 29, milk, 'center', 800);
  for (const [position, text, color, fraction] of [
    [17, 'GAS', foam, car.throttle],
    [36, 'BRAKE', ear, car.brake],
  ]) {
    label(ctx, text, 55, position + 4.5, 12, color, 'left', 760);
    box(ctx, line, 110, position - 4, 165, 8);
    box(ctx, color, 110, position - 4, 165 * clamp(fraction, 0, 1), 8);
  }
  if (style === 2) {
    ctx.translate(portrait ? 0 : W - 2 * left - 223, portrait ? 56 : -60);
    ctx.scale(1.115, 1.115);
    gauges(ctx, car, meter);
  }
  ctx.restore();
}

function group(name, key, values, active) {
  return `<div class="clip-group" role="group" aria-label="${name}">
  <span>${name}</span><div>${values.map((label, i) => `<button data-act="clip-${key}-${i}" aria-pressed="${i === active}">${label}</button>`).join('')}</div></div>`;
}
const pretty = (time) => timer(time).slice(0, -2);
const timeOn = (m, tick) => pretty((tick - m.from) / RATE);
const shapes = ['Wide', 'Vertical', 'Square'];
export function clips(g) {
  const e = g.editor,
    m = e.camera.director,
    c = e.range;
  const done = e.output,
    busy = !!e.task;
  const ext = done?.kind.ext.toUpperCase();
  return `<section class="screen clips" aria-label="Race clips">
  <header class="bar">${back('Replay')}<p class="eyebrow">${bands} Race clips</p><span>${c.width} × ${c.height} &nbsp;·&nbsp; ${c.fps} fps</span></header>
  <div class="cutting-room">
  <div class="clip-bench">
    <div class="clip-picture">
      <canvas aria-label="Clip frame" ${done ? 'hidden' : ''}></canvas>
      ${done ? '<video aria-label="Watch your clip" playsinline muted controls preload="auto" loop></video>' : ''}
    </div>
    <div class="clip-range" ${busy || done ? 'hidden' : ''}>
      <div class="clip-marks"><output></output><span>Move to choose a moment</span><b></b></div>
      <div class="clip-ruler"><i></i><input type="range" min="${m.from}" max="${m.end}" value="${c.at}" step="1" aria-label="Centre of clip" data-input="clip-at"></div>
    </div>
  </div>
  <aside class="clip-panel" data-scroll>
  <div class="clip-wrap">
    <div class="clip-head"><span class="eyebrow">${m.subject.no} &nbsp; ${m.subject.name}</span>
      <h2>${done ? 'Ready to save' : busy ? 'Making your clip' : 'Cut a clip'}</h2></div>
    ${
      done
        ? `<p class="clip-record">${c.seconds.toFixed(1)} s &nbsp;·&nbsp; ${ext} &nbsp;·&nbsp; ${(done.file.size / 1e6).toFixed(1)} MB</p>
        <p class="clip-info" role="status">${e.audio ? 'Game audio included. The preview starts muted.' : 'No audio.'}</p>
        <div class="clip-result">${action('clip-save', 'Save ' + ext, 'data-default', 'download')}
        <button class="link" data-act="clip-edit">${icon('tune')}Edit again</button></div>`
        : busy
          ? `<p class="clip-record" role="status">Preparing the camera</p>
       <div class="clip-status"><i></i></div>
       <p class="clip-info">Keep this tab open. The game draws each frame before saving.</p>
       <button class="link stop-cut" data-default data-act="clip-stop">${icon('back')}Cancel</button>`
          : `<button class="clip-camera" data-act="clip-camera" data-step="clip-camera" title="Change camera (C)">${icon('lens')}<b>${m.name}</b>${icon('right')}</button>
      ${group('Frame', 'shape', shapes, e.shape)}
      ${group(
        'Length',
        'length',
        LENGTHS.map((n) => n + ' s'),
        LENGTHS.indexOf(e.length),
      )}
      ${group('Display', 'style', ['Clean', 'Timing', 'Tires'], e.style)}
      ${group(
        'Quality',
        'profile',
        PROFILES.map((p) => p.short + 'p · ' + p.fps),
        e.profile,
      )}
      ${group('Game audio', 'audio', ['Off', 'On'], +e.audio)}
      <p class="clip-info" role="status">${e.error || 'Created on your device. Nothing is uploaded.'}</p>
      ${action('clip-make', e.webm ? 'Try WebM' : 'Make clip', 'data-default', 'film')}`
    }
  </div></aside>
  </div></section>`;
}

export class ClipEditor {
  constructor(g) {
    this.g = g;
    this.cursor = g.review.cursor;
    this.camera = new ClipCamera(g);
    this.shape = 0;
    this.length = 10;
    this.profile = g.mobile || g.drive.budget.compact ? 0 : 2;
    this.audio = true;
    this.style = g.review.tires ? 2 : 0;
    this.meter = new Patches();
    this.overlay = (ctx, m, r) => graphic(ctx, m, r, g.p.imperial, this.style, this.meter);
  }
  get range() {
    const { from, end } = this.camera.director;
    return clipRange({ from, end, cursor: this.cursor }, this.length, this.shape, this.profile);
  }
  hook() {
    const node = (s) => this.g.dom.surface.querySelector(s);
    this.canvas = node('.clip-picture canvas');
    const c = this.range;
    this.canvas.style.aspectRatio = c.width + ' / ' + c.height;
    if (this.output) {
      const v = (this.video = node('.clip-picture video'));
      v.style.aspectRatio = this.canvas.style.aspectRatio;
      v.muted = true;
      v.poster = this.output.poster;
      v.onerror = () => {
        if (!this.output || v !== this.video) return;
        v.hidden = true;
        this.canvas.hidden = false;
        node('.clip-info').textContent =
          'This browser can’t preview the file. Save it to watch in a video player.';
        this.still();
      };
      v.src = this.url = URL.createObjectURL(this.output.file);
      if (!this.g.p.reduced) v.play().catch(() => {});
      return;
    }
    if (this.task) {
      this.progress = node('.clip-status i');
      this.caption = node('.clip-record');
      return;
    }
    this.start = node('.clip-marks output');
    this.end = node('.clip-marks b');
    this.rail = node('.clip-ruler i');
    this.handle = node('.clip-ruler input');
    this.point(c.at);
  }
  point(at) {
    if (this.task || this.output) return;
    this.cursor = at;
    const m = this.camera.director,
      c = this.range;
    this.start.textContent = timeOn(m, c.start);
    this.end.textContent = timeOn(m, Math.min(m.end, c.last + c.step));
    this.handle.setAttribute('aria-valuetext', timeOn(m, c.at) + ' in replay');
    this.rail.style.left = (100 * (c.start - m.from)) / Math.max(1, m.end - m.from) + '%';
    this.rail.style.width = (100 * (c.last - c.start)) / Math.max(1, m.end - m.from) + '%';
    this.still();
  }
  still() {
    this.frames = 4;
    cancelAnimationFrame(this.paint);
    const frame = () => {
      if (this.g.editor !== this || this.task) return;
      const c = this.range,
        short = this.g.mobile ? 360 : 540;
      const ratio = short / Math.min(c.width, c.height);
      if (this.frames === 4)
        this.camera.resize(this.canvas, Math.round(c.width * ratio), Math.round(c.height * ratio));
      this.camera.expose(c.at, 0, this.overlay, true);
      if (--this.frames > 0) this.paint = requestAnimationFrame(frame);
    };
    this.paint = requestAnimationFrame(frame);
  }
  discard() {
    if (this.video) {
      this.video.pause();
      this.video.onerror = null;
      this.video.removeAttribute('src');
      this.video.load();
      this.video = null;
    }
    // WebKit may still be servicing a byte-range request from a local
    // video after its element goes away. Let that request settle first.
    const url = this.url;
    if (url) setTimeout(() => URL.revokeObjectURL(url), 2600);
    this.url = this.output = null;
  }
  close() {
    this.cancel();
    this.discard();
    cancelAnimationFrame(this.paint);
    this.camera.close();
  }
  cancel() {
    if (!this.task) return;
    this.task.cancelled = true;
    this.task.encoder?.cancel();
    this.task = null;
  }
  angle(sign = 1) {
    if (this.task || this.output) return;
    this.camera.director.select('angle', sign);
    this.g.render(true, 'clip-camera');
  }
  act(name) {
    if (name === 'clip-stop' && this.task) {
      this.cancel();
      return this.g.render(false, 'clip-make');
    }
    if (this.task) return;
    if (this.output) {
      if (name === 'clip-save') download(this.output.file, this.output.name);
      if (name === 'clip-edit') {
        this.discard();
        this.g.render(false, 'clip-make');
      }
      return;
    }
    if (name === 'camera' || name === 'clip-camera') return this.angle();
    if (name === 'clip-make') return this.make();
    const match = /^clip-(shape|length|profile|style|audio)-([012])$/.exec(name);
    if (!match) return;
    const field = match[1],
      n = Number(match[2]);
    this[field] = field === 'length' ? LENGTHS[n] : field === 'audio' ? !!n : n;
    this.error = '';
    this.webm = false;
    this.g.render(true, name);
  }
  async make() {
    const spec = this.range;
    const task = (this.task = {
      webm: this.webm,
      progress: (f) => {
        this.progress.style.transform = 'scaleX(' + f + ')';
        this.caption.textContent =
          f === 1 ? 'Finishing the file' : Math.floor(f * 100) + '%  ·  ' + spec.frames + ' frames';
      },
    });
    this.error = '';
    this.g.render(false, 'clip-stop');
    try {
      const result = await this.camera.export(this.canvas, spec, this.overlay, this.audio, task);
      if (this.task !== task || !result) return;
      const m = this.camera.director;
      result.name =
        'Kimi_No' +
        m.subject.no +
        '_' +
        m.seat +
        '_' +
        spec.start +
        '_' +
        spec.width +
        'x' +
        spec.height +
        '.' +
        result.kind.ext;
      this.output = result;
    } catch (err) {
      if (task.cancelled) return;
      console.warn('Clip export', err.message);
      this.webm = task.kind?.ext === 'mp4';
      this.error =
        err.message === 'format'
          ? this.audio
            ? 'No matching encoder. Try 720p or turn off game audio.'
            : 'This device cannot encode this format. Try 720p in a recent browser.'
          : this.webm
            ? 'MP4 encoding stopped. Try WebM or a smaller frame.'
            : 'Couldn’t finish the clip. Try 720p or turn off game audio.';
    } finally {
      if (this.task === task) {
        this.task = null;
        this.g.render(false, this.output ? 'clip-save' : 'clip-make');
      }
    }
  }
}
