(() => {
  const viewer = document.querySelector('.viewer');
  const photos = [...document.querySelectorAll('.prints a')];
  if (viewer.showModal) {
    const image = viewer.querySelector('img');
    const caption = viewer.querySelector('figcaption');
    const counter = viewer.querySelector('.album-controls span');
    const [prev, next] = viewer.querySelectorAll('.album-controls button');
    const controls = viewer.querySelector('.album-controls');
    let index = 0;

    function display(photo, single) {
      const original = photo.querySelector('img');
      image.width = original.getAttribute('width');
      image.height = original.getAttribute('height');
      image.alt = single ? original.alt : '';
      image.src = photo.href;
      caption.textContent = single
        ? photo.dataset.caption || photo.querySelector('figcaption')?.textContent || original.alt
        : original.alt;
      controls.hidden = single;
      viewer.classList.toggle('single', single);
    }

    function show(i) {
      index = (i + photos.length) % photos.length;
      display(photos[index], false);
      counter.textContent = (index + 1) + ' / ' + photos.length;
    }

    // Keep the four close-ups together. The two landscape photos open on their own.
    document.querySelectorAll('.prints a, [data-enlarge]').forEach(photo => {
      photo.setAttribute('aria-haspopup', 'dialog');
      photo.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        const i = photos.indexOf(photo);
        if (i === -1) display(photo, true);
        else show(i);
        viewer.showModal();
      });
    });
    prev.addEventListener('click', () => show(index - 1));
    next.addEventListener('click', () => show(index + 1));
    viewer.querySelector('.dismiss').addEventListener('click', () => viewer.close());
    viewer.addEventListener('click', event => {
      if (event.target === viewer) viewer.close();
    });
    viewer.addEventListener('keydown', event => {
      if (controls.hidden) return;
      if (event.key === 'ArrowRight') show(index + 1);
      if (event.key === 'ArrowLeft') show(index - 1);
    });
    let start;
    image.addEventListener('touchstart', event => {
      start = !controls.hidden && event.touches.length === 1 ? event.touches[0] : null;
    }, { passive: true });
    image.addEventListener('touchend', event => {
      if (!start) return;
      const end = event.changedTouches[0];
      const dx = end.clientX - start.clientX;
      if (Math.abs(dx) > Math.max(45, Math.abs(end.clientY - start.clientY))) {
        show(index + (dx > 0 ? -1 : 1));
      }
      start = null;
    });
  }

  // The picture follows the device’s motion preference, including changes mid-visit.
  const clip = document.querySelector('.clip img');
  function useStill() {
    clip.closest('picture').querySelector('source')?.remove();
  }
  if (clip.complete && !clip.naturalWidth) useStill();
  else clip.addEventListener('error', useStill, { once: true });

  const button = document.querySelector('.tuck-in');
  const bed = document.querySelector('.basket');
  const [awake, asleep] = bed.querySelectorAll('img');
  const status = document.querySelector('.sleep-status');
  button.hidden = false;
  button.addEventListener('click', () => {
    const sleeping = bed.classList.toggle('asleep');
    button.classList.toggle('morning', sleeping);
    awake.setAttribute('aria-hidden', sleeping);
    asleep.setAttribute('aria-hidden', !sleeping);
    button.querySelector('span').textContent = sleeping ? 'See him awake' : 'Say goodnight';
    status.textContent = sleeping ? 'Kimi is fast asleep.' : 'Kimi is awake in the window.';
  });
})();
