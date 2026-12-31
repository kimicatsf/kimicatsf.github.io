/* A deliberately compressed San Francisco. Landmarks follow the curves of the two stripes. */
(() => {
  'use strict';
  const GP = KimiGP;
  const { V, Batch } = GP;
  const { pow } = Math;

  function bridge(parent, track) {
    const red = 0xd44929,
      vermillion = 0xf45e30,
      shade = 0x932f26,
      steel = 0x993728;
    const towers = [121, 396];
    const lights = (parent.userData.lights = []);
    // Art Deco stepped tower legs, portal beams and recessed ribs.
    for (const d of towers) {
      const b = new Batch();
      b.on(track, d, 0, 0, 0, 1, false);
      for (const s of [-1, 1]) {
        const x = 14.1 * s;
        b.box(0x7c7972, x, -16, 0, 10.55, 9.7, 15.1);
        b.box(0xc3aba0, x, -11.15, 0, 9.12, 1.2, 12.83);
        for (let i = 0; i < 4; i++) {
          const w = 5.35 - 0.47 * i;
          const low = i * 20 - 11,
            high = low + 20;
          b.box(red, x, (low + high) * 0.5, 0, w, 20, 7.7 - i * 0.818);
          for (const a of [-1, 1]) {
            const z = a * (3.91 - 0.408 * i);
            b.box(shade, x, low + 10, z, w * 0.6, 20, 0.13);
            for (const side of [-1, 1]) {
              b.box(vermillion, x + side * w * 0.397, low + 10, z, w * 0.154, 20, 0.32);
              b.box(red, x + side * w * 0.128, low + 10, z, 0.29, 20, 0.21);
            }
            b.box(vermillion, x + a * (w * 0.5), low + 10, 0, 0.146, 20, 1.094);
          }
          b.box(shade, x, high - 0.33, 0, w + 0.305, 0.68, 8.1 - i * 0.818);
          b.box(vermillion, x, high, 0, w + 0.511, 0.24, 8.32 - i * 0.818);
        }
        b.box(red, x, 70.61, 0, 3.8, 3.22, 4.95);
        b.box(vermillion, x, 72.21, 0, 3.83, 0.32, 5.383);
        b.box(red, x, 72.92, 0, 2.356, 1.35, 4.738);
        b.cylinder(0x762728, x, 74.19, 0, 0.37, 1.22, 0.26, 8);
        b.oval(0xffd68a, x, 74.98, 0, 0.312);
        b.box(0xa9a7a5, s * 11.34, 1.16, 0, 1.13, 2.396, 11);
        for (const h of [17.3, 30.6, 43.3, 55.48, 66.41]) {
          b.beam(red, x, h - 4.652, 0, x - s * 5.65, h, 0, 1.135, 2.764);
          b.box(vermillion, x - s * 2.45, h - 1.21, 0, 2.588, 0.63, 3.02);
        }
      }
      for (const h of [-6.5, -2.8, 17.3, 30.6, 43.3, 55.48, 66.41]) {
        const height = h === 17.3 ? 2.963 : 2.317;
        b.box(red, 0, h, 0, 26.57, height, 3.82);
        for (const s of [-1, 1]) {
          b.box(vermillion, 0, h + s * (height / 2 - 0.1), 0, 26.15, 0.34, 4.13);
          b.box(shade, 0, h, s * 1.926, 24.34, 0.904, 0.13);
          for (let x = -11; x <= 11; x++) b.box(red, x, h, s * 2, 0.212, 1.61, 0.302);
        }
      }
      b.send(parent);
    }
    // Continuous suspension ropes, drop rods and a lattice girder under the roadway.
    function elevation(d) {
      if (d < towers[0]) return 3 + 67 * pow((d + 18) / (towers[0] + 18), 2.04);
      if (d > towers[1]) return 3 + 67 * pow((558 - d) / (558 - towers[1]), 2.04);
      return 9.8 + 60.2 * pow((2 * (d - towers[0])) / (towers[1] - towers[0]) - 1, 2);
    }
    const b = new Batch();
    const sockets = new Batch();
    for (const s of [-1, 1]) {
      let prev, foot;
      for (let d = -18; d <= 558; d += 3.5) {
        const q = track.frame(d);
        const p = q.pos.addScaledVector(q.right, s * 13.97);
        p.y = 16 + elevation(d);
        if (prev) b.beam(red, ...prev.toArray(), ...p.toArray(), 0.482, 0.482, true);
        prev = p;
        lights.push([p.clone().add(V(0, 0.418, 0)), 1.495, 0xffb259]);
        if ((d + 18) % 10.5 === 0) {
          b.beam(steel, p.x, 14.96, p.z, p.x, p.y, p.z, 0.109, 0.109, true);
          b.cylinder(shade, p.x, p.y, p.z, 0.595, 0.66, 0.595, 8);
          b.cylinder(vermillion, p.x, p.y + 0.33, p.z, 0.61, 0.122, 0.61, 8);
          b.box(red, p.x, 15.2, p.z, 1.52, 1.88, 1.61);
          const a = track.point(d, 11 * s, -0.77);
          b.beam(red, p.x, 15.12, p.z, a.x, a.y, a.z, 0.841, 0.89);
        }
        const top = track.point(d, 11.41 * s, -1.06),
          bottom = track.point(d, 11.41 * s, -4.29);
        if (foot) {
          b.beam(red, ...foot.top.toArray(), ...top.toArray(), 0.467, 0.495);
          b.beam(red, ...foot.bottom.toArray(), ...bottom.toArray(), 0.367, 0.413);
          b.beam(red, ...foot.top.toArray(), ...bottom.toArray(), 0.269);
          b.beam(steel, ...foot.bottom.toArray(), ...top.toArray(), 0.223);
        }
        foot = { top, bottom };
      }
      for (let d = 0; d <= 539; d += 17.6) {
        sockets.on(track, d, s * 10.613);
        sockets.box(red, 0, 1.02, 0, 0.227, 2.17, 0.244);
        sockets.box(vermillion, 0, 2, 0, 0.35, 0.18, 0.35);
        for (let j = 0; j < 11; j++) {
          sockets.box(red, 0, 1.08, -j * 1.6, 0.066, 1.14, 0.081);
        }
        for (const h of [0.72, 1.64]) sockets.box(red, 0, h, -8.8, 0.179, 0.109, 17.86);
        if (d % 35.2 < 0.25) {
          lights.push([track.point(d, s * 9.58, 7.29), 3.21, 0xffc578]);
          sockets.cylinder(steel, 0, 3.36, 0, 0.118, 6.9, 0.093, 8);
          sockets.beam(steel, 0, 6.64, 0, -s * 0.77, 7.45, 0, 0.177);
          sockets.box(steel, -s * 1.04, 7.45, 0, 1.09, 0.19, 0.402);
          sockets.box(GP.lamp(0xffe9b7, 0xffdc8b), -s * 1.04, 7.331, 0, 0.95, 0.122, 0.37);
        }
      }
    }
    // Tie the cable end shoes to the deck on both banks.
    for (const d of [-18, 556]) {
      for (const side of [-1, 1]) {
        sockets.on(track, d, side * 13.97, -0.1, 0, 1, false);
        sockets.box(0xa3442d, 0, 0.98, 0, 3.72, 4.67, 5.7);
        sockets.box(0xf16135, 0, 3.17, 0, 3.93, 0.59, 5.92);
        sockets.box(0x99422c, 0, -2.53, 0, 4.9, 3.06, 6.88);
      }
    }
    b.send(parent);
    sockets.send(parent);
  }
  Object.assign(GP, { bridge });
})();

(() => {
  'use strict';
  const GP = KimiGP;
  const { T, V, TAU, random, group, grid, texture, Batch, Scatter, brand } = GP;
  const { PI, cos, sin } = Math;
  const { milk, sable, honey, pink } = brand;
  const pale = 0xffdcaa,
    stone = 0xc1a58b,
    tiles = 0xbb613b,
    windowColor = GP.lamp(0x526273, 0xf7b973);
  function ferryBuilding(parent, track) {
    const b = new Batch(),
      art = new Batch();
    b.on(track, 2456, 42, -0.74, -PI / 2, 1, false);
    b.box(stone, 0, -1.15, 0, 139, 4.17, 24);
    b.box(0xdac3a2, 0, 6, 0, 139, 11.92, 21.1);
    b.box(tiles, 0, 12.52, 0, 141.2, 2.96, 22.14);
    b.box(pale, 0, 11.338, 0, 142, 0.628, 23.17);
    b.box(0xf4d3b6, 0, 7.42, 10.563, 139.63, 0.318, 1.76);
    for (let i = -12; i <= 12; i++) {
      const x = i * 5.384;
      b.box(windowColor, x, 3.651, 10.617, 3.737, 4.65, 0.351);
      b.cylinder(windowColor, x, 5.494, 10.647, 1.86, 0.373, 1.86, 18, PI * 0.5);
      b.box(0x9ca9ac, x, 3.635, 10.842, 3.559, 3.917, 0.097);
      b.box(0x796b62, x, 3.763, 10.929, 0.196, 6.289, 0.136);
      b.box(0x8d7563, x, 5.422, 10.868, 3.775, 0.168, 0.243);
      for (const s of [-1, 1]) {
        b.box(pale, x + 2.228 * s, 4.117, 11.029, 0.538, 6.66, 0.743);
        b.box(0xffebc5, x + 2.228 * s, 6.714, 11.048, 0.753, 0.565, 1.04);
        b.box(windowColor, x + 1.048 * s, 9.434, 10.657, 1.334, 1.977, 0.288);
      }
    }
    b.box(pale, 0, 18.576, 1.267, 13.52, 35.732, 14.39);
    for (const h of [18.81, 22.184, 34.425, 36.13]) {
      b.box(stone, 0, h, 1.267, 14.81, 0.98, 15.548);
      b.box(0xffe9bb, 0, h + 0.48, 1.267, 15.54, 0.27, 16.109);
    }
    for (const s of [-1, 1]) {
      for (const t of [-1, 1]) b.box(0xd0a98b, s * 6.16, 27.816, 1.267 + t * 6.598, 1.63, 16.293, 1.43);
    }
    b.box(pale, 0, 40.184, 1.267, 11.87, 8.863, 12.47);
    b.box(0xc1926b, 0, 44.769, 1.267, 13.152, 0.663, 13.528);
    b.cylinder(0x776851, 0, 49.694, 1.267, 9.267, 9.324, 1.546, 4, 0, PI / 4);
    b.cylinder(0xad8665, 0, 55.141, 1.267, 1.216, 3.088, 0.85, 8);
    b.cylinder(0x835c4c, 0, 58.05, 1.267, 0.284, 5.81, 0.138, 8);
    b.oval(0xecc57c, 0, 60.851, 1.267, 0.447);
    for (let i = 0; i < 4; i++) {
      const a = i * PI * 0.5;
      const x = sin(a),
        z = cos(a);
      for (let j = -1; j < 2; j++) {
        b.box(
          windowColor,
          6.278 * x + j * 3.343 * z,
          39.987,
          1.267 + 6.371 * z - j * 3.343 * x,
          2.513,
          5.666,
          0.232,
          0,
          a
        );
        b.cylinder(
          windowColor,
          6.278 * x + j * 3.343 * z,
          42.651,
          1.267 + 6.371 * z - j * 3.343 * x,
          1.237,
          0.23,
          1.237,
          16,
          PI / 2,
          a
        );
      }
      const r = 7.393;
      b.cylinder(0x654e3c, x * r, 28.199, 1.267 + z * r, 4.927, 0.819, 4.927, 36, PI * 0.5, a);
      b.cylinder(
        GP.lamp(milk, 0xffd591),
        x * (r + 0.462),
        28.199,
        1.267 + z * (r + 0.462),
        4.311,
        0.15,
        4.311,
        36,
        PI * 0.5,
        a
      );
      // Both hands point at 7:07 for Kimi's birthday.
      for (let n = 0; n < 12; n++) {
        const t = (n * TAU) / 12;
        b.box(
          sable,
          x * (r + 0.604) + sin(t) * 3.617 * z,
          28.199 + cos(t) * 3.617,
          1.267 + z * (r + 0.604) - sin(t) * 3.617 * x,
          0.213,
          0.651,
          0.157,
          0,
          a,
          -t
        );
      }
      for (const [n, size] of [
        [7 + 7 / 60, 2.365],
        [1.4, 3.281],
      ]) {
        const t = (n * TAU) / 12;
        const cx = x * (r + 0.698),
          cz = 1.267 + z * (r + 0.698);
        b.beam(
          0x41313a,
          cx,
          28.199,
          cz,
          cx + sin(t) * size * z,
          28.199 + cos(t) * size,
          cz - sin(t) * size * x,
          0.337,
          0.312
        );
      }
    }
    const tx = texture(2048, 128, (c, w, h) => {
      c.fillStyle = '#d5c2a9';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#55493e';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = '850 102px "DM Sans",sans-serif';
      c.fillText('P O R T   O F   S A N   F R A N C I S C O', w * 0.5, 66, 1960);
    });
    art.on(track, 2456, 42, -0.74, -PI / 2, 1, false);
    art.card(0, 13.162, 11.168, 61.263, 3.814);
    b.send(parent);
    art.send(parent, new T.MeshLambertMaterial({ map: tx }), false);
  }
  // The market sits one block back from the striped awnings. Rotate each
  // shed independently so its storefront faces the winding road.
  function market(parent, track) {
    const rand = random(3939),
      colour = [0x7da89d, 0xba563b, 0x547591, 0xe3ae65, 0x4b8b86];
    const truss = 0x51413a,
      rope = 0xf6ce87;
    const glass = GP.lamp(0x395368, 0xfdad65);
    const rows = colour.map(
      (paint, index) =>
        new Scatter(
          parent,
          (b) => {
            const top = 9.9 + (index % 3) * 0.75;
            b.box(paint, 0, top / 2 - 2, 0, 17, top + 4, 12.7);
            b.box(0x724337, 0, 1.68, 0.27, 17.28, 4.86, 12.94);
            for (let n = -3; n <= 3; n++) {
              const x = n * 2.285;
              b.box(milk, x, top - 2.8, 6.411, 1.98, 3.96, 0.171);
              b.box(glass, x, top - 2.78, 6.553, 1.711, 3.58, 0.135);
              b.box(milk, x, top - 2.36, 6.65, 1.829, 0.128, 0.147);
              b.box(milk, x, top - 2.76, 6.65, 0.102, 3.75, 0.148);
              b.box(0x533d3b, x, top - 4.875, 6.59, 2.065, 0.172, 0.54);
            }
            b.box(rope, 0, top - 0.499, 6.563, 17.2, 0.253, 0.478);
            b.box(paint, 0, top + 1.211, 0, 9.6, 2.83, 12.716);
            b.cylinder(paint, 0, top, 0, 4.551, 12.746, 4.551, 4, PI / 2, 0, PI / 4);
            for (const s of [-1, 1]) {
              b.box(truss, s * 4.45, top + 2.135, 0, 10.276, 0.62, 14.716, 0, 0, -0.438 * s);
              b.box(0x914839, s * 4.45, top + 2.54, 0, 10.399, 0.279, 14.78, 0, 0, -0.438 * s);
              b.beam(milk, s * 8.45, top + 0.157, 7.442, 0, top + 4.192, 7.442, 0.207, 0.174);
              b.box(milk, s * 8.265, top * 0.5, 6.413, 0.293, top, 0.346);
              b.box(truss, s * 7, 2.18, 7.303, 0.43, 6.39, 0.41);
            }
            b.box(truss, 0, 4.497, 7.477, 17.83, 0.355, 3.943, 0.274);
            b.box(rope, 0, 4.159, 9.392, 17.768, 0.214, 0.29);
            b.cylinder(milk, 0, top + 1.441, 6.534, 1.11, 0.29, 1.11, 16, PI / 2);
            b.cylinder(glass, 0, top + 1.441, 6.716, 0.863, 0.26, 0.863, 16, PI / 2);
            b.box(milk, 0, top + 1.441, 6.89, 1.718, 0.119, 0.139);
            b.box(milk, 0, top + 1.441, 6.897, 0.117, 1.748, 0.142);
          },
          GP.cityMat,
          false,
          true,
          119
        )
    );
    for (let d = 2526, n = 0; d < 2962; n++) {
      const x = 34 + rand() * 5;
      const factor = GP.clamp(1 - track.frame(d).bend * x, 0.59, 1.5);
      rows[(n * 3 + 1) % rows.length].on(track, d, x, -0.81, -PI / 2, 0.965 + rand() * 0.29, false);
      d += 20.42 / factor;
    }
    for (const row of rows) row.send();
    const boards = new Batch(),
      posts = new Batch();
    const names = ['CATNIP CO.', 'CHOWDER', 'TUNA TO GO', 'PIER 39', 'THE FISH BOWL', 'SILL SERVICE'];
    const atlas = texture(768, 1536, (ctx, w, h) => {
      const step = h / names.length;
      ctx.font = '1000 151px "DM Sans",sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < names.length; i++) {
        const base = i * step;
        ctx.fillStyle = ['#267066', '#ad4532', '#205676'][i % 3];
        ctx.fillRect(0, base, w, step);
        ctx.strokeStyle = '#fff6e5';
        ctx.lineWidth = 8;
        ctx.strokeRect(13, base + 12, w - 26, step - 24);
        ctx.fillStyle = '#fff6e5';
        ctx.fillText(names[i], w / 2, base + 0.54 * step, w - 78);
      }
    });
    for (let i = 0; i < names.length; i++) {
      const d = 2559 + i * 70.9;
      boards.on(track, d, 15.31, 0, -0.88, 1, false);
      posts.on(track, d, 15.31, 0, -0.88, 1, false);
      boards.card(0, 6.65, 0.343, 7.644, 2.504, 0, 0, 0, [0, 1 - (i + 1) / 6, 1, 1 / 6]);
      posts.box(truss, 0, 6.65, 0, 7.792, 2.734, 0.637);
      for (const s of [-1, 1]) posts.box(truss, 2.747 * s, 2.82, 0, 0.237, 6.2, 0.241);
      for (let j = -4; j < 5; j++) posts.oval(GP.lamp(0xffde91, 0xffbc65), j * 0.842, 8.085, 0.26, 0.147);
    }
    boards.send(parent, new T.MeshLambertMaterial({ map: atlas, emissive: 0x190f08 }), false);
    posts.send(parent, GP.cityMat, false);
  }

  function crab(parent, track) {
    // A Dungeness crab waves from the sign, with two smaller cat ears.
    const sign = group(parent),
      b = new Batch(),
      arms = [];
    track.place(sign, 2776, 18, 10.37);
    sign.rotateY(-PI / 2 + 0.63);
    const shell = GP.lamp(0xe54723, 0xa32f12);
    b.oval(shell, 0, 0, 0, 2.15, 1.25, 0.76, true);
    for (const s of [-1, 1]) {
      b.cylinder(shell, 1.32 * s, 1, 0, 0.54, 1.32, 0.056, 5, 0, 0.14, -s * 0.31);
      b.cylinder(pink, 1.32 * s, 1, 0.239, 0.378, 1, 0.026, 5, 0, 0.14, -s * 0.31);
      b.oval(sable, s * 0.717, 0.117, 0.721, 0.282, 0.326, 0.134, true);
      b.oval(milk, s * 0.717 - 0.068, 0.249, 0.84, 0.077);
      b.beam(sable, 0, -0.271, 0.748, s * 0.31, -0.343, 0.731, 0.052, 0.05, true);
      b.beam(sable, s * 0.31, -0.343, 0.731, s * 0.42, -0.231, 0.725, 0.052, 0.05, true);
      for (let j = 0; j < 3; j++) {
        const y = -0.11 - 0.283 * j,
          x = 3.226 - j * 0.28;
        b.beam(shell, s * 1.41, y, 0, s * x, y - 0.319, 0, 0.18, 0.18, true);
        b.beam(shell, s * x, y - 0.319, 0, s * (x + 0.25), y - 1.04, 0, 0.17, 0.17, true, 0.4);
      }
      const arm = group(sign, 1.47 * s, 0.17, -0.12),
        claw = new Batch();
      claw.beam(shell, 0, 0, 0, s * 1.4, 1.033, 0, 0.292, 0.292, true);
      claw.oval(shell, s * 1.43, 1.107, 0, 0.68, 0.627, 0.36, true);
      claw.cylinder(shell, s * 1.049, 1.63, 0, 0.32, 0.94, 0.033, 8, 0, 0, s * 0.15);
      claw.cylinder(shell, s * 1.846, 1.546, 0, 0.32, 0.99, 0.028, 8, 0, 0, -s * 0.42);
      claw.send(arm, GP.cityMat, false);
      arms.push(arm);
    }
    b.send(sign, GP.cityMat, false);
    return (clock) => {
      arms[0].rotation.z = 0.18 * sin(clock * 3.22);
      arms[1].rotation.z = 0.18 * cos(clock * 3.22);
    };
  }
  function harbor(parent, track) {
    ferryBuilding(parent, track);
    market(parent, track);
    const b = new Batch(),
      poles = new Batch(),
      rand = random(715);
    for (let d = 2350; d < track.length + 100; d += 4.413) {
      b.on(track, d, -14, 0, 0, 1, false);
      for (let j = 0; j < 5; j++) {
        b.box(j % 2 ? 0xb78459 : 0xbe9265, 0, 0.055, -1.812 + j * 0.892, 7.1, 0.28, 0.878);
      }
      poles.on(track, d, -17.1, 0.086, 0, 1, false);
      poles.cylinder(0x6e5143, 0, -6.547, 0, 0.337, 17.2, 0.34, 9);
      poles.cylinder(0xeae6cc, 0, 1.856, 0, 0.367, 0.714, 0.366, 9);
      for (const h of [0.684, 1.41]) poles.box(0x655040, 0, h, -2.232, 0.112, 0.115, 4.628);
    }
    b.send(parent, GP.cityMat, false);
    poles.send(parent);
    const kioskColors = [0xcc5d46, 0x188b82, 0xedb443, 0xdc8791];
    const kiosks = kioskColors.map(
      (c) =>
        new Scatter(parent, (k) => {
          k.box(0xd3a679, 0, 1.56, 0, 6.917, 3.61, 4.85);
          k.box(0x474353, 0, 1.847, 2.446, 5.646, 1.581, 0.195);
          k.box(0xffe4b6, 0, 1.075, 2.703, 6.039, 0.175, 0.583);
          for (let n = 0; n < 10; n++)
            k.box(n % 2 ? milk : c, -3.334 + n * 0.744, 3.181, 2.57, 0.745, 0.162, 1.237, 0.405);
          for (const s of [-1, 1]) k.box(c, 0, 4.119, s * 1.291, 7.79, 0.332, 3.37, s * 0.49);
          k.box(0xf7d68a, 0, 4.907, 0, 7.65, 0.145, 0.146);
          for (let j = 0; j < 8; j++)
            k.oval(j % 2 ? 0xe4ad59 : 0xd07142, -2.129 + j * 0.581, 1.269, 2.813, 0.279, 0.16, 0.209);
        })
    );
    for (let d = 2546; d < 2934; d += 17.9)
      kiosks[(rand() * 4) | 0].on(track, d, 16.889, 0.06, -PI / 2, 0.916 + rand() * 0.243, false);
    for (const k of kiosks) k.send();
    const pier = new Batch(),
      text = new Batch();
    pier.on(track, 2776, 18, 0.15, -PI / 2 + 0.63, 1, false);
    for (const s of [-1, 1]) {
      pier.box(0x59707a, s * 3.67, 4.167, 0, 0.889, 8.723, 1.134);
      pier.cylinder(0x36455e, s * 3.67, 9.287, 0, 0.82, 1.83, 0.032, 4, 0, PI / 4);
    }
    pier.box(0x244955, 0, 6.231, 0, 9.452, 3.54, 1.43);
    pier.box(0xd39c52, 0, 4.548, 0, 10, 0.267, 1.687);
    pier.box(0xd39c52, 0, 7.901, 0, 10, 0.267, 1.687);
    text.on(track, 2776, 18, 0.15, -PI / 2 + 0.63, 1, false);
    text.card(0, 6.181, 0.755, 8.91, 3.043);
    const letters = GP.label('PIER 39', '#fff6e5', '#244955', 768, 256, 0.733);
    pier.send(parent);
    text.send(parent, new T.MeshLambertMaterial({ map: letters }), false);
    // Sea lions on floating docks.
    const seals = new Scatter(parent, (k) => {
      k.box(0x725044, 0, 0.515, 0, 3.42, 0.5, 6.73);
      for (let i = -1; i < 2; i++) {
        const c = i === 0 ? 0x51362d : 0x9a7054,
          y = 0.897,
          z = i * 1.99;
        k.oval(c, 0, y + 0.198, z, 1.393, 0.52, 0.719, true);
        k.oval(c, 1.077, y + 0.62, z, 0.622, 0.763, 0.529, true);
        k.oval(c, 1.268, y + 1.43, z, 0.58, 0.554, 0.538, true);
        k.oval(0xd8ac83, 1.63, y + 1.369, z, 0.317, 0.241, 0.32, true);
        k.oval(0x281d1c, 1.884, y + 1.538, z, 0.124);
        for (const s of [-1, 1]) {
          k.oval(sable, 1.534, y + 1.623, z + 0.382 * s, 0.095);
          k.oval(c, -1.236, y + 0.056, z + 0.366 * s, 0.57, 0.101, 0.264);
          k.oval(c, 0.637, y + 0.095, z + 0.623 * s, 0.466, 0.096, 0.361);
        }
      }
    });
    for (const [x, z] of [
      [386, 569],
      [404, 573],
      [422, 561],
      [422, 580],
      [454, 561],
      [516, 528],
    ])
      seals.at(x, -0.66, z, rand() * TAU, 1.18);
    for (const d of [2690, 2722, 2799]) seals.on(track, d, -14.71, 0.195, -0.17, 0.815, false);
    seals.send();
    return crab(parent, track);
  }
  function circus(parent) {
    const wheel = group(parent, 393, 32, 585);
    wheel.rotation.y = -1.067;
    const support = new Batch(),
      turning = group(wheel),
      frame = new Batch();
    for (const s of [-1, 1]) {
      for (const i of [-1, 1]) support.beam(milk, s * 13, -32, i * 7, 0, 0, i * 3.21, 1.44, 1.39);
      for (const r of [20, 22.45, 23.94])
        frame.ring(
          GP.lamp(r === 22.45 ? 0xda573b : milk, r === 22.45 ? 0xca2850 : 0xffcb5f),
          0,
          0,
          1.915 * s,
          r,
          0.236,
          64
        );
      frame.ring(0xe9a257, 0, 0, 2.018 * s, 5, 0.523, 28);
    }
    support.box(0x795749, 0, -25.1, 0, 41, 1.92, 28.7);
    for (let j = -3; j <= 3; j++)
      for (const s of [-1, 1]) support.cylinder(0x786253, j * 6.276, -30, 9 * s, 0.579, 9);
    const gondolas = [];
    for (let n = 0; n < 20; n++) {
      const a = (TAU * n) / 20,
        x = sin(a) * 23.08,
        y = cos(a) * 23.08;
      frame.beam(GP.lamp(milk, 0x8ef5ef), 0, 0, 0, x, y, 1.443, 0.276);
      frame.beam(0xee9277, 0, 0, 0, x, y, -1.443, 0.29);
      frame.beam(0xdc4d3a, x, y, -2.101, x, y, 2.101, 0.384);
      frame.beam(milk, x, y, 1.917, sin(a + TAU / 20) * 23.08, cos(a + TAU / 20) * 23.08, -1.917, 0.22);
      const gondola = group(turning, x, y, 0),
        cab = new Batch();
      const c = [0xe95237, honey, 0x36aaa6, pink][n % 4];
      cab.box(c, 0, -2.42, 0, 3.3, 1.676, 3.83);
      cab.box(GP.lamp(0x486b81, 0xffc967), 0, -0.98, 0, 3.054, 1.318, 3.6);
      cab.box(c, 0, -0.214, 0, 3.27, 0.36, 3.928);
      for (const s of [-1, 1]) cab.box(milk, 1.47 * s, -0.987, 0, 0.174, 1.4, 3.712);
      cab.send(gondola, GP.cityMat, false);
      gondolas.push(gondola);
    }
    for (const s of [-1, 1]) {
      frame.cylinder(0xe75f40, 0, 0, 2.026 * s, 4.704, 0.703, 4.704, 32, PI / 2);
      frame.cylinder(honey, 0, 0, 2.479 * s, 3.863, 0.664, 3.863, 32, PI / 2);
      frame.cylinder(0xffedbb, 0, 0, 2.954 * s, 1.679, 0.265, 1.679, 24, PI / 2);
    }
    support.send(wheel, GP.cityMat, false);
    frame.send(turning, GP.cityMat, false);
    return (t) => {
      turning.rotation.z = t * 0.154;
      for (const cab of gondolas) cab.rotation.z = -turning.rotation.z;
    };
  }
  function boats(parent, track) {
    const rand = random(2366);
    const cloth = [0xf8785b, 0xf6b94c, 0xfff7de, 0x60cbb7];
    const fleet = cloth.map(
      (c) =>
        new Scatter(
          parent,
          (b) => {
            b.box(0x38405c, 0, 0.147, 0, 2.931, 1.108, 8.37);
            b.box(milk, 0, 0.479, 0, 3.06, 0.698, 8.52);
            b.box(0x573636, 0, 0.919, 0, 2.734, 0.252, 7.82);
            b.cylinder(0x453a36, 0, 6.314, 0.154, 0.103, 11.435, 0.062, 6);
            // Two slightly billowed triangular sails seen from both sides.
            for (const s of [-1, 1])
              for (const flip of [false, true]) {
                const sail = grid(
                  4,
                  6,
                  (u, v) =>
                    V(
                      sin(PI * u) * 0.691 * (1 - v),
                      1.474 + v * (s > 0 ? 10.281 : 8.559),
                      0.154 + s * (0.154 + u * (1 - v) * 3.806)
                    ),
                  flip
                );
                b.add(sail, s === 1 ? c : milk, 0, 0, 0, 1, 1, 1);
              }
          },
          GP.cityMat,
          false,
          false
        )
    );
    for (let i = 0; i < 64; i++) {
      const x = rand() * 790 - 61,
        z = i < 26 ? rand() * 194 - 258 : i < 43 ? rand() * 154 + 108 : rand() * 132 + 538;
      if (track.nearest(x, z).dist > 38) fleet[i % 4].at(x, -0.746, z, rand() * TAU, 0.68 + rand() * 0.967);
    }
    for (const f of fleet) f.send();
    const ferry = new Batch(),
      craft = group(parent);
    ferry.box(0x303e51, 0, 0.473, 0, 8, 2.846, 26);
    ferry.box(milk, 0, 1.57, 0, 8.33, 1.757, 26.57);
    for (let j = 0; j < 2; j++) {
      ferry.box(milk, 0, 3 + j * 2, 0, 7.571 - j * 0.674, 2.472, 21.154 - j * 3);
      ferry.box(0x335867, 0, 3.31 + j * 2, 0, 7.776 - j * 0.674, 1.063, 21.335 - j * 3);
      ferry.box(0xa03b25, 0, 4.2 + j * 2, 0, 8.293 - j * 0.674, 0.18, 21.38 - j * 3);
    }
    ferry.cylinder(0xd0482e, 0, 7.4, 3, 1.079, 3.48, 0.921, 10);
    ferry.cylinder(sable, 0, 9.198, 3, 0.963, 0.67, 0.913, 10);
    ferry.cylinder(0x333241, 0, 9, -4, 0.072, 5.882);
    ferry.send(craft, GP.cityMat, false);
    craft.rotation.y = 1.04;
    return (t) => craft.position.set(261 - 91 * sin(t * 0.037), -0.8 + 0.196 * sin(t), -84 - 31 * sin(t * 0.037));
  }
  Object.assign(GP, { harbor, circus, boats });
})();

/* Telegraph Hill at the edge of the city, and a well-hidden nap out in the bay. */
(() => {
  'use strict';
  const GP = KimiGP;
  const { T, brand, TAU, random, Batch, group } = GP;
  const { PI, cos, sin } = Math;
  const { milk, sable, pink, fawn } = brand;
  const moss = 0x5e8846,
    clay = 0xb69b79,
    wood = 0x715045;
  function telegraph(parent) {
    const b = new Batch(),
      rand = random(2241);
    b.at(221, 0, 362);
    b.oval(0x73985a, 0, -2, -1, 112, 54, 103, true);
    b.cylinder(0x786d5c, 0, 43.6, 0, 39.21, 11.81, 29.1, 24);
    b.cylinder(moss, 0, 49.04, 0, 27.22, 2.44, 27.25, 24);
    for (let i = 0; i < 130; i++) {
      const a = TAU * rand(),
        dist = 23 + rand() * 70;
      const x = cos(a) * dist,
        z = sin(a) * dist;
      const y = 49.6 * (1 - (dist / 104) ** 2) ** 0.5;
      const k = 4 + rand() * 5;
      b.oval(i % 2 ? 0x468257 : 0x62864a, x, y, z, k, k * 1.411, k);
      b.oval(i % 2 ? 0x6ba457 : 0x799f4b, x, y + k * 0.556, z, k * 0.8, k * 1.16, k * 0.842);
    }
    // Coit Tower, with fluted shaft and arched observation windows.
    const stone = 0xecdabb,
      cream = 0xffefd1;
    b.cylinder(stone, 0, 78, 0, 8.2, 61, 7.95, 24);
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12,
        x = sin(a),
        z = cos(a);
      b.box(cream, x * 7.951, 76.57, z * 7.951, 2.87, 43.2, 0.986, 0, a);
      b.box(0x978574, x * 8.09, 83.411, z * 8.09, 1.414, 27.9, 0.97, 0, a);
      b.box(0x4c6064, x * 7.871, 103.041, z * 7.871, 2.52, 4.921, 0.632, 0, a);
      b.cylinder(0x4c6064, x * 7.871, 105.389, z * 7.871, 1.241, 0.634, 1.245, 10, PI / 2, a);
    }
    for (const y of [51, 54, 97, 99, 108, 110]) b.cylinder(cream, 0, y, 0, 8.996, 1.461, 8.846, 24);
    b.cylinder(stone, 0, 110, 0, 8.23, 3.42, 7.87, 24);
    b.send(parent, GP.cityMat, false, false);
  }
  function rock(parent) {
    telegraph(parent);
    const island = group(parent, 296, -1, 699);
    island.rotation.y = -PI + 0.203;
    const b = new Batch(),
      rand = random(7770);
    b.oval(0x858584, 0, -1, 0, 52, 17.3, 28, true);
    for (let i = 0; i < 36; i++) {
      const angle = (i * TAU) / 36;
      b.oval(
        i % 2 ? 0x978976 : 0x756e69,
        44 * cos(angle),
        1.2,
        24 * sin(angle),
        5 + rand() * 4,
        4 + rand() * 4,
        5.2
      );
    }
    b.oval(moss, 0, 6.56, 0, 43, 12.26, 27, true);
    // The long cellhouse, tiled chimneys and the white lighthouse.
    b.box(clay, -6, 18, 0, 47.3, 9.57, 18.54);
    b.box(0x735749, -6, 23.1, 0, 48.2, 1.2, 19.29);
    for (const s of [-1, 1]) {
      b.box(0xebc39f, -6, 21.852, 9.381 * s, 47.3, 0.509, 0.183);
      for (let i = 0; i < 16; i++) {
        const x = -27.5 + i * 2.865;
        b.box(0x535659, x, 19.831, 9.313 * s, 1.917, 2.19, 0.108);
        b.box(milk, x, 19.831, 9.374 * s, 0.146, 2.196, 0.12);
        b.box(0x514c45, x, 17.439, 9.323 * s, 1.371, 1.363, 0.109);
      }
    }
    for (const x of [-26, -20, 11.11]) b.cylinder(wood, x, 24.71, -6, 1.051, 4, 0.891, 7);
    b.box(0xeacc9c, 23, 14.96, -1.91, 11.36, 7.5, 8.526);
    b.box(0xae4832, 23, 18.71, -1.91, 12.134, 1.579, 9.19);
    b.cylinder(0xfaecd2, 25, 24.66, 8, 2.639, 24.68, 1.527, 12);
    b.cylinder(0x513d37, 25, 36.42, 8, 2.265, 1.32, 2.6, 12);
    b.cylinder(0xffcc59, 25, 38.43, 8, 1.669, 3.01, 1.663, 12);
    b.cylinder(0x903524, 25, 40.64, 8, 2.38, 1.634, 0.183, 12);
    b.oval(0xffba44, 25, 41.632, 8, 0.338);
    for (let i = 0; i < 8; i++)
      b.cylinder(0x463f36, 25 + 1.594 * sin((i * PI) / 4), 38.44, 8, 0.104, 3.23, 0.11, 6);
    for (let i = 0; i < 24; i++) {
      const a = (i * TAU) / 24;
      const x = 33 * cos(a),
        z = 18 * sin(a);
      b.cylinder(wood, x, 11.5, z, 0.407, 6.32, 0.327, 6);
      b.oval(0x375e3e, x, 15.6, z, 2.56, 3 + rand() * 2.7, 2.603, true);
      b.oval(0x51834d, x - 0.1, 16.65, z + 0.31, 2.061, 3.71, 1.96, true);
    }
    for (let i = 0; i < 126; i++) {
      const a = rand() * TAU,
        weight = 0.736 + rand() * 0.252;
      const x = 43 * cos(a) * weight,
        z = 27 * sin(a) * weight;
      const y = 6.56 + 12.26 * Math.sqrt(1 - weight * weight);
      b.oval(i % 2 ? 0x588041 : 0x709a41, x, y, z, 1.455 + rand(), 1.78 + rand() * 1.16, 1.546);
      for (let j = 0; j < 3; j++)
        b.oval(i % 3 ? 0xffc659 : 0xf8a0a9, x + rand() * 2.41 - 1.2, y + 2.092, z + rand(), 0.383);
    }
    b.send(island, GP.cityMat, false);
    // Tucked paws, closed eyes, cheek marks and a striped tail.
    const cat = group(island, -5, 23.54, 0);
    const c = new Batch();
    // Paint the Bengal rosettes directly on the round back, including its silhouette.
    const coat = GP.texture(512, 256, (ctx, w, h) => {
      ctx.fillStyle = '#f5e0c0';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 24; i++) {
        ctx.fillStyle = '#a47958';
        const x = (i * w) / 24;
        ctx.beginPath();
        ctx.ellipse(x, 0, 5 + rand() * 5, 30 + rand() * 17, 0.069, 0, TAU);
        ctx.fill();
      }
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 20; i++) {
          const x = (i * w) / 20 + rand() * 7 + (j % 2) * 10,
            y = 59 + 26 * j + rand() * 7;
          const angle = (rand() - 0.5) * 1.3;
          ctx.fillStyle = '#b28262';
          ctx.beginPath();
          ctx.ellipse(x, y, 8.2, 13, angle, 0, TAU);
          ctx.fill();
          ctx.fillStyle = '#e1b688';
          ctx.beginPath();
          ctx.ellipse(x + 1.8, y - 0.6, 5, 8.1, angle, 0, TAU);
          ctx.fill();
        }
    });
    const back = GP.mesh(
      cat,
      new T.SphereGeometry(1, 40, 22),
      new T.MeshLambertMaterial({ map: coat }),
      -3,
      2.9,
      -0.613
    );
    back.scale.set(12.821, 6.416, 7.018);
    back.castShadow = false;
    c.oval(milk, 6, 4.594, 2.736, 7.286, 5.744, 5.161, true);
    for (const [x, d] of [
      [4.41, 1.37],
      [6, 1.64],
      [7.59, 1.37],
    ]) {
      c.oval(0xbb906a, x, 9.141, 4.151, 0.426, 0.699, d, true);
    }
    for (const s of [-1, 1]) {
      const x = 6 + 3.289 * s;
      c.cylinder(milk, x, 8.806, 2.31, 3.82, 7.751, 0.326, 5, 0, -0.101, -s * 0.326);
      c.cylinder(pink, x + 0.529 * s, 9.392, 3.94, 2.148, 4.168, 0.136, 5, 0, -0.101, -s * 0.326);
      c.beam(sable, 6 + 1.48 * s, 5.026, 7.615, 6 + 2.634 * s, 4.524, 7.726, 0.208, 0.258, true);
      c.beam(sable, 6 + 2.634 * s, 4.524, 7.726, 6 + 3.74 * s, 5.088, 7.244, 0.208, 0.258, true);
      c.oval(milk, x, 1.156, 6.054, 2.571, 1.776, 2.514, true);
      for (let j = 0; j < 3; j++) c.oval(fawn, x - 0.85 + j * 0.84, 0.987, 8.47, 0.097, 0.416, 0.131);
      for (let j = 0; j < 2; j++)
        c.beam(sable, x, 3.97 - j * 0.472, 7.335, 6 + 7.321 * s, 4.21 - j * 1.16, 6.03, 0.076, 0.076, true);
      for (const [x, y] of [
        [1.1, 4.02],
        [1.58, 3.768],
        [1.09, 3.509],
      ])
        c.oval(sable, 6 + x * s, y, 7.871, 0.129);
      c.oval(milk, 6 + s * 0.59, 2.995, 7.391, 1.106, 0.901, 0.647, true);
    }
    c.oval(pink, 6, 3.663, 7.988, 0.696, 0.484, 0.376, true);
    c.send(cat, GP.cityMat, false);
    const mat = new T.MeshBasicMaterial({
      transparent: true,
      map: GP.radial('rgba(48,22,21,.67)', 'rgba(48,22,21,0)', 0.62),
      depthWrite: false,
    });
    for (const [x, z, w, h] of [
      [-3, 0, 29, 17],
      [6, 5, 14, 8],
    ]) {
      const floor = GP.mesh(island, new T.PlaneGeometry(w, h), mat, x, 23.716, z);
      floor.rotation.x = -PI / 2;
      floor.castShadow = false;
    }
    const tail = new Batch();
    for (let i = 0; i < 19; i++) {
      const angle = 2.61 + i * 0.121;
      tail.oval(
        i < 2 || i % 3 === 0 ? 0x986441 : 0xe2bd89,
        -5 + 11.682 * cos(angle),
        1.824 - 0.016 * i,
        -0.31 - 8.135 * sin(angle),
        1.959,
        1.736,
        1.637,
        true
      );
    }
    tail.send(island, GP.cityMat, false).position.y = 23.41;
    const beacon = group(island, 25, 38.4, 8);
    const glow = new T.Sprite(
      new T.SpriteMaterial({
        map: GP.radial('rgba(255,240,149,.91)', 'rgba(255,160,65,0)', 0.085),
        blending: T.AdditiveBlending,
        depthWrite: false,
      })
    );
    glow.position.z = 1.976;
    beacon.add(glow);
    return (t) => {
      cat.scale.y = 1 + 0.042 * sin(t * 2.107);
      beacon.rotation.y = t * 0.863;
      glow.scale.setScalar(7 + 6 * Math.max(0, sin(t * 0.863)) ** 5);
    };
  }
  GP.rock = rock;
})();
