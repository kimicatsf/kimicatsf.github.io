/* A starting paddock on the bay. The same car, bridge, skyline and light rig as the race. */
(() => {
  'use strict';
  const GP = KimiGP;
  const { T, TAU, brand, texture, group, mesh, Batch } = GP;
  const { PI } = Math;
  const { milk, iris } = brand;
  function paddock(parent) {
    const root = group(parent, 86, 14, 296);
    root.rotation.y = -0.468;
    const random = GP.random(77);
    const apron = texture(
      1024,
      1024,
      (c, w, h) => {
        c.fillStyle = '#696973';
        c.fillRect(0, 0, w, h);
        c.save();
        c.translate(w * 0.49, h * 0.398);
        c.rotate(-0.303);
        for (const [offset, size, shade] of [
          [-321, 18, '#f1b450'],
          [-301, 5, '#fff5d5'],
          [-280, 14, '#8addc5'],
          [226, 34, '#8ad8bf'],
          [262, 9, '#fff0cf'],
        ]) {
          c.fillStyle = shade;
          c.fillRect(-1245, offset, 2500, size);
        }
        GP.check(c, -1193, 294, 2400, 112, 3, '#2a2629', '#efe4cd');
        c.strokeStyle = '#f6edd6';
        c.lineWidth = 7;
        c.beginPath();
        c.arc(0, 70, 256, 0, TAU);
        c.stroke();
        c.restore();
        for (let i = 0; i < 21; i++) {
          c.lineWidth = 15 + random() * 17;
          c.strokeStyle = 'rgba(33,24,28,.053)';
          c.beginPath();
          c.arc(random() * w, random() * h, 310 + random() * 774, 0, TAU);
          c.stroke();
        }
        GP.grain(c, w, h, random, 29);
      },
      8
    );
    const floor = mesh(
      root,
      new T.PlaneGeometry(13.78, 13.78),
      new T.MeshLambertMaterial({ map: apron }),
      0,
      -0.003,
      0.801
    );
    floor.rotation.x = -PI / 2;
    floor.castShadow = false;
    const b = new Batch();
    b.box(0x51515b, 0, -0.217, 2.5, 35, 0.409, 17.46);
    for (let n = 0; n < 37; n++) {
      const x = -18 + n;
      b.box(n % 2 ? milk : iris, x, 0.047, -6.073, 0.998, 0.199, 0.342);
    }
    for (let n = -5; n <= 5; n++) {
      const x = n * 3.32;
      b.cylinder(0x503f35, x, 0.293, -6.156, 0.088, 1.267, 0.071, 9);
      b.cylinder(milk, x, 0.854, -6.156, 0.081, 0.174, 0.081, 9);
      b.cylinder(0xca8d47, x, 0.932, -6.156, 0.086, 0.046, 0.086, 9);
      for (const h of [0.34, 0.69]) b.beam(0x604a3b, x, h, -6.156, x + 3.32, h, -6.156, 0.019, 0.019, true);
    }
    b.send(root);
    return root;
  }
  GP.paddock = paddock;
})();
