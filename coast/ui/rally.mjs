import { action, link, back, icon, two, bands, distance } from './kit.mjs';
import { towns } from './vignettes.mjs';
import { directions, sights, nextStop } from '../core/sights.mjs';
import { wrap } from '../core/math.mjs';
import { souvenir } from './souvenir.mjs';

// Also used by the printable album. Use the driving map's station
// transform for the exact hairpin and the new gravel section.
export function fieldMap(g, selected = -1, showCar = false) {
  const { map, album } = g;
  const route = (color, width, kind) => `<path stroke="${color}" stroke-width="${width}" d="${map[kind]}"/>`;
  const posts = sights.map(({ s }, i) => {
    const [x, y] = map.point(s),
      current = i === selected;
    const collected = !!album.photos[i],
      r = current ? 13.52 : 10.17;
    return `<g transform="translate(${x} ${y})">
   ${current ? '<circle r="17" stroke="#9b3a29" stroke-width="1" fill="#fdf4de"/>' : ''}
   <circle r="${r}" fill="${current ? '#a7361c' : collected ? '#266058' : '#392b23'}" stroke="#fff5db" stroke-width="1.35"/>
   <text fill="#fff7de" font-family="Arial, sans-serif" font-size="${current ? 16 : 12.4}" font-weight="700" text-anchor="middle" y="${current ? 5.6 : 4.3}">${i + 1}</text></g>`;
  });
  if (selected >= 0) posts.push(posts.splice(selected, 1)[0]);
  const here = showCar ? map.point(g.session.race.player.frame.s) : null;
  return `<svg viewBox="-75 -44 441 294" xmlns="http://www.w3.org/2000/svg" fill="none" role="img" aria-label="Seven stops around the circuit">
 <defs><pattern id="rally-grid" width="23.9" height="23.9" patternUnits="userSpaceOnUse">
 <path d="M0 0H23.9V23.9" stroke="#8a7154" stroke-width=".59" fill="none" opacity=".23"/></pattern></defs>
 <path fill="#f7ebce" d="M-75-44h441v294H-75Z"/><path fill="url(#rally-grid)" d="M-75-44h441v294H-75Z"/>
 <g stroke-linecap="round" stroke-linejoin="round">${towns}
 <path fill="#fbf2da" stroke="#cfbd98" stroke-width=".7" d="M-66-35h423v276H-66Z" fill-opacity="0"/>
 ${route('#fff9df', 11.4, 'asphalt') + route('#fff9df', 11.4, 'dirt') + route('#664937', 6.8, 'asphalt') + route('#915b29', 6.7, 'dirt') + route('#32241b', 3.68, 'asphalt') + route('#e9af4e', 4.48, 'dirt')}
 </g>
 ${posts.join('')}
 ${here ? `<g transform="translate(${here[0]} ${here[1]})"><circle r="17.7" stroke="#2e7867" stroke-width="2.2"/><path d="M-6 22h12L0 17Z" fill="#2e7867"/></g>` : ''}
 <g transform="translate(324 -7)" stroke="#432d20" stroke-width=".8"><circle r="13.1" /><path d="M0-19L4 3 0 1-4 3Z" fill="#432d20"/><path d="M0 16L4 3 0 1-4 3Z" fill="#fcf4df"/><path d="M-18 0H-5M5 0H18"/></g>
 </svg>`;
}
const metres = (x, imperial) => Math.round(x * (imperial ? 3.2808399 : 1)) + (imperial ? ' ft' : ' m');
function cue(g, site) {
  const index = sights.indexOf(site);
  if (!g.session) {
    const distanceFromGrid = wrap(site.s - (g.road.start - 5.405), g.road.length);
    return index === 0 ? 'On the grid' : distance(distanceFromGrid, g.p.imperial);
  }
  const p = directions(g.road, g.session.race.player.frame.s, index);
  if (p.here) return 'In range';
  if (p.missed) return metres(p.metres, g.p.imperial) + ' back';
  return p.metres < 180 ? metres(p.metres, g.p.imperial) : distance(p.metres, g.p.imperial);
}
function list(g) {
  const a = g.album;
  return sights
    .map((site, i) => {
      const src = a.photos[i];
      return `<button data-act="stop-${i}" class="slide-strip" aria-pressed="${a.selected === i}" aria-label="${site.name} · ${src ? 'Saved' : cue(g, site)}">
   <b>${two(i + 1)}</b>
   <span class="slide-frame">${src ? `<img src="${src}" alt="">` : icon('scope')}</span>
   <span class="slide-label"><strong>${site.name}</strong><small>${site.place}</small></span>
   <span class="slide-range">${src ? icon('ok') : cue(g, site)}</span></button>`;
    })
    .join('');
}
function stopButton(g) {
  const { session, album: a } = g;
  const active = session && directions(g.road, session.race.player.frame.s, a.selected).here;
  if (a.recent && a.full) return action('print-album', 'Save poster', 'data-default', 'download');
  if (a.recent) return action('drive-next', 'Next stop', 'data-default', 'arrow');
  if (active)
    return action('lookout', a.photos[a.selected] ? 'Retake photo' : 'Open camera', 'data-default', 'camera');
  if (!session && a.full) return action('print-album', 'Save poster', 'data-default', 'download');
  return action('drive-here', session ? 'Follow clue' : 'Start photo rally', 'data-default', 'arrow');
}

export function rally(g) {
  const { album: a, session } = g;
  const site = a.site,
    idx = a.selected;
  const src = a.photos[idx];
  const show = src && !a.chart;
  const after = nextStop(a.photos, idx);
  const saved = !a.local ? 'This visit only' : a.full ? 'Album complete' : a.count + ' / 7 photos';
  let hint = session
    ? 'Tap the camera marker when it turns green.'
    : 'Drive to each clue. Tap the green marker to open the camera.';
  if (show) hint = 'Tap your photo to open Kimi’s postcard.';
  if (a.recent && !a.full) hint = 'Next up · ' + sights[after].place;
  return `<section class="screen fieldbook">
 <header class="bar">${back(session ? 'Pause menu' : 'Events')}
 <div class="rally-tools">
 ${a.active && session ? link('stop-route', 'close', '<span>End route</span>', 'aria-label="End route"') : ''}
 ${a.full && !(a.recent || !session) ? link('print-album', 'download', '<span>Poster</span>', 'aria-label="Save poster"') : ''}
 ${a.full && !session ? link('drive-here', 'race', '<span>Drive</span>', 'aria-label="Drive here"') : ''}
 ${src ? link('toggle-chart', show ? 'pivot' : 'cards', show ? 'Map' : 'Photo') : ''}
 </div></header>
 <div class="field-layout" data-scroll>
  <div class="field-cover">
   <div class="folio-title"><h2>Photo rally</h2><small>${bands} San Francisco</small></div>
   <div class="field-window"><figure class="exhibit-print${show ? ' in-print' : ''}">
    ${show ? `<img alt="${site.caption}" width="1080" height="720" src="${src}">` : fieldMap(g, idx, !!session)}
    <figcaption><span>${show ? site.caption : 'Coast Circuit'}</span>${show ? '' : `<span>${distance(g.road.length, g.p.imperial, 3)}</span>`}</figcaption>
    ${show ? `<button class="open-postcard" data-act="postcard" aria-label="Open ${site.caption} postcard"><span>${icon('cards')}Postcard</span></button>` : ''}
   </figure></div>
   <div class="field-copy" aria-live="polite">
    <p class="eyebrow">No. ${two(idx + 1)} &nbsp; / &nbsp; ${site.place}</p>
    <h3>${site.name}</h3><p>${show ? '“' + site.line + '”' : site.clue}</p>
   </div>
  </div>
  <div class="filmroll">
   <header><b>Contact sheet</b><span>${saved}</span></header>
   <div class="negatives" role="group" aria-label="Pick a clue">${list(g)}</div>
   <div class="rally-bottom">${stopButton(g)}
   <p>${hint}</p></div>
  </div>
 </div></section>`;
}

export function routeAction(g, name) {
  const a = g.album;
  if (name.startsWith('stop-')) {
    a.selected = Number(name.slice(5));
    a.recent = a.chart = false;
    g.audio.cue('tick');
    g.render(true, name);
  } else if (name === 'toggle-chart') {
    a.chart = !a.chart;
    g.audio.cue('tick');
    g.render(true, name);
  } else if (name === 'postcard' && a.photos[a.selected]) {
    g.post = a.selected;
    g.open('postcard', name);
  } else if (name === 'print-album') {
    souvenir(g, fieldMap(g));
  } else if (name === 'stop-route') {
    a.follow(-1);
    a.recent = false;
    return g.resume();
  } else if (name === 'lookout') {
    a.follow(a.selected);
    g.open('finder', name);
  } else if (name === 'drive-here' || name === 'drive-next') {
    a.follow(name === 'drive-next' ? nextStop(a.photos, a.selected) : a.selected);
    a.recent = false;
    if (g.session) g.resume();
    else g.launch('free');
  } else if (name === 'pause' && g.session) g.resume();
}

export function openBook(g, shortcut = false) {
  const { album: a, session } = g;
  if (session) {
    if (session.race.mode !== 'free') return;
    const s = session.race.player.frame.s;
    if (a.active) a.selected = a.pin;
    else {
      const i = sights.findIndex((_, i) => directions(g.road, s, i).here);
      if (i >= 0) a.selected = i;
    }
  }
  a.recent = a.chart = false;
  g.open('rally', 'rally');
  if (shortcut && session && directions(g.road, session.race.player.frame.s, a.selected).here) {
    a.follow(a.selected);
    g.open('finder', 'lookout');
  }
}

export function trailTag(g) {
  if (g.session.race.mode !== 'free') return null;
  const b = document.createElement('button');
  b.className = 'route-marker';
  b.dataset.act = 'lookout';
  b.hidden = true;
  b.innerHTML = icon('camera') + '<span><b></b><small></small></span>';
  b.title = 'Photo rally (H)';
  g.dom.driving.append(b);
  return b;
}
export function trailCue(g, btn) {
  const a = g.album;
  if (!a.active) {
    btn.hidden = true;
    return false;
  }
  const s = g.session.race.player.frame.s;
  const { site, here, missed, metres: gap } = directions(g.road, s, a.pin);
  btn.hidden = false;
  const toSite = gap - site.before;
  const speed = g.session.race.player.speed;
  const warn = !here && !missed && speed > 10 && toSite < speed * 1.48 + (speed * speed) / 12;
  const prompt = here
    ? g.hud.touch
      ? 'Open camera'
      : g.device === 'pad'
        ? 'Camera · R3'
        : 'Camera · H'
    : missed
      ? metres(gap, g.p.imperial) + ' back'
      : warn
        ? 'Slow down'
        : toSite < 320
          ? metres(Math.max(1, toSite), g.p.imperial)
          : distance(toSite, g.p.imperial);
  if (btn.dataset.tag !== site.id) {
    btn.querySelector('b').textContent = site.place;
    btn.dataset.tag = site.id;
  }
  if (btn.dataset.value !== prompt) {
    btn.querySelector('small').textContent = prompt;
    btn.dataset.value = prompt;
    btn.classList.toggle('found', here);
    btn.classList.toggle('nearby', warn || missed);
  }
  return true;
}
