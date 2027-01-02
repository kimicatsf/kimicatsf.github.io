import {
  driving,
  vision,
  mix,
  defaults,
  preferences,
  cycles,
  CAMERA_NAMES,
  SEATS,
} from '../core/options.mjs';
import { back, button, icon, link } from './kit.mjs';
import { utilities } from './home.mjs';

const pages = [
  { id: 'handling', name: 'Driving', icon: 'wheel', fields: driving },
  { id: 'vision', name: 'Display', icon: 'eye', fields: vision },
  { id: 'sound', name: 'Sound & feel', icon: 'volume', fields: mix },
];
const info = {
  steering: [
    'Steering',
    (p) =>
      ({
        sport: 'Changes sensitivity with speed, tire grip and slip.',
        direct: 'Less correction. Speed still limits steering lock.',
        wheel: 'Uses the full steering range at any speed. Best with an analog axis.',
      })[p.steering],
  ],
  auto: [
    'Gearbox',
    (p) =>
      p.auto
        ? 'Shifts for you. You can still use the paddles.'
        : 'Shift up and down yourself. The clutch stays automatic.',
  ],
  braking: [
    'Brake coach',
    (p, g) =>
      g.session?.usedCoach && g.session.race.ticks > 0
        ? 'This run stays on the assisted timesheet.'
        : 'Lifts and brakes for bends. Assisted times are kept separately.',
  ],
  abs: ['Anti-lock brakes', 'Releases brake pressure at wheels about to lock.'],
  tc: ['Traction control', 'Cuts power when the driven tires spin.'],
  esc: ['Stability control', 'Brakes individual wheels to limit slides.'],
  guide: ['Racing line', 'Marks the suggested line and braking zones on the road.'],
  seat: ['Camera', 'Choose your driving view. Change it during a run.'],
  quality: [
    'Graphics',
    (p) =>
      ({
        auto: 'Adjusts detail and resolution if the frame rate drops.',
        ultra: 'Highest resolution, reflections and lighting.',
        sport: 'Keeps most effects at a lower resolution.',
        lite: 'Lighter shadows and fewer effects for smaller devices.',
      })[p.quality],
  ],
  hud: [
    'Instruments',
    (p) =>
      p.hud === 'off'
        ? 'Hides the race display. Touch controls stay available.'
        : p.hud === 'grip'
          ? 'Each dot shows tire force. The ring is the limit. Gold wheels show ABS.'
          : 'One chevron means a car is close behind. Two mean a car is alongside.',
  ],
  imperial: ['Units', 'Applies to the dashboard, timing screens and circuit guide.'],
  touch: ['Touch controls', 'Auto shows the pedals and steering pad on touchscreens.'],
  blur: [
    'Motion blur',
    (p) => (p.reduced ? 'Off while reduced motion is on.' : 'How much the road streaks past at speed.'),
  ],
  reduced: ['Reduced motion', 'Limits camera movement, transitions and blur.'],
  volume: [
    'Master volume',
    (p) =>
      p.muted
        ? 'Sound is muted. Use the speaker button to turn it on.'
        : 'Overall sound level, including menu sounds.',
  ],
  engine: ['Engines', 'Your car, the rest of the grid and gear changes.'],
  effects: ['Track sounds', 'Tires, contacts, wind and start signals.'],
  ambient: ['The bay', 'Foghorns, spectators, gulls and cable car bells.'],
  vibration: ['Controller vibration', 'Strength on supported gamepads, including trigger feedback.'],
};
const labels = {
  steering: { sport: 'Sport', direct: 'Direct', wheel: 'Full lock' },
  hud: { full: 'Full', grip: 'Tires', slim: 'Minimal', off: 'Off' },
  auto: { true: 'Automatic', false: 'Manual' },
  imperial: { true: 'mph', false: 'km/h' },
  seat: Object.fromEntries(SEATS.map((s, i) => [s, CAMERA_NAMES[i]])),
};
export function settingName(k, p) {
  const v = p[k];
  if (labels[k]) return labels[k][v];
  if (typeof v === 'string') return v[0].toUpperCase() + v.slice(1);
  return typeof v === 'boolean' ? (v ? 'On' : 'Off') : Math.round(v * 100) + '%';
}
export function navTabs(list, id, code) {
  return `<nav class="tabs" aria-label="${code === 'group' ? 'Settings' : 'Input device'}">
 ${list
   .map(
     (
       p,
     ) => `<button data-act="${code}-${p.id}" data-${code}="${p.id}" aria-pressed="${id === p.id}" ${id === p.id ? 'data-default' : ''}>
 ${icon(p.icon)}${p.name}${icon('right', 'end')}</button>`,
   )
   .join('')}
 </nav>`;
}
export function head(g, title) {
  const about =
    title === 'Settings' && !g.session ? button('about', 'info', 'About the game and earlier races') : '';
  return `<header class="bar">${back()}<h2>${title}</h2>${utilities(g.p, false, about)}</header>`;
}
function range(p, k, label, note) {
  const percent = settingName(k, p);
  return `<label class="option range" for="f-${k}">
 ${label}
 <span class="fader">
 <input type="range" min="0" max="1" step=".01" value="${p[k]}" aria-valuetext="${percent}" aria-describedby="${note}" data-input="${k}" id="f-${k}" style="--at:${percent}" ${p.reduced && k === 'blur' ? 'disabled' : ''}/>
 <span data-level>${percent}</span></span>
 </label>`;
}
export function row(g, k) {
  const { p } = g;
  const [title, help] = info[k];
  const copy = typeof help === 'function' ? help(p, g) : help;
  const note = 'explain-' + k;
  const clip = `<span class="field"><strong>${title}</strong><small id="${note}">${copy}</small></span>`;
  const val = settingName(k, p);
  if (typeof p[k] === 'number' && !cycles[k]) return range(p, k, clip, note);
  if (typeof p[k] === 'boolean' && !labels[k])
    return `<button class="option" data-act="set-${k}" data-pref="${k}" data-step="${k}" role="switch" aria-checked="${p[k]}" aria-label="${title}" aria-describedby="${note}">
 ${clip}<span class="on-off" aria-hidden="true">${val}<i></i></span></button>`;
  return `<button class="option" data-act="set-${k}" data-pref="${k}" data-step="${k}" aria-label="${title}, ${val}" aria-describedby="${note}">
 ${clip}<span class="side-value"><span data-act="dec-${k}" data-pref="${k}" aria-hidden="true">${icon('left')}</span>
 <span>${val}</span><span>${icon('right')}</span></span></button>`;
}
const section = (g) => pages.find((x) => x.id === g.tab) || pages[0];
export function settings(g) {
  const page = section(g);
  const reset = link('defaults', 'restart', 'Reset page');
  return `<section class="screen book settings">
 ${head(g, 'Settings')}
 <div class="spread">
 <section class="index">
 <h2>Settings</h2>
 ${navTabs(pages, page.id, 'group')}
 <div class="end-pages">
 ${link('controls', 'pad', 'Controls')}
 ${reset}
 </div>
 </section>
 <div class="flip" data-scroll>
 <div class="options">
 ${page.fields.map((k) => row(g, k)).join('')}
 </div>
 </div>
 </div>
 </section>`;
}
export function settingsAction(g, name, node) {
  const pref = node?.dataset?.pref;
  if (name === 'defaults') {
    const stock = preferences({}, matchMedia('(prefers-reduced-motion: reduce)').matches);
    for (const k of section(g).fields) {
      if (g.p[k] === stock[k]) continue;
      g.p[k] = stock[k];
      g.apply(k);
    }
    g.render(true);
    g.audio.cue('confirm');
    g.toast(section(g).name + ' reset.', 1230);
  } else if (name.startsWith('group-')) {
    const { group } = node.dataset;
    g.tab = group;
    g.render(false, g.nav.active ? name : null);
    g.audio.cue('tick');
  } else if (pref && Object.hasOwn(defaults, pref)) {
    g.cycle(pref, name.startsWith('dec-') ? -1 : 1);
  } else return false;
  return true;
}
export function slide(g, k, node) {
  const v = node.valueAsNumber;
  if (!Object.hasOwn(defaults, k) || !Number.isFinite(v)) return;
  g.p[k] = v;
  const val = settingName(k, g.p);
  node.style.setProperty('--at', val);
  const level = node.closest('.fader').querySelector('[data-level]');
  level.textContent = val;
  node.setAttribute('aria-valuetext', val);
  g.apply(k);
}
