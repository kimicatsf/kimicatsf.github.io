import { clamp } from '../core/math.mjs';
import { nextStop, printable } from '../core/sights.mjs';
import { Scout, framing, sightLine, shortEnd, longEnd } from '../view/scout.mjs';
import { conditions } from '../view/weather.mjs';
import { Printer, contactSize } from '../view/printer.mjs';
import { back, button, icon, link, action, two } from './kit.mjs';
import { sizeButton } from './home.mjs';
import { download } from './files.mjs';

const { abs, round, min, max } = Math;
const prompts = {
  near: 'Zoom in',
  wide: 'Zoom out',
  aim: 'Reframe the subject',
  light: 'Try Blue hour',
  fog: 'Wait for clear weather',
  blocked: 'Obstructed · Try a few metres farther along',
  ready: 'In focus',
  check: 'Focusing…',
  exposing: 'Exposing…',
  preview: 'Photo ready',
};
const slider = (mm) => round((1000 * Math.log(mm / shortEnd)) / Math.log(longEnd / shortEnd));
const focal = (v) => shortEnd * (longEnd / shortEnd) ** (v / 1000);
const lamp = (key) => icon(key) + '<span>' + conditions[key].name + '</span>' + icon('right', 'end');
export function finder(g) {
  const { selected, site } = g.album;
  const again = !!g.album.photos[selected];
  return `<section class="screen seeker">
 <header class="bar">${back('Photo rally')}<div>
 <button class="field-lamp" data-act="filter" title="Change the light for this photograph">${lamp(g.finder.sky)}</button>
 ${sizeButton()}</div></header>
 <div class="finder-stage">
 <div class="finder-title"><small>${two(selected + 1)} / 07</small><h2>${site.name}</h2></div>
 <div class="finder-mount"><div class="finder-view">
 <canvas aria-label="Adjust the camera to frame the subject"></canvas>
 <div class="ground-glass"><span></span><i></i><b></b></div>
 </div></div>
 <aside class="finder-side">
 <div class="film-note"><p class="eyebrow">${site.place}</p><p>${site.clue}</p></div>
 <div class="film-tools">
 <div class="finder-fit">
 ${button('widen', 'remove', 'Zoom out (−)')}
 <label><output></output><input type="range" data-input="glass" min="0" max="1000" step="5" aria-label="Zoom lens"></label>
 ${button('closer', 'add', 'Zoom in (+)')}
 </div>
 <div class="finder-aids">
 ${link('hint', 'scope', 'Aim for me', 'title="Point at the subject (H)"')}
 ${button('align', 'restart', 'Reset camera (R)')}
 </div>
 <div class="release">
 <div class="in-focus" role="status" aria-live="polite"></div>
 <button data-act="shutter" data-default class="field-shutter" title="Take a picture (Space)">
 <i></i><span>Take photo</span></button>
 </div>
 </div>
 <div class="proof-tools" hidden>
 <p>${site.line}</p>
 ${action('mount', again ? 'Replace photo' : 'Keep photo', '', 'ok')}
 <div>${link('again', 'restart', 'Retake')} ${button('png', 'download', 'Save full image as PNG')}</div>
 </div>
 </aside>
 <p class="aim-tip">Drag to look · Pinch or scroll to zoom</p>
 </div></section>`;
}

function pocket(screen) {
  const stamp = document.createElement('canvas');
  const ctx = stamp.getContext('2d', { alpha: false });
  for (const w of [1134, 930, 720, 576]) {
    stamp.width = w;
    stamp.height = (w * 2) / 3;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(screen, 0, 0, stamp.width, stamp.height);
    const picture = stamp.toDataURL('image/jpeg', w >= 900 ? 0.91 : 0.85);
    if (printable(picture)) return picture;
  }
  return null;
}
export class Viewfinder {
  constructor(g) {
    this.g = g;
    this.photo = new Scout(g.session, g.album.site);
    this.sky = g.p.sky;
    this.printer = g.drive.printer ??= new Printer(g.drive.venue);
    this.points = new Map();
  }
  hook() {
    const el = (this.el = this.g.dom.surface.querySelector('.seeker'));
    const q = (s) => el.querySelector(s);
    this.mount = q('.finder-mount');
    this.card = q('.finder-view');
    this.lamp = q('.field-lamp');
    this.readout = q('.in-focus');
    this.range = q('[data-input=glass]');
    this.mm = q('.finder-fit output');
    this.allow = q('.field-shutter');
    this.printer.open(this.photo, q('canvas'));
    this.bind();
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(this.mount);
    this.resize();
    this.refresh();
  }
  refresh() {
    this.range.value = slider(this.photo.mm);
    const mm = round(this.photo.mm) + ' mm';
    this.range.setAttribute('aria-valuetext', mm);
    this.mm.textContent = mm;
  }
  resize() {
    if (this.g.finder !== this) return;
    const w = max(1, this.mount.clientWidth),
      h = max(1, this.mount.clientHeight);
    this.card.style.width = min(w, h * 1.5) + 'px';
    if (this.exposing || this.preview) return;
    this.size = contactSize(1, this.printer.venue.stage.quality, w, h, devicePixelRatio);
    this.printer.revise();
  }
  close() {
    this.observer?.disconnect();
    this.printer.stop();
    if (this.g.failed) return;
    this.g.drive.venue.lens.reset();
    this.g.drive.apply();
  }
  set(status) {
    if (status === this.status && status !== 'aim') return;
    this.status = this.el.dataset.state = status;
    let text = prompts[status];
    if (status === 'aim') {
      const [x, y] = this.photo.direction;
      const which = abs(x) > abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'up' : 'down';
      text = 'Look ' + which;
    }
    if (status === 'blocked' && this.g.p.imperial) text = 'Obstructed · Move a few feet';
    if (this.readout.textContent !== text) this.readout.textContent = text;
    this.allow.setAttribute('aria-disabled', String(status !== 'ready'));
    this.el.classList.toggle('needs-light', status === 'light' || status === 'fog');
  }
  input(k, node) {
    if (k !== 'glass' || this.preview || this.exposing) return;
    this.photo.lens(focal(+node.value));
    this.refresh();
  }
  key(e) {
    if (e.code === 'Space' && !this.preview) {
      e.preventDefault();
      if (!e.repeat) this.action('shutter');
      return true;
    }
    if (this.preview || this.exposing) return false;
    const amount = e.shiftKey ? 0.025 : 0.094;
    const p = this.photo;
    const codes = { KeyA: [-amount, 0], KeyD: [amount, 0], KeyW: [0, amount], KeyS: [0, -amount] };
    const n = codes[e.code];
    if (n) {
      p.nudge(...n);
      e.preventDefault();
      return true;
    }
    const act = {
      KeyR: 'align',
      KeyH: 'hint',
      Minus: 'widen',
      Equal: 'closer',
      NumpadAdd: 'closer',
      NumpadSubtract: 'widen',
      KeyE: 'closer',
      KeyQ: 'widen',
    }[e.code];
    if (act) {
      e.preventDefault();
      if (!e.repeat || act === 'closer' || act === 'widen') this.action(act);
      return true;
    }
    return false;
  }
  zoom(inc) {
    this.photo.lens(this.photo.mm * 2 ** inc);
    this.refresh();
  }
  bind() {
    const card = this.card,
      pts = this.points;
    const gap = () => {
      const [a, b] = pts.values();
      return max(8, Math.hypot(a.x - b.x, a.y - b.y));
    };
    card.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || this.exposing || this.preview || pts.size >= 2) return;
      card.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      e.preventDefault();
    });
    card.addEventListener('pointermove', (e) => {
      const a = pts.get(e.pointerId);
      if (!a) return;
      const pair = pts.size > 1;
      const before = pair ? gap() : 0;
      const dx = e.clientX - a.x,
        dy = e.clientY - a.y;
      a.x = e.clientX;
      a.y = e.clientY;
      if (pair) this.zoom(Math.log2(gap() / before));
      else this.photo.nudge(-dx / card.clientWidth, dy / card.clientHeight);
    });
    for (const name of ['pointercancel', 'pointerup', 'lostpointercapture'])
      card.addEventListener(name, (e) => pts.delete(e.pointerId));
    card.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        if (this.exposing || this.preview) return;
        this.zoom(clamp(-e.deltaY * (e.deltaMode ? 0.043 : 0.0038), -0.63, 0.63));
      },
      { passive: false },
    );
  }
  inspect() {
    const { photo: p, printer: r } = this;
    const camera = r.venue.stage.camera;
    const state = framing(p, camera, this.sky);
    this.set(state === 'check' ? (sightLine(p, camera, r.plate).clear ? 'ready' : 'blocked') : state);
  }
  run(ms) {
    const { g, printer: r, photo: p } = this;
    if (this.preview) return;
    const dt = clamp((ms - (this.last ?? ms)) / 1000, 0, 0.046);
    this.last = ms;
    if (!this.exposing) {
      const pad = g.controls.controller;
      if (pad && g.device === 'pad') {
        const axis = (v) => (abs(v) > 0.17 ? Math.sign(v) * ((abs(v) - 0.17) / 0.83) ** 1.65 : 0);
        const x = axis(pad.axes[2]),
          y = axis(pad.axes[3]);
        if (x || y) p.nudge(0.83 * x * dt, -0.86 * y * dt);
      }
      if (p.dirty) {
        r.draft(this.size, ms);
        this.set(framing(p, r.venue.stage.camera, this.sky));
        return;
      }
      if (!r.job && ms >= r.due) {
        this.inspect();
        r.start(false);
      }
    }
    if (!r.job || !r.next()) return;
    if (this.exposing) this.showPrint(true);
  }
  showPrint(on) {
    this.exposing = false;
    this.preview = on;
    this.el.querySelector('.film-tools').hidden = on;
    this.el.querySelector('.proof-tools').hidden = !on;
    this.el.querySelector('.film-note').hidden = on;
    this.lamp.disabled = on;
    this.el.querySelector('.aim-tip').hidden = on;
    if (on) this.set('preview');
    else this.resize();
    if (this.g.nav.active) this.g.nav.focus(this.g.nav.prefer(on ? 'mount' : 'shutter'), false);
  }
  action(name) {
    const { g, printer: r, photo: p } = this;
    if (name === 'pause') return g.back();
    if (this.exposing) return;
    if (this.preview) {
      if (name === 'again') return this.showPrint(false);
      if (name === 'png')
        return r.screen.toBlob((blob) => {
          if (blob) download(blob, 'Kimi_' + p.site.id + '.png');
        });
      if (name !== 'mount') return;
      const a = g.album;
      const pic = pocket(r.screen);
      if (!a.commit(a.selected, pic))
        return g.toast('The print could not be saved. Download the PNG to keep it.');
      a.recent = true;
      a.chart = false;
      a.pin = nextStop(a.photos, a.selected);
      g.back();
      g.audio.cue(a.full ? 'purr' : 'confirm');
      if (!a.local) g.toast('Stored for this visit. Save a copy before you leave.');
      return;
    }
    if (name === 'shutter') {
      if (p.dirty || this.status === 'check') {
        r.draft(this.size, performance.now());
        this.inspect();
      }
      if (this.status !== 'ready') {
        g.audio.cue('tick');
        return g.toast(this.readout.textContent, 1150);
      }
      this.points.clear();
      this.exposing = true;
      this.set('exposing');
      g.audio.cue('shutter');
      r.start(true);
      return;
    }
    if (name === 'filter') {
      const all = Object.keys(conditions);
      this.sky =
        this.status === 'light'
          ? 'dusk'
          : this.status === 'fog'
            ? 'sunrise'
            : all[(all.indexOf(this.sky) + 1) % all.length];
      r.venue.stage.climate(this.sky);
      this.lamp.innerHTML = lamp(this.sky);
      r.revise();
    } else if (name === 'align') p.home();
    else if (name === 'hint') p.locate();
    else if (name === 'closer' || name === 'upshift') this.zoom(0.33);
    else if (name === 'widen' || name === 'downshift') this.zoom(-0.33);
    else return;
    this.refresh();
    g.audio.cue('tick');
  }
}
