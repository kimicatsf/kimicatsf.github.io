import { reelKey, wakeReel } from './reel.mjs';
// Use native focus, Enter, Tab and range inputs. Directional movement
// looks at rendered positions, so a column can fold below another one
// without changing the order in which a gamepad visits it.
const keys = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
  Escape: 'cancel',
  Backspace: 'cancel',
  KeyM: 'mute',
  KeyF: 'full',
  Enter: 'accept',
  NumpadEnter: 'accept',
  Space: 'accept',
  KeyP: 'pause',
  KeyC: 'camera',
  KeyV: 'view',
  Slash: 'controls',
};
const choices = 'button:not(:disabled),a[href],input:not(:disabled),[data-nav-item]';
const directions = ['up', 'down', 'left', 'right'];
const rect = (node) => node.getBoundingClientRect();
const visible = (node) =>
  node &&
  node.getClientRects().length &&
  node.getAttribute('aria-hidden') !== 'true' &&
  !node.closest('[inert]');
const nameOf = (node) => node?.dataset?.key || node?.dataset?.act || node?.dataset?.input;
const axis = (d) => d === 'up' || d === 'down';
export function nearest(source, direction, targets) {
  const y = axis(direction),
    f = direction === 'up' || direction === 'left' ? -1 : 1;
  const X = y ? 'left' : 'top',
    W = y ? 'width' : 'height',
    Y = y ? 'top' : 'left',
    H = y ? 'height' : 'width';
  let score = Infinity,
    best = null;
  for (const [node, r] of targets) {
    const along = f * (r[Y] - source[Y] + (r[H] - source[H]) / 2);
    const cross = Math.abs(r[X] - source[X] + (r[W] - source[W]) / 2);
    if (along < Math.max(1, Math.min(r[H], source[H]) * 0.4)) continue;
    const miss = Math.max(0, cross - (source[W] + r[W]) / 2);
    const near = Math.max(0, along - (source[H] + r[H]) / 2);
    const points = near + along * 0.25 + cross * 0.39 + miss * 2.91;
    // A two-column row can split on a fractional CSS pixel.
    // Keep DOM order for ties instead of favouring the renderer
    // that rounds one column inwards.
    if (points < score - 0.25) {
      score = points;
      best = node;
    }
  }
  return best;
}

export class Navigation {
  constructor(g, root) {
    this.g = g;
    this.root = root;
    this.active = false;
    this.direction = null;
    this.held = 0;
    this.next = 0;
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      if (!b || b.disabled || e.defaultPrevented) return;
      this.g.act(b.dataset.act, b);
    });
    root.addEventListener('input', (e) => {
      const node = e.target;
      if (node.dataset.input) this.g.input(node.dataset.input, node);
    });
    window.addEventListener(
      'pointerdown',
      (e) => {
        this.highlight(false);
        if (this.g.scene === 'race') this.g.hud?.wake();
        // An outbound pointer press can create a worklet just as the document
        // unloads. Let links work without starting or resuming the sound engine.
        if (!e.target.closest?.('a[href]')) this.g.gesture(e.pointerType === 'touch' ? 'touch' : null);
      },
      true,
    );
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) {
        this.highlight(false);
        if (this.g.scene === 'race') this.g.hud?.wake();
      }
    });
    window.addEventListener('keydown', (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented || e.isComposing) return;
      const link = keys[e.code] === 'accept' && e.target.closest?.('a[href]');
      if (!e.repeat && e.code !== 'Tab' && !link) this.g.gesture('keys');
      if (this.g.scene === 'race') {
        if (e.code === 'Tab') this.g.hud?.wake();
        return;
      }
      if (this.g.scene === 'replay' && reelKey(this.g, e)) return;
      if (this.g.scene === 'clips' && e.target.tagName === 'VIDEO' && e.code !== 'Escape') return;
      if (this.g.scene === 'finder' && this.g.finder.key(e)) return;
      if (this.g.scene === 'pounce' && this.g.pit.key(e)) return;
      if (this.g.scene === 'garage' && e.code === 'KeyO') {
        e.preventDefault();
        if (!e.repeat) this.g.act('photo');
        return;
      }
      if (this.g.scene === 'photo' || this.g.scene === 'paused') {
        const name =
          this.g.scene === 'photo'
            ? { KeyG: 'grid', KeyR: 'restore', KeyT: 'focus', KeyO: 'back' }[e.code]
            : { KeyO: 'photo', KeyT: 'retry-bend' }[e.code];
        if (name) {
          e.preventDefault();
          if (!e.repeat) this.g.act(name);
          return;
        }
      }
      if (this.g.scene === 'inputs' && !['KeyF', 'Enter', 'NumpadEnter', 'Tab', 'Slash'].includes(e.code))
        return;
      if (this.g.starting) {
        if (
          ['KeyW', 'ArrowUp', 'KeyA', 'ArrowLeft', 'KeyS', 'ArrowDown', 'KeyD', 'ArrowRight'].includes(e.code)
        ) {
          this.g.controls.keys.add(e.code);
          e.preventDefault();
          return;
        }
        if (e.code !== 'Escape' && e.code !== 'Backspace') {
          if (e.code !== 'Tab') e.preventDefault();
          return;
        }
      }
      if (e.code === 'Tab') {
        this.highlight(true);
        return;
      }
      const code = keys[e.code];
      if (!code || e.target.isContentEditable) return;
      if (e.target.type === 'range' && ['ArrowLeft', 'ArrowRight'].includes(e.code)) return;
      if (code === 'accept' && e.target.matches?.('a[href],button') && !e.repeat) {
        this.highlight(true);
        return;
      }
      if (
        !this.root.contains(document.activeElement) &&
        !document.body.isSameNode(document.activeElement) &&
        this.g.dom.game !== document.activeElement
      )
        return;
      e.preventDefault();
      if (e.repeat && !directions.includes(code)) return;
      this.move(code);
    });
  }
  highlight(active) {
    if (this.active === active) return;
    this.active = active;
    this.g.dom.game.dataset.nav = active ? 'on' : 'off';
  }
  choice() {
    const candidate = document.activeElement;
    return this.root.contains(candidate) && candidate.matches(choices) && visible(candidate)
      ? candidate
      : null;
  }
  items() {
    return Array.from(this.root.querySelectorAll(choices)).filter(visible);
  }
  prefer(name) {
    const items = this.items();
    return (
      (name && items.find((b) => nameOf(b) === name)) ||
      items.find((b) => b.hasAttribute('data-default')) ||
      items[0]
    );
  }
  focus(el, sound = true) {
    if (!el || el === document.activeElement) return;
    el.focus({ preventScroll: true });
    el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    if (sound) this.g.audio.cue('tick');
  }
  key() {
    return nameOf(this.choice());
  }
  draw(html, { keep = false, key = null } = {}) {
    const named = key || (keep && this.key());
    const rows = keep
      ? [...this.root.querySelectorAll('[data-scroll]')].map((el) => [el.scrollLeft, el.scrollTop])
      : [];
    this.root.innerHTML = html;
    if (rows.length)
      this.root.querySelectorAll('[data-scroll]').forEach((el, i) => {
        if (rows[i]) {
          el.scrollLeft = rows[i][0];
          el.scrollTop = rows[i][1];
        }
      });
    if (this.active) this.focus(this.prefer(named), false);
  }
  move(code) {
    const { g } = this;
    if (g.scene === 'replay' && code !== 'view') wakeReel(g);
    const selected = this.choice(),
      now = selected || this.prefer();
    if (code === 'accept') {
      this.highlight(true);
      if (now) {
        this.focus(now, false);
        now.click();
      }
      return;
    }
    if (!directions.includes(code)) return g.act(code, now);
    this.highlight(true);
    if (!selected) return this.focus(now);
    if (!axis(code)) {
      const dir = code === 'left' ? -1 : 1;
      if (now.type === 'range') {
        if (dir > 0) now.stepUp();
        else now.stepDown();
        g.input(now.dataset.input, now);
        return;
      }
      if (now.dataset.step) return g.cycle(now.dataset.step, dir, now);
    }
    const neighbor = nearest(
      rect(now),
      code,
      this.items().map((node) => [node, rect(node)]),
    );
    if (neighbor) {
      this.focus(neighbor, false);
      if (neighbor.dataset.event || neighbor.dataset.paint) this.g.over(neighbor);
      else this.g.audio.cue('tick');
    }
  }
  stick(pad, ms) {
    if (!pad || this.g.live()) {
      this.direction = null;
      return;
    }
    const x = pad.axes[0] || 0,
      y = pad.axes[1] || 0;
    const threshold = this.direction ? 0.41 : 0.61;
    const dir =
      Math.max(Math.abs(x), Math.abs(y)) < threshold
        ? null
        : Math.abs(x) > Math.abs(y)
          ? x > 0
            ? 'right'
            : 'left'
          : y > 0
            ? 'down'
            : 'up';
    if (dir && (dir !== this.direction || ms >= this.next)) {
      this.next = ms + (dir !== this.direction ? 391 : 134);
      this.move(dir);
    }
    this.direction = dir;
  }
}
