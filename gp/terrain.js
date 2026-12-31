/* Roadside cliffs, flower beds, Monterey cypress, palms and the Presidio cut. */
(() => {
  'use strict';
  const GP = KimiGP;
  const { T, V, TAU, clamp, mix, random, color, blend, mesh, grid, Batch, Scatter, brand } = GP;
  const { sin, cos, PI, max, min, abs } = Math;
  const { milk, iris, sable, pink, chestnut } = brand;

  function terrain(parent, track) {
    const rand = random(883);
    const rock = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, flatShading: true });
    // Earth banks behind the outer walk. The last section follows the water's edge.
    for (const [start, end] of [
      [-146, 32],
      [505, track.length + 146],
    ]) {
      for (let d0 = start; d0 < end; d0 += 150) {
        const d1 = min(d0 + 150, end);
        const steps = Math.ceil((d1 - d0) / 2.5);
        for (const s of [-1, 1]) {
          const geometry = grid(
            7,
            steps,
            (u, v, i) => {
              const d = mix(d0, d1, v),
                f = track.frame(d);
              const park = (d > 520 && d < 877) || (d > 1150 && d < 1640);
              const quay = d > 2300 && s < 0;
              const isTip = d >= 1380 && d <= 1540;
              const inward = s > 0 && d > 1020 && d < 1850;
              const sideScale = inward
                ? clamp((abs(d - 1450) - 101) / 470, 0.026, 0.68)
                : clamp((abs(d - 1450) - 52) / 170, 0.25, 1);
              const row = [10, 11.65, 13.5, 22, 38, 71, 104, 115][i];
              const x = (row <= 11.65 ? row : 11.65 + (row - 11.65) * sideScale) * (quay && i >= 3 ? 0.7 : 1);
              const p = f.pos.clone().addScaledVector(f.right, s * x);
              const h = f.pos.y + f.right.y * s * 11.4;
              p.y = h + [-0.84, -0.091, -0.12, -0.17, -0.25, -1.3, -3, -54][i];
              let c = park ? 0x99bf60 : 0xc7b6a8;
              if (d > 2200 && d < 2380) c = 0xb5937e;
              if (quay) {
                p.y = h + [0, -0.115, -0.15, -0.15, -0.27, -0.49, -0.56, -0.86][i];
                if (i >= 4) p.y = -2.75;
                if (i > 3) c = 0x514554;
                else c = 0xc89868;
              }
              if (park && i >= 3 && !isTip && !inward) {
                const rise = d > 600 && d < 774 ? 19 : 0;
                if (i === 3) p.y += rise * 0.43 + rand() * 2;
                if (i === 4) p.y += rise * 0.87 + 5 + rand() * 3;
                if (i === 5) p.y += rise + 10 + rand() * 6;
                if (i > 5) p.y -= max(0, 1 - i * 0.14) * 9;
                c = blend(0x749c49, 0x658f5e, rand());
              }
              if ((isTip || inward) && i >= 3) {
                p.y = h + [0, 0, 0, -0.18, -8, -25, -35, -55][i];
                c = i === 3 ? 0x639654 : 0x8e7364;
              }
              const fade = min(1, (d - start) / 17, (end - d) / 17);
              if (i > 1) p.y = mix(-4, p.y, fade);
              p.tint = color(c).multiplyScalar(0.929 + rand() * 0.12);
              return p;
            },
            s < 0
          );
          const earthen = mesh(parent, geometry, rock);
          earthen.castShadow = false;
        }
        // A solid fascia under the road keeps the bay visible only through open spans.
        const underside = grid(3, steps, (u, v, i) => {
          const f = track.frame(mix(d0, d1, v));
          const p = f.pos.addScaledVector(f.right, [10.9, 10.9, -10.9, -10.9][i]);
          p.y -= i === 0 || i === 3 ? 0.23 : 67;
          p.tint = color(0x806555);
          return p;
        });
        mesh(parent, underside, rock).castShadow = false;
      }
    }
    const shore = new Batch();
    for (const d of [-14, 548]) {
      for (const s of [-1, 1]) {
        shore.on(track, d, 13.65 * s, -1.4);
        shore.box(0xb35234, 0, -5, 0, 5.8, 19.2, 12);
        for (let i = 0; i < 6; i++) shore.box(0xe06542, 0, 2.4 + i * 0.59, -0.415 * i, 6.1, 0.62, 10.4 - i * 0.93);
      }
    }
    shore.send(parent);
    // Headlands around the bay. Tree silhouettes scale down in the distance.
    const outcrop = new Scatter(
      parent,
      (b) => {
        b.oval(0xa18a74, 0, 3.1, 0, 39, 21, 32, true);
        b.oval(0x789d4f, 0, 10, -0.3, 37.2, 15.7, 31.57, true);
        for (let j = 0; j < 14; j++) {
          const a = rand() * TAU;
          b.oval(0x817469, sin(a) * 33, 6, cos(a) * 28, 7, 6 + rand() * 5, 7);
        }
        for (let j = 0; j < 18; j++) {
          const a = rand() * TAU,
            r = rand() * 22;
          b.cylinder(0x457550, r * sin(a), 25 - r * 0.13, r * cos(a), 1.89 + rand() * 1.2, 7 + rand() * 6, 0.07, 6);
        }
      },
      GP.cityMat,
      false,
      false,
      290
    );
    for (const [x, z, k] of [
      [-193, -28, 1.61],
      [-109, -87, 1.32],
      [-99, 85, 1.26],
      [530, -69, 1.36],
      [477, -94, 1.15],
      [606, 54, 1.33],
      [557, 69, 1.02],
      [795, 250, 1.41],
      [302, 197, 0.69],
      [436, 163, 0.53],
      [928, -30, 1.87],
      [1019, -45, 1.6],
      [495, 755, 1.04],
      [372, 754, 0.82],
      [269, 720, 0.62],
      [95, 853, 1.61],
      [-182, 742, 1.08],
    ]) {
      outcrop.at(x, -4, z, rand() * TAU, k);
    }
    outcrop.send();
  }

  function cypress(b) {
    // Windswept flat crowns on twisted trunks.
    b.beam(0x684538, 0, 0, 0, 0.41, 3.26, 0, 0.439, 0.439, true, 0.66);
    b.beam(0x674736, 0.41, 3.26, 0, -0.8, 5.39, 0.21, 0.28, 0.28, true, 0.63);
    const limbs = [
      [-2.39, 5.19, 0.57, 2.4, 1.17, 2.48],
      [-0.82, 6.93, -0.15, 3.09, 1.52, 2.64],
      [1.069, 6.42, 1.21, 2.18, 1.288, 2.21],
      [2.72, 4.88, 0.62, 1.84, 1.05, 1.87],
      [0.56, 5.24, -1.92, 2.57, 1.3, 1.74],
    ];
    for (const [x, y, z, w, h, d] of limbs) {
      b.beam(0x644538, 0.41, 3.16, 0, x, y - 0.421, z, 0.202, 0.202, true, 0.56);
      b.beam(0x79543b, 0.13, 3.75, 0, x * 0.8 - 0.3, y, z * 0.71, 0.092, 0.092, true, 0.67);
      b.oval(0x266459, x, y - 0.318, z, w * 0.95, h, d * 0.94, true, 0.41);
      b.oval(0x4b955a, x - 0.21, y + 0.134, z, w, h, d, true, 0.62);
      b.oval(0x76ac4f, x + 0.45, y + h * 0.43, z - 0.16, w * 0.881, h * 0.791, d * 0.937, true, 0.66);
    }
  }
  function palm(b) {
    for (let n = 0; n < 9; n++) {
      const x = (n / 9) ** 2;
      b.beam(
        n % 2 ? 0x9a6244 : 0xb57c53,
        x,
        n * 0.89,
        0,
        ((n + 1) / 9) ** 2,
        (n + 1) * 0.89 + 0.033,
        0,
        0.28 - 0.012 * n,
        0.28 - 0.012 * n,
        true,
        0.879
      );
    }
    for (let n = 0; n < 13; n++) {
      const a = (n * TAU) / 13,
        r = n % 2 ? 3.21 : 3.74;
      const c = [0x318055, 0x659949, 0x468955, 0x6cab44][n % 4];
      const leaf = grid(2, 7, (u, v) => {
        const w = (u - 0.5) * sin(PI * v) ** 0.47 * 0.93;
        return V(
          1 + cos(a) * v * r + w * sin(a),
          7.91 + sin(v * PI) * (n % 2 ? 1.27 : 1.68) - v * (n % 2 ? 0.49 : 1.76) + abs(u - 0.5) * 0.28,
          sin(a) * v * r - w * cos(a)
        );
      });
      b.add(leaf, c, 0, 0, 0, 1, 1, 1);
      b.add(
        grid(2, 7, (u, v, i, j) => V().fromBufferAttribute(leaf.attributes.position, 3 * j + i), true),
        0x2a7648,
        0,
        -0.012,
        0,
        1,
        1,
        1
      );
    }
    b.oval(0x614e30, 0.98, 7.742, 0, 0.45, 0.36, 0.37);
  }
  function foliage(parent, track) {
    const rand = random(411);
    const tree = new Scatter(parent, cypress, GP.cityMat, true, true, 72).simplify(77, (b) => {
      b.beam(0x684538, 0, 0, 0, 0.41, 5.84, 0, 0.446, 0.446);
      for (const s of [-1, 1]) b.oval(0x418c58, s * 2.13, 5.1, -0.11, 2.64, 1.26, 2.43, false, 0.47);
      b.oval(0x70a94c, -0.65, 6.79, 0, 3.7, 1.97, 3.09, false, 0.47);
    });
    const fan = new Scatter(parent, palm, GP.cityMat, true, true, 94).simplify(108, (b) => {
      b.beam(0x9a6244, 0, 0, 0, 1, 8, 0, 0.415);
      for (let i = 0; i < 5; i++) {
        const a = (i * TAU) / 5;
        b.oval(0x428957, 1 + cos(a) * 1.93, 7.94, sin(a) * 1.93, 1.55, 1.31, 1.55);
      }
    });
    const pine = new Scatter(parent, (b) => {
      b.cylinder(0x74513c, 0, 1.982, 0, 0.288, 4, 0.191, 7);
      for (let i = 0; i < 3; i++) {
        b.cylinder([0x205c50, 0x328259, 0x62994e][i], 0, 3.6 + i * 1.74, 0, 2.211 - i * 0.353, 4.627, 0.09, 9);
      }
    });
    const shrubs = new Scatter(parent, (b) => {
      for (let n = 0; n < 5; n++) {
        const z = -2 + n + rand() * 0.55;
        b.oval(0x5a9b47, rand() * 0.77, 0.46, z, 1.05, 0.65 + rand() * 0.66, 1.156, true);
        b.oval(0x8eb748, -0.4, 0.72, z - 0.24, 0.63, 0.54, 0.853);
      }
    });
    shrubs.cell = 72;
    shrubs.simplify(64, (b) => {
      b.oval(0x679f45, 0.2, 0.516, 0, 1.44, 1.041, 3.108);
      b.oval(0x8abc54, -0.09, 0.72, 0.4, 1.13, 0.72, 2.379);
    });
    const flowers = new Scatter(
      parent,
      (b) => {
        for (let n = 0; n < 14; n++) {
          const x = rand() * 0.78 - 0.39,
            z = rand() * 4 - 0.5;
          b.oval(0xffffff, x, 0.82 + rand() * 0.41, z, 0.209, 0.206, 0.187);
        }
      },
      GP.cityMat,
      false,
      true,
      72
    ).simplify(66, (b) => {
      for (let i = 0; i < 4; i++) b.oval(0xffffff, 0, 1.088, i, 0.32, 0.306, 0.416);
    });
    for (const s of [-1, 1]) {
      for (let d = 514; d < track.length + 95; d += 7 + rand() * 6) {
        if ((d > 595 && d < 793) || (d > 1368 && d < 1550) || (d > 2300 && d < 2870 && s < 0)) continue;
        if ((s > 0 && d > 1190 && d < 1675) || (s < 0 && d > 1560 && d < 1958)) continue;
        const grove = d < 875 || (d > 1160 && d < 1580);
        if (grove) {
          tree.on(track, d, s * (14.5 + rand() * 3), -0.46, rand() * TAU, 0.84 + rand() * 0.63, false);
          for (let j = 0; j < 2; j++)
            pine.on(
              track,
              d + rand() * 9,
              s * (21 + rand() * 21),
              0.31 + rand() * 1.91,
              rand() * TAU,
              1 + rand() * 1.45,
              false
            );
        } else if (d > 2270 || (d > 1920 && rand() > 0.76)) {
          if (rand() > 0.38) fan.on(track, d, s * 13.53, -0.46, rand() * TAU, 0.885 + rand() * 0.54, false);
        } else if (rand() > 0.51) tree.on(track, d, s * 12.883, -0.692, rand() * TAU, 0.63 + rand() * 0.26, false);
      }
      for (let d = 520; d < track.length + 61; d += 4.83) {
        if (
          (d > 607 && d < 781) ||
          (d > 1370 && d < 1550) ||
          (d > 1950 && d < 2400) ||
          (d > 2400 && s < 0) ||
          (s < 0 && d > 1560 && d < 1958)
        )
          continue;
        if (rand() > 0.82) continue;
        shrubs.on(track, d, s * 12.88, -0.039, 0, 1, false);
        if (rand() > 0.4)
          flowers.on(
            track,
            d,
            s * 12.04,
            0.14,
            0,
            1,
            false,
            [0xffae68, 0xff7c9c, 0xffdb53, 0xfff7d4][(rand() * 4) | 0]
          );
      }
    }
    tree.send();
    pine.send();
    fan.send();
    shrubs.send();
    flowers.send();
  }

  function tunnel(parent, track) {
    const lensShape = new T.CylinderGeometry(1, 1, 1, 36);
    const d0 = 619,
      d1 = 771;
    const shell = grid(
      32,
      100,
      (u, v) => {
        const a = u * PI;
        const q = track.point(mix(d0, d1, v), cos(a) * 11.56, sin(a) * 9.8 - 0.068);
        q.tint = blend(0x2b2948, 0x4f526f, 0.43 + 0.347 * cos(a * 16) + 0.15 * sin(v * PI * 8));
        return q;
      },
      true
    );
    const mat = new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true });
    mesh(parent, shell, mat);
    const b = new Batch(),
      light = new Batch();
    for (let d = d0; d <= d1; d += 7.56) {
      b.on(track, d);
      light.on(track, d);
      for (let j = 0; j < 16; j++) {
        const a = (j * PI) / 16,
          e = a + PI / 16;
        b.beam(0x232535, 11.49 * cos(a), 9.72 * sin(a), 0, 11.49 * cos(e), 9.72 * sin(e), 0, 0.35, 0.64);
        if (j % 4 !== 0)
          light.beam(
            (d - d0) % 30 > 15 ? 0x71ffe8 : 0xffbc8c,
            11.12 * cos(a),
            9.49 * sin(a),
            0,
            11.12 * cos(e),
            9.49 * sin(e),
            0,
            0.101,
            0.105
          );
      }
      for (const s of [-1, 1]) {
        b.box(0x17182f, s * 10.73, 1.921, 0, 0.237, 3.878, 7.78);
        light.box(0xbaffef, s * 10.466, 2.86, 0, 0.21, 0.135, 7.73);
        light.box(0xffbc64, s * 10.466, 1.41, 0, 0.16, 0.076, 7.73);
        light.box(0xfff5d8, s * 3.18, 9.014, 0, 0.488, 0.134, 3.84);
      }
    }
    // A single tunnel mouth with scalloped ears and the six freckles.
    const shape = new T.Shape();
    shape.moveTo(-21, -1);
    shape.bezierCurveTo(-21.5, 5, -20, 9, -17, 11);
    shape.bezierCurveTo(-18, 22, -16, 23, -9, 16);
    shape.bezierCurveTo(-4, 17.45, 4, 17.45, 9, 16);
    shape.bezierCurveTo(16, 23, 18, 22, 17, 11);
    shape.bezierCurveTo(20, 9, 21.5, 5, 21, -1);
    shape.lineTo(11.5, -1);
    shape.bezierCurveTo(11.5, 12.94, -11.5, 12.94, -11.5, -1);
    shape.closePath();
    const opening = new T.ExtrudeGeometry(shape, {
      depth: 4,
      bevelSize: 0.25,
      bevelThickness: 0.3,
      bevelSegments: 3,
      curveSegments: 24,
    });
    opening.translate(0, 0, -2);
    const ear = new T.Shape();
    ear.moveTo(0, 0);
    ear.bezierCurveTo(0.3, 6.1, 1.11, 7.7, 5.46, 2.34);
    ear.closePath();
    const inside = new T.ExtrudeGeometry(ear, {
      depth: 0.21,
      bevelSize: 0.08,
      bevelThickness: 0.088,
      bevelSegments: 2,
    });
    for (const d of [d0, d1]) {
      b.on(track, d);
      light.on(track, d);
      b.add(opening, milk, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0.95);
      for (const s of [-1, 1]) {
        for (const side of [-1, 1]) {
          const facing = side === 1 ? 0 : PI;
          b.add(inside, pink, -s * 15.68, 12.75, side * 2.284, s * side, 1, 1, 0, facing, 0);
          const lens = (c, x, y, z, w, h) => b.add(lensShape, c, s * x, y, side * z, w, 0.16, h, PI / 2);
          lens(sable, 12.24, 11.85, 2.387, 2.324, 2.364);
          lens(iris, 12.24, 11.85, 2.492, 2.04, 2.14);
          lens(sable, 12.24, 12.102, 2.594, 1.694, 1.68);
          light.oval(milk, s * 11.6, 12.82, side * 2.795, 0.488, 0.49, 0.103, true);
          light.oval(milk, s * 12.75, 11.86, side * 2.786, 0.231, 0.231, 0.089, true);
          for (const [x, y] of [
            [3.9, 12.26],
            [5.14, 12.77],
            [4.736, 11.46],
          ]) {
            b.oval(chestnut, s * x, y, side * 2.37, 0.271, 0.269, 0.156, true);
          }
          for (const dy of [0, 1.036]) {
            b.beam(sable, s * 9.05, 7.93 + dy, side * 2.41, s * 12.04, 7.35 + dy, side * 2.42, 0.124, 0.133, true);
            b.beam(
              sable,
              s * 12.04,
              7.35 + dy,
              side * 2.42,
              s * 15.22,
              6.31 + dy * 1.12,
              side * 2.41,
              0.124,
              0.133,
              true
            );
          }
        }
      }
      for (const side of [-1, 1]) {
        for (let j = 0; j < 34; j++) {
          const a = (j * PI) / 34,
            e = a + PI / 34;
          b.beam(
            sable,
            11.53 * cos(a),
            9.65 * sin(a),
            side * 2.275,
            11.53 * cos(e),
            9.65 * sin(e),
            side * 2.275,
            0.582,
            0.36
          );
          b.beam(
            iris,
            11.79 * cos(a),
            10.14 * sin(a),
            side * 2.299,
            11.79 * cos(e),
            10.14 * sin(e),
            side * 2.299,
            0.32,
            0.313
          );
        }
        b.oval(pink, -0.54, 11.548, side * 2.45, 0.907, 0.593, 0.38, true);
        b.oval(pink, 0.54, 11.548, side * 2.45, 0.907, 0.593, 0.38, true);
        b.oval(pink, 0, 11.22, side * 2.45, 0.88, 0.618, 0.38, true);
      }
    }
    b.send(parent);
    light.send(parent, GP.simpleMat, false, false);
    // Green cap above the cut.
    const trees = new Scatter(parent, cypress);
    for (let d = 635; d <= 756; d += 13) {
      const top = new Batch();
      top.on(track, d, 0, 0, 0, 1, false);
      top.oval(0x78a055, 0, 16.1, 0, 30, 4.4, 12.89, true);
      top.send(parent, GP.cityMat, false);
      for (const s of [-1, 1]) trees.on(track, d, 11 * s, 18, d * 0.24, 1.07, false);
    }
    trees.send();
  }
  Object.assign(GP, { terrain, foliage, tunnel });
})();
