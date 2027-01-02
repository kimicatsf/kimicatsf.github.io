import { bands, back, link } from './kit.mjs';
import { utilities } from './home.mjs';
import { Starts } from '../pit/trial.mjs';
import { KITTEN } from '../core/options.mjs';

function result(game) {
  if (game.points[0] === 2)
    return `You win! ${game.kimi - game.player} ms ahead. Find your prize in the car.`;
  const name = game.winner === 'you' ? 'You' : 'Kimi';
  if (game.winner === 'tie') return 'Tie. Replay this round.';
  const label = game.finished ? 'Kimi wins!' : name === 'You' ? 'Your point.' : 'Kimi’s point.';
  if (game.player === -1) return 'Too soon. ' + label;
  if (game.player === null) return 'Time’s up. ' + label;
  const gap = Math.abs(game.kimi - game.player);
  return label + ' ' + gap + ' ms ahead.';
}
const time = (t) => (t === -1 ? 'Early' : t == null ? '—' : t + ' ms');

function player(name) {
  return `<div class="start-player"><div><span>${name}</span>
 <span class="points" aria-label="No points"><i></i><i></i></span></div>
 <b>—</b></div>`;
}

export function pounce(g) {
  return `<section class="screen pounce" data-start="loading">
  <header class="bar">${back('Garage')}
   ${utilities(g.p, false, link('stroke', 'paws', 'Pet Kimi', 'disabled') + link('prize', 'ball', 'See prize', 'hidden'))}
  </header>
  <div class="pit-glass" aria-hidden="true"></div>
  <section class="start-board">
   <p class="eyebrow">${bands} <span>Garage &nbsp;/</span> First to two</p>
   <h2>Lights out</h2>
   <p class="start-copy" role="status" aria-live="polite">When the lights go out, tap before Kimi hits the ball.</p>
   <div class="start-score">${player('You') + player('Kimi')}</div>
   <button class="start-now" data-act="punch" data-default aria-disabled="true"><span>Loading…</span>
    <span class="start-key"></span></button>
   <p class="start-best"><span>Best reaction</span><b>—</b></p>
  </section>
 </section>`;
}

const frameTime = (e, now) => {
  const t = e.timeStamp;
  return t > 0 && t <= now && t > now - 1000 ? t : now;
};
const put = (el, value) => {
  if (el.textContent !== value) el.textContent = value;
};

export class PitGame {
  constructor(g) {
    this.g = g;
    this.game = new Starts(g.paws);
    this.held = true;
    this.loading = true;
    this.woke = performance.now();
    this.frame = -Infinity;
    this.mark = -Infinity;
    this.said = null;
    this.delay = 1;
  }
  hook() {
    const find = (s) => this.g.dom.surface.querySelector(s);
    this.root = find('.pounce');
    this.field = find('.pit-glass');
    this.button = find('[data-act="punch"]');
    this.petButton = find('[data-act="stroke"]');
    this.prize = find('[data-act="prize"]');
    this.label = this.button.firstElementChild;
    this.hint = find('.start-key');
    this.copy = find('.start-copy');
    this.score = [...this.root.querySelectorAll('.start-player')];
    this.best = find('.start-best b');
    this.header = find('.eyebrow');
    this.root.addEventListener('pointerdown', (e) => this.pointer(e), true);
    this.root.addEventListener(
      'click',
      (e) => {
        if (this.block && e.detail) {
          e.stopPropagation();
          e.preventDefault();
        }
      },
      true,
    );
    this.root.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' && this.view && !this.game.open && !this.g.p.reduced) this.follow(e);
    });
    this.size = new ResizeObserver(() => {
      this.box = null;
    });
    this.size.observe(this.field);
    this.show();
    this.init();
  }

  async init() {
    this.failed = false;
    this.loading = true;
    this.show();
    const g = this.g;
    try {
      const [ready, { PitSet }] = await Promise.all([g.loadWorld(), import('../pit/set.mjs')]);
      if (!ready || this.closed) return;
      const v = await PitSet.create(g.drive.venue.stage.renderer, g.drive.budget.compact);
      if (this.closed) {
        v.dispose();
        return;
      }
      this.view = v;
      v.monitor(g.drive.budget);
      this.rolling = v.warm(g.audio);
      this.box = null;
      this.woke = performance.now();
    } catch (err) {
      this.unavailable(err);
    }
  }
  unavailable(err) {
    if (this.closed) return;
    console.warn('Garage start game unavailable', err);
    this.game.cancel();
    this.view?.r?.setRenderTarget(null);
    this.view?.dispose();
    this.view = null;
    this.failed = true;
    this.loading = false;
    this.g.drive?.refresh();
    this.show();
  }
  close() {
    this.closed = true;
    this.size?.disconnect();
    this.view?.dispose();
    this.view = null;
  }
  pause() {
    this.game.cancel();
    this.frame = -Infinity;
    this.held = true;
    this.show();
  }

  bounds() {
    const b = this.field.getBoundingClientRect(),
      g = this.g.dom.game.getBoundingClientRect();
    return {
      x: (b.x + b.width / 2 - g.x) / g.width,
      y: (b.y + b.height / 2 - g.y) / g.height,
      w: b.width / g.width,
      h: b.height / g.height,
    };
  }
  compose() {
    const { drive, p } = this.g;
    const { venue, exhibit } = drive;
    const director = exhibit.workbench();
    const rect = this.bounds();
    const opts = {
      director,
      reduced: true,
      stack: innerWidth < innerHeight,
      imperial: p.imperial,
      fit: { across: 0.53, pivot: 0.57, portion: 0.87 },
    };
    venue.render(1 / 60, 1, opts);
    this.view.capture(venue.stage);
    this.view.frame(rect);
    this.box = rect;
    this.delay = 2;
    this.woke = performance.now();
  }

  follow(e) {
    const b = this.field.getBoundingClientRect();
    const x = (e.clientX - b.left) / b.width - 0.5,
      y = (e.clientY - b.top) / b.height - 0.367;
    this.woke = performance.now();
    this.view.motion.point(2.52 * x, -2.36 * y, this.woke);
  }
  pointer(e) {
    this.block = false;
    if (!e.isPrimary || e.button !== 0 || !this.view || this.loading || e.target.closest('.bar')) return;
    if (this.game.open) {
      this.block = true;
      e.preventDefault();
      this.command('punch', frameTime(e, performance.now()));
    } else if (this.game.stage !== 'swing' && e.target === this.field) {
      this.follow(e);
      const { view } = this;
      const q = view.project(view.ball.position),
        c = view.project(view.poses.head);
      const area = this.g.dom.game.getBoundingClientRect(),
        scale = this.field.getBoundingClientRect().height;
      const dx = e.clientX - area.left,
        dy = e.clientY - area.top;
      const distance = (p) => Math.hypot(dx - p.x * area.width, dy - p.y * area.height);
      if (view.ball.visible && distance(q) < Math.max(23, 0.117 * scale)) {
        if (view.motion.tease(this.woke)) this.g.audio.cue('foil');
      } else if (distance(c) < Math.max(39, 0.296 * scale))
        this.command('stroke', this.woke, dx < c.x * area.width ? -1 : 1);
    }
  }
  key(e) {
    if (!['Space', 'Enter', 'NumpadEnter', 'KeyW'].includes(e.code)) return false;
    // Keep native button activation when navigating the header. A mouse
    // click there leaves invisible focus in Chromium, so Space should
    // still operate the accelerator in that case.
    if (e.target.closest?.('.bar') && e.code !== 'KeyW' && (e.code !== 'Space' || this.g.nav.active))
      return false;
    e.preventDefault();
    if (!e.repeat) this.command('punch', frameTime(e, performance.now()));
    return true;
  }
  command(name, at = performance.now(), side = 1) {
    const game = this.game,
      g = this.g;
    if (this.loading) return;
    if (this.failed) {
      if (name === 'punch') this.init();
      return;
    }
    this.woke = performance.now();
    if (name === 'prize' && game.stage === 'score' && game.points[0] === 2) {
      g.look = KITTEN;
      g.back();
      return;
    }
    if (name === 'stroke') {
      if (game.open || game.stage === 'swing') return;
      this.view.motion.pet(side, at);
      g.audio.cue('purr');
    } else if (name === 'punch') {
      if (game.open) {
        game.press(at);
      } else if (game.stage !== 'swing' && game.begin(at, (Math.random() * 4294967296) >>> 0)) {
        this.view.motion.lineUp(at);
        g.audio.cue('lock');
      }
    }
    this.show();
  }
  show() {
    const { g, game } = this;
    const state = this.loading ? 'loading' : this.failed ? 'failed' : game.stage;
    const seen = state === 'score' || state === 'swing';
    const late = state === 'out' && game.last >= game.first;
    const signature = [state, late, game.lights, g.device, game.winner, game.points[0], game.points[1]].join(
      '-',
    );
    if (signature === this.said) return;
    this.said = signature;
    this.root.dataset.start = state;
    this.button.setAttribute('aria-disabled', String(this.loading || state === 'swing'));
    this.prize.hidden = state !== 'score' || game.points[0] !== 2;
    this.petButton.hidden = !this.prize.hidden;
    this.petButton.disabled = this.failed || this.loading || game.open || state === 'swing';
    const keyboard = g.device === 'keys',
      pad = g.device === 'pad',
      wheel = g.device === 'wheel';
    const move = keyboard || pad || wheel ? 'Press' : 'Tap';
    const text = {
      loading: 'Loading…',
      failed: 'Try again',
      rest: 'Race Kimi',
      again: 'Restart',
      red: game.lights ? 'Wait · ' + game.lights + '/5' : 'Get ready',
      out: move + (late ? ' for time' : ' now!'),
      swing:
        game.player === -1
          ? 'Early'
          : game.winner === 'tie'
            ? 'Tie'
            : game.winner === 'you'
              ? 'You got it!'
              : 'Kimi got it!',
      score: game.finished ? 'Play again' : game.winner === 'tie' ? 'Replay round' : 'Next round',
    };
    put(this.label, text[state]);
    const cue =
      state === 'failed'
        ? 'Couldn’t load Kimi. You can still race.'
        : state === 'again'
          ? 'Start interrupted. No point lost.'
          : seen
            ? result(game)
            : late
              ? 'Kimi got it. ' + move + ' to see the gap.'
              : state === 'out'
                ? 'Lights out! ' + move + ' now.'
                : state === 'red'
                  ? 'Wait for all five lights to go out.'
                  : 'When the lights go out, ' + move.toLowerCase() + ' before Kimi hits the ball.';
    put(this.copy, cue);
    put(
      this.hint,
      this.loading || state === 'swing'
        ? ''
        : pad
          ? 'RT'
          : wheel
            ? 'Gas'
            : keyboard
              ? 'Space'
              : game.open
                ? 'Anywhere'
                : '',
    );
    put(this.best, game.record.best ? time(game.record.best) : '—');
    this.best.parentElement.classList.toggle('personal', seen && game.personal);
    put(this.best.previousElementSibling, seen && game.personal ? 'New best' : 'Best reaction');
    for (let i = 0; i < 2; i++) {
      const s = this.score[i],
        dots = s.querySelector('.points'),
        n = game.points[i];
      for (let j = 0; j < 2; j++) dots.children[j].classList.toggle('earned', j < n);
      dots.setAttribute('aria-label', n + (n === 1 ? ' point' : ' points'));
      put(s.lastElementChild, seen || (late && i === 1) ? time(i === 0 ? game.player : game.kimi) : '—');
      s.classList.toggle('leader', seen && game.winner === (i ? 'kimi' : 'you'));
    }
  }
  tick() {
    if (!this.view) return;
    try {
      this.run();
    } catch (err) {
      this.unavailable(err);
    }
  }
  run() {
    const { g, game, view } = this;
    // Only a rising edge counts. A pedal already down on entry must be
    // released first. Poll through the calibration used on the circuit.
    const { controller, wheel } = g.controls;
    const trigger = controller?.buttons?.[7]?.value ?? 0;
    const pedal = wheel.armed ? wheel.readings.throttle : 0;
    const fired = trigger > 0.38 || pedal > 0.165;
    if (fired && !this.held) this.command('punch');
    this.held = fired || (this.held && (trigger > 0.17 || pedal > 0.064));
    if (!this.box) {
      if (game.open) game.cancel();
      this.compose();
    }
    const now = performance.now();
    const warm = now < this.woke + 2600 || (now < game.first + 1530 && Number.isFinite(game.first));
    const busy = game.open || game.stage === 'swing';
    view.sample(now, !this.delay && (warm || busy), game);
    if (!this.delay && !busy && !warm) {
      if (g.p.reduced || now - this.woke > 61000) return;
      if (now - this.frame < 31) return;
    }
    this.frame = now;
    const old = game.stage,
      previous = game.lights;
    game.advance(now);
    if (game.stage === 'red' && game.lights !== previous) g.audio.cue('tick');
    if (old === 'red' && game.stage === 'out') g.audio.cue('confirm');
    if (game.first !== this.mark && now >= game.first) {
      this.mark = game.first;
      this.woke = now;
      g.audio.cue(this.rolling ? (game.side < 0 ? 'roll-right' : 'roll-left') : 'foil');
    }
    view.draw(now, game, g.p.reduced);
    if (this.delay && !--this.delay) {
      this.loading = false;
      if (g.nav.active && !g.nav.choice()) g.nav.focus(this.button, false);
    }
    game.drawn(performance.now());
    this.show();
  }
}
