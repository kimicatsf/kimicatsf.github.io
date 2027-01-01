import { action, icon, strip, roll, back, link, bands, button, two, distance, timer, gap } from './kit.mjs';
import { rivalName } from './events.mjs';
import { EVENTS } from '../core/race.mjs';
import { span, timingCSV } from '../core/desk.mjs';
import { observation } from '../core/debrief.mjs';
import { configuration, digits, portion, inkTrace } from './traces.mjs';
import { download } from './files.mjs';

function ref(desk) {
  if (!desk.reference) return '';
  return desk.source.target ? rivalName(desk.source.options.versus) : 'Lap ' + desk.reference.id;
}
function sectionTitle(s) {
  return `<small>Section ${two(s.lesson.id + 1)}</small>${s.lesson.name}`;
}
function sectionNote(g) {
  const d = g.desk;
  const { yours, delta } = d.section;
  const detail = d.note;
  const value =
    delta == null
      ? ''
      : `<span class="${Math.abs(delta) < 0.0005 ? '' : delta < 0 ? 'faster' : 'slower'}">${gap(delta)} s</span>`;
  return `<p class="difference"><strong>${timer(yours, true)}</strong> ${value}</p>
 <p class="summary">${observation(detail, g.p.imperial)}</p>`;
}
function overlay(g) {
  const { desk: d, map } = g;
  const base = d.section;
  const section = map.trace(base.lesson.from, base.lesson.from + base.end - base.start);
  const [x, y] = map.point(d.lap.at(d.note.point).s);
  return `<path d="${section}" stroke="#1c1918" stroke-width="15"/>
 <path d="${section}" stroke="var(--foam)" stroke-width="9"/>
 <g transform="translate(${x} ${y})"><path d="M0 -10L10 0 0 10 -10 0Z" fill="var(--honey)" stroke="#211817" stroke-width="3"/></g>`;
}
const dry = ['Pedals', 'Handling', 'Axles', 'Grip', 'Wind'];
const wet = [...dry, 'Rain'];
const titles = (d) => (d.source.race.wet ? wet : dry);
function chapter(g) {
  const d = g.desk;
  const m = d.source.race.mode;
  const lap = d.lap;
  const more = d.laps.length > 1;
  const noted = lap.clean ? '' : `<span class="invalid">${lap.issue}</span>`;
  return `<header class="bar data-title">
 ${back(g.report ? 'Results' : 'Paused')}
 <div class="bookend">${bands}<span>${EVENTS[m].name}</span></div>
 <div class="lap-switch">
 ${more ? button('lap-back', 'left', 'Previous lap') : ''}
 <strong>${more ? 'Lap ' + lap.id + ' · ' : ''}${timer(lap.duration, !!d.source.race.leg)}</strong>
 ${more ? button('lap-next', 'right', 'Next lap') : ''}
 ${noted}</div>
 <button class="link csv" aria-label="Download telemetry CSV" title="Download telemetry CSV" data-act="csv">${icon('download')}<span>CSV</span></button>
 </header>`;
}
function tabs(g) {
  const d = g.desk;
  return `<div class="trace-tabs">
 <nav aria-label="Measurements">${titles(d)
   .map(
     (text, i) =>
       `<button data-act="sheet-${i}" data-step="sheet" aria-pressed="${d.channel === i}">${text}</button>`,
   )
   .join('')}</nav>
 ${
   d.sections.length > 1
     ? `<button class="zoom" data-act="zoom-section" aria-label="${d.zoom ? 'Show full lap' : 'Enlarge selected section'}">
 ${icon(d.zoom ? 'shrink' : 'zoom')}<span>${d.zoom ? 'Full lap' : 'Zoom in'}</span></button>`
     : ''
 }
 </div>`;
}
function labels(g) {
  const d = g.desk;
  return configuration(d.channel, g.p.imperial, d.reference, d.source.race.pack.length > 1)
    .map(
      ([
        label,
        unit,
        key,
        ,
        ink,
        ,
        other,
      ]) => `<div class="measure" style="--ink:${other ? 'var(--foam)' : ink}">
 <small>${label}</small>
 <p><b></b><span>${unit}</span></p>
 ${other || (d.reference && key !== 'gap') ? '<em></em>' : ''}</div>`,
    )
    .join('');
}
function chart(g) {
  const d = g.desk;
  const [from, to] = d.bounds;
  const key = ref(d);
  const axles = d.channel === 2 || d.channel === 3 || d.channel === 5;
  const ruler = [];
  for (let j = 0; j <= 10; j += 2) {
    const point = from + ((to - from) * j) / 10;
    ruler.push(`<span style="left:${j * 10}%">${distance(point, g.p.imperial)}</span>`);
  }
  return `<div class="scope">
 ${tabs(g)}
 <div class="reading">
  <p class="pen-key"><span>${axles ? 'Front' : 'Kimi'}</span>${axles || key ? `<span>${axles ? 'Rear' : key}</span>` : ''}</p>
  <span class="position"></span>
  <span class="elapsed"></span>
  <span class="revs"></span>
 </div>
 <figure class="trace-graph" aria-label="Measurements by track distance">
 <div class="legend-data">${labels(g)}</div>
 <div class="strip-chart">
 <canvas aria-hidden="true"></canvas>
 <div class="reticle">
  <div class="needle">${[0, 1, 2, 3].map(() => '<i></i>').join('')}</div>
  <div class="ruler">${ruler.join('')}</div>
  <input data-input="point" type="range" min="0" max="${span}" step="1" value="${Math.round(span * d.position)}" data-default aria-label="Track distance">
 </div></div></figure>
 <div class="trace-guide">
 <span>${d.channel === 5 ? 'Look for water cleared by the front tires ahead of the rears.' : d.channel === 4 ? 'Positive wind blows forward or to your right.' : d.channel === 1 ? 'Positive steering and lateral values point right.' : d.channel === 3 ? 'Grit clings to the tread as you leave the gravel.' : axles ? 'Axle averages for heat and pressure. Total tire load per axle.' : d.reference ? 'A negative gap means you’re ahead.' : 'Move along the graph to inspect any point.'}</span>
 <span class="loose">Gravel</span>
 </div>
 </div>`;
}
export function data(g) {
  const d = g.desk;
  const multi = d.sections.length > 1;
  const stage = d.source.race.leg;
  return `<section class="screen data-sheet" data-scope="${d.channel}">
 ${chapter(g)}
 <section class="cradle">
  <h2>Lap data</h2>
  <figure class="study" aria-label="Selected section on the circuit">
   <svg aria-hidden="true" viewBox="-88 -34 458 280" fill="none" stroke-linecap="round" stroke-linejoin="round">
   <path d="${g.map.asphalt}" stroke="var(--milk)" stroke-width="5"/>
   <path d="${g.map.dirt}" stroke="var(--honey)" stroke-width="5"/>
   <g class="filament">${overlay(g)}</g>
   <circle class="pinpoint" r="10" stroke="var(--night)" stroke-width="3" fill="var(--milk)"/>
   </svg>
  </figure>
  <div class="chapter">
   <div class="section-nav">
    ${multi ? button('prev-turn', 'left', 'Previous section') : ''}
    <button data-act="recenter" class="turn" data-step="turn" title="Find the marked point">${sectionTitle(d.section)}</button>
    ${multi ? button('next-turn', 'right', 'Next section') : ''}
   </div>
   <div class="interpretation" data-scroll>${sectionNote(g)}</div>
  </div>
 </section>
 ${chart(g)}
 <footer class="study-tools">
  ${action('watch-section', 'Watch here', d.canWatch ? '' : 'disabled', 'play')}
  ${link('practice', 'wheel', stage ? 'Run again' : 'Practice section')}
  <p class="at">${icon('graph')}<span>Drag along the traces or tap the map</span></p>
  ${button('read-desk', 'info', 'How to read the lap')}
 </footer>
 </section>`;
}

export function stageAsk(g) {
  const { desk: d } = g;
  return `<section class="screen question">
 <div role="alertdialog" aria-labelledby="stage-title" aria-describedby="stage-why">
 <h2 id="stage-title">${d.lesson.name}</h2>
 <p id="stage-why">Start this section in Nine Lives? This replaces the current replay.${g.report ? ' Your recorded times will stay in the book.' : ''}</p>
 ${action('run-section', 'Start run')}
 ${strip('back', 'back', 'Cancel', 'data-default')}
 </div></section>`;
}
export function deskHelp() {
  return `<section class="screen question">
  <div role="dialog" class="guide-data" aria-labelledby="data-help">
  <h2 id="data-help">Lap data</h2>
  <div data-scroll>
   <h3>Find a corner</h3>
   <p>Drag across the graph or touch the map. With the graph selected, move left or right. The white dot is your position. Select a section name to return to its gold marker.</p>
   <h3>Compare runs</h3>
   <p>Solid lines follow your car. Dashes show the ghost or your quickest other clean lap. The gap compares time at the same distance along the circuit. A negative gap puts you ahead. Lap one includes the standing start.</p>
   <h3>Read the inputs</h3>
   <p>Throttle and brake show pedal travel before ABS or traction control. Handling shows position from the center line, steering angle at the rack, lateral force and forward acceleration. Values above zero indicate right or forward.</p>
   <h3>Follow the load</h3>
   <p>Grip shows each axle’s peak cornering coefficient (μ). At 1.0, a tire under 3 kN of load could deliver 3 kN sideways if it wasn’t also accelerating or braking. Used shows the tire closest to its limit on that axle. Scrub is the faster sliding speed under either tire. Grit tracks how much dirt the two treads carry on average.</p>
   <p>Axles compares your front and rear wheels. Tread and brake disc temperatures and tire pressures are averages across each axle. Load adds both tire forces normal to the ground.</p>
   <h3>See all four tires</h3>
   <p>Select Watch here, then Tires or G. Each ring shows the force available at one tire. The dot shows how much the tire delivers. Up means drive, down means braking and sideways means cornering. The wheels on the little car turn gold when ABS reduces brake pressure.</p>
   <p>Follow another driver to see their tires. To use the rings while you drive, select Tires under Settings → Display → Instruments.</p>
   <h3>Read the wind</h3>
   <p>Tailwind and crosswind show how the air moves along and across your car. Negative values mean a headwind or a push to the left. Both fall to zero in Oscar Tunnel.</p>
   <p>In traffic, Draft shows the percentage of drag saved by following another car. A crosswind shifts that pocket of air sideways. Out on your own, Drag shows the force resisting forward motion. Downforce shows how hard the air pushes you into the road.</p>
   <h3>Drive in the rain</h3>
   <p>Water shows the average depth under each pair of tires. Damp tracks how wet the tread stays as you enter a dry patch. Lift estimates how much of a tire’s load the water supports, showing the higher value on each axle.</p>
   <p>Grip loss shows the average drop in peak cornering grip from water alone. Watch for a jump when a wheel runs over wet paint. Check the four individual water depths in the CSV to find which wheel crossed a puddle.</p>
   <h3>Take it with you</h3>
   <p>CSV saves the selected lap’s measurements in metric units. The logger keeps the first arrival at each point. Spins, stops and reversing still cost time.</p>
  </div>
  ${strip('back', 'back', 'Back to lap', 'data-default')}</div>
 </section>`;
}

function pick(g, event) {
  const rect = event.currentTarget.getBoundingClientRect();
  const x = ((event.clientX - rect.x) * 458) / rect.width - 88;
  const y = ((event.clientY - rect.y) * 280) / rect.height - 34;
  let best = Infinity,
    chosen = 0;
  const { lap } = g.desk;
  const n = Math.ceil(lap.length / 2.4);
  for (let i = 0; i <= n; i++) {
    const d = (i * lap.length) / n;
    const p = g.map.point(lap.from + d);
    const ds = (p[0] - x) ** 2 + (p[1] - y) ** 2;
    if (ds < best) {
      best = ds;
      chosen = d;
    }
  }
  const desk = g.desk;
  const old = desk.section;
  desk.go(chosen);
  if (old !== desk.section && desk.zoom) g.render(true);
  else move(g);
}
function painter(g) {
  const { desk: d, dom } = g;
  const root = dom.surface;
  const q = (s) => root.querySelector(s);
  const plot = inkTrace(q('.strip-chart canvas'), d, g.p.imperial);
  if (!plot) return;
  q('.trace-guide .loose').hidden = !plot.graph.loose.includes(1);
  const aim = q('.reticle');
  aim.style.left = plot.left + 'px';
  aim.style.width = plot.width + 'px';
  d.frame = {
    ...plot,
    needle: q('.needle'),
    dots: [...root.querySelectorAll('.needle i')],
    pin: q('.pinpoint'),
    cells: [...root.querySelectorAll('.measure')].map((el) => [
      el.querySelector('b'),
      el.querySelector('em'),
    ]),
    input: q('[data-input="point"]'),
    title: q('.turn'),
    note: q('.interpretation'),
    heading: q('.filament'),
    here: q('.position'),
    time: q('.elapsed'),
    revs: q('.revs'),
    watch: q('[data-act="watch-section"]'),
    section: d.section,
  };
  move(g);
}
export function setUpDesk(g) {
  const area = g.dom.surface.querySelector('.study');
  area.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    area.setPointerCapture(e.pointerId);
    pick(g, e);
  });
  area.addEventListener('pointermove', (e) => {
    if (area.hasPointerCapture(e.pointerId)) pick(g, e);
  });
  g.plotSize = new ResizeObserver(() => {
    if (g.scene === 'data') painter(g);
  });
  g.plotSize.observe(g.dom.surface.querySelector('.strip-chart'));
  painter(g);
}
export function move(g) {
  const d = g.desk,
    f = d.frame;
  if (!f) return;
  if (f.section !== d.section) {
    f.section = d.section;
    f.title.innerHTML = sectionTitle(d.section);
    f.note.innerHTML = sectionNote(g);
    f.note.scrollTop = 0;
    f.heading.innerHTML = overlay(g);
  }
  const { p, rival, delta } = d.metrics;
  const [x, y] = g.map.point(p.s);
  f.pin.setAttribute('cx', x);
  f.pin.setAttribute('cy', y);
  f.here.textContent = distance(d.d, g.p.imperial, 3);
  f.time.textContent = timer(p.time);
  f.revs.textContent = (p.gear > 0 ? p.gear : 'R') + ' · ' + Math.round(p.rpm) + ' rpm';
  f.needle.style.left = 100 * d.position + '%';
  f.watch.disabled = !d.canWatch;
  p.gap = delta;
  let access = f.here.textContent + ', ' + f.time.textContent;
  for (let i = 0; i < 4; i++) {
    const v = f.graph.list[i];
    const val = v.convert(p[v.key]);
    const [main, other] = f.cells[i];
    main.textContent = digits(v, val);
    access += ', ' + v.title + ' ' + main.textContent + ' ' + v.unit;
    if (other) {
      const val2 = v.convert(v.other ? p[v.other] : rival[v.key]);
      other.textContent = digits(v, val2);
      access += ', ' + (v.other ? 'rear' : ref(d)) + ' ' + other.textContent;
    }
    f.dots[i].style.top = i * f.step + f.padding + (f.step - 2 * f.padding) * portion(v, val) + 'px';
  }
  f.input.value = String(Math.round(d.position * span));
  f.input.setAttribute('aria-valuetext', access);
}
export function cycleData(g, k, direction) {
  const d = g.desk;
  if (k === 'sheet') d.channel = roll(d.channel + direction, titles(d).length);
  else if (k === 'turn') d.turn(direction);
  else if (k === 'lap') d.setLap(roll(d.index + direction, d.laps.length));
  else return false;
  g.audio.cue('tick');
  g.render(true, k === 'sheet' ? 'sheet-' + d.channel : null);
  return true;
}
export function movePoint(g, node) {
  g.desk.slide(Number(node.value) / span);
  move(g);
}
export function dataAction(g, name) {
  const d = g.desk;
  if (name === 'csv') {
    try {
      const file = new Blob([timingCSV(d.lap)], { type: 'text/csv;charset=utf-8' });
      const label = g.mode === 'nine' ? 'run-' + (d.lesson.id + 1) : g.mode + '-lap-' + d.lap.id;
      download(file, 'Kimi-' + label + '-' + Math.round(d.lap.duration * 1000) + '.csv');
      g.audio.cue('confirm');
    } catch {
      g.toast('This browser could not save the lap.');
    }
  } else if (name === 'lap-back' || name === 'lap-next')
    return cycleData(g, 'lap', name === 'lap-back' ? -1 : 1);
  else if (name === 'next-turn' || name === 'prev-turn')
    return cycleData(g, 'turn', name === 'prev-turn' ? -1 : 1);
  else if (name === 'recenter') {
    d.go(d.note.point, true);
    move(g);
    if (g.nav.active) g.nav.focus(d.frame.input);
  } else if (name === 'zoom-section') {
    d.zoom = !d.zoom;
    g.render(true);
    g.audio.cue('tick');
  } else if (name.startsWith('sheet-')) {
    d.channel = Number(name.slice(6));
    g.audio.cue('tick');
    g.render(true, name);
  } else if (name === 'practice' && d.source.race.leg) {
    g.p.lesson = d.source.race.leg.id;
    g.launch('nine');
  } else return false;
  return true;
}
