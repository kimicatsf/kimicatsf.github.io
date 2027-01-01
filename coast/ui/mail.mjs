import { action, back, button, roll, two } from './kit.mjs';
import { download } from './files.mjs';
import { sights } from '../core/sights.mjs';
import { notes, printCard } from './stationery.mjs';

function stamps(g) {
  return sights
    .map(({ id, caption }, i) => {
      const have = g.album.photos[i];
      const n = two(i + 1);
      return have
        ? `<button data-act="letter-${i}" aria-label="No. ${n} · ${caption}" title="${caption}" aria-pressed="${g.post === i}"><img src="${notes[id].postage}" alt=""></button>`
        : `<span aria-label="No. ${n} · ${caption} not collected">${n}</span>`;
    })
    .join('');
}
export function postcard(g) {
  const site = sights[g.post],
    note = notes[site.id];
  const alt = [site.caption, note.alt, note.subject, ...note.lines].join(' ');
  const only = g.album.count === 1 ? 'disabled' : '';
  return `<section class="screen post-office" aria-label="Photo rally postcards">
    <div class="mail-room">
      <figure>
        <canvas width="1080" height="1350" role="img" aria-label="${alt}"></canvas>
        <p role="status">Printing…</p>
      </figure>
    </div>
    <div class="mail-counter">
      <div class="mail-top">${back('Photo rally')}<span>${g.album.count} / ${sights.length} collected</span></div>
      <div class="mail-labels">
        <h2>Postcards</h2>
        <div class="mail-stamps" role="group" aria-label="Pick a postcard">${stamps(g)}</div>
      </div>
      <div class="mail-controls">
        <div class="mail-picker">
          ${button('prior-letter', 'left', 'Previous postcard', '', only)}
          <strong aria-live="polite">${site.caption}</strong>
          ${button('next-letter', 'right', 'Next postcard', '', only)}
        </div>
        ${action('save-postcard', 'Save postcard', 'data-step="postcard" aria-disabled="true" data-default', 'download')}
      </div>
    </div>
  </section>`;
}

// A canvas is attached to exactly one view. Never print a previous order
// over a more recent selection if the earlier portrait arrives late.
export async function preparePost(g) {
  const node = g.dom.surface.querySelector('.post-office');
  const canvas = node.querySelector('canvas');
  const save = node.querySelector('[data-act=save-postcard]');
  const status = node.querySelector('[role=status]');
  const index = g.post;
  // Thumb through the collected cards without losing the next route pin.
  if (g.album.count > 1) {
    let down;
    canvas.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      down = e;
    };
    canvas.onpointercancel = () => {
      down = null;
    };
    canvas.onpointerup = (e) => {
      if (!down || down.pointerId !== e.pointerId) return;
      const x = e.clientX - down.clientX,
        y = e.clientY - down.clientY;
      down = null;
      if (Math.abs(x) > Math.max(36, Math.abs(y) * 1.4)) turnPage(g, x < 0 ? 1 : -1);
    };
  }
  try {
    await printCard(index, g.album.photos[index], canvas);
    if (!node.isConnected) return;
    status.hidden = true;
    canvas.classList.add('developed');
    const file = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!node.isConnected) return;
    if (!file) throw Error('No print');
    const title = sights[index].caption.replaceAll(' ', '_');
    node.savePrint = () => {
      download(file, `Kimi_${two(index + 1)}_${title}.png`);
      g.audio.cue('confirm');
      g.toast('Postcard ready · 1080 × 1350 PNG', 2000);
    };
  } catch {
    if (!node.isConnected) return;
    status.hidden = false;
    status.textContent = 'Couldn’t print this card.';
    save.querySelector('span').textContent = 'Try again';
    node.savePrint = () => g.render();
  }
  save.removeAttribute('aria-disabled');
}
export function turnPage(g, d) {
  const { photos } = g.album;
  if (g.album.count < 2) return;
  let i = g.post;
  do {
    i = roll(i + d, photos.length);
  } while (!photos[i]);
  g.post = i;
  g.audio.cue('tick');
  g.render();
}
export function postAction(g, name) {
  if (name === 'pause') return g.back();
  if (name === 'save-postcard') return g.dom.surface.querySelector('.post-office').savePrint?.();
  if (name === 'prior-letter' || name === 'next-letter') return turnPage(g, name === 'prior-letter' ? -1 : 1);
  if (name.startsWith('letter-')) {
    const i = Number(name.slice(7));
    if (!g.album.photos[i] || g.post === i) return;
    g.post = i;
    g.audio.cue('tick');
    g.render(true, name);
  }
}
