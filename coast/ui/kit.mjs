const paths = {
  rain: 'M5.5 12a4.4 4.4 0 0 1 1-8.55A6.2 6.2 0 0 1 17.9 6a3.6 3.6 0 1 1 .03 7.2H17M8 11.8 6.8 15m6.05-3.2L11.6 15m4.6 1.5L15 20m-4-1-1 2.6M5.6 18l-.8 2.3',
  cards:
    'M2 4.5h20v15H2ZM14.5 8v8M17.7 8h1.7m-1.7 3h1.7m-1.7 3h1.7M4.5 15l2.8-4 1.8 2.5 1.7-1.7 1.4 2.2M6 8.5h.1',
  folder: 'M3 9V5h6l2 2h9v2M2 10h20l-2 9H4ZM12 11.5V17m-2.5-2.5L12 17l2.5-2.5',
  arrow: 'M3.5 12H20M13.5 5.5 20 12l-6.5 6.5',
  back: 'M20.5 12H4M10.5 5.5 4 12l6.5 6.5',
  right: 'm9 5.75 6.25 6.25L9 18.25',
  left: 'm15 5.75-6.25 6.25L15 18.25',
  keyboard:
    'M3 5h18q1 0 1 1v12q0 1-1 1H3q-1 0-1-1V6q0-1 1-1Zm3 3.5h.22m3.6 0h.22m3.6 0h.22m3.6 0h.22M6 12h.22m3.6 0h.22m3.6 0h.22m3.6 0h.22M8 15.5h8',
  touch:
    'M7.3 14.7 5.2 12a1.75 1.75 0 0 0-2.36 2.3L7 20c1.3 2 2.4 2 4.5 2h4Q20 22 20 17v-5a1.6 1.6 0 0 0-3.2 0v1-3a1.6 1.6 0 0 0-3.2 0v2-3a1.6 1.6 0 0 0-3.2 0v2-5a1.55 1.55 0 0 0-3.1 0v8.7ZM4.5 8A4.8 4.8 0 1 1 13 5',
  close: 'M5.25 5.25 18.75 18.75M18.75 5.25 5.25 18.75',
  wind: 'M12 5v14L3 12ZM21 5v14l-9-7Z',
  next: 'M5 5v14l11-7ZM19 5v14',
  previous: 'M19 5v14L8 12ZM5 5v14',
  volume: 'M3 8.5h3.8L12 4v16l-5.2-4.5H3ZM15.5 8.75a4.9 4.9 0 0 1 0 6.5M18 5.5a8.6 8.6 0 0 1 0 13',
  mute: 'M3 8.5h3.8L12 4v16l-5.2-4.5H3ZM16 9.5l5 5M21 9.5l-5 5',
  thirds: 'M3 4H21V20H3ZM9 4V20M15 4V20M3 9.33H21M3 14.67H21',
  scope: 'M3 9V4h5m8 0h5v5m0 6v5h-5M8 20H3v-5M8.6 12a3.4 3.4 0 1 1 6.8 0 3.4 3.4 0 0 1-6.8 0Z',
  pan: 'M2 12H22M12 2v20m-3-17 3-3 3 3m4 4 3 3-3 3M9 19l3 3 3-3M5 9l-3 3 3 3',
  orbit:
    'M17 8.5l4 2 1-4m-1 4c-3-5-18-4-19 2-.5 3.3 4 5.8 10 5.8s10-2.5 10-5.8M9.5 10a2.5 2.5 0 1 1 5 0 2.5 2.5 0 0 1-5 0Z',
  tune: 'M2.5 5H6m5 0h10.5M2.5 12h11m5 0h3m-19 7H8m5 0h8.5M6 5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0Zm7.5 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0ZM8 19a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0Z',
  full: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  small: 'M4 9h5V4m6 0v5h5m0 6h-5v5m-6 0v-5H4',
  dusk: 'M20.9 14.4a9 9 0 0 1-11.4-11.3 9 9 0 1 0 11.4 11.3ZM17.5 2v5M15 4.5h5',
  sunrise: 'M2 17h20M5.5 21h13M6 17a6 6 0 0 1 12 0M12 7V3M5.3 9.4 3.4 7.5m15.3 1.9 1.9-1.9',
  fog: 'M2 14h20M6 18h12M3 21.5h18M6 10a6.1 6.1 0 0 1 12 0M12 2V1M3 4l1.3 1.2M21 4l-1.3 1.2',
  day: 'M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0ZM12 1v2m0 18v2M1 12h2m18 0h2M4.3 4.3l1.4 1.4m12.6 12.6 1.4 1.4m0-15.4-1.4 1.4M5.7 18.3l-1.4 1.4',
  camera:
    'M3.6 7H7l1.7-3h6.6L17 7h3.4A1.6 1.6 0 0 1 22 8.6v9.8a1.6 1.6 0 0 1-1.6 1.6H3.6A1.6 1.6 0 0 1 2 18.4V8.6A1.6 1.6 0 0 1 3.6 7ZM8 13a4 4 0 1 0 8 0 4 4 0 1 0-8 0Z',
  race: 'M7 3h10v5q0 7-5 7T7 8ZM7 5H2q0 6 5.5 6.5M17 5h5q0 6-5.5 6.5M12 15v4m-4 2h8M10 21l2-2 2 2',
  garage: 'M2 20V6.5L12 3l10 3.5V20h-4V9H6v11ZM6 12h12M6 15h12M6 18h12',
  wheel:
    'M2.5 12a9.5 9.5 0 1 0 19 0 9.5 9.5 0 1 0-19 0ZM3 11q9-3 18 0M3 13q6.8-.1 7.6 8.1m10.4-8.1q-6.8-.1-7.6 8.1M12 13h.01',
  pad: 'M7 5h10c4 0 5.5 10.6 5 12.9-.8 3.1-3.1 2.4-6-1.9H8c-2.9 4.3-5.2 5-6 1.9C1.5 15.6 3 5 7 5ZM5 10.5h5M7.5 8v5M15 11.7h.3m2.5-2.5h.3',
  lock: 'M5 10h14v11H5ZM8 10V7a4 4 0 1 1 8 0v3M12 15v1.7',
  ok: 'm4.5 12 5 5 10-10',
  clock: 'M4 13.5a8 8 0 1 0 16 0 8 8 0 1 0-16 0ZM10 2h4m-2 0v3m5.9 2.5L20 5.4m-8 8.1 3.5-3.3',
  film: 'M3 5h18v14H3ZM3 9h18M3 15h18M8 5v4m8-4v4M8 15v4m8-4v4',
  lens: 'M2 5.5h13v13H2ZM15 10l7-4v12l-7-4',
  pivot: 'm12 3 9 9-9 9-9-9Z',
  ghost: 'M5 21V9a7 7 0 0 1 14 0v12l-3.5-3L12 21l-3.5-3ZM9.5 9v2m5-2v2',
  hidden: 'M2 12q10-14 20 0M5 9 3 6m9-.5v-3M19 9l2-3M3 15q9 12 18 0',
  replay: 'M3 5v6h6m-6 0a9 9 0 1 1 2.4 7M10 9v6l5-3Z',
  restart: 'M3 4v7h7M3 11a9 9 0 1 1 2.4 7',
  home: 'M2 11 12 2l10 9M5 9v12h5v-7h4v7h5V9',
  pause: 'M8 5v14M16 5v14',
  play: 'M7 4v16l13-8Z',
  info: 'M2.5 12a9.5 9.5 0 1 0 19 0 9.5 9.5 0 1 0-19 0ZM12 11v5.5m0-9V8',
  reset: 'M5 17h14v3h2v-7l-1.6-2.1-2.5-6H7.1l-2.5 6L3 13v7h2ZM6 14h2m8 0h2M4.6 10.9h14.8M4 8H2m20 0h-2',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  zoom: 'M3 10a7 7 0 1 0 14 0 7 7 0 1 0-14 0ZM15.4 15.4 21 21M7 10h6m-3-3v6',
  shrink: 'M3 10a7 7 0 1 0 14 0 7 7 0 1 0-14 0ZM15.4 15.4 21 21M7 10h6',
  graph: 'M3 4v16h18M6 15l3-6 4 4 6-9',
  add: 'M5 12h14M12 5v14',
  remove: 'M5 12h14',
  mirror: 'M3 7.2Q12 4.5 21 7.2l1.2 8.3Q12 19.6 1.8 15.5ZM14 10l-2 2 2 2M6 12h6',
  hand: 'M4.8 3.7a11 11 0 0 0 0 16.6M19.2 3.7a11 11 0 0 1 0 16.6M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM12 7.7v5.2M12 15.9v.45',
  exit: 'M10 4H4v16h6m0-8h11m-5-5 5 5-5 5',
  eye: 'M2 12q10-15 20 0-10 15-20 0Zm6.5 0a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0Z',
};

export function icon(name, style = '') {
  return `<svg class="icon ${style}" viewBox="0 0 24 24" stroke="currentColor" fill="${name === 'play' ? 'currentColor' : 'none'}" stroke-width="${name === 'pause' ? 3.8 : 1.78}" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="${paths[name]}"/></svg>`;
}
export const bands = '<i class="bands" aria-hidden="true"></i>';
export const chequer = '<i class="chequer" aria-hidden="true"></i>';
export const tag = (code) => `<kbd>${code}</kbd>`;
export const key = (code, label) => `<span class="key">${code.split(' ').map(tag).join('')}${label}</span>`;
export const keyLine = (pairs) => pairs.map(([a, b]) => key(a, b)).join('');
export const button = (name, code, title, style = '', props = '') =>
  `<button class="tool ${style}" data-act="${name}" title="${title}" aria-label="${title}" ${props}>${icon(code)}</button>`;
export const action = (name, label, props = '', glyph = 'arrow') =>
  `<button class="action" data-act="${name}" ${props}><span>${label}</span>${glyph ? icon(glyph, 'end') : ''}</button>`;
export const link = (name, code, label, props = '') =>
  `<button class="link" data-act="${name}" ${props}>${icon(code)}${label}</button>`;
export const strip = (name, code, label, props = '') =>
  `<button class="strip" data-act="${name}" ${props}>${icon(code)}${label}${icon('right', 'end')}</button>`;
export const back = (label = 'Back', name = 'back') => link(name, 'back', label);
export const roll = (num, count) => ((num % count) + count) % count;
export const two = (n) => String(n).padStart(2, '0');
export const unit = (imperial) => (imperial ? 'mph' : 'km/h');
export const rate = (speed, imperial) => Math.round(speed * (imperial ? 2.236936292 : 3.6));
export const distance = (m, imperial, places = 2) =>
  (m / (imperial ? 1609.344 : 1000)).toFixed(places) + (imperial ? ' mi' : ' km');
export function timer(seconds, compact = false) {
  if (!(seconds >= 0 && Number.isFinite(seconds))) return '—';
  const ms = Math.round(seconds * 1000);
  const minutes = Math.floor(ms / 60000),
    s = two(Math.floor(ms / 1000) % 60),
    f = String(ms % 1000).padStart(3, '0');
  return compact && !minutes ? s + '.' + f : minutes + ':' + s + '.' + f;
}
export function gap(delta, places = 3) {
  if (!Number.isFinite(delta)) return '—';
  const time = Math.abs(delta).toFixed(places);
  return Number(time) === 0 ? time : (delta < 0 ? '−' : '+') + time;
}
export function safe(text) {
  return String(text).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
}
