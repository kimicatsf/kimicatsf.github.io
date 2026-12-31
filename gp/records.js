/* A visitor's nine enamel pins. Only the live finish handler awards them. */
(() => {
  'use strict';
  const GP = KimiGP;
  const pins = [
    {
      id: 'flag',
      name: 'Checkered flag',
      hue: 'iris',
      test: () => true,
      clue: 'Finish a race in any event.',
      art: '<path d="M-14 17v-32h28V7h-28"/><path fill="currentColor" stroke="none" d="M-13-15H0v11h-13ZM0-4h14V7H0Z"/>',
    },
    {
      id: 'launch',
      name: 'Fast paws',
      hue: 'honey',
      test: (r) => r.perfect,
      clue: 'Pounce just as the lights go out for a perfect start.',
      art: '<path fill="currentColor" d="M-2-17h13L1-3h12L-7 18l5-14h-12Z"/>',
    },
    {
      id: 'twist',
      name: 'Four paws',
      hue: 'ear',
      test: (r) => r.flips > 0,
      clue: 'Hit an orange ramp. Pounce in the air to land a cat twist.',
      art: '<use href="#i-paw" transform="translate(-15 -15) scale(1.25) rotate(21 12 12)"/><path d="M-15-4q-2 9 7 17m17-26q7 4 8 11" stroke-width="2.6"/>',
    },
    {
      id: 'drift',
      name: 'Sideways',
      hue: 'ear',
      test: (r) => r.maxDrift === 3,
      clue: 'Hold brake while steering into a long turn until you see Max drift.',
      art: '<path d="M-16 14C-14-2 9 1 4-16M-4 15C-2 1 20 4 15-15M-17-3l10-10m-10 1 1-4 4 1" />',
    },
    {
      id: 'lucky',
      name: 'Triple seven',
      hue: 'honey',
      test: (r) => r.sevens === 3,
      clue: 'Collect all three gold sevens in one race.',
      art: '<path d="M-17-7h9l-8 14M-5-8H6L-3 8M9-7h9L10 7" stroke-width="4.8"/>',
    },
    {
      id: 'bay',
      name: 'Top cat',
      hue: 'iris',
      test: (r) => r.mode === 0 && r.rank === 1,
      clue: 'Come first in Bay Rush.',
      art: '<path d="M-17 11h34M-12 15v-29m24 29v-29M-17-4l5-8C-6 0 6 0 12-12l5 8M-5 0v11M5 0v11"/>',
    },
    {
      id: 'sun',
      name: 'Sun chaser',
      hue: 'honey',
      test: (r) => r.mode === 1 && r.rank === 1,
      clue: 'Beat the faster field in Golden Hour.',
      art: '<path d="M-18 4h36M-12 11h24M-10 4a10 10 0 0 1 20 0M0-16v4m11 3 3-3m-25 3-3-3"/>',
    },
    {
      id: 'ghost',
      name: 'Déjà mew',
      hue: 'iris',
      test: (r, old) => r.event.trial && old > r.time,
      clue: 'Race in Time Trial twice or more and beat your own ghost.',
      art: '<path d="M-13 15V0l-1-14 9 5q5-2 10 0l9-5-1 14v15l-7-4-6 4-6-4Z"/><path d="M-6-1v1m12-1v1" stroke-width="4"/>',
    },
    {
      id: 'night',
      name: 'Night shift',
      hue: 'ear',
      test: (r) => r.event.hunt && r.rank === 1 && r.fish >= 77,
      clue: 'Collect at least 77 fish and win Midnight Zoomies.',
      art: '<path d="M1-16A16 16 0 1 0 16 6Q-4 10 1-16Z"/><path d="M11-13v8m-4-4h8"/>',
    },
  ];
  function readRecords(data) {
    const ids = Array.isArray(data.pins) ? data.pins : [];
    const count = (n) => (Number.isSafeInteger(n) && n >= 0 ? n : 0);
    return {
      pins: pins.filter((p) => ids.includes(p.id)).map((p) => p.id),
      starts: count(data.starts),
      wins: count(data.wins),
      snacks: count(data.snacks),
    };
  }
  function award(profile, race, old) {
    if (!race.done) return [];
    const fresh = pins.filter((p) => !profile.pins.includes(p.id) && p.test(race, old)).map((p) => p.id);
    profile.pins = pins.map((pin) => pin.id).filter((id) => profile.pins.includes(id) || fresh.includes(id));
    profile.starts++;
    if (!race.event.trial && race.rank === 1 && (!race.event.hunt || race.fish >= 77)) profile.wins++;
    profile.snacks += race.fish;
    return fresh;
  }

  // All shapes are painted here. User storage contributes pin IDs and numbers only.
  function pinArt(pin) {
    return (
      '<svg class="pin" aria-hidden="true" viewBox="-36 -36 72 72" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">' +
      '<circle cx="0" cy="1.6" r="31" fill="currentColor"/><circle r="31" fill="var(--metal)" stroke-width="2.6"/>' +
      '<circle r="25.4" fill="var(--milk)" stroke-width="1.6"/><circle r="22.8" fill="var(--metal)" stroke="none" />' +
      '<path d="M-20-20Q-10-30 5-28" stroke="var(--milk)" stroke-width="1.5"/>' +
      pin.art +
      '</svg>'
    );
  }
  const el = (id) => document.getElementById(id);
  class Records {
    constructor(profile, sound) {
      this.profile = profile;
      this.sound = sound;
      this.unseen = [];
      this.buttons = pins.map((pin, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.innerHTML = pinArt(pin);
        button.style.setProperty('--enamel', 'var(--' + pin.hue + ')');
        const label = document.createElement('span');
        label.textContent = pin.name;
        button.appendChild(label);
        button.addEventListener('click', () => {
          this.sound.play('ui');
          this.choose(index);
        });
        el('pins').appendChild(button);
        return button;
      });
    }
    mark(newPins) {
      this.unseen.push(...newPins);
      const count = this.unseen.length;
      el('new-pins').hidden = !count;
      el('new-pins').textContent = count;
      el('records').setAttribute('aria-label', 'Trophy case' + (count ? ', ' + count + ' new' : ''));
    }
    show() {
      const p = this.profile;
      el('pins-total').textContent = p.pins.length + ' / ' + pins.length;
      el('reward').textContent =
        p.pins.length === pins.length
          ? 'Nine Lives paint unlocked in the garage.'
          : 'Earn all nine pins to unlock the Nine Lives paint.';
      for (const [index, button] of this.buttons.entries()) {
        const pin = pins[index],
          earned = p.pins.includes(pin.id);
        button.classList.toggle('earned', earned);
        button.setAttribute('aria-label', pin.name + (earned ? ', earned' : ', unearned') + '. ' + pin.clue);
        button.title = pin.clue;
      }
      const first = this.unseen[0] || pins.find((pin) => !p.pins.includes(pin.id))?.id || 'night';
      this.choose(pins.findIndex((pin) => pin.id === first));
      this.unseen = [];
      this.mark([]);
      const bests = el('personal-bests');
      bests.replaceChildren();
      for (const [i, event] of GP.events.entries()) {
        const row = document.createElement('div');
        const dt = document.createElement('dt'),
          dd = document.createElement('dd');
        dt.textContent = event.title;
        dd.textContent = p.best[i] ? GP.timeText(p.best[i]) : '—';
        row.append(dt, dd);
        bests.appendChild(row);
      }
      for (const id of ['starts', 'wins', 'snacks']) el('total-' + id).textContent = p[id].toLocaleString();
    }
    choose(index) {
      this.buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
      const pin = pins[index];
      el('pin-name').textContent = pin.name + (this.profile.pins.includes(pin.id) ? '  ✓' : '');
      el('pin-clue').textContent = pin.clue;
    }
  }
  Object.assign(GP, { pins, award, readRecords, Records });
})();
