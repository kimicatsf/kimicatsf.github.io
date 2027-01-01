import { clamp } from '../core/math.mjs';
import { Dial, shortDial } from './dials.mjs';
import { Locator, Radar } from './locator.mjs';
import { thumbs, touches } from './thumbs.mjs';
import { trailTag, trailCue } from './rally.mjs';
import { board, stopwatch } from './scoring.mjs';
import { banner, warning, starting, BrakingCue } from './prompts.mjs';

function frame(g) {
  const { game, driving } = g.dom;
  const w = game.clientWidth,
    h = game.clientHeight;
  const pad = getComputedStyle(driving);
  const left = parseFloat(pad.paddingLeft) || 0;
  const right = w - (parseFloat(pad.paddingRight) || 0);
  const top = parseFloat(pad.paddingTop) || 0;
  const bottom = h - (parseFloat(pad.paddingBottom) || 0);
  const tools = driving.querySelector('.track-tools');
  const hands = driving.querySelector('.feet').getBoundingClientRect();
  const narrow = w < 580,
    small = w < 929 || h < 550;
  const wide = !small && w >= h * 0.96;
  const scale = clamp(Math.min(w / 1380, h / 786), 0.6667, 3.3);
  const stacked = right - left - tools.clientWidth < 450 * scale;
  const size = Math.min(scale, (right - left - 10) / 395);
  const end = stacked ? right : right - tools.clientWidth - 11 * size;
  const padY = hands.top || bottom;
  tools.style.marginTop = stacked ? 100 * size + 'px' : '0px';
  return { w, h, left, right, top, bottom, narrow, small, wide, scale, size, stacked, end, padY };
}

export class Instruments {
  constructor(g) {
    this.g = g;
    const { driving, instruments } = g.dom;
    this.canvas = instruments;
    this.ctx = instruments.getContext('2d', { alpha: true });
    this.cue = new BrakingCue();
    this.radar = new Radar();
    driving.innerHTML = thumbs();
    this.marker = trailTag(g);
    this.lever = driving.querySelector('[data-drive="reverse"]');
    this.best = g.journal.best(g.session.race, g.session.usedCoach)?.time;
    this.controls();
  }
  wake() {
    this.idle = 0;
    if (!this.asleep) return;
    this.asleep = false;
    this.g.dom.driving.removeAttribute('data-sleep');
  }
  controls() {
    this.wake();
    const g = this.g;
    const { driving } = g.dom;
    this.touch = touches(g);
    driving.toggleAttribute('data-touch', this.touch);
    driving.toggleAttribute('data-clean', g.p.hud === 'off');
    driving.toggleAttribute('data-manual', !g.p.auto);
    this.size();
  }
  size() {
    const { g, canvas } = this;
    if (!g.session) return;
    const v = (this.view = frame(g));
    const { w, h, scale } = v;
    if (!w || !h) return;
    const dpi = Math.min(devicePixelRatio, 2.25, Math.sqrt(4e6 / (w * h)));
    const width = Math.round(w * dpi),
      height = Math.round(h * dpi);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    this.ctx.setTransform(width / w, 0, 0, height / h, 0, 0);
    if (!this.dial || Math.abs(this.density - dpi * scale) > 0.21) {
      this.density = dpi * scale;
      this.dial = new Dial(this.density);
      this.locator = new Locator(g.map, g.session.race, this.density);
    }
  }
  draw(dt) {
    const { g, ctx, touch, lever } = this;
    const { p, session: s } = g;
    const r = s.race;
    const c = r.player;
    const full = p.hud === 'full';
    const { w, h, left, right, top, bottom, narrow, small, wide, scale: u, size: q, end, padY } = this.view;
    const mid = (left + right) / 2;
    // Show toolbar on mouse movement or tab focus. In a steady run give
    // the corner back to the timer. Never hide touch controls.
    if (!touch && !this.asleep && !g.dom.driving.contains(document.activeElement)) {
      this.idle += dt;
      if (this.idle > 3.3) {
        this.asleep = true;
        g.dom.driving.setAttribute('data-sleep', '');
      }
    }
    if (touch && this.reverse !== c.engine.gear < 0) {
      this.reverse = c.engine.gear < 0;
      lever.classList.toggle('in-reverse', this.reverse);
      lever.textContent = this.reverse ? 'D' : 'R';
      lever.title = this.reverse ? 'Select forward when stopped' : 'Select reverse when stopped';
    }
    const handing = s.remaining > 0 || r.ticks - s.rejoined < 96;
    const following = this.marker && trailCue(g, this.marker);
    if (p.hud === 'off' && this.blank && !handing) return;
    ctx.clearRect(0, 0, w, h);
    this.blank = p.hud === 'off';
    if (this.blank) {
      if (handing) {
        this.blank = false;
        banner(ctx, g, mid, top + Math.max(38, h * 0.1), u, small);
      }
      return;
    }
    if (!following) board(ctx, g, left, top, q, full && wide);
    stopwatch(ctx, g, this.asleep ? right : end, top, q, full);
    const dash = full && !touch && !small && p.seat !== 'driver';
    if (dash) this.dial.paint(ctx, c, right - 109 * u, bottom - 109 * u, u, p.imperial);
    else if (touch) {
      const k = clamp(u, 0.66, 1.51);
      const center = !narrow && w >= 550;
      const portrait = w < h * 0.82;
      if (p.seat !== 'driver' || (!portrait && small))
        shortDial(ctx, c, mid, center ? bottom - 36 * k : padY - 42 * k, k, p.imperial);
    } else if (p.seat !== 'driver' || (small && !narrow))
      shortDial(ctx, c, right - 87 * u, bottom - 35 * u, u, p.imperial);
    if (full) {
      const goal = following ? g.album.pin : -1;
      if (!touch)
        this.locator.render(ctx, s, left, bottom - (wide ? 157 : 123) * u, u, p.imperial, wide, goal);
      else if (h > 570)
        this.locator.render(ctx, s, left, top + (wide ? 168 : 99) * q, q * 0.91, p.imperial, false, goal);
    }
    const roll = starting(r) || handing;
    if (!roll && full && r.pack.length > 1) {
      if (touch) {
        const offset = h > 570 ? top + (wide ? 311 : 240) * q : Math.max(top + 146 * u, padY - 196 * u);
        this.radar.paint(ctx, r, left + 58 * u, offset, u);
      } else {
        this.radar.paint(
          ctx,
          r,
          narrow ? left + 61 * u : left + 284 * u,
          bottom - (narrow ? 177 : 59) * u,
          u,
        );
      }
    }
    if (roll || r.finished) {
      const y = r.finished
        ? Math.max(top + 72 * u, h * (narrow ? 0.29 : 0.176))
        : touch || narrow
          ? Math.max(top + (narrow ? 173 : 48) * u, h * (narrow ? 0.245 : 0.155))
          : bottom - 27 * u;
      banner(ctx, g, mid, y, u, small);
    } else {
      warning(ctx, g, mid, narrow ? Math.max(h * 0.278, top + 161 * u) : top + (small ? 82 : 28) * u, u);
    }
    this.cue.tick(g, dt);
    this.cue.draw(
      ctx,
      mid,
      touch || narrow
        ? Math.max(h * (narrow ? 0.24 : 0.178), top + (narrow ? 167 : 70) * u)
        : bottom - 22 * u,
      Math.max(0.77, u),
    );
  }
}
