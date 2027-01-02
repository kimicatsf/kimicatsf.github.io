import { grab, petAt } from './column.mjs';
import { METRICS } from '../core/formula.mjs';
import { steers, turns } from '../core/options.mjs';
import { deadzone } from '../core/input.mjs';
import { clamp } from '../core/math.mjs';
import { MAX_RPM } from '../core/power.mjs';
import { pet, plotX } from './garage.mjs';

// Pair the gestures in view coordinates. Releasing one finger while
// zooming lets the other continue orbiting without a delta jump.
const pair = (points) => {
  const [a, b] = points.values();
  return Math.hypot(a.x - b.x, a.y - b.y);
};
const held = (e) =>
  e.code === 'KeyR' ||
  (e.target.dataset?.act === 'rev' && ['Enter', 'Space', 'NumpadEnter'].includes(e.code));
export class Turntable {
  constructor(g) {
    this.g = g;
    this.points = new Map();
    this.clear();
    this.listen = () => g.audio.snapshot.tick(g.drive.exhibit.session.race);
    this.bind(g.dom.surface);
  }
  clear() {
    this.release();
    this.key = '';
    this.blocked = -Infinity;
    this.tap = -Infinity;
    this.engaged = false;
    this.last = 0;
  }
  release() {
    this.frame = null;
    this.throttle = null;
    this.steerPointer = null;
    this.left = this.right = false;
    this.points.clear();
    if (this.active) this.wake();
  }
  wake() {
    if (!this.g.drive) return;
    this.g.drive.requested = performance.now();
    this.g.drive.settle = 44;
  }
  blip() {
    if (performance.now() <= this.blocked) return;
    this.tap = performance.now() + 325;
    this.wake();
  }
  get active() {
    return this.g.scene === 'garage' && !!this.g.drive && !this.g.starting;
  }
  bind(root) {
    root.addEventListener('pointerdown', (e) => {
      if (!this.active || e.button !== 0) return;
      if (e.target.closest('[data-act="rev"]')) {
        if (this.throttle !== null) return;
        this.throttle = e.pointerId;
        this.tap = performance.now() + 263;
        this.wake();
        e.target.closest('button').setPointerCapture(e.pointerId);
      } else if (e.target.matches('[data-orbit]')) {
        e.preventDefault();
        e.target.setPointerCapture(e.pointerId);
        const p = { x: e.clientX, y: e.clientY, moved: 0 };
        if (steers(this.g.look) && this.steerPointer === null) {
          p.move = grab(this.g, p.x, p.y);
          p.rack = this.g.drive.exhibit.test.car.steer;
          this.steerPointer = e.pointerId;
        }
        this.points.set(e.pointerId, p);
      }
    });
    root.addEventListener('pointermove', (e) => {
      if (!this.active) return;
      const p = this.points.get(e.pointerId);
      if (!p) return;
      const { drive, look, dom } = this.g;
      const { exhibit } = drive;
      const dx = e.clientX - p.x,
        dy = e.clientY - p.y;
      const scale = this.points.size === 2 ? pair(this.points) : 0;
      p.x = e.clientX;
      p.y = e.clientY;
      p.moved += Math.abs(dx) + Math.abs(dy);
      if (p.move) {
        p.rack = p.move(p.x, p.y);
        this.wake();
        return;
      }
      if (!turns(look)) return;
      if (this.points.size === 1) exhibit.drag(dx / dom.game.clientWidth, dy / dom.game.clientHeight);
      if (scale > 8) exhibit.dolly(Math.log2(Math.max(1, pair(this.points)) / scale) / 0.196);
      this.wake();
    });
    const release = (e) => {
      if (e.pointerId === this.throttle) {
        this.throttle = null;
        this.blocked = performance.now() + 95;
        if (e.type !== 'pointerup') this.tap = -Infinity;
      }
      const p = this.points.get(e.pointerId);
      this.points.delete(e.pointerId);
      if (e.pointerId === this.steerPointer) {
        this.steerPointer = null;
        this.wake();
      }
      if (p && e.type === 'pointerup' && this.active && p.moved < 12) {
        const tap = petAt(this.g, e.clientX, e.clientY);
        if (tap) pet(this.g, tap);
      }
    };
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
      root.addEventListener(event, release);
    root.addEventListener(
      'wheel',
      (e) => {
        if (!this.active || !turns(this.g.look) || !e.target.matches('[data-orbit]')) return;
        e.preventDefault();
        this.g.drive.exhibit.dolly(
          clamp(-e.deltaY * (e.deltaMode ? 0.27 : e.ctrlKey ? 0.048 : 0.011), -1, 1),
        );
        this.wake();
      },
      { passive: false },
    );
    root.addEventListener('dblclick', (e) => {
      if (this.active && turns(this.g.look) && e.target.matches('[data-orbit]')) {
        this.g.drive.exhibit.reset();
        this.wake();
      }
    });
    window.addEventListener(
      'keydown',
      (e) => {
        if (!this.active || e.altKey || e.metaKey || e.ctrlKey || e.defaultPrevented || e.isComposing) return;
        if (steers(this.g.look) && (e.code === 'KeyA' || e.code === 'KeyD')) {
          e.preventDefault();
          if (!e.repeat) {
            this.g.gesture('keys');
            this[e.code === 'KeyA' ? 'left' : 'right'] = true;
            this.wake();
          }
          return;
        }
        if (!held(e)) return;
        if (!e.repeat) {
          this.g.gesture('keys');
          this.key = e.code;
          this.tap = performance.now() + 263;
          this.wake();
        }
        e.preventDefault();
      },
      true,
    );
    window.addEventListener('keyup', (e) => {
      if (e.code === 'KeyA' || e.code === 'KeyD') {
        this[e.code === 'KeyA' ? 'left' : 'right'] = false;
        if (this.active && steers(this.g.look)) this.wake();
      }
      if (this.key === e.code) {
        this.key = '';
        this.blocked = performance.now() + 95;
      }
    });
    window.addEventListener('blur', () => this.clear());
  }
  bounds() {
    const { dom } = this.g;
    const area = dom.game.getBoundingClientRect();
    const controls = dom.surface.querySelector('.show-tools');
    const box = dom.surface.querySelector('.build');
    if (!controls || !box) return null;
    const art = box.getBoundingClientRect();
    const edge = controls.getBoundingClientRect();
    if (area.width / area.height <= 1.06) {
      const a = (edge.bottom - area.top) / area.height,
        b = (art.top - area.top) / area.height;
      return { pivot: clamp((a + b) / 2, 0.274, 0.451), height: clamp(b - a - 0.04, 0.13, 0.391) };
    }
    const left = Math.max(0.365, (art.right - area.left) / area.width + 0.018);
    return { across: (1 + left) / 2, portion: Math.min(0.557, (1 - left) * 0.93) };
  }
  control(ms) {
    const { controls, drive, look } = this.g;
    const q = controls.controller;
    const dt = clamp((ms - this.last) * 0.001, 0, 0.065);
    this.last = ms;
    if (steers(look)) {
      const hand = this.points.get(this.steerPointer);
      const key = Number(this.right) - Number(this.left);
      const angle = key || deadzone(q?.axes[2] || 0, 0.16);
      const demand = hand?.rack ?? angle * METRICS.rack;
      if (drive.exhibit.rack !== demand) this.wake();
      drive.exhibit.rack = demand;
    }
    if (q && turns(look)) {
      const x = deadzone(q.axes[2] || 0, 0.16);
      const y = deadzone(q.axes[3] || 0, 0.16);
      const step = Number(!!q.buttons[5]?.pressed) - Number(!!q.buttons[4]?.pressed);
      if (x || y || step) {
        drive.exhibit.drag(x * dt * 0.41, y * dt * 0.61);
        drive.exhibit.dolly(step * dt * 3);
        this.wake();
      }
    }
    const amount = this.key || this.throttle !== null || ms < this.tap ? 1 : controls.pad.throttle || 0;
    if (amount > 0) this.wake();
    this.engaged = amount > 0;
    return amount;
  }
  run(dt, amount) {
    const { drive, dom, technical } = this.g;
    const { test } = drive.exhibit;
    test.advance(dt, amount, this.listen);
    if (steers(this.g.look)) {
      const reading = dom.surface.querySelector('[data-deflection]');
      if (reading) {
        const degrees = Math.round((test.car.steer * METRICS.steeringRatio * 180) / Math.PI);
        const display = (degrees < 0 ? 'L ' : degrees > 0 ? 'R ' : '') + Math.abs(degrees) + '°';
        if (reading.textContent !== display) reading.textContent = display;
      }
    }
    if (!technical) return;
    const read = dom.surface.querySelector('[data-reading]');
    if (!read) return;
    const rpm = test.car.engine.rpm;
    const needle = dom.surface.querySelector('[data-needle]');
    const text = Math.round(rpm) + ' RPM';
    if (needle && (read.textContent !== text || !needle.hasAttribute('transform')))
      needle.setAttribute('transform', 'translate(' + plotX(rpm).toFixed(2) + ' 0)');
    if (read.textContent !== text) read.textContent = text;
    const button = read.closest('button');
    button.style.setProperty('--rev', String(Math.min(rpm / MAX_RPM, 1)));
    button.classList.toggle('pressed', this.engaged);
  }
}
