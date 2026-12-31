/* Animated race-day spectators, lucky charms and small things to spot in the bay. */
(() => {
  'use strict';
  const GP = KimiGP;
  const { T, random, group, texture, Batch, Scatter, brand } = GP;
  const { PI, sin, cos, abs } = Math;
  const { milk, iris, sable, honey, pink } = brand;
  const faceInk = 0x332221,
    sea = 0x70cda9;
  const porcelain = new T.IcosahedronGeometry(1, 3);
  function kitten(b, coat, large = false) {
    if (large) b.add(porcelain, coat, 0, 0.674, 0, 1, 0.893, 0.841);
    else b.oval(coat, 0, 0.674, 0, 1, 0.893, 0.841);
    for (const s of [-1, 1]) {
      b.cylinder(coat, s * 0.617, 1.336, 0.035, 0.447, 0.978, 0.08, 5, 0, 0.153, -s * 0.29);
      b.cylinder(pink, s * 0.641, 1.4, 0.255, 0.292, 0.64, 0.041, 5, 0, 0.157, -s * 0.29);
      if (!large) {
        b.oval(faceInk, s * 0.389, 0.758, 0.736, 0.212, 0.247, 0.112);
        b.oval(milk, s * 0.389 - 0.066, 0.844, 0.847, 0.058, 0.062, 0.034);
      } else {
        const x = s * 0.389;
        b.add(porcelain, faceInk, x, 0.758, 0.736, 0.225, 0.246, 0.122);
        b.add(porcelain, sea, x, 0.758, 0.792, 0.201, 0.219, 0.096);
        b.add(porcelain, faceInk, x, 0.777, 0.839, 0.174, 0.179, 0.071);
        b.add(porcelain, milk, x - 0.062, 0.862, 0.898, 0.057, 0.057, 0.022);
        b.oval(milk, x + 0.064, 0.696, 0.904, 0.023, 0.023, 0.012, true);
        for (const [x, y] of [
          [0.181, 0.58],
          [0.239, 0.553],
          [0.181, 0.495],
        ])
          b.oval(sable, s * x, y, 0.834, 0.016);
        b.add(porcelain, 0xfffcf7, s * 0.149, 0.377, 0.779, 0.219, 0.189, 0.078);
        b.oval(0xdf9278, s * 0.616, 0.492, 0.613, 0.138, 0.068, 0.064);
        for (let i = 0; i < 2; i++) {
          const y = 0.389 - i * 0.125;
          b.beam(faceInk, s * 0.394, y, 0.774, s * 0.921, y - i * 0.112, 0.646, 0.015, 0.015, true);
        }
        b.beam(faceInk, 0, 0.324, 0.865, s * 0.098, 0.301, 0.854, 0.014, 0.014, true);
        b.beam(faceInk, s * 0.098, 0.301, 0.854, s * 0.158, 0.352, 0.842, 0.014, 0.014, true);
      }
    }
    b.oval(pink, 0, 0.483, 0.859, 0.116, 0.071, 0.043, true);
  }
  function luckyCat(parent, track) {
    const stage = group(parent);
    track.place(stage, 1451, 14.9, 0);
    stage.position.y += 2.21;
    stage.rotation.set(0, -0.73, 0);
    stage.scale.setScalar(3.7);
    const base = new Batch(),
      pawNode = group(stage),
      hand = new Batch();
    base.cylinder(0x804037, 0, -3.1, 0, 1.36, 6.19, 1.41, 20);
    base.cylinder(honey, 0, 0.056, 0, 1.48, 0.224, 1.458, 24);
    base.cylinder(0xd35236, 0, 0.227, 0, 1.392, 0.19, 1.377, 24);
    base.add(porcelain, milk, 0, 1.246, 0, 0.926, 1.233, 0.856);
    for (const s of [-1, 1]) base.oval(milk, s * 0.51, 0.544, 0.48, 0.428, 0.399, 0.566, true);
    base.cylinder(0xab3928, 0, 1.745, 0, 0.88, 0.222, 0.875, 18);
    base.oval(honey, 0, 1.721, 0.92, 0.21, 0.21, 0.21, true);
    base.ring(honey, 0, 1.085, 0.861, 0.53, 0.068, 32);
    base.cylinder(0xe28827, 0, 1.085, 0.869, 0.5, 0.076, 0.5, 32, PI / 2);
    base.oval(milk, -0.738, 1.179, 0.702, 0.332, 0.53, 0.292, true);
    base.at(0, 1.776, 0, 0, 1.075);
    kitten(base, milk, true);
    base.send(stage);
    const plaque = GP.label('777', '#fff3b6', null, 256, 128, 0.81, true);
    GP.decal(stage, plaque, 0, 1.072, 0.961, 0.902, 0.52, 0, true);
    pawNode.position.set(0.846, 1.306, 0.529);
    hand.oval(milk, 0.215, 0.393, 0.16, 0.306, 0.722, 0.346, true);
    hand.add(porcelain, milk, 0.21, 0.893, 0.183, 0.359, 0.437, 0.358);
    hand.add(porcelain, pink, 0.21, 0.834, 0.52, 0.18, 0.15, 0.046);
    for (let i = -1; i <= 1; i++)
      hand.oval(pink, 0.21 + i * 0.136, 1.04, 0.493 - 0.041 * abs(i), 0.054, 0.065, 0.045);
    hand.send(pawNode);
    return (t) => {
      pawNode.rotation.x = 0.51 * sin(t * 3.9) + 0.13;
    };
  }
  function crowds(parent, track) {
    const rand = random(1067);
    const attire = [0xffad3c, 0x238a8c, 0x983f63, 0xe65e46, 0xa0cdd5, 0xffedd8];
    const coats = [0xfff1dd, 0xe48f41, 0x998787, 0x544244, 0xf1ca9c, 0xfffbeb];
    const fans = attire.map(
      (body, i) =>
        new Scatter(
          parent,
          (b) => {
            b.oval(body, 0, 0.62, 0, 0.344, 0.582, 0.293);
            b.at(0, 0.967, 0, 0, 0.458);
            kitten(b, coats[i]);
            b.at();
            for (const s of [-1, 1]) {
              b.beam(
                body,
                0.252 * s,
                0.797,
                0,
                0.469 * s,
                (i % 3 === 1 ? 1.092 : 0.653) + 0.147 * s,
                0.099,
                0.095,
                0.095,
                true
              );
              b.oval(coats[i], 0.481 * s, (i % 3 === 1 ? 1.092 : 0.653) + 0.147 * s, 0.099, 0.126, 0.146, 0.11);
            }
          },
          GP.cityMat,
          false,
          false,
          135
        )
    );
    const bleachers = new Batch();
    function row(d, s, n, x = 11.48, h = 0, stride = 1.244) {
      for (let j = 0; j < n; j++) {
        const dist = d + (j - (n - 1) / 2) * stride;
        if (rand() > 0.86) continue;
        const i = (rand() * fans.length) | 0;
        fans[i].on(track, dist, s * x, h, -s * PI * 0.5 + rand() * 0.622 - 0.31, 0.79 + rand() * 0.35, true);
      }
    }
    // Stands set back from the safety barriers. Small clusters along the waterfront.
    for (const [d, s, count] of [
      [-22, -1, 18],
      [-22, 1, 18],
      [531, -1, 10],
      [828, -1, 13],
      [1065, 1, 12],
      [1198, 1, 14],
      [1291, 1, 11],
      [1362, -1, 14],
      [1518, -1, 10],
      [1591, 1, 11],
      [1946, -1, 9],
      [2364, 1, 10],
      [2435, 1, 20],
      [2527, 1, 12],
      [2712, 1, 11],
      [2907, -1, 13],
      [3002, -1, 19],
      [3172, -1, 16],
      [3194, 1, 11],
      [3227, -1, 15],
      [3228, 1, 13],
    ]) {
      const big = d < 0 || d > 3120 || d === 1291 || d === 1362 || d === 1518 || d === 3002;
      const n = big ? 4 : 1;
      for (let k = 0; k < n; k++) {
        const x = (big ? 12.71 : 11.165) + k * 1.392,
          y = k * 0.826;
        row(d, s, count, x, y + 0.05);
        if (big) {
          for (let j = 0; j < count; j++) {
            const dist = d + (j - (count - 1) * 0.5) * 1.244;
            bleachers.on(track, dist, s * x, 0);
            bleachers.box(0x495363, 0, (y - 1.499) * 0.5, 0, 1.47, y + 1.43, 1.49);
            bleachers.box(k % 2 ? iris : milk, 0, y, 0, 1.52, 0.105, 1.47);
          }
        }
      }
    }
    for (const f of fans) f.send();
    bleachers.send(parent, GP.cityMat, false);
    const lucky = luckyCat(parent, track);
    // Hand-lettered fan boards, including nods to Kimi's favourite places and toys.
    const placards = [
      'GO KIMI!',
      'BORN 7 / 7',
      'SIX FRECKLES',
      'FETCH!',
      '77',
      'SAVE THE SILL',
      'TUNA CLUB',
      'PURR POWER',
    ];
    const placardMap = texture(768, 2048, (c, w) => {
      for (let i = 0; i < placards.length; i++) {
        const y = i * 256;
        c.fillStyle = ['#fff6e5', '#a5cfbd', '#f0b650', '#efa2af'][i % 4];
        c.fillRect(0, y, w, 256);
        c.fillStyle = '#32241b';
        c.save();
        c.translate(384, y + 136);
        c.transform(1, 0, -0.13, 1, 0, 0);
        c.font = '1000 135px "DM Sans",sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(placards[i], 0, 0, 699);
        c.restore();
        c.lineWidth = 8;
        c.strokeStyle = '#32241b';
        c.strokeRect(9, y + 10, 750, 236);
      }
    });
    const boards = new Batch();
    for (const [i, d, s] of [
      [0, -14, 1],
      [5, 824, -1],
      [3, 1062, 1],
      [1, 1288, 1],
      [2, 1363, -1],
      [4, 1518, -1],
      [7, 2435, 1],
      [6, 3001, -1],
      [0, 3175, -1],
      [4, 3194, 1],
    ]) {
      boards.on(track, d, s * 12.41, 0, -s * 1.046);
      boards.card(0, 2.531, 0, 3.642, 1.216, 0, 0, rand() * 0.337 - 0.181, [0, 1 - (i + 1) / 8, 1, 1 / 8]);
    }
    boards.send(parent, new T.MeshLambertMaterial({ map: placardMap, side: T.DoubleSide }), false);
    return lucky;
  }
  function birds(parent) {
    const rand = random(9017);
    const gull = new T.BufferGeometry();
    gull.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        [
          0, 0, 0.14, 0.48, 0.151, 0.118, 0.98, 0, 0.014, 0.53, 0.157, -0.166, 0, 0.016, -0.19, -0.48, 0.151, 0.118,
          -0.98, 0, 0.014, -0.53, 0.157, -0.166,
        ],
        3
      )
    );
    gull.setIndex([0, 1, 3, 1, 2, 3, 3, 4, 0, 0, 4, 7, 7, 5, 0, 7, 6, 5]);
    gull.computeVertexNormals();
    const flock = new T.InstancedMesh(gull, new T.MeshBasicMaterial({ color: milk, side: T.DoubleSide }), 44);
    flock.frustumCulled = false;
    parent.add(flock);
    const obj = new T.Object3D();
    const data = Array.from({ length: 44 }, (_, i) => {
      const cx = [150, 324, 998, 795, 439, 314][Math.floor(i / 8)];
      const cz = [-18, 144, 172, 512, 513, 664][Math.floor(i / 8)];
      return [cx + rand() * 85, cz + rand() * 23, 23 + rand() * 12, i * 1.97];
    });
    const balloons = [];
    for (const [x, y, z, a, k, c] of [
      [239, 55, 109, -1.968, 6, 0xfff0cb],
      [373, 50, -29, -0.978, 4.435, 0xf9b1b5],
      [1250, 77, -98, -0.62, 6.91, 0xffdb8e],
      [781, 46, 548, -3.326, 5.971, 0xfff0de],
      [371, 43, 425, 1.761, 4.17, 0xf9b1b5],
      [91, 48, 748, 2.733, 6.31, 0xfff0d8],
    ]) {
      const root = group(parent, x, y, z),
        b = new Batch();
      root.scale.setScalar(k);
      root.rotation.y = a;
      kitten(b, c, true);
      b.cylinder(0x815541, 0, -1.013, 0, 0.253, 0.356, 0.334, 9);
      b.cylinder(0xeba04f, 0, -0.866, 0, 0.351, 0.074, 0.341, 9);
      b.cylinder(0x3d524d, 0, -0.197, 0, 0.282, 0.183, 0.491, 12);
      b.oval(0xffac35, 0, -0.462, 0, 0.083, 0.168, 0.081);
      for (const s of [-1, 1])
        for (const l of [-1, 1])
          b.beam(sable, s * 0.228, -0.889, l * 0.198, s * 0.223, -0.205, l * 0.222, 0.017, 0.017, true);
      b.send(root, GP.cityMat, false, false);
      balloons.push({ root, y, a });
    }
    return (clock) => {
      for (const { root, y, a } of balloons) {
        root.position.y = y + sin(clock * 0.67 + y) * 1.964;
        root.rotation.y = a + sin(clock * 0.34) * 0.15;
        root.rotation.z = 0.069 * sin(clock * 0.85 + a);
      }
      for (let i = 0; i < data.length; i++) {
        const [x, z, y, a] = data[i];
        obj.position.set(
          x + sin(clock * 0.24 + a) * 13,
          y + sin(clock * 0.71 + a) * 1.78,
          z + cos(clock * 0.159 + a) * 24
        );
        obj.rotation.y = clock * 0.159 + a;
        obj.rotation.z = sin(clock * 0.23 + a) * 0.38;
        obj.scale.set(1.25, 0.8 + sin(clock * 5.3 + a) * 1.36, 1.531);
        obj.updateMatrix();
        flock.setMatrixAt(i, obj.matrix);
      }
      flock.instanceMatrix.needsUpdate = true;
    };
  }
  Object.assign(GP, { crowds, birds });
})();
