import { Photograph, ratios, shapes, stops, times } from '../view/photograph.mjs';
import { kiteControls } from '../view/bluff.mjs';
import { Portrait, portraits, headLimit, lockLimit } from '../view/portrait.mjs';
import { FINISHES } from '../core/club.mjs';
import { Printer, contactSize } from '../view/printer.mjs';
import { advance, SEATS, CAMERA_NAMES } from '../core/options.mjs';
import { onCar } from '../view/broadcast.mjs';
import { RATE } from '../core/step.mjs';
import { FIELD } from '../core/field.mjs';
import { clamp } from '../core/math.mjs';
import { bands, button, icon, rate, timer, unit } from './kit.mjs';
import { sizeButton } from './home.mjs';
import { download } from './files.mjs';

const { max, min, abs, round } = Math;

const spec = {
  ...kiteControls,
  lift: ['Height', -0.111, 4.06, 0.001],
  tilt: ['Elevation', -4.9, 80, 0.1],
  column: ['Steering', -lockLimit, lockLimit, 0.5],
  lean: ['Head tilt', -headLimit, headLimit, 0.5],
  nod: ['Nod', -headLimit, headLimit, 0.5],
  zoom: ['Zoom', -1.25, 2.25, 0.025],
  aperture: ['Aperture', 0, stops.length - 1, 1],
  shutter: ['Shutter', 0, times.length - 1, 1],
  ev: ['Exposure', -2, 2, 0.1],
  yaw: ['Angle', -180, 180, 1],
  reach: ['Distance', 3.8, 22, 0.1],
  height: ['Height', 0.18, 11, 0.02],
  roll: ['Roll', -27, 27, 0.5],
  dx: ['Across', -0.5, 0.5, 0.01],
  dy: ['Vertical', -0.5, 0.5, 0.01],
};
const tabs = {
  Lens: ['zoom', 'aperture', 'shutter', 'ev'],
  Orbit: ['yaw', 'height', 'reach', 'roll'],
  Frame: ['dx', 'dy', 'zoom', 'roll'],
};
const studioTabs = { Lens: ['zoom', 'aperture', 'ev', 'roll'], Pose: [], Frame: tabs.Frame };
const degrees = (v) => Number(v.toFixed(1)) + '°';
function meters(x, p) {
  if (x > 1000) return '∞';
  const d = p.imperial ? x * 3.28084 : x;
  return Number(d.toFixed(d < 10 ? 2 : 1)) + (p.imperial ? ' ft' : ' m');
}
function format(p, k) {
  switch (k) {
    case 'zoom':
      return p.mm ? round(p.mm) + ' mm' : (2 ** p.zoom).toFixed(1) + '×';
    case 'aperture':
      return p.fNumber ? 'ƒ/' + p.fNumber : 'Deep';
    case 'shutter':
      return p.exposure ? '1/' + p.exposure + ' s' : 'Freeze';
    case 'ev':
      return (p.ev > 0 ? '+' : '') + p.ev.toFixed(1) + ' EV';
    case 'column':
      return (p.column < -0.1 ? 'L ' : p.column > 0.1 ? 'R ' : '') + degrees(abs(p.column));
    case 'lean':
    case 'nod':
    case 'tilt':
    case 'bearing':
    case 'climb':
    case 'yaw':
    case 'roll':
      return degrees(p[k]);
    case 'lift':
      return meters(p.heightAboveRoad, p);
    case 'height':
      return meters(p.lift ?? p.height, p);
    case 'boom':
    case 'reach':
      return meters(p.span ?? p.reach, p);
    default:
      return round(100 * p[k]) + '%';
  }
}
function slider(k) {
  const [label, lo, hi, step] = spec[k];
  return `<label class="lab-level fader"><span>${label}</span><output></output>
   <input type="range" aria-label="${label}" min="${lo}" max="${hi}" step="${step}" data-input="${k}"/></label>`;
}
function modeLabel(p, k) {
  if (p.garage) return portraits[k];
  if (k === 'kite') return 'Kite';
  if (k === 'orbit') return 'Orbit';
  if (p.modes.length > 3) return k === 'cinema' ? 'TV' : 'Car';
  return k === 'view'
    ? (onCar[p.primary]?.name ?? CAMERA_NAMES[SEATS.indexOf(p.primary)] ?? 'Cinema')
    : 'Cinema';
}
const choices = (p) =>
  p.modes
    .map(
      (k) =>
        `<button data-act="lens-${k}" data-mode="${k}" title="Use ${k === 'view' ? 'the selected camera' : k}">${modeLabel(p, k)}</button>`,
    )
    .join('');
const sizes = () =>
  ratios
    .map(
      ([w, h], i) => `<button data-act="ratio-${i}" data-shape="${i}" aria-label="Aspect ratio ${w} by ${h}">
<i style="width:${round((20 * w) / max(w, h))}px;height:${round((20 * h) / max(w, h))}px"></i>${shapes[i]}</button>`,
    )
    .join('');

export function photo(g) {
  const { p, car, stamp } = g.lab;
  const heading = p.garage ? 'Garage photos' : 'Race photos';
  return `<section class="screen lab" aria-label="${heading}">
  <header class="lab-top">
  ${button('back', 'back', 'Close photo mode (Esc)')}
  <h2>${bands}${heading}</h2><span class="lab-tick">${stamp}</span>
  <div class="lab-top-tools">
  ${button('grid', 'thirds', 'Rule of thirds (G)')}
  ${button('pan', 'pan', 'Drag to reframe (V)')}
  ${button('restore', 'restart', 'Reset all adjustments (R)')}
  ${sizeButton()}
  </div>
  </header>
  <div class="lab-bench">
    <div class="lab-info">
       <strong><i style="color:#${car.colors[0]}">${car.no}</i> ${car.name}</strong>
       <span class="lab-location"></span>
       <span class="lab-speed">${p.garage ? 'Formula 77' : rate(p.car.speed, p.imperial) + ' ' + unit(p.imperial)}</span>
    </div>
    <div class="lab-easel">
      <div class="lab-paper">
        <canvas aria-label="Photograph of ${car.name} on Coast Circuit"></canvas>
        <div class="lab-crop"></div>
        <i class="lab-point" hidden></i>
      </div>
    </div>
    <div class="lab-help">
    <p class="lab-instructions"></p>
    <button class="lab-af" data-act="focus" title="Focus on the car again (T)">
      ${icon('scope')}<span>Auto focus</span>
    </button>
    </div>
  </div>
  <aside class="lab-tray" aria-label="Adjust photograph">
    <div class="lab-controls" data-scroll>
    <div class="lab-angles" role="group" aria-label="Camera">${choices(p)}</div>
    <div class="lab-shapes" role="group" aria-label="Image shape">${sizes()}</div>
    <div class="lab-tabs" role="group" aria-label="Adjustments">
    ${Object.keys(p.garage ? studioTabs : tabs)
      .map((k) => `<button data-act="set-${k}" data-tab="${k}">${k === 'Orbit' ? 'Position' : k}</button>`)
      .join('')}
    </div>
    <div class="lab-ranges"></div>
    </div>
    <button class="lab-save" data-act="print" data-default>
       ${icon('camera')}<b>Save photo</b><span></span><i></i>
    </button>
  </aside>
 </section>`;
}

export class Lab {
  constructor(g) {
    const { review: m, drive } = g;
    const session = m?.source ?? g.session;
    this.g = g;
    if (m) {
      m.play(false);
      m.advance(performance.now());
    }
    g.audio.pause();
    if (g.scene === 'garage') {
      this.p = new Portrait(drive.exhibit, g.p);
      this.car = FIELD[0];
      this.stamp = FINISHES[g.paint].name;
    } else {
      const at = m?.cursor ?? session.tape.count - (session.poses.valid ? 1 - drive.clock.phase : 0);
      const mode = m?.seat ?? g.p.seat;
      this.p = new Photograph(session, {
        tick: at,
        focus: m?.focus ?? 0,
        seat: mode,
        fromReplay: !!m,
        imperial: g.p.imperial,
        reduced: g.p.reduced,
      });
      this.car = FIELD[session.race.players[this.p.focus]];
      this.stamp = timer(max(0, this.p.moment.at - session.tape.first) / RATE);
    }
    this.printer = drive.printer ??= new Printer(drive.venue);
    this.slots = new Map();
    this.tab = 'Lens';
    this.serial = 0;
  }
  hook() {
    const el = (this.el = this.g.dom.surface.querySelector('.lab'));
    const q = (k) => el.querySelector('.lab-' + k);
    this.ui = {
      easel: q('easel'),
      paper: q('paper'),
      point: q('point'),
      ranges: q('ranges'),
      note: q('instructions'),
      where: q('location'),
      af: q('af'),
      save: q('save'),
      controls: q('controls'),
    };
    const { printer, p, ui } = this;
    printer.open(p, el.querySelector('canvas'));
    this.bind(ui.paper);
    this.refresh();
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(ui.easel);
    this.resize();
  }
  close() {
    this.serial++;
    this.observer?.disconnect();
    this.printer.stop();
    const { drive, review } = this.g;
    if (this.g.failed) return;
    if (review) review.cut();
    drive.venue.lens.reset();
    drive.apply();
  }
  resize() {
    if (this.g.lab !== this || this.busy) return;
    const { easel, paper } = this.ui;
    const { p, printer } = this;
    const w = max(1, easel.clientWidth),
      h = max(1, easel.clientHeight);
    const width = min(w, h * p.aspect);
    paper.style.width = width + 'px';
    paper.style.height = width / p.aspect + 'px';
    this.size = contactSize(p.shape, printer.venue.stage.quality, w, h, devicePixelRatio);
    printer.revise();
  }
  refresh() {
    const { p, ui, el, tab } = this;
    for (const selector of ['mode', 'tab', 'shape']) {
      const pressed = selector === 'tab' ? tab : String(p[selector]);
      for (const b of el.querySelectorAll('[data-' + selector + ']'))
        b.setAttribute('aria-pressed', b.dataset[selector] === pressed);
    }
    el.querySelector('[data-act="grid"]').setAttribute('aria-pressed', p.grid);
    el.classList.toggle('ruled', p.grid);
    const move = p.pan || !p.orbit;
    el.classList.toggle('moving', move);
    const swap = el.querySelector('[data-act="pan"]');
    swap.hidden = p.garage && !p.orbit;
    const change = move ? 'orbit' : 'pan';
    if (swap.dataset.change !== change) {
      swap.dataset.change = change;
      swap.title = move ? 'Drag to orbit (V)' : 'Drag to reframe (V)';
      swap.setAttribute('aria-label', swap.title);
      swap.innerHTML = icon(change);
    }
    ui.note.textContent = 'Drag to ' + (move ? 'reframe' : 'orbit') + ' · Tap to focus';
    ui.where.textContent = p.shotName ?? 'Coast Circuit';
    const aloft = p.mode === 'kite';
    ui.af.title = aloft ? 'Focus on Kimi’s kite (T)' : 'Focus on the car again (T)';
    ui.paper
      .querySelector('canvas')
      .setAttribute(
        'aria-label',
        aloft ? 'Kimi’s kite over the Presidio' : 'Photograph of ' + this.car.name + ' on Coast Circuit',
      );
    const fields = p.garage
      ? tab === 'Pose'
        ? p.layout
        : studioTabs[tab]
      : aloft && tab === 'Orbit'
        ? [...Object.keys(kiteControls), 'roll']
        : tabs[tab];
    const key = fields.join(',');
    if (ui.ranges.dataset.tab !== key) {
      ui.ranges.innerHTML = fields.map(slider).join('');
      ui.ranges.dataset.tab = key;
      this.sliders = Array.from(ui.ranges.querySelectorAll('input'));
    }
    this.readouts();
  }
  readouts() {
    const { p, ui } = this;
    ui.af.querySelector('span').textContent =
      (p.lock == null ? 'AF' : 'Locked') + (p.plane ? '  ' + meters(p.plane, p) : '');
    ui.af.setAttribute('aria-pressed', p.lock != null);
    if (p.lock == null) ui.point.hidden = true;
    if (!this.busy) ui.save.querySelector('span').textContent = this.printer.output.join(' × ');
    for (const input of this.sliders) {
      const k = input.dataset.input;
      const v = p[k];
      if (abs(+input.value - v) > 1e-5) input.value = String(v);
      const label = input.parentNode;
      const val = format(p, k);
      label.querySelector('output').textContent = val;
      label.style.setProperty('--at', (100 * (v - input.min)) / (input.max - input.min) + '%');
      input.setAttribute('aria-valuetext', val);
    }
  }

  changed(clear = true) {
    if (clear) this.p.lock = null;
    this.printer.revise();
    this.readouts();
  }
  input(k, node) {
    if (this.busy || !this.sliders.includes(node)) return;
    if (!Object.hasOwn(spec, k) || k !== node.dataset.input) return;
    if (this.p.garage) this.p.adjust(k, +node.value);
    else this.p[k] = +node.value;
    this.changed(!['ev', 'shutter', 'aperture', 'zoom'].includes(k));
    if (k === 'zoom' || k === 'roll') this.ui.point.hidden = true;
  }
  mode(k) {
    if (!this.p.modes.includes(k)) return;
    if (this.tab === 'Orbit' && k !== 'orbit' && k !== 'kite') this.tab = 'Lens';
    this.p.pan = false;
    if (this.p.mode !== k) this.p.change(k);
    this.printer.revise();
  }
  action(name) {
    if (this.busy) return;
    const { p, g } = this;
    if (name === 'print') return this.save();
    if (name === 'camera') this.mode(advance(p.modes, p.mode));
    else if (name.startsWith('lens-')) this.mode(name.slice(5));
    else if (name.startsWith('set-')) {
      this.tab = name.slice(4);
      if (this.tab === 'Orbit') this.mode(p.mode === 'kite' ? 'kite' : 'orbit');
      if (this.tab === 'Frame') p.pan = true;
    } else if (name.startsWith('ratio-')) {
      p.shape = Number(name.slice(6));
      this.ui.point.hidden = true;
      this.resize();
    } else if (name === 'grid') p.grid = !p.grid;
    else if (name === 'pan' || name === 'view') {
      if (p.garage && !p.orbit) return;
      if (!p.orbit) this.mode('orbit');
      else p.pan = !p.pan;
    } else if (name === 'restore') {
      this.tab = 'Lens';
      p.reset();
      this.resize();
    } else if (name === 'focus') {
      p.lock = null;
      this.printer.revise();
    } else if (name === 'pause') return g.back();
    else return;
    this.refresh();
    g.audio.cue('tick');
  }
  anchor(x, y) {
    const { p, ui, g, printer } = this;
    printer.tap(x, y);
    const point = ui.point;
    point.style.left = x * 100 + '%';
    point.style.top = y * 100 + '%';
    point.hidden = false;
    p.plane = p.lock;
    g.audio.cue('lock');
    this.readouts();
  }
  zoom(steps) {
    const p = this.p;
    p.zoom = clamp(p.zoom + steps, spec.zoom[1], spec.zoom[2]);
    this.ui.point.hidden = true;
    this.changed(false);
  }
  bind(card) {
    const points = this.slots;
    const { p } = this;
    const gap = () => {
      const [a, b] = points.values();
      return max(6, Math.hypot(a.x - b.x, a.y - b.y));
    };
    card.addEventListener('pointerdown', (e) => {
      if (this.busy || e.button !== 0 || points.size >= 2) return;
      card.setPointerCapture(e.pointerId);
      points.set(e.pointerId, { x: e.clientX, y: e.clientY, length: 0 });
      if (points.size > 1) for (const a of points.values()) a.length = 99;
    });
    card.addEventListener('pointermove', (e) => {
      const pt = points.get(e.pointerId);
      if (!pt || this.busy) return;
      const before = points.size > 1 ? gap() : 0;
      const x = e.clientX - pt.x,
        y = e.clientY - pt.y;
      pt.length += Math.hypot(x, y);
      pt.x = e.clientX;
      pt.y = e.clientY;
      if (before) {
        this.zoom(Math.log2(gap() / before));
        return;
      }
      if (pt.length < 3) return;
      p.drag(x / card.clientWidth, y / card.clientHeight, p.pan || !p.orbit || e.shiftKey);
      this.changed();
    });
    card.addEventListener('pointerup', (e) => {
      const pt = points.get(e.pointerId);
      points.delete(e.pointerId);
      if (!pt || this.busy || pt.length >= 3) return;
      const b = card.getBoundingClientRect();
      this.anchor(clamp((pt.x - b.left) / b.width, 0, 1), clamp((pt.y - b.top) / b.height, 0, 1));
    });
    card.addEventListener('lostpointercapture', (e) => points.delete(e.pointerId));
    card.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        if (!this.busy) this.zoom(clamp(-e.deltaY * (e.deltaMode === 0 ? 0.0021 : 0.039), -0.33, 0.33));
      },
      { passive: false },
    );
  }
  run(ms) {
    const { p, printer, ui, g } = this;
    const pad = g.controls.controller;
    if (!this.busy && pad) {
      const axis = (x) => (abs(x) > 0.18 ? (Math.sign(x) * (abs(x) - 0.18)) / 0.82 : 0);
      const x = axis(pad.axes[2]),
        y = axis(pad.axes[3]);
      const dt = min(0.045, max(0, (ms - (this.last ?? ms)) * 0.001));
      if (x || y) {
        p.drag(x * dt * 0.45, -y * dt * 0.41, p.pan || !p.orbit);
        this.changed();
      }
    }
    this.last = ms;
    if (this.busy && !printer.job) return;
    if (!this.busy) {
      if (p.dirty) {
        printer.draft(this.size, ms);
        this.readouts();
        return;
      }
      if (!printer.job && ms >= printer.due) printer.start(false);
    }
    if (!printer.job) return;
    const { n, final } = printer.job;
    const done = printer.next();
    if (final) {
      const completion = round((100 * printer.plate.count) / n);
      ui.save.style.setProperty('--filled', completion + '%');
      ui.save.querySelector('span').textContent = completion + '%';
    }
    if (!done) return;
    this.readouts();
    if (final) this.encode();
  }
  save() {
    if (this.busy) return;
    this.busy = true;
    this.g.audio.cue('shutter');
    this.slots.clear();
    const { controls, save } = this.ui;
    controls.inert = true;
    save.setAttribute('aria-busy', 'true');
    save.querySelector('b').textContent = 'Exposing…';
    save.style.setProperty('--filled', '0%');
    this.printer.start(true);
  }
  encode() {
    const token = ++this.serial;
    const { ui, printer, g } = this;
    const end = (blob) => {
      if (token !== this.serial || g.lab !== this) return;
      this.busy = false;
      ui.controls.inert = false;
      ui.save.setAttribute('aria-busy', 'false');
      ui.save.querySelector('b').textContent = 'Save photo';
      this.resize();
      this.readouts();
      if (blob && blob.size > 0) {
        const stamp = this.stamp.replace(/\D/g, '');
        const file = this.p.garage
          ? 'Formula_77_' + this.stamp.replace(/[^a-zA-Z0-9]/g, '') + '_' + this.p.shotName
          : this.p.mode === 'kite'
            ? 'Kimi_Fetch_' + stamp
            : 'Kimi_Coast_' + this.car.no + '_' + stamp;
        download(blob, file + '.png');
        g.audio.cue('confirm');
        g.toast('Photo ready · ' + printer.output.join(' × ') + ' PNG', 1850);
      } else g.toast('Couldn’t save this frame. Try a smaller image.');
    };
    try {
      printer.screen.toBlob(end, 'image/png');
    } catch {
      end(null);
    }
  }
}
