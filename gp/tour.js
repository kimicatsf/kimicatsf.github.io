/* Nine stops on the same road, seen through Kimi's eyes. All views are live 3D. */
(() => {
  'use strict';
  const GP = KimiGP;
  const { sin, cos, PI, atan, min, tan } = Math;
  const rad = PI / 180;
  // Camera/target vectors are either world coordinates or (distance, offset, height) on the course.
  // prettier-ignore
  const stops = [
    [211,'Golden Gate','They traced my cheek to build a track. This bridge follows the top stripe.',
      [41,64,-99],[214,36,33],50,0],
    [623,'Whisker Tunnel','Three freckles on each side. You can count them at 200 km/h, right?',
      [578,-.45,6.61],[621,0,7.16],54,3],
    [936,'Painted Ladies','So many windowsills. I’ll take the ones in the sun.',
      [934,6,3.6],[961,-14,7.6],43,3],
    [1148,'Sutro Tower','I could climb that. Getting down is tomorrow’s problem.',
      [1284,77,53],[1197,87,-148],46,0],
    [1451,'Lucky Paw','My stripes meet at the paw. Drift around it, then straighten up for a boost.',
      [1292,61,-31],[1305,53.2,-49],46,0],
    [1730,'Powell Street','My number. My eyes. Now who taught it to ring a bell?',
      [1671,-1,3],[1648,-15,2],33,3],
    [2031,'Chinatown','Look for Fetch 24H. I’ll bring the toy back as long as you keep throwing it.',
      [1935,0,3],[1968,0,6],56,3],
    [2456,'Ferry Building','I was born on July 7. The clock here says 7:07 all day.',
      [2456,-69,14],[2456,32,23],37,3],
    [2770,'Pier 39','Race along the lower hook of my cheek. The sea lions will clap you home.',
      [2657,-4,4.1],[2768,-92,13],41,3],
    [null,'Al-Cat-Raz','You found my secret nap spot. The lighthouse is yours. Five more minutes…',
      [235,30,611],[297,24,699],38,0]
  ];
  const regular = stops.length - 1;
  const el = (id) => document.getElementById(id);
  class Tour {
    constructor(map, onSelect, found) {
      this.found = found;
      this.seen = new Set();
      this.index = 0;
      const pill = el('tour').querySelector('canvas');
      GP.cheek(pill.getContext('2d'), 0, 0, pill.width, '#32241B');
      const root = el('tour-map'),
        canvas = root.querySelector('canvas');
      const ctx = canvas.getContext('2d');
      ctx.scale(3, 3);
      GP.cheek(ctx, 0, 0, 344, '#32241B');
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#A5CFBD';
      ctx.stroke(map.path);
      this.buttons = stops.map(([d, name], index) => {
        const p = d === null ? { x: 125, y: 93 } : map.at(d);
        const pin = document.createElement('button');
        pin.type = 'button';
        pin.title = name;
        pin.style.left = (p.x / 344) * 100 + '%';
        pin.style.top = (p.y / 220) * 100 + '%';
        if (d === null) {
          pin.id = 'hidden-stop';
          pin.hidden = !found;
          pin.title = found ? name : 'A new island appeared!';
          pin.innerHTML = '<svg aria-hidden="true" class="glyph" viewBox="0 0 24 24"><use href="#i-paw"/></svg>';
        }
        pin.setAttribute('aria-label', d === null ? pin.title : index + 1 + '. ' + name);
        pin.addEventListener('click', () => onSelect(index));
        root.appendChild(pin);
        return pin;
      });
    }
    select(index, track) {
      const count = el('hidden-stop').hidden ? regular : stops.length;
      this.index = index === -1 ? regular - 1 : GP.mod(index, count);
      const secret = this.index === regular;
      if (!secret) this.seen.add(this.index);
      el('hidden-stop').hidden = !this.found && this.seen.size < regular;
      if (secret) this.found = true;
      const [, name, text, eye, target, fov, local] = stops[this.index];
      this.eye = local & 1 ? track.point(...eye) : GP.V(...eye);
      this.target = local & 2 ? track.point(...target) : GP.V(...target);
      this.fov = fov;
      this.timer = 0;
      el('stop-count').textContent = secret ? 'Hidden stop' : 'Stop ' + (this.index + 1) + ' of ' + regular;
      el('stop-title').textContent = name;
      el('stop-desc').textContent = text;
      this.buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === this.index)));
    }
    render(view, clock, dt) {
      const { camera, width: w, height: h } = view;
      view.vista.visible = view.entrants.visible = false;
      view.road.lamps(!!view.mood, -1);
      const a = w / h,
        portrait = a < 0.99;
      const t = view.reduced ? 0 : clock;
      this.timer += view.reduced ? 0 : dt;
      const drift = sin(this.timer * 0.29) * 0.038;
      const eye = this.eye.clone().sub(this.target);
      const x = eye.x,
        z = eye.z;
      eye.x = cos(drift) * x - sin(drift) * z;
      eye.z = sin(drift) * x + cos(drift) * z;
      eye.multiplyScalar(1 - 0.012 * sin(this.timer * 0.7)).add(this.target);
      camera.clearViewOffset();
      camera.fov =
        (2 * atan(tan(this.fov * rad * 0.5) / min(a * (portrait ? 0.958 : 0.566), portrait ? 0.485 : 1))) / rad;
      camera.setViewOffset(w, h, portrait ? 0 : -w * 0.197, portrait ? h * 0.23 : 0, w, h);
      camera.position.copy(eye);
      camera.up.set(0, 1, 0);
      camera.lookAt(this.target);
      const cable = view.buildings.cable.userData;
      if (this.index === 5) cable.tourTime = 1 + 0.96 * sin(this.timer * 0.69);
      view.draw(t, this.target, this.target.clone().sub(eye).normalize(), false);
      cable.tourTime = null;
    }
  }
  GP.Tour = Tour;
})();
