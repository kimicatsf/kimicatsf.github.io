/* Watch the last run, jump to any moment and take a locally rendered photo. */
(() => {
  'use strict';
  const GP = KimiGP;
  const el = (id) => document.getElementById(id);
  const short = (t) => GP.timeText(t).split('.')[0];
  const { min, abs, round, sqrt } = Math;
  const speeds = [1, 0.5, 0.25, 2];

  function printPhoto(view, result, race) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const oldW = view.canvas.width,
      oldH = view.canvas.height;
    const a = view.width / view.height;
    const cap = view.compact ? 1920 : 2560;
    const w = round(min(cap, a * cap, sqrt((view.compact ? 2360000 : 3888000) * a)));
    const h = round(w / a);
    const unit = min(w, h * 1.78) / 1000;
    const border = round(unit * 22),
      footer = round(unit * 112);
    canvas.width = w + border * 2;
    canvas.height = h + border * 2 + footer;
    ctx.fillStyle = '#fff6e5';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // Draw into the current WebGL back buffer and copy it synchronously. This avoids
    // preserveDrawingBuffer and a second GL context during the actual race.
    try {
      view.renderer.setSize(w, h, false);
      view.renderer.render(view.scene, view.camera);
      ctx.drawImage(view.canvas, border, border, w, h);
    } finally {
      view.renderer.setSize(oldW, oldH, false);
      view.renderer.render(view.scene, view.camera);
    }
    ctx.save();
    ctx.translate(border, border + h);
    ctx.scale(unit, unit);
    const right = w / unit,
      ink = '#32241b';
    ctx.fillStyle = '#a5cfbd';
    ctx.fillRect(0, 0, right, 7);
    GP.wordmark(ctx, 78, 61, 156, ink);
    ctx.fillStyle = ink;
    ctx.textBaseline = 'middle';
    ctx.save();
    ctx.translate(174, 66);
    ctx.transform(1, 0, -0.137, 1, 0, 0);
    ctx.font = '1000 34px "DM Sans",sans-serif';
    ctx.fillText('GRAND PRIX', 0, 0, 196);
    ctx.restore();
    GP.check(ctx, (right - 104) * 0.5, 46, 104, 35, 3, ink, '#fff6e5');
    ctx.textAlign = 'right';
    ctx.font = '780 21px "DM Sans",sans-serif';
    ctx.fillText('NO. 77   /   ' + race.zone.toUpperCase(), right - 1, 41, 362);
    ctx.font = '950 33px "DM Sans",sans-serif';
    ctx.fillText(result.event.title + '   ' + GP.timeText(result.time), right, 80, 373);
    ctx.restore();
    return canvas;
  }
  class Replay {
    constructor(view, sound, notify) {
      this.view = view;
      this.sound = sound;
      this.notify = notify;
      this.active = false;
      this.playing = false;
      this.slider = el('playhead');
      this.bind();
    }
    start(result, recording) {
      this.playback = new GP.Playback(result, recording);
      this.director = new GP.Director(this.view.reduced);
      this.showAngle();
      this.active = true;
      this.view.reset(this.playback.race);
      this.sound.stop();
      this.sound.start(result.mode);
      el('duration').textContent = short(result.time);
      this.slider.max = result.time;
      this.speed = 0;
      el('replay-speed').textContent = '1×';
      this.after = 0;
      this.drag = null;
      this.dirty = true;
      this.uncover();
      this.setPlaying(!document.hidden);
    }
    close() {
      this.active = false;
      this.playing = false;
      this.drag = null;
      this.playback = null;
      this.sound.stop();
      this.sound.resume();
    }
    setPlaying(playing) {
      if (!this.active) return;
      this.playing = playing;
      this.uncover();
      const play = el('toggle-film');
      play.querySelector('use').setAttribute('href', playing ? '#i-pause' : '#i-play');
      play.setAttribute('aria-label', playing ? 'Pause replay' : 'Play replay');
      if (playing) {
        if (this.playback.race.done) this.seek(0);
        this.sound.resume();
      } else this.sound.suspend();
    }
    toggle() {
      this.setPlaying(!this.playing);
    }
    uncover() {
      this.visibleFor = 0;
      el('film').classList.remove('dim');
    }
    showAngle() {
      const name = this.director.name;
      el('angle').textContent = name;
      el('switch-angle').setAttribute('aria-label', 'Change view, currently ' + name);
      this.dirty = true;
    }
    changeView() {
      this.director.next();
      this.showAngle();
      this.uncover();
    }
    cycleSpeed() {
      this.speed = (this.speed + 1) % speeds.length;
      el('replay-speed').textContent = speeds[this.speed] + '×';
      this.uncover();
    }
    seek(t) {
      this.playback.seek(t);
      this.view.reset(this.playback.race);
      this.after = 0;
      this.dirty = true;
      this.uncover();
    }
    async photo() {
      if (!this.active) return;
      this.setPlaying(false);
      this.tick(0, true);
      try {
        const { result, race } = this.playback;
        const snap = printPhoto(this.view, result, race);
        const file = await new Promise((resolve) => snap.toBlob(resolve, 'image/jpeg', 0.96));
        if (!file) throw new Error();
        const link = document.createElement('a');
        link.href = URL.createObjectURL(file);
        link.download = 'Kimi-GP-' + result.event.id + '-' + race.ticks + '.jpg';
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(link.href), 30000);
        this.notify('Race photo ready!');
      } catch {
        this.notify('Photo unavailable. Try a screenshot instead.');
      }
    }
    bind() {
      const film = el('film');
      film.addEventListener('pointermove', () => this.uncover());
      film.addEventListener('focusin', () => this.uncover());
      el('toggle-film').addEventListener('click', () => this.toggle());
      el('switch-angle').addEventListener('click', () => this.changeView());
      el('replay-speed').addEventListener('click', () => this.cycleSpeed());
      el('postcard').addEventListener('click', () => this.photo());
      this.slider.addEventListener('input', () => {
        this.setPlaying(false);
        this.seek(+this.slider.value);
      });
      const area = el('orbit');
      area.addEventListener('pointerdown', (event) => {
        if (this.drag) return;
        area.setPointerCapture(event.pointerId);
        this.drag = {
          x: event.clientX,
          y: event.clientY,
          id: event.pointerId,
          hidden: film.classList.contains('dim'),
        };
        this.uncover();
      });
      area.addEventListener('pointermove', (event) => {
        if (event.pointerId !== this.drag?.id) return;
        const { x, y } = this.drag;
        const dx = event.clientX - x,
          dy = event.clientY - y;
        if (!this.drag.start && abs(dx) + abs(dy) < 5) return;
        this.drag.start ??= this.director.dragStart();
        this.director.drag(this.drag.start, dx / area.clientWidth, dy / area.clientHeight);
        this.showAngle();
      });
      area.addEventListener('pointerup', (event) => {
        if (event.pointerId !== this.drag?.id) return;
        if (!this.drag.start && !this.drag.hidden) this.toggle();
        this.drag = null;
      });
      area.addEventListener('lostpointercapture', () => (this.drag = null));
    }
    key(e) {
      if (e.code === 'Escape') el('end-replay').click();
      if (e.code === 'KeyC') this.changeView();
      if (e.code === 'Space' && !e.target.closest('button')) {
        e.preventDefault();
        this.toggle();
      }
      if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        e.preventDefault();
        this.setPlaying(false);
        this.seek(this.playback.cursor + (e.code === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? GP.STEP : 2));
      }
    }
    tick(dt, dirty) {
      if (!this.playing && !this.dirty && !dirty) return;
      this.dirty = false;
      const { playback, view, director, sound } = this;
      const { race } = playback;
      if (this.playing) {
        this.visibleFor += dt;
        if (this.visibleFor > 3.3) el('film').classList.add('dim');
      }
      const step = this.playing ? dt * speeds[this.speed] : 0;
      if (race.done) this.after += step;
      else playback.advance(step);
      // Re-use the clock at lights out, including cable cars passing at the same point.
      const clock = playback.recording.clock + playback.cursor + this.after;
      view.renderRace(race, clock, step, -1, 0, race.queue, false, director);
      if (this.playing) {
        for (const ev of race.queue) sound.play(ev.type, ev.value);
        sound.drive(race, -1, this.after, view.buildings.cable.userData.cableCars);
      }
      race.queue.length = 0;
      this.slider.value = playback.cursor;
      const stamp = short(playback.cursor);
      if (stamp !== this.stamp) {
        this.stamp = stamp;
        el('stamp').textContent = stamp;
        this.slider.setAttribute('aria-valuetext', stamp);
      }
      if (this.zone !== race.zone) {
        this.zone = race.zone;
        el('film-location').textContent = race.zone;
      }
      if (this.after >= 1.32 && this.playing) this.setPlaying(false);
    }
  }
  GP.Replay = Replay;
})();
