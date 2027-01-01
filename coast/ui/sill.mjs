// Kimi on the sill, Seafoam Edition. The eyes in the supplied SVG
// share one 114 × 110 drawing. In its own coordinate system we can
// close two lids over each iris without distorting either catchlight.
function eye(otherSide) {
  return `<g transform="${otherSide ? 'translate(400 0) scale(-1 1) ' : ''}translate(41.27 -18.06) scale(0.89) rotate(2 57 54)">
    <path class="over" fill="var(--milk)" fill-rule="evenodd"/>
    <path class="rim" fill="none" stroke="var(--sable)" stroke-linejoin="round" stroke-width="7.85"/>
  </g>`;
}
export const sill = `<div class="sill">
 <button data-act="sill" aria-label="Pet Kimi" title="Pet Kimi">
 <img width="800" height="364" src="assets/kimi-on-the-sill.svg" alt="">
 <svg viewBox="0 0 800 364" aria-hidden="true" focusable="false">
 <g transform="translate(188.5 9) scale(.705) translate(-61.7413 35.1633) scale(1.8087)">${eye(false)}${eye(true)}</g>
 </svg>
 </button>
 <span role="status" class="answer"></span>
</div>`;

// The lower lid rises first, leaving the upper catchlight in view.
// Both paths end on one shallow curve with a lower inner corner.
export function eyelids(t) {
  const lerp = (a, b, k) => +(a + (b - a) * k).toFixed(2);
  const f = (a, b) => lerp(a, b, t);
  const u = (a, b) => lerp(a, b, t - 0.56 * t * (1 - t));
  const l = (a, b) => lerp(a, b, t + 0.55 * t * (1 - t));
  return `M${f(5, 10)} ${f(44, 55)} C${f(5, 20)} ${u(23, 67)} ${f(24, 32)} ${u(8, 69)} ${f(51, 55)} ${u(8, 69)}
     C${f(83, 78)} ${u(8, 69)} ${f(109, 95)} ${u(27, 65)} ${f(109, 104)} 56
     C${f(109, 95)} ${l(84, 65)} ${f(89, 78)} ${l(102.5, 69)} ${f(62, 55)} ${l(102.5, 69)}
     C${f(31, 32)} ${l(102.5, 69)} ${f(5, 20)} ${l(77, 67)} ${f(5, 10)} ${f(44, 55)} Z`;
}

export function lidPosition(ms) {
  if (ms < 0 || ms >= 990) return 0;
  if (ms < 256) return 0.5 - Math.cos((ms * Math.PI) / 256) * 0.5;
  if (ms < 561) return 1;
  return 0.5 + Math.cos(((ms - 561) * Math.PI) / 429) * 0.5;
}
const notes = ['Prrrr…', 'Mrrp!', 'Purrrr!'];
const responses = new WeakMap();
export function stroke(g) {
  const node = g.dom.surface.querySelector('.sill');
  if (!node) return;
  g.audio.cue('purr');
  const answer = node.querySelector('.answer');
  let state = responses.get(node);
  if (!state) responses.set(node, (state = { i: 0 }));
  clearTimeout(state.timer);
  answer.textContent = notes[state.i++ % notes.length];
  state.timer = setTimeout(() => (answer.textContent = ''), 1650);
  if (g.p.reduced || state.moving) return;
  const cover = node.querySelectorAll('.over');
  const rim = node.querySelectorAll('.rim');
  const t0 = performance.now();
  state.moving = true;
  function update(now) {
    if (!node.isConnected) return;
    const t = g.p.reduced ? 0 : lidPosition(Math.max(1, now - t0));
    const d = t ? eyelids(t) : '';
    for (const edge of rim) edge.setAttribute('d', d);
    for (const mask of cover) mask.setAttribute('d', t ? 'M-5 -3 H119 V114 H-5 Z ' + d : '');
    if (t) requestAnimationFrame(update);
    else state.moving = false;
  }
  requestAnimationFrame(update);
}
