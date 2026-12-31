/* Time Trial challenges. The compact code is a list of control changes.
   A visitor who receives one drives against a local re-simulation of that run.
   No network calls, profile data or executable content. */
(() => {
  'use strict';
  const GP = KimiGP;
  const prefix = 'GP77-',
    version = 1;
  const maxTicks = 300 * 120,
    maxChars = 100000;
  const quantize = (value) => Math.round(GP.clamp(value, -1, 1) * 127) / 127;

  function pack(race, recording) {
    if (!race.done || !race.event.trial || race.ticks > maxTicks) return null;
    const ms = Math.round(race.time * 1000);
    const bytes = [version, race.ticks & 255, race.ticks >> 8, ms & 255, (ms >> 8) & 255, ms >> 16];
    let previous = 0;
    for (const { tick, steer, pounce, brake } of recording.moves) {
      const axis = steer === 0 ? 0 : steer === -1 ? 1 : steer === 1 ? 2 : 3;
      let value = ((tick - previous) << 4) | (pounce ? 8 : 0) | (brake ? 4 : 0) | axis;
      previous = tick;
      while (value >= 128) {
        bytes.push((value & 127) | 128);
        value >>>= 7;
      }
      bytes.push(value);
      if (axis === 3) bytes.push(Math.round(steer * 127) + 127);
    }
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return prefix + btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  }
  function unpack(track, text) {
    // Limit bytes, tick count and simulation effort independently. Treat the
    // claimed time as a consistency check only, never as an opponent's result.
    if (typeof text !== 'string' || text.length > maxChars + 2048) return null;
    const code = text.slice(text.lastIndexOf('#') + 1).trim();
    if (!code.startsWith(prefix) || code.length > maxChars) return null;
    const payload = code.slice(prefix.length);
    if (!/^[A-Za-z0-9_-]+$/.test(payload)) return null;
    let raw;
    try {
      raw = atob(payload.replaceAll('-', '+').replaceAll('_', '/'));
    } catch {
      return null;
    }
    const b = (i) => raw.charCodeAt(i);
    if (raw.length < 7 || b(0) !== version) return null;
    const ticks = b(1) + 256 * b(2),
      expected = b(3) + 256 * b(4) + 65536 * b(5);
    if (ticks < 4800 || ticks > maxTicks || raw.length > 6 + ticks * 2 + Math.floor(ticks / 8)) return null;
    const moves = [];
    let tick = 0,
      cursor = 6;
    while (cursor < raw.length) {
      let value = 0,
        shift = 0,
        part;
      do {
        if (shift > 14 || cursor >= raw.length) return null;
        part = b(cursor++);
        value |= (part & 127) << shift;
        shift += 7;
      } while (part & 128);
      const delta = value >>> 4;
      if (!moves.length ? delta !== 0 : delta === 0) return null;
      tick += delta;
      if (tick >= ticks) return null;
      const axis = value & 3;
      if (axis === 3 && (cursor >= raw.length || b(cursor) > 254)) return null;
      const steer = axis === 3 ? (b(cursor++) - 127) / 127 : [0, -1, 1][axis];
      moves.push({ tick, steer, brake: !!(value & 4), pounce: !!(value & 8) });
    }
    const r = new GP.Race(track, 2);
    for (let index = 0; r.ticks < ticks && !r.done;) {
      if (moves[index + 1]?.tick === r.ticks) index++;
      r.step(moves[index]);
      r.queue.length = 0;
    }
    if (!r.done || r.ticks !== ticks || Math.abs(Math.round(r.time * 1000) - expected) > 1) return null;
    return { time: r.time, tape: r.tape };
  }
  function shareText(code) {
    // Do not expose a computer's local paths or a development host.
    const { protocol, hostname, origin, pathname } = location;
    const publicSite =
      hostname === 'kimicatsf.com' || hostname === 'www.kimicatsf.com' || hostname === 'kimicatsf.github.io';
    if (protocol === 'https:' && publicSite && code.length < 7400) return origin + pathname + '#' + code;
    return code;
  }
  const el = (id) => document.getElementById(id);
  class Challenges {
    constructor(track, reset, start) {
      this.track = track;
      this.start = start;
      this.guest = null;
      const fragment = location.hash.slice(1);
      if (fragment.startsWith(prefix)) {
        this.guest = unpack(this.track, fragment);
        this.invalid = !this.guest;
      }
      el('load-ghost').addEventListener('click', () => {
        const guest = unpack(track, el('ghost-input').value);
        if (!guest) {
          el('ghost-status').textContent = 'That run couldn’t be read. Paste the full GP77 code or link.';
          return;
        }
        this.guest = guest;
        el('challenges').close();
        start();
      });
      el('clear-ghost').addEventListener('click', () => {
        this.guest = null;
        el('challenges').close();
        if (location.hash.startsWith('#' + prefix)) {
          try {
            history.replaceState(null, '', location.pathname + location.search);
          } catch {}
        }
        reset();
      });
      el('copy-ghost').addEventListener('click', async () => {
        const text = el('ghost-output');
        try {
          await navigator.clipboard.writeText(text.value);
          el('copy-ghost').textContent = 'Copied!';
        } catch {
          text.hidden = false;
          text.focus();
          text.select();
          text.setSelectionRange(0, text.value.length);
          el('ghost-status').textContent = 'Copy the selected text to send your ghost.';
        }
      });
    }
    show(personal, wins) {
      GP.familyGrid(wins, (entry) => {
        const guest = GP.raceFamily(this.track, wins, entry);
        if (!guest) {
          el('family-note').textContent = 'This run is unavailable. Try again after refreshing.';
          return;
        }
        this.guest = guest;
        el('challenges').close();
        this.start();
      });
      el('ghost-status').textContent = '';
      el('ghost-input').value = '';
      el('ghost-output').hidden = true;
      const code = personal?.code;
      const sharing = code && code.startsWith(prefix);
      el('copy-ghost').hidden = !sharing;
      el('personal-ghost').textContent = sharing
        ? 'Your best  ·  ' + GP.timeText(personal.time)
        : 'Finish a Time Trial to set a ghost.';
      if (sharing) {
        const text = shareText(code);
        el('ghost-output').value = text;
        el('copy-ghost').textContent = text === code ? 'Copy my code' : 'Copy race link';
      }
      el('clear-ghost').hidden = !this.guest;
      if (this.guest)
        el('clear-ghost').textContent =
          'Remove ' + (this.guest.family?.name || 'guest') + '  ·  ' + GP.timeText(this.guest.time);
    }
  }
  Object.assign(GP, { packGhost: pack, unpackGhost: unpack, quantize, Challenges });
})();
