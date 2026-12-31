/* Page lifecycle, inputs and local records. The game has no API or account dependency. */
(() => {
  'use strict';
  const GP = window.KimiGP;
  const $ = (selector) => document.querySelector(selector);
  const el = (id) => document.getElementById(id);
  const { abs, floor } = Math;
  const icon = (id) =>
    '<svg aria-hidden="true" class="glyph" viewBox="0 0 24 24"><use href="#i-' + id + '"/></svg>';
  const profileKey = 'kimi.gp.v2',
    ghostKey = profileKey + '.trial';
  const introLength = 3.32;
  const colors = [0, 8, 7, 9, 10, 11, 12, 13];
  const clues = {
    0: 'Kimi’s original race colors.',
    7: 'Catch all three sevens in a single race.',
    8: 'Complete your first race.',
    9: 'Win Golden Hour at sunset.',
    10: 'Give Kimi one pet for every freckle.',
    11: 'Visit all nine tour stops. Then find a new paw on the map.',
    12: 'Earn all nine pins in the trophy case.',
    13: 'Beat all three family ghosts in Time Trial.',
  };
  const actions = {
    ArrowLeft: 'left',
    KeyA: 'left',
    ArrowRight: 'right',
    KeyD: 'right',
    ArrowDown: 'brake',
    KeyS: 'brake',
    KeyB: 'look',
    Space: 'pounce',
    ArrowUp: 'pounce',
    KeyW: 'pounce',
  };
  const bool = (value, fallback) => (typeof value === 'boolean' ? value : fallback);
  function readJSON(name) {
    try {
      return JSON.parse(localStorage.getItem(name));
    } catch {
      return null;
    }
  }
  function writeJSON(name, data) {
    try {
      localStorage.setItem(name, JSON.stringify(data));
      return true;
    } catch {
      return false;
    }
  }
  function readProfile() {
    const p = readJSON(profileKey) || {};
    const unlocked = colors.filter((v) => v === 0 || (Array.isArray(p.unlocked) && p.unlocked.includes(v)));
    const best = GP.events.map((_, i) => {
      const n = p.best?.[i];
      return Number.isFinite(n) && n > 0 && n < 300 ? n : 0;
    });
    return {
      ...GP.readRecords(p),
      family: GP.readFamily(p.family),
      sectors: GP.readSectors(p.sectors),
      best,
      unlocked,
      skin: unlocked.includes(p.skin) ? p.skin : 0,
      sound: bool(p.sound, true),
      music: bool(p.music, true),
      sfx: bool(p.sfx, true),
      onboard: bool(p.onboard, false),
      mph: bool(p.mph, false),
      motion: bool(p.motion, matchMedia('(prefers-reduced-motion:reduce)').matches),
      quality: ['high', 'low'].includes(p.quality) ? p.quality : 'auto',
    };
  }
  function readGhost(pb) {
    if (!pb) return null;
    const data = readJSON(ghostKey);
    const samples = data?.tape;
    if (
      !data ||
      data.time !== pb ||
      !Array.isArray(samples) ||
      samples.length % 5 !== 0 ||
      abs(samples.length - 100 * pb) > 10 ||
      samples.some((n) => !Number.isFinite(n) || abs(n) > 60000)
    )
      return null;
    return {
      time: pb,
      tape: samples,
      code: typeof data.code === 'string' && data.code.length <= 100000 ? data.code : null,
    };
  }
  function clockQuality(samples) {
    // A single long frame (resizing, compiling a material) should never change the setting.
    const times = samples.slice().sort((a, b) => a - b);
    return times[floor(times.length * 0.6)];
  }
  class Game {
    constructor(view) {
      this.profile = readProfile();
      this.ghost = readGhost(this.profile.best[2]);
      this.sound = new GP.Sound(this.profile);
      this.records = new GP.Records(this.profile, this.sound);
      this.touch = view.compact;
      this.course = view.track;
      this.view = view;
      this.hud = new GP.HUD(el('hud'), this.course);
      this.film = new GP.Replay(this.view, this.sound, (message) => this.notice(message));
      this.tour = new GP.Tour(this.hud.map, (index) => this.visit(index), this.profile.unlocked.includes(11));
      this.challenges = new GP.Challenges(
        this.course,
        () => this.home(),
        () => {
          this.sound.unlock();
          this.sound.play('select');
          this.start();
        }
      );
      this.clock = 0;
      this.phase = 'loading';
      this.mode = this.challenges.guest ? 2 : 0;
      this.pointers = new Map();
      this.keys = new Set();
      this.pad = [];
      this.angle = this.pet = this.petCount = 0;
      this.lastDraw = -1;
      this.dirty = true;
      this.paint = this.profile.skin;
      this.auto = 1;
      this.samples = [];
      this.bind();
      this.options();
      this.home();
      if (this.challenges.invalid) this.notice('This ghost is unavailable in this version.');
      this.hud.map.guide(el('course-map'));
      this.sound.prime('voice');
      this.sound.prime('purr');
      this.frame = (now) => this.tick(now);
      this.view.menu(0);
      el('loading').hidden = true;
      requestAnimationFrame(this.frame);
    }
    get running() {
      return this.phase === 'race' || this.phase === 'grid';
    }
    get popup() {
      return !!$('dialog[open]');
    }
    notice(text) {
      const node = $('.notice');
      clearTimeout(this.noteTimer);
      node.innerText = text;
      node.hidden = false;
      this.noteTimer = setTimeout(() => (node.hidden = true), 2700);
    }
    save() {
      if (!writeJSON(profileKey, this.profile) && !this.warned) {
        this.warned = true;
        this.notice('Records will last for this visit only.');
      }
    }
    unlock(index) {
      if (this.profile.unlocked.includes(index)) return;
      this.profile.unlocked.push(index);
      return GP.liveries[index].name;
    }
    bind() {
      const click = (id, handler, sound = 'ui') =>
        el(id).addEventListener('click', () => {
          if (this.busy && !this.running) return;
          if (!this.film.active || this.film.playing) this.sound.unlock();
          if (sound) this.sound.play(sound);
          handler();
        });
      click('prev', () => this.choose(-1));
      click('next', () => this.choose(1));
      click('go', () => this.start(), 'select');
      click(
        'tour',
        () =>
          this.change(() => {
            if (this.profile.sfx && this.profile.sound) this.sound.load('pit');
            this.phaseTo('tour');
            this.visit(this.mode === 1 ? -1 : 0, true);
          }),
        'select'
      );
      click('back-tour', () => this.change(() => this.home()));
      click('prev-stop', () => this.visit(this.tour.index - 1), null);
      click('next-stop', () => this.visit(this.tour.index + 1), null);
      click('drive-tour', () => this.start(), 'select');
      click('again', () => this.start(), 'select');
      click(
        'replay',
        () =>
          this.change(() => {
            this.phaseTo('replay');
            this.film.start(this.race, this.recording);
          }),
        'select'
      );
      click(
        'end-replay',
        () =>
          this.change(() => {
            this.film.close();
            this.view.reset(this.race);
            this.phaseTo('results');
            el('result-title').focus({ preventScroll: true });
            this.lastTime = null;
          }),
        null
      );
      click('exit-results', () => this.change(() => this.home()));
      click('garage', () => this.garage(), 'select');
      click('back-garage', () => this.home());
      click(
        'select-paint',
        () => {
          if (!this.profile.unlocked.includes(this.paint)) return;
          this.profile.skin = this.paint;
          this.save();
          this.home();
        },
        'select'
      );
      click('how', () => this.dialog('guide'));
      click('duel', () => {
        this.challenges.show(this.ghost, this.profile.family);
        this.dialog('challenges');
      });
      click('records', () => {
        this.records.show();
        this.dialog('trophies');
      });
      click('times', () => {
        GP.showTimes(this.profile, this.race);
        this.dialog('timing');
      });
      click('settings', () => this.dialog('options'));
      click(
        'audio',
        () => {
          const p = this.profile;
          p.sound = !p.sound;
          if (p.sound && !p.sfx && !p.music) p.sfx = p.music = true;
          this.options();
          this.save();
          this.sound.play('ui');
        },
        null
      );
      click('expand', () => this.fullscreen());
      click('pause', () => this.pause(), null);
      click('restart', () => this.restart(), null);
      click('leave', () => this.exit(), null);
      el('expand').hidden = !document.fullscreenEnabled;
      document.addEventListener('fullscreenchange', () => {
        const state = !!document.fullscreenElement;
        el('expand').innerHTML = icon(state ? 'exit' : 'full');
        el('expand').setAttribute('aria-label', state ? 'Exit full screen' : 'Full screen');
        el('expand').title = el('expand').getAttribute('aria-label');
        this.resize();
      });
      for (const node of document.querySelectorAll('.close')) {
        node.addEventListener('click', () => node.closest('dialog').close());
      }
      for (const node of document.querySelectorAll('dialog')) {
        node.addEventListener('close', () => {
          if (this.popup) return;
          this.lastTime = null;
          this.dirty = true;
          if (!document.hidden) this.sound.resume();
          this.clearControls();
          if (this.running) document.activeElement?.blur();
        });
      }
      for (const id of ['sfx', 'motion', 'music', 'onboard', 'mph', 'quality']) {
        el(id).addEventListener('change', () => {
          const p = this.profile;
          p[id] = id === 'quality' ? el(id).value : el(id).checked;
          if ((id === 'music' || id === 'sfx') && p[id]) p.sound = true;
          this.options();
          this.save();
          this.dirty = true;
        });
      }
      const touchKeys = [...document.querySelectorAll('#touch button')];
      const sync = () => touchKeys.forEach((b) => b.classList.toggle('held', this.held(b.dataset.control)));
      const steering = touchKeys.filter((b) => ['left', 'right'].includes(b.dataset.control));
      for (const button of touchKeys) {
        button.addEventListener('pointerdown', (event) => {
          if (this.popup || !this.running) return;
          event.preventDefault();
          button.setPointerCapture(event.pointerId);
          const cmd = button.dataset.control;
          this.pointers.set(event.pointerId, cmd);
          if (cmd === 'pounce' && this.phase === 'race') this.pounce = true;
          this.hud.pad = false;
          sync();
        });
        // Keep the steering pointer captured when a thumb rolls across the
        // arrows. A second finger can brake or pounce independently.
        if (steering.includes(button))
          button.addEventListener('pointermove', (event) => {
            const current = this.pointers.get(event.pointerId);
            if (!current) return;
            const x = event.clientX;
            const middle =
              (steering[0].getBoundingClientRect().right + steering[1].getBoundingClientRect().left) / 2;
            if (Math.abs(x - middle) < 3) return;
            const next = x < middle ? 'left' : 'right';
            if (current !== next) {
              this.pointers.set(event.pointerId, next);
              sync();
            }
          });
        const release = (event) => {
          if (this.pointers.delete(event.pointerId)) sync();
        };
        for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(k, release);
      }
      el('touch').addEventListener('contextmenu', (event) => event.preventDefault());
      const pet = el('pet');
      pet.addEventListener('pointerdown', (event) => {
        if (this.busy || this.drag) return;
        this.sound.unlock();
        pet.setPointerCapture(event.pointerId);
        this.drag = { start: event.clientX, angle: this.angle, id: event.pointerId, moved: false };
      });
      pet.addEventListener('pointermove', (event) => {
        if (!this.drag || this.drag.id !== event.pointerId) return;
        const dx = event.clientX - this.drag.start;
        if (abs(dx) > 5 || this.drag.moved) {
          this.drag.moved = true;
          this.angle = this.drag.angle + (dx * 5.1) / pet.clientWidth;
          this.dirty = true;
        }
      });
      pet.addEventListener('pointerup', (event) => {
        if (this.drag?.id !== event.pointerId) return;
        if (!this.drag.moved) this.petKimi();
        this.drag = null;
      });
      pet.addEventListener('lostpointercapture', () => (this.drag = null));
      pet.addEventListener('click', (event) => {
        if (!event.detail) {
          this.sound.unlock();
          this.petKimi();
        }
      });
      document.addEventListener('keydown', (event) => this.onKey(event));
      document.addEventListener('keyup', (event) => this.keys.delete(event.code));
      window.addEventListener('blur', () => {
        this.clearControls();
        this.pause();
      });
      window.addEventListener('resize', () => this.resize());
      document.addEventListener('visibilitychange', () => {
        this.lastTime = null;
        if (document.hidden) {
          this.clearControls();
          this.pause();
          this.sound.suspend();
        } else if (!this.popup && !this.film.active) this.sound.resume();
      });
      el('world').addEventListener('webglcontextlost', (event) => {
        event.preventDefault();
        this.pause();
        this.lost = true;
        this.notice('Graphics paused while your browser recovers.');
      });
      el('world').addEventListener('webglcontextrestored', () => {
        this.lost = false;
        this.resize();
        this.dirty = true;
      });
      el('go').addEventListener('pointerenter', () => this.primeMusic());
    }
    visit(index, quiet = false) {
      const hidden = el('hidden-stop').hidden;
      this.tour.select(index, this.course);
      if (hidden && !el('hidden-stop').hidden) {
        this.notice('A paw appeared on the map!');
        this.sound.play('ready');
      }
      if (this.tour.index === 9) {
        if (this.unlock(11)) {
          this.save();
          this.notice('Lighthouse paint unlocked!');
        }
        this.sound.play('pet');
      }
      if (!quiet) this.sound.play('ui');
      if (this.tour.index === 5) this.sound.play('bell');
      if (this.tour.index === 1) this.sound.play('pet');
      this.dirty = true;
    }
    primeMusic() {
      if (this.profile.music && this.profile.sound) this.sound.prime(this.sound.songFor(this.mode));
      if (this.profile.sfx && this.profile.sound) this.sound.prime('pit');
    }
    petKimi() {
      const phrases = ['Purrr…', 'Mrrp!', 'Prrrp!', 'Meow!', 'One more…', 'Six freckles!'];
      this.sound.play('pet');
      this.pet = 1;
      this.petCount = (this.petCount % 6) + 1;
      el('purr').innerText = phrases[this.petCount - 1];
      if (this.petCount === 6 && this.unlock(10)) {
        this.save();
        this.notice('Freckles paint unlocked!');
        if (this.phase === 'garage') this.preview(10);
      }
      clearTimeout(this.petTimer);
      this.petTimer = setTimeout(() => (el('purr').innerText = ''), 1350);
      this.dirty = true;
    }
    async fullscreen() {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch {
        this.notice('Full screen is unavailable in this browser.');
      }
    }
    options() {
      const p = this.profile;
      this.hud.reduced = this.view.reduced = p.motion;
      this.hud.onboard = this.view.onboard = p.onboard;
      this.hud.mph = this.view.mph = p.mph;
      document.body.classList.toggle('reduced', p.motion);
      const isOn = p.sound && (p.music || p.sfx);
      el('audio').innerHTML = icon(isOn ? 'sound' : 'muted');
      el('audio').setAttribute('aria-pressed', String(isOn));
      for (const id of ['sfx', 'music', 'motion', 'onboard', 'mph']) el(id).checked = p[id];
      el('quality').value = p.quality;
      this.sound.settings();
      this.view.setQuality(p.quality === 'auto' ? this.auto : p.quality === 'high' ? 1 : 0.615);
    }
    resize() {
      this.view.resize();
      this.hud.resize();
      this.dirty = true;
    }
    phaseTo(phase) {
      this.phase = phase;
      const menu = phase === 'home' || phase === 'garage';
      document.body.dataset.phase = this.running ? 'race' : phase;
      el('driving').hidden = !(this.running || phase === 'post' || phase === 'results');
      el('home').hidden = !menu && phase !== 'tour';
      el('tour-menu').hidden = phase !== 'tour';
      el('event-menu').hidden = phase !== 'home';
      this.eventTools();
      el('pet').hidden = !menu;
      el('garage-menu').hidden = el('preview-note').hidden = phase !== 'garage';
      el('hints').hidden = phase !== 'home';
      el('results').hidden = phase !== 'results';
      el('film').hidden = phase !== 'replay';
      el('touch').hidden = !this.touch || !this.running;
      el('settings').hidden = !menu;
      el('records').hidden = !menu && phase !== 'results';
      el('times').hidden = phase !== 'results';
      el('pause').hidden = !this.running;
      $('.tools').hidden = phase === 'post';
      el('expand').hidden = !document.fullscreenEnabled || !(menu || phase === 'replay');
      this.clearControls();
      this.dirty = true;
    }
    change(fun) {
      if (this.busy) return;
      const sheet = $('.transition');
      if (this.profile.motion) {
        fun();
        return;
      }
      this.busy = true;
      sheet.classList.add('wipe');
      setTimeout(() => {
        fun();
        this.lastTime = null;
        setTimeout(() => {
          sheet.classList.remove('wipe');
          this.busy = false;
        }, 303);
      }, 223);
    }
    home() {
      this.sound.stop();
      this.drag = null;
      this.race = null;
      this.angle = this.pet = 0;
      el('purr').innerText = '';
      this.view.setSkin(this.profile.skin);
      this.phaseTo('home');
      this.choose(0);
      this.lastTime = null;
    }
    eventTools() {
      const trial = this.mode === 2;
      el('tour').hidden = trial || this.phase !== 'home';
      el('duel').hidden = !trial || (this.phase !== 'home' && this.phase !== 'results');
    }
    choose(step) {
      this.mode = GP.mod(this.mode + step, GP.events.length);
      const { title, description, reverse, hunt } = GP.events[this.mode];
      el('event-title').innerText = title;
      this.eventTools();
      const guest = this.mode === 2 && this.challenges.guest;
      el('event-desc').innerText = guest
        ? 'Beat ' + (guest.family?.name || 'your friend') + '’s ' + GP.timeText(guest.time) + '.'
        : description;
      [...el('dots').children].forEach((node, i) => node.classList.toggle('on', i === this.mode));
      el('event-title').classList.toggle('long', !!hunt);
      this.view.setDusk(hunt ? 2 : reverse ? 1 : 0);
      this.dirty = true;
    }
    garage() {
      this.angle = 0;
      this.phaseTo('garage');
      this.preview(this.profile.skin);
    }
    preview(index) {
      this.paint = index;
      this.view.setSkin(index);
      const available = this.profile.unlocked.includes(index);
      el('paint-name').innerText = GP.liveries[index].name;
      el('paint-note').innerText = available ? (index === 0 ? clues[0] : 'Unlocked for car 77.') : clues[index];
      el('select-paint').disabled = !available;
      el('select-paint').innerHTML = available ? icon('check') + 'Use color' : icon('lock') + 'Locked';
      const options = el('paint-options');
      const hex = (n) => '#' + n.toString(16).padStart(6, '0');
      for (const id of colors) {
        const item = GP.liveries[id];
        let button = el('color-' + id);
        if (!button) {
          button = document.createElement('button');
          button.id = 'color-' + id;
          button.style.setProperty('--base', hex(item.body));
          button.style.setProperty('--trim', hex(item.trim));
          button.style.setProperty('--accent', hex(item.nose));
          button.title = item.name;
          button.addEventListener('click', () => {
            this.sound.play('ui');
            this.preview(id);
          });
          options.appendChild(button);
        }
        const own = this.profile.unlocked.includes(id);
        button.setAttribute('aria-label', item.name + (own ? '' : ' (locked)'));
        button.classList.toggle('owned', own);
        button.setAttribute('aria-pressed', String(index === id));
        button.innerHTML = icon(own ? 'check' : 'lock');
      }
      this.dirty = true;
    }
    dialog(id) {
      if (this.popup) return;
      if (id === 'options') {
        el('break-menu').hidden = !this.running;
        el('home-settings').hidden = this.running;
        el('options-title').innerText = this.running ? 'Paused' : 'Settings';
      }
      this.clearControls();
      if (this.running) this.sound.suspend();
      el(id).showModal();
      if (this.running) el('resume').focus();
    }
    pause() {
      if (this.running && !this.popup) this.dialog('options');
      if (this.film.active) this.film.setPlaying(false);
    }
    restart() {
      el('options').close();
      this.sound.resume();
      this.sound.stop();
      this.begin();
    }
    exit() {
      el('options').close();
      this.home();
      this.sound.resume();
    }
    start() {
      this.primeMusic();
      this.change(() => {
        this.sound.stop();
        this.begin();
      });
    }
    begin() {
      const guest = this.mode === 2 ? this.challenges.guest : null;
      const r = (this.race = new GP.Race(
        this.course,
        this.mode,
        this.mode === 2 ? (guest || this.ghost)?.tape : null
      ));
      r.target = guest?.time || 0;
      r.family = guest?.family;
      this.recording = new GP.Recording();
      this.phaseTo('grid');
      this.after = 0;
      this.lights = 0;
      this.intro = 0;
      this.remainder = 0;
      this.samples.length = 0;
      this.view.reset(r);
      this.hud.reset(this.mode, this.touch, this.profile.best[this.mode], this.profile.sectors[this.mode]);
      this.sound.start(this.mode);
      el('race-live').innerText = r.event.title + '. Get ready.';
      this.lastTime = null;
      if (document.hidden) this.pause();
    }

    finished() {
      const r = this.race,
        p = this.profile;
      const old = p.best[r.mode];
      const best = !old || r.time < old;
      if (best) {
        p.best[r.mode] = r.time;
        if (r.event.trial) {
          this.ghost = { time: r.time, tape: r.tape, code: GP.packGhost(r, this.recording) };
          writeJSON(ghostKey, this.ghost);
        }
      }
      GP.recordSectors(p, r);
      this.records.mark(GP.award(p, r, old));
      const familyWin = GP.markFamily(p.family, r);
      const awards = [];
      for (const index of [
        p.family.includes('oscar') && 13,
        p.pins.length === GP.pins.length && 12,
        r.sevens === 3 && 7,
        r.mode === 1 && r.rank === 1 && 9,
        8,
      ]) {
        if (!index) continue;
        const name = this.unlock(index);
        if (name) awards.push(name);
      }
      this.save();
      this.phaseTo('post');
      const enough = !r.event.hunt || r.fish >= 77;
      const victory = r.rank === 1 && !r.event.trial && enough;
      const podium = r.rank + GP.suffix(r.rank) + ' place';
      const delta = GP.milliseconds(r.target) - GP.milliseconds(r.time);
      const result = r.target
        ? delta === 0
          ? 'Tie!'
          : delta > 0
            ? 'You win!'
            : 'So close!'
        : r.event.trial
          ? best
            ? 'New best!'
            : 'Time trial'
          : victory
            ? 'Victory!'
            : podium;
      const message = r.target
        ? delta === 0
          ? 'Even to the millisecond.'
          : familyWin && r.family.id === 'oscar'
            ? 'Snow leopard unlocked in the garage!'
            : familyWin && p.family.length === 2
              ? 'You beat both parents! Meet Oscar in Race ghosts.'
              : 'You finished ' +
                (abs(delta) / 1000).toFixed(3) +
                ' s ' +
                (delta > 0 ? 'ahead of' : 'behind') +
                ' ' +
                (r.family?.name || 'the guest ghost') +
                '.'
        : !enough
          ? 77 - r.fish + ' more fish needed for a Midnight win.'
          : awards.length
            ? awards.join(' + ') + ' unlocked in the garage.'
            : r.event.trial
              ? best
                ? 'Race your best ghost or challenge a friend.'
                : r.time === old
                  ? 'You matched your ghost!'
                  : 'Your ghost was ' + (r.time - old).toFixed(3) + ' s ahead.'
              : victory
                ? r.event.hunt
                  ? 'You got the fish and the flag!'
                  : 'Car 77 takes the flag.'
                : r.rank <= 3
                  ? 'On the podium with the fastest cats.'
                  : 'Pounce through the pack on the next run.';
      el('result-event').innerText =
        r.event.title +
        '  /  ' +
        (r.target ? r.family?.name || 'Guest ghost' : r.event.trial ? 'Solo' : r.rank + ' of 7');
      el('result-title').innerText = result;
      el('result-note').innerText = message;
      el('finish-time').innerText = GP.timeText(r.time);
      el('best-label').innerText = best ? 'New best' : 'Best time';
      el('best-time').innerText = GP.timeText(p.best[r.mode]);
      el('best-time').parentElement.classList.toggle('best', best);
      el('fish-total').innerText = r.fish;
      el('leaps').innerText = r.pounces;
      el('lucky').innerHTML = '<i>' + '7'.repeat(r.sevens) + '</i>' + '7'.repeat(3 - r.sevens);
      el('lucky').setAttribute('aria-label', r.sevens + ' of three lucky sevens');
      el('race-live').innerText = result + ' in ' + GP.timeText(r.time);
    }
    changeView() {
      this.profile.onboard = !this.profile.onboard;
      this.options();
      this.save();
      this.dirty = true;
    }
    onKey(e) {
      if (e.altKey || e.ctrlKey || e.metaKey || this.lost) return;
      const code = e.code;
      this.hud.pad = false;
      if (this.popup) {
        if (e.repeat) return;
        if (this.running && code === 'KeyP') el('options').close();
        if (this.running && code === 'KeyR') this.restart();
        return;
      }
      // The starting grid accepts input as soon as it appears, even while the wipe clears.
      if (this.busy && !this.running) return;
      if (this.film.active) {
        if (!e.repeat) this.film.key(e);
        return;
      }
      if (this.running) {
        if (code === 'Escape' || code === 'KeyP') {
          e.preventDefault();
          if (!e.repeat) this.pause();
          return;
        }
        if (code === 'KeyC' && !e.repeat) {
          this.changeView();
          return;
        }
        if (code === 'KeyM' && !e.repeat) {
          el('audio').click();
          return;
        }
        if (!actions[code]) return;
        e.preventDefault();
        if (e.repeat) return;
        this.keys.add(code);
        if (actions[code] === 'pounce' && this.phase === 'race') this.pounce = true;
        return;
      }
      if (e.repeat) return;
      if (this.phase === 'tour') {
        if (code === 'Escape') el('back-tour').click();
        if (code === 'ArrowLeft' || code === 'ArrowRight') {
          e.preventDefault();
          this.visit(this.tour.index + (code === 'ArrowLeft' ? -1 : 1));
        }
      }
      if (this.phase === 'garage' && code === 'Escape') {
        this.home();
        return;
      }
      if (this.phase === 'home' || this.phase === 'garage') {
        const dir = code === 'ArrowLeft' ? -1 : code === 'ArrowRight' ? 1 : 0;
        if (dir) {
          e.preventDefault();
          this.sound.unlock();
          this.sound.play('ui');
          if (this.phase === 'home') this.choose(dir);
          else this.preview(colors[GP.mod(colors.indexOf(this.paint) + dir, colors.length)]);
          return;
        }
      }
      if ((code === 'Enter' || code === 'Space') && !e.target.closest('button,a,input,select')) {
        e.preventDefault();
        if (this.phase === 'home' || this.phase === 'tour') el('go').click();
        if (this.phase === 'garage') el('select-paint').click();
        if (this.phase === 'results') el('again').click();
      }
    }
    clearControls() {
      this.keys.clear();
      this.pointers.clear();
      this.pounce = false;
      this.lookBack = false;
      for (const node of document.querySelectorAll('#touch .held')) node.classList.remove('held');
    }
    held(action) {
      for (const code of this.keys) if (actions[code] === action) return true;
      for (const key of this.pointers.values()) if (key === action) return true;
      return false;
    }
    pollPad() {
      this.axis = 0;
      this.padBrake = false;
      this.padLook = false;
      if (!navigator.getGamepads) return;
      let pad;
      try {
        pad = Array.from(navigator.getGamepads()).find((p) => p?.mapping === 'standard');
      } catch {
        return;
      }
      if (!pad) {
        this.pad = [];
        this.hud.pad = false;
        return;
      }
      const keys = pad.buttons.map((b) => b.pressed);
      const pressed = (n) => keys[n] && !this.pad[n];
      if (keys.some(Boolean) || abs(pad.axes[0]) > 0.24) this.hud.pad = true;
      if ((!this.busy || this.running) && !this.popup) {
        if (this.running) {
          if (pressed(9)) this.pause();
          if (pressed(2)) this.changeView();
          if (pressed(0) && this.phase === 'race') this.pounce = true;
          this.padBrake = keys[6] || keys[1];
          this.padLook = keys[3];
          const x = pad.axes[0] || 0;
          this.axis = keys[14] ? -1 : keys[15] ? 1 : GP.quantize(Math.sign(x) * GP.clamp((abs(x) - 0.13) / 0.8));
        } else if (this.phase === 'home') {
          if (pressed(14) || pressed(15)) this.choose(pressed(14) ? -1 : 1);
          if (pressed(0) || pressed(9)) el('go').click();
          if (pressed(2)) el('garage').click();
          if (pressed(3) && !el('tour').hidden) el('tour').click();
        } else if (this.phase === 'garage') {
          if (pressed(14) || pressed(15)) {
            this.preview(colors[GP.mod(colors.indexOf(this.paint) + (pressed(14) ? -1 : 1), colors.length)]);
          }
          if (pressed(0)) el('select-paint').click();
          if (pressed(1)) el('back-garage').click();
          if (pressed(3)) this.petKimi();
        } else if (this.phase === 'tour') {
          if (pressed(14) || pressed(15)) this.visit(this.tour.index + (pressed(14) ? -1 : 1));
          if (pressed(0)) el('drive-tour').click();
          if (pressed(1)) el('back-tour').click();
        } else if (this.film.active) {
          if (pressed(0) || pressed(9)) this.film.toggle();
          if (pressed(2)) this.film.changeView();
          if (pressed(1)) el('end-replay').click();
        } else if (this.phase === 'results') {
          if (pressed(2)) el('replay').click();
          if (pressed(3)) el('times').click();
          if (pressed(0)) el('again').click();
          if (pressed(1)) el('exit-results').click();
        }
      } else if (this.popup && (pressed(9) || pressed(1))) $('dialog[open]').close();
      this.pad = keys;
    }
    tick(now) {
      requestAnimationFrame(this.frame);
      if (document.hidden || this.lost) return;
      this.pollPad();
      if (this.popup && !this.dirty) return;
      const delta = this.lastTime == null ? 0 : (now - this.lastTime) * 0.001;
      this.lastTime = now;
      const dt = this.popup ? 0 : GP.clamp(delta, 0, 0.125);
      this.clock += dt;
      if (this.film.active) {
        this.film.tick(dt, this.dirty);
        this.dirty = false;
        return;
      }
      if (!this.race) {
        // Idle menus update at half-rate. Reduced motion needs a single static frame.
        if (this.profile.motion && !this.dirty && this.pet < 0.01) return;
        if (!this.dirty && !this.drag && this.pet < 0.1 && this.clock - this.lastDraw < 0.031) return;
        this.lastDraw = this.clock;
        this.pet = GP.damp(this.pet, 0, 4.5, dt);
        if (this.phase === 'tour') this.tour.render(this.view, this.clock, dt);
        else this.view.menu(this.clock, this.angle, this.profile.motion ? 0 : this.pet, this.phase === 'garage');
        this.dirty = false;
        return;
      }
      if (this.phase === 'results' && this.after > 5.21 && !this.dirty) {
        if (this.profile.motion || this.clock - this.lastDraw < 0.044) return;
      }
      this.lastDraw = this.clock;
      const race = this.race;
      if (this.phase === 'grid') {
        this.intro += dt;
        const n = GP.clamp(1 + floor((this.intro - 0.522) / 0.455), 0, 5);
        if (n > this.lights) this.sound.play('light');
        this.lights = n;
        if (this.intro >= introLength) {
          this.phase = 'race';
          this.lights = -1;
          this.sound.play('go');
          this.remainder = this.intro - introLength;
          this.recording.clock = this.clock - this.remainder;
          el('race-live').innerText = 'Go!';
        }
      } else if (this.phase === 'race') {
        this.remainder += dt;
      } else this.after += dt;
      if (this.phase === 'race') {
        const controls = {
          steer: Number(this.held('right')) - Number(this.held('left')) || this.axis,
          brake: this.held('brake') || this.padBrake,
          pounce: this.pounce,
        };
        this.lookBack = this.held('look') || this.padLook;
        while (this.remainder >= GP.STEP - 1e-9 && !race.done) {
          this.recording.write(race.ticks, controls);
          race.step(controls);
          this.remainder -= GP.STEP;
          controls.pounce = this.pounce = false;
        }
        if (race.done) this.finished();
        else if (delta > 0 && race.time > 1 && this.profile.quality === 'auto') {
          this.samples.push(delta);
          if (this.samples.length === 85) {
            const interval = clockQuality(this.samples);
            if (interval > 0.028 && this.auto > 0.65) {
              this.auto = this.auto === 1 ? 0.78 : 0.615;
              this.view.setQuality(this.auto);
            }
            this.samples.length = 0;
          }
        }
      }
      for (const ev of race.queue) {
        this.sound.play(ev.type, ev.value);
        if (ev.type === 'zone')
          el('race-live').innerText = race.zone + (race.rivals.length ? ', position ' + race.rank : '');
      }
      this.view.renderRace(race, this.clock, dt, this.lights, this.after, race.queue, this.lookBack);
      this.hud.render(race, dt, this.lights, this.after, race.queue, this.lookBack);
      this.sound.drive(race, this.lights, this.after, this.view.buildings.cable.userData.cableCars);
      if (this.after > 5.2 && this.sound.started) this.sound.stop(0.91);
      const twist = race.p.air > 0.39 && race.p.flight > 1 && !race.p.spinning;
      $('#touch [data-control="pounce"]').classList.toggle('empty', !twist && (race.charges < 1 || race.cool > 0));
      race.queue.length = 0;
      if (this.phase === 'post' && this.after > 1.99) {
        this.phaseTo('results');
        el('result-title').focus({ preventScroll: true });
      }
      this.dirty = false;
    }
  }

  async function load() {
    try {
      if (!GP?.View || !GP.HUD || !GP.Sound) throw new Error('Missing game script');
      if (document.fonts) {
        const type = Promise.all([
          document.fonts.load('1000 60px "DM Sans"'),
          document.fonts.load('800 40px Fraunces'),
        ]);
        await Promise.race([type.catch(() => {}), new Promise((resolve) => setTimeout(resolve, 1550))]);
      }
      const track = GP.makeCourse();
      const touch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
      const view = new GP.View(el('world'), track, touch);
      const progress = $('.loader-line');
      const paint = (value) => {
        progress.style.setProperty('--built', String(value));
        progress.setAttribute('aria-valuenow', Math.round(value * 100));
      };
      let start = performance.now();
      await view.build(async (value) => {
        if (performance.now() - start < 16) return;
        paint(value);
        if (globalThis.scheduler?.yield) await globalThis.scheduler.yield();
        else await new Promise((resolve) => setTimeout(resolve, 0));
        start = performance.now();
      });
      paint(1);
      new Game(view);
    } catch (error) {
      console.warn('Kimi Grand Prix could not start.', error);
      document.querySelectorAll('#driving,#home,#results,.tools').forEach((n) => (n.hidden = true));
      el('loading').hidden = false;
      el('loading').classList.add('error');
      el('loading-message').innerText = 'The 3D race needs WebGL 2. You can still race car 77 in the classic game.';
    }
  }
  load();
})();
