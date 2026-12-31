/* Painted Ladies, cable cars, the downtown skyline and the Chinatown lantern run. */
(() => {
  'use strict';
  const GP = KimiGP;
  const { T, TAU, clamp, random, blend, group, texture, Batch, Scatter, brand } = GP;
  const { sin, cos, PI } = Math;
  const { milk, iris, sable, honey } = brand;
  const glass = GP.lamp(0x486478, 0xf9b765),
    wood = 0x704933,
    trim = 0xffefd3;
  const paints = [
    [0xffaf9f, 0xa4514b],
    [0xfac75d, 0xa45531],
    [0xa8cfbc, 0x396657],
    [0xa3c1de, 0x35577b],
    [0xd8b7e0, 0x865585],
    [0xffefd4, 0x6c8a76],
    [0xe38b75, 0x71364b],
    [0x81c3c6, 0x335d68],
  ];

  function victorian(b, id) {
    const [wall, frame] = paints[id];
    const roof = [0x57424a, 0x435265, 0x756050][id % 3];
    const high = 11.9 + (id % 3) * 0.382;
    b.box(0x927860, 0, -1.574, 0, 10.67, 5.6, 11.3);
    b.box(wall, 0, high * 0.5, 0, 10.41, high, 11.38);
    for (let i = 0; i < 32; i++) {
      b.box(blend(wall, frame, 0.19), 0, 0.42 + i * 0.36, 5.698, 10.22, 0.033, 0.045);
    }
    for (const side of [-1, 1]) {
      b.box(trim, side * 5.168, high * 0.5, 5.699, 0.261, high, 0.22);
      for (let k = 0; k < 2; k++)
        for (let j = 0; j < 3; j++) {
          b.box(frame, side * 5.222, 3.35 + k * 4.48, -3 + j * 3.23, 0.16, 2.89, 1.64);
          b.box(glass, side * 5.319, 3.35 + k * 4.48, -3 + j * 3.23, 0.113, 2.398, 1.292);
        }
    }
    function windowPanel(x, y, z, w, h) {
      b.box(frame, x, y, z, w + 0.37, h + 0.43, 0.191);
      b.box(trim, x, y, z + 0.043, w + 0.182, h + 0.23, 0.18);
      b.box(glass, x, y, z + 0.086, w, h, 0.17);
      b.box(GP.lamp(0x82acbf, 0xffd09b), x, y + 0.276 * h, z + 0.181, w, 0.352 * h, 0.016);
      b.box(trim, x, y, z + 0.203, 0.067, h, 0.072);
      b.box(trim, x, y + 0.03, z + 0.212, w, 0.067, 0.078);
      b.box(trim, x, y - h * 0.5 - 0.178, z + 0.142, w + 0.428, 0.163, 0.311);
      b.box(trim, x, y + h * 0.5 + 0.211, z + 0.146, w + 0.569, 0.159, 0.296);
    }
    const bayX = id % 2 ? 1.72 : -1.72,
      doorX = -bayX * 1.83;
    b.box(wall, bayX, 6.512, 6.04, 5.39, 10.1, 1.54);
    b.box(frame, bayX, 1.383, 6.17, 5.763, 0.31, 1.771);
    for (const s of [-1, 1]) {
      b.box(trim, bayX + s * 2.624, 6.503, 6.824, 0.229, 10.134, 0.257);
      b.box(frame, bayX + s * 2.427, 6.503, 6.824, 0.121, 10.134, 0.215);
    }
    for (const y of [3.88, 8.691]) {
      for (const side of [-1, 0, 1]) windowPanel(bayX + side * 1.573, y, 6.907, 1.028, 2.75);
      b.box(trim, bayX, y + 1.984, 6.29, 5.934, 0.262, 1.997);
      b.box(frame, bayX, y + 2.189, 6.24, 5.806, 0.219, 1.868);
      for (let i = 0; i < 11; i++) b.box(frame, bayX - 2.46 + i * 0.49, y + 1.756, 7.063, 0.121, 0.31, 0.286);
    }
    windowPanel(doorX, 8.636, 5.826, 1.926, 2.741);
    b.box(frame, doorX, 3.476, 5.789, 2.54, 3.875, 0.192);
    b.box(wood, doorX, 3.328, 5.9, 1.867, 3.454, 0.161);
    b.box(glass, doorX, 4.097, 6.001, 1.327, 1.317, 0.136);
    b.oval(honey, doorX + 0.667, 3.147, 6.068, 0.107);
    for (let i = 0; i < 7; i++) {
      b.box(0xb69876, doorX, 0.11 + i * 0.23, 8.683 - i * 0.404, 2.856, 0.341, 0.629);
    }
    for (const s of [-1, 1]) {
      b.cylinder(trim, doorX + s * 1.281, 3.822, 7.09, 0.134, 4.746, 0.115, 8);
      b.beam(trim, doorX + s * 1.316, 0.936, 8.994, doorX + s * 1.316, 2.386, 6.374, 0.13);
      b.cylinder(frame, doorX + s * 1.316, 0.518, 8.899, 0.1, 0.994, 0.1, 7);
    }
    b.box(frame, doorX, 6.067, 6.422, 3.504, 0.27, 2.075);
    b.box(trim, doorX, 5.871, 6.483, 3.434, 0.117, 2.076);
    b.box(frame, 0, high - 0.537, 0, 10.932, 0.327, 11.977);
    b.box(trim, 0, high - 0.288, 0.293, 11.18, 0.213, 12.462);
    // Peaked gables with bargeboards, a circular attic vent and a row of finials.
    for (const s of [-1, 1]) {
      b.box(roof, s * 2.67, high + 2.078, 0, 7.188, 0.416, 12.813, 0, 0, -s * 0.676);
      b.box(trim, s * 2.67, high + 2.011, 6.411, 7.575, 0.364, 0.293, 0, 0, -s * 0.676);
      b.box(frame, s * 2.576, high + 1.814, 6.37, 6.805, 0.176, 0.263, 0, 0, -s * 0.676);
    }
    for (let i = 0; i < 12; i++) b.box(wall, 0, high + i * 0.34, 2.518, 10.278 - i * 0.848, 0.369, 7.136);
    b.cylinder(trim, 0, high + 1.51, 6.138, 0.853, 0.185, 0.853, 16, PI * 0.5);
    b.cylinder(frame, 0, high + 1.51, 6.253, 0.65, 0.135, 0.65, 16, PI * 0.5);
    b.box(milk, 0, high + 1.51, 6.343, 1.173, 0.095, 0.075);
    b.box(milk, 0, high + 1.51, 6.343, 0.095, 1.173, 0.075);
    b.cylinder(frame, 0, high + 4.277, 6.34, 0.116, 1.647, 0.087, 8);
    b.oval(honey, 0, high + 5.09, 6.34, 0.221);
    b.box(0x915a42, 2.94, high + 2, -2.339, 1.04, 3.879, 1.362);
    b.box(0x6d5145, 2.94, high + 3.826, -2.339, 1.27, 0.402, 1.535);
  }
  // Distant Victorians keep the exact roofline, bay window and color blocking.
  function farVictorian(b, id) {
    const [wall, frame] = paints[id];
    const high = 11.9 + (id % 3) * 0.382;
    const roof = [0x57424a, 0x435265, 0x756050][id % 3];
    b.box(wall, 0, high * 0.5 - 1, 0, 10.41, high + 2, 11.38);
    b.box(wall, 0, high + 0.73, 0, 5.54, 2.45, 11.6);
    b.box(trim, 0, high - 0.336, 0.293, 11.18, 0.42, 12.39);
    for (const s of [-1, 1]) {
      b.box(roof, s * 2.67, high + 2.078, 0, 7.188, 0.416, 12.813, 0, 0, -s * 0.676);
      b.box(trim, s * 2.67, high + 2.011, 6.411, 7.575, 0.364, 0.293, 0, 0, -s * 0.676);
    }
    const x = id % 2 ? 1.72 : -1.72;
    b.box(wall, x, 6.46, 6.04, 5.39, 10.1, 1.54);
    for (const y of [3.88, 8.691]) {
      b.box(frame, x, y, 6.89, 4.98, 3.33, 0.12);
      b.box(glass, x, y, 6.99, 4.46, 2.73, 0.12);
      for (const s of [-1, 1]) b.box(trim, x + s * 0.758, y, 7.07, 0.145, 3.07, 0.07);
      b.box(trim, x, y - 1.714, 6.442, 5.885, 0.395, 1.8);
      b.box(y < 5 ? wood : glass, -1.8 * x, y, 5.84, 2.14, 3.1, 0.368);
    }
    b.box(frame, 0, high + 1.57, 6.016, 1.18, 1.18, 0.15, 0, 0, 0.785);
    b.box(0x915a42, 2.94, high + 2, -2.339, 1.04, 3.879, 1.362);
  }
  function homes(parent, track) {
    const rand = random(3977);
    const street = paints.map((_, id) =>
      new Scatter(parent, (b) => victorian(b, id), GP.cityMat, true, true, 96).simplify(98, (b) =>
        farVictorian(b, id)
      )
    );
    for (const s of [-1, 1]) {
      for (const [lo, hi] of [
        [858, 1170],
        [1605, 1955],
        [2970, 3163],
      ]) {
        let d = lo,
          i = s > 0 ? 0 : 4;
        if (lo === 2970 && s < 0) continue;
        while (d < hi) {
          const lot = (s < 0 && lo === 1605 ? 26.5 : 21.81) + rand() * 0.62;
          const k = clamp(1 - s * lot * track.frame(d).bend, 0.63, 1.41);
          street[i % street.length].on(track, d, lot * s, -0.75, -s * PI * 0.5, 1, false);
          d += (11.86 + rand() * 0.39) / k;
          i += 1;
        }
      }
    }
    for (const row of street) row.send();
  }
  function cableCar() {
    const car = group();
    const b = new Batch();
    const sea = 0x23594f,
      red = 0xae4337,
      oak = 0xad6837;
    b.box(0x2a282c, 0, 0.545, 0, 2.77, 0.592, 8.72);
    b.box(wood, 0, 0.921, 0, 3.09, 0.246, 9.39);
    b.box(sea, 0, 1.591, 0, 2.93, 1.31, 8.755);
    b.box(milk, 0, 2.039, 0, 3.033, 0.183, 8.87);
    b.box(0x44322d, 0, 3.953, 0, 3.57, 0.286, 9.581);
    b.box(red, 0, 4.19, 0, 3.449, 0.263, 9.309);
    b.box(honey, 0, 4.293, 0, 3.49, 0.13, 9.368);
    b.box(sea, 0, 4.49, 0, 2.156, 0.337, 8.043);
    b.box(0x423033, 0, 4.714, 0, 2.499, 0.153, 8.347);
    for (const s of [-1, 1]) {
      b.box(oak, 1.479 * s, 1.546, 0, 0.223, 0.872, 7.699);
      b.box(0x5d3c34, 1.487 * s, 2.93, 0, 0.081, 1.6, 7.99);
      for (let i = 0; i < 8; i++) {
        b.box(GP.lamp(0x538490, 0xffcb72), 1.525 * s, 2.931, -3.62 + i * 1.032, 0.123, 1.544, 0.892);
        b.box(milk, 1.577 * s, 2.96, -4.111 + i * 1.032, 0.141, 1.733, 0.097);
      }
      b.box(honey, s * 1.568, 1.903, 0, 0.107, 0.115, 8.088);
      b.box(sea, 0, 1.49, 4.48 * s, 2.664, 1.025, 0.177);
      b.box(0x382c30, 0, 2.904, 4.414 * s, 2.721, 1.704, 0.108);
      for (const a of [-1, 1]) {
        b.box(milk, 1.327 * a, 2.804, 4.476 * s, 0.152, 1.943, 0.122);
        b.cylinder(0x161b24, s * 1.178, 0.413, a * 2.471, 0.49, 0.269, 0.49, 14, 0, 0, PI / 2);
        // Seafoam eyes watch from the windows.
        b.cylinder(iris, a * 0.575, 2.92, s * 4.5, 0.408, 0.105, 0.408, 16, PI / 2);
        b.cylinder(sable, a * 0.575, 2.976, s * 4.561, 0.314, 0.098, 0.314, 16, PI / 2);
        b.oval(milk, a * 0.501, 3.108, s * 4.625, 0.096, 0.096, 0.059);
        b.cylinder(honey, a * 1.043, 1.518, s * 4.68, 0.21, 0.132, 0.21, 12, PI / 2);
      }
      b.cylinder(GP.lamp(milk, 0xffdf8b), 0, 1.519, s * 4.695, 0.271, 0.192, 0.271, 12, PI / 2);
      b.box(0x433538, 0, 0.826, s * 4.716, 2.467, 0.24, 0.328);
    }
    b.send(car);
    const signs = new Batch();
    const map = GP.label('77  •  POWELL', '#fff6e5', '#b14529', 512, 88, 0.717);
    for (const s of [-1, 1]) {
      signs.card(0, 3.835, 4.799 * s, 2.658, 0.501, 0, s < 0 ? PI : 0);
      signs.card(s * 1.602, 1.49, 0, 4.671, 0.68, 0, s * PI * 0.5);
    }
    signs.send(car, new T.MeshBasicMaterial({ map }), false);
    return car;
  }
  function cable(parent, track) {
    const b = new Batch();
    for (let d = 1572; d < 1953; d += 3) {
      b.on(track, d, -14.25, -0.08);
      b.box(0x8f8278, 0, -0.093, 0, 4.214, 0.385, 3.16);
      for (const s of [-1, 1]) b.box(0x474552, s * 0.911, 0.128, 0, 0.136, 0.116, 3.23);
      for (let j = 0; j < 4; j++) b.box(0x806242, 0, 0.081, -1.107 + j * 0.75, 2.671, 0.133, 0.223);
    }
    b.send(parent);
    const cars = (parent.userData.cableCars = []);
    for (const d of [1649, 1871]) {
      const car = cableCar();
      parent.add(car);
      track.place(car, d, -14.25, 0.151);
      car.traverse((o) => {
        o.moving = true;
      });
      cars.push({ car, d });
    }
    return (clock) => {
      for (const entry of cars) {
        entry.at = 1950 - (((parent.userData.tourTime ?? clock) * 9.1 + entry.d - 1579) % 372);
        track.place(entry.car, entry.at, -14.25, 0.148);
      }
    };
  }
  function skylineMap() {
    const rand = random(29931);
    const map = texture(512, 1024, (c, w, h) => {
      const grad = c.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#def2f4');
      grad.addColorStop(0.66, '#91adbd');
      grad.addColorStop(1, '#688397');
      c.fillStyle = grad;
      c.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 32) {
        c.fillStyle = 'rgba(11,28,42,.27)';
        c.fillRect(0, y, w, 7);
        for (let x = 0; x < w; x += 42.667) {
          c.fillStyle = 'rgba(74,111,149,' + (0.12 + rand() * 0.38) + ')';
          if (rand() > 0.947) c.fillStyle = 'rgba(255,232,174,.81)';
          c.fillRect(x + 2, y + 9, 37, 20);
        }
      }
    });
    return map;
  }
  function downtown(parent, track) {
    const rand = random(4007),
      map = skylineMap();
    const face = new T.MeshLambertMaterial({ map, vertexColors: true });
    parent.userData.skyline = face;
    const block = new Scatter(
      parent,
      (b) => {
        b.add(new T.BoxGeometry(), 0xffffff, 0, 0.5, 0, 1, 1, 1, 0, 0, 0, 0.72, null, [0, 0, 1, 1]);
      },
      face,
      false,
      true,
      247
    );
    const roofs = new Batch(),
      ground = new Batch(),
      m = new T.Matrix4();
    for (let z = 186; z <= 428; z += 41) {
      for (let x = 301; x <= 1152; x += 39) {
        const baseX = x + rand() * 9,
          baseZ = z + rand() * 11;
        const point = track.nearest(baseX, baseZ);
        if (point.dist < 71) continue;
        if (Math.hypot(baseX - 558, baseZ - 332) < 52 || Math.hypot(baseX - 719, baseZ - 348) < 55) continue;
        const w = 22 + rand() * 16,
          d = 20 + rand() * 18,
          y = 12;
        const h = (17 + rand() ** 2 * 102) * (x < 458 ? 0.62 : 1);
        const paint = [0xffe8d5, 0xacc9d9, 0x7aa2b4, 0xe9c5ae, 0xfaf1dc, 0xcdc7bf][(rand() * 6) | 0];
        ground.box(0x728969, baseX, 3, baseZ, 51, 17, 58);
        block.add(m.makeScale(w, h, d).setPosition(baseX, y, baseZ), paint);
        roofs.box(0xcabdaf, baseX, y + h, baseZ, w + 0.8, 1.2, d + 1);
        roofs.box(0x91979a, baseX, y + h + 1, baseZ, w * 0.62, 3.8, d * 0.72);
        for (const s of [-1, 1])
          roofs.box(0xcac2b3, baseX, w * 0.02 + y + h * 0.5, baseZ + d * 0.502 * s, 1.961, h, 0.788);
      }
    }
    block.send();
    roofs.send(parent, GP.cityMat, false);
    ground.send(parent, GP.cityMat, false);
    const b = new Batch();
    b.at(558, 9, 332, -0.456);
    // The Transamerica Pyramid has two exterior elevator wings and a white spire.
    b.cylinder(0xe4d6be, 0, 57, 0, 34.64, 114, 4.63, 4, 0, PI / 4);
    for (let i = 0; i < 31; i++) {
      const y = 6 + 3.213 * i;
      b.cylinder(0x89949c, 0, y, 0, 35.108 - y * 0.263, 0.915, 34.914 - y * 0.263, 4, 0, PI / 4);
    }
    for (const s of [-1, 1]) {
      b.box(0xffecd1, 12.04 * s, 65.46, 0, 4.872, 40.93, 9.141);
      b.box(0xc5b8ad, 14.233 * s, 65, 0, 0.649, 41, 3.18);
    }
    b.cylinder(milk, 0, 127.9, 0, 5.173, 29, 0.266, 4, 0, PI / 4);
    b.cylinder(0xf1c6a6, 0, 145, 0, 0.311, 6, 0.164, 8);
    // Rounded glass crown on the Salesforce Tower silhouette.
    b.at(719, 9, 348);
    for (let i = 0; i < 45; i++) {
      const t = i / 45,
        r = 21.933 - 7.723 * t * t * t;
      b.cylinder(i < 39 ? 0x6195b4 : 0x97bdd1, 0, 3.1 * i, 0, r, 3.12, r - 0.072, 24);
      b.cylinder(i < 39 ? 0xafc8d5 : 0xd5e6e7, 0, 3.1 * i + 1.3, 0, r + 0.206, 0.47, r + 0.177, 24);
    }
    b.cylinder(0xd8e3db, 0, 139, 0, 14.927, 2.11, 14.709, 24);
    b.send(parent, GP.cityMat, false);
    const tower = new Batch();
    tower.at(1197, 0, -148);
    tower.oval(0x669661, 0, 0, 0, 153, 51, 99, true);
    // Sutro Tower. Three tapered legs tied together by cross-bracing.
    const offsets = [0, TAU / 3, (2 * TAU) / 3];
    for (let i = 0; i < 3; i++) {
      const a = offsets[i],
        b = offsets[(i + 1) % 3];
      for (let n = 0; n < 8; n++) {
        const y = 42 + n * 11,
          r = 18 - 1.21 * n;
        const c = n % 2 ? milk : 0xc84c37;
        tower.beam(c, cos(a) * r, y, sin(a) * r, cos(a) * (r - 1.21), y + 11, sin(a) * (r - 1.21), 1.838);
        tower.beam(c, cos(a) * r, y, sin(a) * r, cos(b) * (r - 1.21), y + 11, sin(b) * (r - 1.21), 0.661);
        tower.beam(c, cos(b) * r, y, sin(b) * r, cos(a) * (r - 1.21), y + 11, sin(a) * (r - 1.21), 0.661);
        if ([3, 5, 7].includes(n))
          tower.beam(0xc74b37, cos(a) * (r + 4), y, sin(a) * (r + 4), cos(b) * (r + 4), y, sin(b) * (r + 4), 2.683);
      }
      for (let j = 0; j < 4; j++)
        tower.cylinder(
          j % 2 ? milk : 0xcb4930,
          cos(a) * 8.32,
          133 + 6.53 * j,
          sin(a) * 8.32,
          1.247 - j * 0.204,
          6.56,
          1.061 - j * 0.204,
          8
        );
    }
    tower.send(parent, GP.cityMat, false);
  }
  Object.assign(GP, { homes, cable, downtown });
})();

(() => {
  'use strict';
  const GP = KimiGP;
  const { T, random, texture, Batch, Scatter, brand, paw } = GP;
  const { sin, PI } = Math;
  const { milk, honey } = brand;
  const red = 0xc44533,
    jade = 0x167568,
    deep = 0x284142,
    tea = 0x20554e;
  function roof(b, y, w, z, depth) {
    b.box(tea, 0, y - 0.27, z, w - 0.8, 0.59, depth - 0.49);
    // Swept eaves made from overlapping glazed tiles.
    for (let i = 0; i < 6; i++) {
      const r = (w + 1.84 - i * 0.661) * 0.5,
        top = y + i * 0.245;
      b.box(i % 2 ? jade : tea, 0, top, z, r * 1.48, 0.362, depth + 0.85 - i * 0.451);
      for (const s of [-1, 1]) {
        b.box(
          i % 2 ? jade : tea,
          s * r * 0.861,
          top + 0.401,
          z,
          r * 0.371,
          0.382,
          depth + 0.862 - i * 0.45,
          0,
          0,
          s * 0.247
        );
        if (!i)
          b.box(honey, s * r * 0.86, top + 0.275, z + depth * 0.5 + 0.433, r * 0.386, 0.126, 0.17, 0, 0, s * 0.24);
      }
    }
    b.box(honey, 0, y + 1.627, z, w * 0.642, 0.151, 0.231);
    for (const s of [-1, 1]) b.oval(honey, s * (w * 0.311), y + 1.778, z, 0.34, 0.4, 0.343);
  }
  function shopfront(b, index) {
    const wall = [0xf5bd83, 0xf29570, 0xffdaa1, 0xc47754, 0xa2b790, 0xf1ab75][index];
    const h = 12.3 + (index % 3) * 4.77;
    const accent = index % 2 ? red : tea;
    b.box(0x927474, 0, -0.9, 0, 12.55, 3.617, 10.897);
    b.box(wall, 0, h * 0.5, 0, 12.37, h, 10.73);
    // Recessed shop windows and a striped awning.
    b.box(0x3b3135, 0, 2.27, 5.366, 11.96, 4.483, 0.297);
    for (let col = -2; col < 3; col++) {
      b.box(0x5a757b, col * 2.24, 2.255, 5.581, 2.015, 3.46, 0.137);
      b.box(GP.lamp(0xd99652, 0xe2833f), col * 2.24, 2.654, 5.657, 1.914, 1.492, 0.103);
      b.box(0x654533, col * 2.24, 2.474, 5.746, 0.152, 3.652, 0.125);
      b.box(0x744731, col * 2.24, 2.474, 5.782, 2.11, 0.123, 0.131);
      b.box(0x87603b, col * 2.24, 0.864, 5.773, 2.11, 0.721, 0.233);
    }
    for (let i = 0; i < 14; i++) {
      b.box(i % 2 ? accent : milk, -5.6 + i * 0.86, 4.459, 6.402, 0.866, 0.165, 1.93, 0.432);
      b.box(i % 2 ? accent : milk, -5.6 + i * 0.86, 3.927, 7.317, 0.866, 0.41, 0.168);
    }
    for (let floor = 0; floor <= index % 3; floor++) {
      const y = 8.133 + floor * 4.77;
      for (let col = -2; col < 3; col++) {
        const x = col * 2.296;
        b.box(deep, x, y + 1.18, 5.552, 1.747, 2.478, 0.282);
        b.box(GP.lamp(0x7b9999, 0xa84828), x, y + 1.17, 5.697, 1.468, 2.19, 0.092);
        b.box(GP.lamp(0xffdf99, 0xff9948), x, y + 0.66, 5.761, 1.257, 0.91, 0.04);
        b.box(accent, x, y + 1.125, 5.795, 0.181, 2.369, 0.145);
        b.box(accent, x, y + 1.319, 5.796, 1.516, 0.143, 0.144);
      }
      b.box(tea, 0, y - 0.368, 6.252, 12.35, 0.342, 1.917);
      b.box(honey, 0, y - 0.232, 7.181, 12.39, 0.099, 0.181);
      for (let j = 0; j < 28; j++) b.box(accent, -5.921 + j * 0.437, y + 0.394, 7.071, 0.135, 1.306, 0.154);
      b.box(accent, 0, y + 1.053, 7.068, 12.385, 0.28, 0.239);
      for (const s of [-1, 1]) b.box(accent, s * 5.891, y + 1.871, 6.811, 0.277, 4.381, 0.289);
    }
    roof(b, h, 12.449, 1.81, 9.63);
  }
  function china(parent, track) {
    const rand = random(1134),
      street = new Batch(),
      lamps = new Batch(),
      signs = new Batch();
    const houses = Array.from({ length: 6 }, (_, i) =>
      new Scatter(parent, (b) => shopfront(b, i), GP.cityMat, true, true, 81).simplify(96, (b) => {
        const height = 12.3 + (i % 3) * 4.77;
        const wall = [0xf5bd83, 0xf29570, 0xffdaa1, 0xc47754, 0xa2b790, 0xf1ab75][i];
        const paint = i % 2 ? red : tea;
        b.box(wall, 0, height * 0.5, 0, 12.37, height, 10.73);
        b.box(deep, 0, 2.41, 5.54, 11.97, 4.55, 0.45);
        b.box(paint, 0, 4.459, 6.402, 12.1, 0.215, 1.93, 0.432);
        for (let j = 0; j <= i % 3; j++) {
          const y = 8.1 + j * 4.77;
          b.box(tea, 0, y - 0.368, 6.252, 12.35, 0.342, 1.917);
          b.box(paint, 0, y + 0.447, 7.071, 12.385, 1.16, 0.225);
          for (let x = -2; x < 3; x++)
            b.box(GP.lamp(0x7b8989, 0xf09154), x * 2.296, y + 1.16, 5.576, 1.76, 2.46, 0.271);
        }
        b.box(tea, 0, height + 0.46, 1.24, 13.3, 1.45, 11.2);
        for (const s of [-1, 1]) b.box(jade, s * 5.29, height + 1, 1.22, 3.5, 1.21, 11, 0, 0, s * 0.27);
      })
    );
    // Local businesses imagined for Kimi's neighbourhood.
    const legends = [
      'QUAIL TO GO',
      'SIX FRECKLES',
      'TUNA CLUB',
      'LUCKY • 777',
      'DA BIRD',
      'SUNNY’S BUNS',
      'FETCH 24H',
      'KIKI DEE TEA',
      'OSCAR’S FISH',
      'SILL CAFÉ',
      'CATNIP',
      'PAW & CO.',
    ];
    const names = texture(1024, 2048, (c, w) => {
      for (let i = 0; i < 16; i++) {
        const y = i * 128;
        c.fillStyle = ['#a63920', '#225346', '#463037', '#8e4345'][i % 4];
        c.fillRect(0, y, w, 128);
        c.strokeStyle = '#fbd281';
        c.lineWidth = 4;
        c.strokeRect(9, y + 8, w - 18, 112);
        c.fillStyle = '#fff6d5';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = '900 84px "DM Sans",sans-serif';
        c.fillText(legends[i % legends.length], w * 0.5, y + 67, 731);
        for (const x of [72, w - 72]) paw(c, x, y + 66, 36, '#ffeaa7');
      }
    });
    for (const s of [-1, 1]) {
      let n = s > 0 ? 0 : 6;
      for (let d = 1965; d < 2338;) {
        const lot = 20.45;
        houses[n % 6].on(track, d, lot * s, -0.59, -PI * 0.5 * s, 1, false);
        signs.on(track, d, lot * s, -0.59, -PI * 0.5 * s, 1, false);
        signs.card(0, 6.14, 5.95, 11.32, 1.42, 0, 0, 0, [0, 1 - ((n % 12) + 1) / 16, 1, 1 / 16]);
        if (n % 3 !== 1) {
          street.on(track, d, lot * s, -0.59, -PI * 0.5 * s, 1, false);
          street.box(tea, 4.81, 9.89, 7.386, 0.562, 5.84, 1.521);
          street.box(GP.lamp(0xffb963, 0xffb341), 4.81, 9.89, 8.01, 0.594, 5.73, 0.326);
          for (let i = 0; i < 3; i++) {
            street.oval(GP.lamp(0xc83621, 0xfd3413), 4.81, 8.24 + 1.66 * i, 8.139, 0.758, 0.784, 0.68, true);
            street.cylinder(honey, 4.81, 9.026 + 1.66 * i, 8.139, 0.397, 0.18, 0.397, 10);
          }
        }
        d += 13.827 / (1 - s * lot * track.frame(d).bend);
        n++;
      }
    }
    for (const h of houses) h.send();
    signs.send(parent, new T.MeshLambertMaterial({ map: names }), false);
    const banners = new Batch();
    for (const d of [1960, 2329]) {
      street.on(track, d);
      for (const s of [-1, 1]) {
        street.box(0x5b5450, s * 10.33, 0.737, 0, 2.183, 1.662, 2.408);
        street.cylinder(red, s * 10.33, 4.641, 0, 0.74, 8.42, 0.669, 16);
        for (const y of [1.43, 1.96, 7.628, 8.32]) street.cylinder(honey, s * 10.33, y, 0, 0.812, 0.27, 0.817, 16);
        street.beam(tea, s * 10.33, 6.282, 0, s * 7.564, 9.164, 0, 0.617, 1.364);
        street.beam(honey, s * 10.33, 6.753, 0, s * 7.944, 9.131, 0, 0.387, 1.444);
      }
      street.box(red, 0, 9.234, 0, 24.892, 1.732, 2.118);
      street.box(honey, 0, 8.283, 0, 24.382, 0.246, 2.11);
      roof(street, 10.811, 26.5, 0, 4);
      banners.on(track, d);
      for (const s of [-1, 1]) banners.card(0, 9.246, s * 1.141, 10.7, 1.8, 0, s === 1 ? 0 : PI);
    }
    const gateArt = texture(1024, 174, (c, w, h) => {
      c.fillStyle = '#1c453f';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = '#ffcf6e';
      c.lineWidth = 6;
      c.strokeRect(6, 6, w - 12, h - 12);
      c.fillStyle = '#ffedb0';
      c.font = '1000 103px "DM Sans",sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('CHINATOWN', w * 0.5, 90, 731);
      for (const x of [82, 942]) paw(c, x, 89, 44, '#ffe493');
    });
    banners.send(parent, new T.MeshLambertMaterial({ map: gateArt }), false);
    const lantern = new Scatter(
      parent,
      (b) => {
        b.oval(0xee5022, 0, 0, 0, 0.5, 0.569, 0.5, true);
        b.cylinder(0xff8e39, 0, 0, 0, 0.512, 0.109, 0.512, 12);
        for (const s of [-1, 1]) b.cylinder(0xffbf50, 0, s * 0.515, 0, 0.26, 0.14, 0.261, 10);
        b.cylinder(0xf7bc50, 0, -0.742, 0, 0.082, 0.442, 0.06, 7);
      },
      GP.simpleMat,
      false,
      false,
      70
    ).simplify(76, (b) => b.oval(0xff5922, 0, 0, 0, 0.58, 0.78, 0.58));
    for (let d = 1977; d < 2316; d += 22.1) {
      street.on(track, d);
      lamps.on(track, d);
      for (const s of [-1, 1]) {
        street.cylinder(tea, s * 10.69, 5.342, 0, 0.153, 10.928, 0.11, 9);
        lamps.oval(0xffd976, s * 10.69, 10.966, 0, 0.266);
      }
      for (let i = 0; i < 12; i++) {
        const u = i / 12,
          v = (i + 1) / 12;
        const x = -10.73 + 21.46 * u,
          y = 10.676 - 2.57 * sin(PI * u);
        street.beam(0x49343a, x, y, 0, -10.73 + 21.46 * v, 10.676 - 2.57 * sin(PI * v), 0, 0.051, 0.051, true);
        if (i) lantern.on(track, d, x, y - 0.51, 0, 0.83 + rand() * 0.25);
      }
    }
    street.send(parent);
    lamps.send(parent, GP.simpleMat, false, false);
    lantern.send();
  }
  Object.assign(GP, { china });
})();
