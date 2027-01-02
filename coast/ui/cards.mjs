import { action, back, bands, button, link, timer, two } from './kit.mjs';
import { sizeButton } from './home.mjs';
import { download } from './files.mjs';
import {
  MAX_CARD,
  writeCard,
  raceCard,
  missing,
  oversized,
  incompatible,
  invalid,
  broken,
} from '../core/postcard.mjs';
import { Trip, stops } from '../view/trip.mjs';
import { wrap } from '../core/math.mjs';
import { impression, inkReady } from './letterpress.mjs';

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
const messages = [missing, oversized, incompatible, invalid, broken];
const captions = {
  last: 'This lap',
  best: 'My best',
  guest: 'Visitor',
  demo: 'Sunny’s lap',
};
function sources(g) {
  if (g.report) return ['last'];
  const ids = [];
  if (g.journal.readLap(g.p.braking, g.p.wet)) ids.push('best');
  if (g.guest) ids.push('guest');
  return ids.length ? ids : ['demo'];
}

export function cards(g) {
  const list = sources(g);
  const live = !!g.report;
  return `<section class="screen cards" aria-label="Lap cards">
  <header class="card-top">${back()}<h2>${bands}Lap cards</h2>${sizeButton()}</header>
  <div class="card-press">
    <div class="card-stage">
       <canvas width="1440" height="1800" aria-label="Lap photograph and timing slip"></canvas>
       <div class="card-wait" role="status"><span></span><b><i></i></b></div>
    </div>
  </div>
  <div class="card-desk" data-scroll>
    <div class="card-details">
    <div class="card-tabs" role="group" aria-label="Recording">
       ${Object.entries(captions)
         .map(
           ([k, label]) =>
             `<button data-act="source-${k}" data-choice="${k}" ${list.includes(k) ? '' : 'hidden'}>${label}</button>`,
         )
         .join('')}
    </div>
    <h3 class="card-time">–:––.–––</h3>
    <p class="card-task"></p>
    <div class="card-place" role="group" aria-label="Picture location">
     ${button('prior-shot', 'left', 'Previous location')}
     <button data-act="next-place" data-step="postmark"><small></small><span></span></button>
     ${button('next-shot', 'right', 'Next location')}
    </div>
    <div class="card-commands">
    ${action('save-card', 'Save PNG', '', 'download')}
    ${action('race-card', 'Race this lap')}
    ${link('watch-card', 'replay', '<span>Watch lap</span>', 'aria-label="Watch lap"')}
    </div>
    ${
      live
        ? ''
        : `<div class="card-drop">
       ${link('load-card', 'folder', 'Open a lap card', 'data-default')}
       <input type="file" hidden accept=".png,image/png" aria-label="Open the original PNG"/>
       <span>Or drop the original PNG here.</span>
     </div>`
    }
    <small class="card-terms">The PNG carries the driving inputs. Nothing is uploaded.</small>
    </div>
  </div>
 </section>`;
}

export function acceptCards(g) {
  const root = g.dom.game;
  const supports = () =>
    !g.failed && !g.starting && (['home', 'events'].includes(g.scene) || (g.scene === 'cards' && !g.report));
  const files = (e) => e.dataTransfer?.types?.includes('Files');
  const end = () => root.classList.remove('dropping');
  root.addEventListener('dragover', (e) => {
    if (!files(e)) return;
    e.preventDefault();
    if (supports()) {
      root.classList.add('dropping');
      e.dataTransfer.dropEffect = 'copy';
    } else e.dataTransfer.dropEffect = 'none';
  });
  root.addEventListener('dragleave', (e) => {
    if (!root.contains(e.relatedTarget)) end();
  });
  root.addEventListener('drop', (e) => {
    end();
    if (!files(e)) return;
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file || !supports()) return;
    if (g.scene === 'cards') g.cards.read(file);
    else {
      g.cardFile = file;
      g.open('cards');
    }
  });
}

export class Cards {
  constructor(g) {
    this.g = g;
    this.index = g.cardIndex ?? 0;
    this.choice = null;
    this.live = !!g.report;
    this.serial = 0;
  }
  hook() {
    const el = (this.el = this.g.dom.surface.querySelector('.cards'));
    const q = (s) => el.querySelector(s);
    this.ui = {
      picture: q('canvas'),
      status: q('.card-wait'),
      top: q('.card-wait span'),
      progress: q('.card-wait i'),
      time: q('.card-time'),
      message: q('.card-task'),
      count: q('.card-place small'),
      name: q('.card-place span'),
      file: q('input'),
      save: q('[data-act="save-card"]'),
      race: q('[data-act="race-card"]'),
      watch: q('[data-act="watch-card"]'),
      load: q('[data-act="load-card"]'),
    };
    this.ui.file?.addEventListener('change', () => {
      const item = this.ui.file.files?.[0];
      this.ui.file.value = '';
      if (item) this.read(item);
    });
    const file = this.g.cardFile;
    this.g.cardFile = null;
    if (file) this.read(file);
    else this.pick(this.selected());
  }
  selected() {
    const ids = sources(this.g);
    return ids.includes(this.g.cardChoice) ? this.g.cardChoice : ids[0];
  }
  close() {
    this.serial++;
    this.trip?.close();
    if (!this.g.failed) this.g.drive?.apply();
  }
  get mine() {
    return this.choice === 'best' || this.choice === 'last';
  }
  state(message = null, fraction = 0) {
    const { ui } = this;
    const wait = (this.busy = !!message);
    ui.picture.setAttribute('aria-busy', String(wait));
    this.el.classList.toggle('printing', wait);
    ui.status.hidden = !wait;
    ui.top.textContent = message ?? '';
    ui.progress.style.transform = 'scaleX(' + fraction + ')';
    ui.save.disabled = ui.race.disabled = ui.watch.disabled = wait || !this.trip;
    ui.save.hidden = !this.mine;
    ui.race.hidden = this.live;
    if (ui.load) {
      ui.load.disabled = !!(this.incoming || this.encoding);
      if (this.trip || !this.incoming)
        ui.load.toggleAttribute('data-default', !this.mine && this.choice !== 'guest');
    }
    ui.save.toggleAttribute('data-default', this.mine);
    ui.race.toggleAttribute('data-default', this.choice === 'guest');
  }
  labels() {
    const { g, ui } = this;
    const list = sources(g);
    const selected = this.choice ?? this.selected();
    const secondary = selected === 'best';
    const place = this.el.querySelector(secondary ? '.card-drop' : '.card-commands');
    if (ui.watch.parentNode !== place) place.append(ui.watch);
    this.el.classList.toggle('library', secondary);
    for (const b of this.el.querySelectorAll('[data-choice]')) {
      const id = b.dataset.choice;
      b.hidden = !list.includes(id);
      b.disabled = this.incoming || list.length === 1;
      b.setAttribute('aria-pressed', id === selected);
      if (id === 'best' && g.p.braking) b.textContent = 'Best with coach';
    }
    this.el.classList.toggle('multiple', list.length > 1);
    ui.count.textContent = two(this.index + 1) + ' / ' + two(stops.length);
    ui.name.textContent = stops[this.index].name;
    ui.picture.setAttribute(
      'aria-label',
      'Time Trial at ' + stops[this.index].name + ' with sector times and speed over the lap',
    );
    ui.message.textContent =
      selected === 'guest'
        ? (g.guest.tape.options.wet ? 'Wet' : 'Dry') +
          ' lap. The game measured it by driving it again. Race this card to match its road conditions.'
        : selected === 'demo'
          ? 'Race Sunny, or open a friend’s card. Finish a clean Time Trial to make your own.'
          : 'Send the original PNG as a file. A friend can drop it on the title screen to race your ghost.';
  }
  async pick(id) {
    if (this.incoming || this.encoding || !sources(this.g).includes(id)) return;
    const g = this.g;
    const n = ++this.serial;
    this.choice = id;
    if (!this.live) g.cardChoice = id;
    this.rendering = false;
    this.trip?.close();
    this.trip = null;
    this.labels();
    this.state('Reading lap…', 0.12);
    this.ui.time.textContent = '–:––.–––';
    try {
      const read =
        id === 'last' ? { trace: g.session.log.now, tape: g.session.tape } : g.rival(id === 'demo' ? 1 : id);
      const [run, ready, mark] = await Promise.all([read, g.loadWorld(), inkReady()]);
      if (n !== this.serial || !ready) return;
      this.mark = mark;
      this.trip = new Trip(g.drive, run, this.mine ? g.journal.scheme : 0);
      this.ui.time.textContent = timer(run.trace.duration);
      this.expose();
    } catch {
      if (n !== this.serial) return;
      this.state();
      this.ui.message.textContent = 'Couldn’t open this lap. Try another card or drive a new Time Trial.';
    }
  }
  async read(file) {
    if (this.live || this.incoming || this.encoding) return;
    const { g } = this;
    const n = ++this.serial;
    this.incoming = true;
    this.rendering = false;
    this.trip?.close();
    this.labels();
    this.state('Reading card…', 0.021);
    try {
      if (file.size >= MAX_CARD) throw Error(oversized);
      const bytes = new Uint8Array(await file.arrayBuffer());
      const candidate = await raceCard(g.road, bytes, async (x) => {
        if (n !== this.serial) throw new globalThis.DOMException('Closed', 'AbortError');
        this.state('Driving the lap…', x);
        await frame();
      });
      if (n !== this.serial) return;
      this.incoming = false;
      g.guest = candidate;
      g.p.rival = 'guest';
      g.event = 'trial';
      g.previewLap = { id: 'guest', time: candidate.duration, wet: candidate.tape.options.wet };
      g.audio.cue('confirm');
      await this.pick('guest');
    } catch (err) {
      if (n !== this.serial) return;
      this.incoming = false;
      g.toast(messages.includes(err?.message) ? err.message : missing, 4400);
      this.pick(this.selected());
    }
  }
  expose() {
    const { g, trip } = this;
    this.labels();
    this.state('Developing…', 0.02);
    trip.expose(this.index, g.p);
    this.rendering = true;
  }
  move(by = 1) {
    if (!this.trip || this.incoming || this.encoding) return;
    this.index = this.g.cardIndex = wrap(this.index + by, stops.length);
    this.expose();
    this.g.audio.cue('tick');
  }
  run() {
    if (!this.rendering) return;
    const { ui, trip, g } = this;
    if (!trip.advance()) {
      ui.progress.style.transform = 'scaleX(' + trip.progress + ')';
      return;
    }
    this.rendering = false;
    impression(ui.picture, {
      lap: trip.lap,
      mark: this.mark,
      image: trip.image,
      imperial: g.p.imperial,
      location: trip.place,
      wet: trip.view.race.wet,
      coach: this.choice === 'last' ? g.session.usedCoach : this.choice === 'best' && g.p.braking,
    });
    this.el.classList.add('printed');
    this.state();
    if (g.nav.active && (!g.nav.choice() || g.nav.key() === 'back')) g.nav.focus(g.nav.prefer(), false);
  }
  async save() {
    if (!this.mine || this.busy || !this.trip) return;
    const { g, ui, trip } = this;
    const token = this.serial;
    this.encoding = true;
    this.state('Printing…', 0.94);
    g.audio.cue('shutter');
    try {
      const blob = await new Promise((resolve) => ui.picture.toBlob(resolve, 'image/png'));
      const image = new Uint8Array(await blob.arrayBuffer());
      if (token !== this.serial) return;
      const r = g.session?.race;
      const commands = trip.view.tape.ghost(this.live ? r.endTick + r.duration : undefined);
      const file = writeCard(image, commands);
      const clock = timer(trip.lap.duration).replace(/\D/g, '');
      download(
        new Blob([file], { type: 'image/png' }),
        'Kimi_Lap_' + clock + '_' + two(this.index + 1) + '.png',
      );
      g.audio.cue('confirm');
      g.toast('Lap card ready. Keep the original PNG.');
    } catch {
      if (token === this.serial) g.toast('Couldn’t write this lap card. Try again.');
    } finally {
      this.encoding = false;
      if (token === this.serial) this.state();
    }
  }
  act(name) {
    const { g, ui } = this;
    if (name === 'load-card') return ui.file?.click();
    if (name === 'pause') return g.back();
    if (name.startsWith('source-')) return this.pick(name.slice(7));
    if (name === 'camera' || name === 'next-place' || name === 'next-shot') return this.move();
    if (name === 'prior-shot') return this.move(-1);
    if (this.busy || !this.trip) return;
    if (name === 'watch-card') {
      g.drive.watch(null, this.trip.view);
      return g.open('replay', name);
    }
    if (name === 'save-card') return this.save();
    if (name === 'race-card' && !this.live) {
      g.p.wet = this.trip.view.race.wet;
      g.p.rival = this.choice === 'demo' ? 1 : this.choice;
      g.event = 'trial';
      g.back();
      if (g.scene === 'home') g.open('events', 'events');
      return g.launch('trial');
    }
  }
}
