import { FINISHES, discoveries, finishSummary, keyFor } from './core/club.mjs';
import { DYNAMICS, GHOST_BYTES } from './core/tape.mjs';

// Nothing is sent. Keep short records independent of larger command tapes,
// so a full or disabled storage area cannot interrupt play.
const profileKey = 'kimi.coast.records.' + DYNAMICS;
const keys = [];
for (const coach of [true, false]) {
  keys.push(keyFor({ mode: 'trial' }, coach));
  for (const mode of ['sprint', 'prix'])
    for (let level = 0; level <= 2; level++)
      for (const wet of [false, true]) keys.push(keyFor({ mode, level, wet }, coach));
  for (let id = 0; id < 9; id++) keys.push(keyFor({ leg: { id } }, coach));
}
function integer(v, n = 1e8) {
  return Number.isInteger(v) && v >= 0 && v <= n ? v : 0;
}
function number(v, n = 1e8) {
  return Number.isFinite(v) && v > 0 && v < n ? v : 0;
}
function parse(data = {}) {
  const stats = {};
  for (const key of keys) {
    const row = data?.stats?.[key];
    if (!row || !integer(row.races)) continue;
    stats[key] = {
      races: integer(row.races),
      wins: integer(row.wins),
      time: number(row.time),
      rank: integer(row.rank, 7),
      lap: number(row.lap),
      top: number(row.top, 112),
    };
  }
  const stamps = Array.from({ length: 9 }, (_, i) => integer(data?.stamps?.[i], 3));
  const available = FINISHES.map(({ id, goal }) => !goal || data?.available?.[id] === true);
  const scheme = integer(data?.scheme, FINISHES.length - 1);
  const distance = number(data?.distance, 1e12);
  const top = number(data?.top, 112);
  const finishes = integer(data?.finishes);
  const wins = integer(data?.wins);
  return { available, scheme: available[scheme] ? scheme : 0, stamps, stats, top, distance, finishes, wins };
}

function encode(bytes) {
  let text = '';
  for (let i = 0; i < bytes.length; i += 12288) text += String.fromCharCode(...bytes.subarray(i, i + 12288));
  return btoa(text);
}
function decode(text) {
  if (!text || typeof text !== 'string' || text.length > Math.ceil(GHOST_BYTES / 3) * 4) return null;
  const data = atob(text);
  const bytes = new Uint8Array(data.length);
  for (let i = 0; i < bytes.length; i++) bytes[i] = data.charCodeAt(i);
  return bytes;
}
export function storage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export class Journal {
  constructor(area = storage()) {
    this.saved = new WeakMap();
    this.local = area;
    this.cache = {};
    this.persistent = !!area;
    let data = null;
    try {
      data = JSON.parse(area?.getItem(profileKey) ?? 'null');
    } catch {
      data = null;
    }
    this.data = parse(data);
  }
  get scheme() {
    return this.data.scheme;
  }
  get medals() {
    return this.data.stamps.filter(Boolean).length;
  }
  best(r, coach = false) {
    return this.data.stats[keyFor(r, coach)] ?? null;
  }
  choose(id) {
    if (!Number.isInteger(id) || !this.data.available[id]) return false;
    this.data.scheme = id;
    this.commit();
    return true;
  }
  commit() {
    if (!this.local) return;
    try {
      this.local.setItem(profileKey, JSON.stringify(this.data));
    } catch {
      this.persistent = false;
    }
  }
  readLap(coach = false) {
    const key = profileKey + (coach ? '.training' : '.ghost');
    if (this.cache[key]) return this.cache[key];
    try {
      const bytes = decode(this.local?.getItem(key));
      if (bytes) this.cache[key] = bytes;
      return bytes;
    } catch {
      return null;
    }
  }
  remember(session) {
    const key = profileKey + (session.usedCoach ? '.training' : '.ghost');
    let bytes;
    try {
      bytes = session.tape.ghost(session.race.duration + session.race.endTick);
    } catch {
      return false;
    }
    this.cache[key] = bytes;
    if (this.local)
      try {
        this.local.setItem(key, encode(bytes));
      } catch {
        this.persistent = false;
      }
    return true;
  }
  finish(session) {
    if (this.saved.has(session)) return this.saved.get(session);
    const report = finishSummary(session);
    if (!report) return null;
    if (report.rewinds) {
      Object.assign(report, { previous: 0, pb: false, ghost: false, unlocked: [] });
      this.saved.set(session, report);
      return report;
    }
    const { data } = this;
    const { race, log } = session;
    const record = (data.stats[report.key] ??= { races: 0, wins: 0, time: 0, top: 0, rank: 0, lap: 0 });
    report.previous = record.time;
    const qualifies = report.clean || report.mode === 'sprint' || report.mode === 'prix';
    const quicker = report.time > 0 && (!record.time || report.time < record.time);
    record.races++;
    data.finishes++;
    record.top = Math.max(record.top, report.peak);
    data.top = Math.max(data.top, record.top);
    data.distance += race.you.path;
    if (report.win) {
      record.wins++;
      data.wins++;
    }
    record.rank = Math.min(report.rank, record.rank || Infinity);
    if (log.best) record.lap = Math.min(log.best.duration, record.lap || Infinity);
    report.pb = qualifies && quicker;
    if (report.pb) record.time = report.time;
    report.ghost = report.pb && report.mode === 'trial' && this.remember(session);
    if (race.leg) data.stamps[race.leg.id] = Math.max(report.tier, data.stamps[race.leg.id]);
    report.unlocked = discoveries(session, report, data.stamps).filter((id) => !data.available[id]);
    for (const id of report.unlocked) data.available[id] = true;
    this.saved.set(session, report);
    this.commit();
    return report;
  }
}
