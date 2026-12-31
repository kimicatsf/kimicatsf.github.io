/* Racing surface and track furniture follow the exact same centreline as the cars. */
(() => {
  'use strict';
  const GP = KimiGP;
  const {
    T,
    clamp,
    mix,
    random,
    color,
    blend,
    group,
    mesh,
    grid,
    texture,
    Batch,
    Scatter,
    brand,
    wordmark,
    paw,
    check,
    lit,
    box,
    orb,
    HALF,
  } = GP;
  const { sin, cos, PI, min, abs } = Math;
  const { milk, iris, sable, pink, honey } = brand;
  const cream = '#fff6e5',
    chocolate = '#32241b',
    seafoam = '#a5cfbd';
  const barrier = HALF + 0.28;
  function asphalt() {
    const rand = random(77345);
    const map = texture(
      1024,
      2048,
      (c, w, h) => {
        const base = c.createLinearGradient(0, 0, w, 0);
        [
          [0, '#242733'],
          [0.044, '#414653'],
          [0.12, '#525763'],
          [0.42, '#60616c'],
          [0.5, '#66666e'],
          [0.58, '#60616c'],
          [0.88, '#525763'],
          [0.956, '#414653'],
          [1, '#242733'],
        ].forEach((p) => base.addColorStop(...p));
        c.fillStyle = base;
        c.fillRect(0, 0, w, h);
        // Aggregate, repair joints and paired, lightly polished tyre paths.
        for (let k = 0; k < 260; k++) {
          c.fillStyle = rand() > 0.6 ? 'rgba(255,234,190,.026)' : 'rgba(10,10,24,.027)';
          const x = rand() * w;
          c.fillRect(x, 0, rand() * 13, h);
        }
        for (let n = 0; n < 98; n++) {
          const x = rand() * 845 + 72,
            f = rand() * 0.53 - 0.26,
            b = rand() * 160 - 80;
          const y = rand() * h;
          c.strokeStyle = 'rgba(23,20,34,' + (0.015 + rand() * 0.055) + ')';
          c.lineWidth = rand() * 14 + 5;
          c.lineCap = 'round';
          for (let j = 0; j < 2; j++) {
            c.beginPath();
            c.moveTo(x + j * 89, y);
            c.quadraticCurveTo(x + j * 89 + b, y + 175, x + j * 89 + f * 393, y + 413);
            c.stroke();
          }
        }
        c.fillStyle = 'rgba(20,20,25,.24)';
        for (let i = 0; i < 4; i++) {
          c.fillRect(0, (i * h) / 4, w, 1.5);
          c.fillRect((i * w) / 4 + 5, 0, 1, h);
        }
        for (const s of [-1, 1]) {
          c.save();
          c.translate(w / 2, 0);
          c.scale(s, 1);
          c.fillStyle = '#f9efd9';
          c.fillRect(436, 0, 9, h);
          c.fillStyle = '#86dacd';
          c.fillRect(449, 0, 10, h);
          c.fillStyle = '#222736';
          c.fillRect(462, 0, 50, h);
          // High contrast kerbing with a small bevel on each tile.
          for (let i = 0; i < 16; i++) {
            c.fillStyle = i % 2 ? '#fff3db' : '#e46e4c';
            c.fillRect(466, (h * i) / 16, 46, h / 16 - 1.5);
            c.fillStyle = 'rgba(39,18,27,.14)';
            c.fillRect(499, (h * i) / 16, 13, h / 16 - 1);
            c.fillStyle = 'rgba(255,255,255,.26)';
            c.fillRect(467, (h * i) / 16, 3, h / 16 - 1);
          }
          c.fillStyle = 'rgba(255,248,219,.79)';
          for (let i = 0; i < 4; i++) c.fillRect(150, 122 + (i * h) / 4, 7, 167);
          c.fillStyle = 'rgba(255,239,167,.55)';
          for (let i = 0; i < 8; i++) c.fillRect(419, 86 + (i * h) / 8, 7, 15);
          c.restore();
        }
        GP.grain(c, w, h, rand, 26);
      },
      8
    );
    map.wrapS = map.wrapT = T.RepeatWrapping;
    return map;
  }
  function railMap() {
    const map = texture(4096, 256, (c, w) => {
      // One atlas, two rows. The walls can change sponsors without extra draw calls.
      const honey = '#f0b650',
        pink = '#efa2af';
      const panels = [
        [seafoam, 'Kimi'],
        [cream, 'GRAND PRIX'],
        [chocolate, 'Kimi'],
        [cream, 'checks'],
        [honey, 'FETCH!'],
        [chocolate, 'stripes'],
        [cream, 'Kimi'],
        [seafoam, 'checks'],
        [chocolate, 'Kimi'],
        [seafoam, 'PURR POWER'],
        [cream, 'stripes'],
        [pink, 'checks'],
        [cream, 'Kimi'],
        [chocolate, 'SIX FRECKLES'],
        [seafoam, 'Kimi'],
        [chocolate, 'checks'],
      ];
      panels.forEach(([bg, name], i) => {
        c.save();
        c.translate((i % 8) * 512, i > 7 ? 128 : 0);
        const ink = bg === chocolate ? cream : chocolate;
        c.fillStyle = bg;
        c.fillRect(0, 0, 512, 128);
        switch (name) {
          case 'Kimi':
            wordmark(c, 254, 64, 276, ink);
            for (const j of [-1, 1]) paw(c, 254 + j * 205, 64, 34, bg === seafoam ? cream : seafoam);
            break;
          case 'checks':
            check(c, 0, 0, 512, 128, 4, ink, bg);
            break;
          case 'stripes':
            for (let j = 0; j < 3; j++) GP.cheek(c, 19 + j * 163, 16, 144, ink);
            break;
          default:
            c.fillStyle = ink;
            c.textAlign = 'center';
            c.textBaseline = 'middle';
            c.translate(256, 65);
            c.transform(1, 0, -0.145, 1, 0, 0);
            c.font = '1000 78px "DM Sans",sans-serif';
            c.fillText(name, 0, 0, 444);
        }
        c.restore();
      });
      c.fillStyle = 'rgba(41,28,24,.25)';
      for (const y of [0, 128]) {
        c.fillRect(0, y, w, 7);
        c.fillRect(0, y + 114, w, 14);
      }
    });
    map.wrapS = T.RepeatWrapping;
    return map;
  }
  function gates(parent, track) {
    const ends = [];
    for (const d of [0, track.length]) {
      const gate = group(parent);
      track.place(gate, d);
      const b = new Batch();
      for (const s of [-1, 1]) {
        b.box(sable, 9.49 * s, 3.84, 0, 1.28, 8.1, 1.66);
        b.box(iris, 9.49 * s, 3.86, 0, 1.36, 6.98, 1.75);
        b.box(sable, 9.49 * s, 1.07, 0, 1.54, 2.14, 1.89);
        b.box(honey, 9.49 * s, 2.56, 0, 1.47, 0.24, 1.82);
        b.beam(sable, 9.42 * s, 4.15, 0, 6.66 * s, 6.86, 0, 0.63, 0.7);
        b.beam(milk, 9.45 * s, 4.64, 0, 6.75 * s, 7.31, 0, 0.19, 0.81);
        b.cylinder(sable, 9.1 * s, 9.02, 0, 1.23, 2.28, 0.16, 4, 0, PI / 4, -s * 0.18);
        b.cylinder(pink, 9.15 * s, 9.04, 0, 0.78, 1.65, 0.11, 4, 0, PI / 4, -s * 0.18);
      }
      b.box(sable, 0, 7.365, 0, 20.82, 2.429, 1.27);
      b.box(iris, 0, 8.57, 0, 20.755, 0.115, 1.28);
      b.box(honey, 0, 6.138, 0, 20.77, 0.102, 1.28);
      b.send(gate);
      const sign = texture(2048, 232, (c, w, h) => {
        c.fillStyle = cream;
        c.fillRect(0, 0, w, h);
        check(c, 0, 0, 290, h, 4, chocolate, seafoam);
        check(c, w - 290, 0, 290, h, 4, chocolate, seafoam);
        wordmark(c, 592, h * 0.495, 486, chocolate);
        c.save();
        c.translate(914, 160);
        c.transform(1, 0, -0.149, 1, 0, 0);
        c.fillStyle = chocolate;
        c.font = '1000 150px "DM Sans",sans-serif';
        c.fillText('GRAND PRIX', 0, 0, 750);
        c.restore();
      });
      const mat = new T.MeshLambertMaterial({ map: sign });
      for (const side of [-1, 1]) {
        const sign = mesh(gate, new T.PlaneGeometry(20.45, 2.24), mat, 0, 7.37, side * 0.648);
        sign.rotation.y = side === 1 ? 0 : PI;
        sign.castShadow = false;
      }
      const line = texture(1024, 128, (c, w, h) => check(c, 0, 0, w, h, 4, chocolate, cream));
      const matLine = new T.MeshLambertMaterial({ map: line, polygonOffset: true, polygonOffsetFactor: -1 });
      const checker = mesh(gate, new T.PlaneGeometry(15.13, 1.89), matLine, 0, 0.032, 0);
      checker.rotation.x = -PI * 0.5;
      checker.castShadow = false;
      const gridLights = group(gate, 0, 5.6, 0);
      box(gridLights, 0x30282b, 0, 0, 0, 5.1, 0.997, 0.6, 0.212);
      const lamps = [];
      for (let k = 0; k < 5; k++) {
        const light = orb(gridLights, lit(0x65544e), 0.937 * (k - 2), 0, 0, 0.35, 0.35, 0.418);
        light.castShadow = false;
        lamps.push(light);
      }
      ends.push({ lamps, gridLights, gate });
    }
    return (reverse, n) => {
      for (let i = 0; i < 2; i++) {
        const { lamps, gridLights } = ends[i];
        gridLights.visible = (reverse ? 1 : 0) === i;
        for (let k = 0; k < 5; k++) {
          lamps[k].material = lit((reverse ? 4 - k : k) < n ? 0xff4036 : 0x65544e);
        }
      }
    };
  }
  // Each stripe leads to a waterfront pit building, just past the timing line.
  // Face the two façades in opposite directions so both events have an arrival.
  function garages(parent, track) {
    for (const reverse of [false, true]) {
      const root = group(parent);
      track.place(root, track.length + 101, 0, 0, reverse);
      const b = new Batch(),
        panels = new Batch();
      const red = 0xae4734,
        steel = 0x2c544f,
        brass = 0xc88738;
      const pane = GP.lamp(0x529a9b, 0xffbb5b);
      const bulbs = GP.lamp(milk, 0xffd587);
      b.box(0x887363, 0, -5.06, -6, 78, 9.52, 41);
      b.box(0x344344, 0, 6.1, -12.3, 66, 13, 23);
      for (const s of [-1, 1]) {
        for (const x of [10.4, 17.7, 25, 32.3]) {
          b.box(steel, s * x, 6, 0, 1.33, 13.68, 2.27);
          b.box(milk, s * x, 7, 0.26, 1.19, 11.15, 1.95);
          b.box(honey, s * x, 10.948, 0.29, 1.506, 0.465, 2.28);
          b.box(steel, s * x, 12.702, 0.29, 1.707, 0.554, 2.53);
        }
        for (const x of [14.05, 21.35, 28.65]) {
          b.box(iris, s * x, 6, -0.11, 6.17, 13, 1.26);
          b.box(red, s * x, 6.9, 1.09, 6.335, 0.393, 2.59, 0.213);
          b.box(steel, s * x, 8.85, 0.593, 5.537, 3.216, 0.253);
          b.box(steel, s * x, 3.2, 0.593, 5.57, 5.81, 0.246);
          for (const dx of [-1.72, 0, 1.72]) {
            b.box(pane, s * x + dx, 8.85, 0.734, 1.586, 2.844, 0.154);
            b.box(0x386569, s * x + dx, 3.3, 0.734, 1.589, 5.4, 0.141);
          }
          b.box(steel, s * x, 8.79, 0.862, 5.47, 0.154, 0.113);
          for (let y = 1; y < 6; y += 0.636) b.box(0x27575e, s * x, y, 0.823, 5.41, 0.097, 0.104);
        }
        b.box(red, s * 21.1, 13.14, -9.7, 24.867, 0.882, 23.7);
        b.box(milk, s * 21.1, 12.51, 1.21, 24.486, 0.429, 1.064);
        b.beam(steel, s * 9.884, 4.128, 0.43, s * 6.994, 7.13, 0.43, 0.644, 0.69);
        b.box(iris, s * 10.1, 7.385, 0.435, 1.723, 15.48, 2.238);
        b.box(steel, s * 10.1, 15.02, 0.435, 2.14, 0.634, 2.5);
        b.box(honey, s * 10.1, 15.471, 0.435, 1.921, 0.328, 2.14);
        b.cylinder(steel, s * 10.1, 19.806, 0.51, 0.124, 8.136, 0.124);
        b.oval(brass, s * 10.1, 23.953, 0.51, 0.271);
        panels.card(s * 12.529, 22.479, 0.52, 4.858, 2.61, 0, 0, 0, [0, 0, 0.5, 0.5]);
        b.box(milk, s * 9.553, 3.854, 0, 0.46, 7.94, 3.471);
        for (let z = 0; z >= -22; z -= 4) b.box(bulbs, s * 6.9, 6.289, z, 3.657, 0.135, 0.44);
        // Hanging festival lights, with a catenary drop along the promenade.
        for (let k = 0; k <= 6; k++) {
          const z = 4 + k * 7.31;
          b.cylinder(steel, s * 10.68, 4.03, z, 0.164, 8.17, 0.116);
          b.oval(bulbs, s * 10.68, 8.21, z, 0.26);
          if (k > 0)
            for (let j = 0; j < 5; j++) {
              const z0 = z - 7.31 + j * 1.462;
              const y0 = 8.11 - 0.89 * sin((j * PI) / 5),
                y1 = 8.11 - 0.89 * sin(((j + 1) * PI) / 5);
              b.beam(steel, s * 10.68, y0, z0, s * 10.68, y1, z0 + 1.462, 0.043);
              b.oval(
                GP.lamp(j % 2 ? pink : milk, j % 2 ? 0xff7774 : 0xffdb96),
                s * 10.68,
                y0 - 0.212,
                z0,
                0.153,
                0.222,
                0.153
              );
            }
        }
      }
      b.box(steel, 0, 10.59, 0, 20.167, 7.695, 1.49);
      b.box(milk, 0, 12.15, 0.596, 20.63, 6.85, 0.837);
      b.box(steel, 0, 15.385, 0.623, 20.768, 0.73, 1.003);
      b.box(iris, 0, 14.78, 1.13, 19.076, 0.31, 0.148);
      b.box(steel, 0, 9.37, 0.66, 19.77, 0.551, 0.832);
      b.box(brass, 0, 9.83, 1.116, 17.97, 0.199, 0.14);
      b.box(red, 0, 7.941, 0.678, 19.95, 0.345, 3.875, 0.174);
      for (let j = -9; j <= 9; j++) b.oval(bulbs, j, 7.502, 2.548, 0.132);
      b.cylinder(steel, 0, 17.1, 0.663, 3.03, 1.499, 3.03, 32, PI * 0.5);
      b.cylinder(brass, 0, 17.1, 1.463, 2.741, 0.293, 2.741, 32, PI * 0.5);
      b.cylinder(milk, 0, 17.1, 1.66, 2.389, 0.269, 2.389, 32, PI * 0.5);
      for (const s of [-1, 1]) {
        for (let i = 0; i < 3; i++)
          b.box(steel, s * (4.034 - 0.33 * i), 16.467 + i * 0.64, 1.232, 4.787 - i * 0.714, 0.385, 0.355);
        b.oval(bulbs, s * 8.413, 12.277, 1.02, 0.387, 0.387, 0.239, true);
      }
      b.send(root, GP.cityMat, false);
      const signs = texture(1024, 512, (c, w, h) => {
        c.fillStyle = cream;
        c.fillRect(0, 0, w, h);
        c.font = '1000 200px "DM Sans",sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = '#204846';
        c.fillText(reverse ? 'FORT PAW' : 'PIER 77', 512, 140, 947);
        check(c, 0, 256, 512, 256, 4, chocolate, cream);
        paw(c, 768, 382, 105, '#204846');
      });
      panels.card(0, 12.31, 1.192, 15.11, 3.84, 0, 0, 0, [0, 0.5, 1, 0.5]);
      panels.card(0, 17.1, 1.827, 3.18, 3.18, 0, 0, 0, [0.5, 0, 0.5, 0.5]);
      panels.send(root, new T.MeshLambertMaterial({ map: signs, emissive: 0x15100c }), false);
    }
  }
  function road(parent, track) {
    garages(parent, track);
    const map = asphalt();
    const tarmac = new T.MeshPhongMaterial({
      map,
      vertexColors: true,
      color: 0xfaf9ff,
      specular: 0x4c4a50,
      shininess: 15,
    });
    const boards = new T.MeshLambertMaterial({ map: railMap(), side: T.DoubleSide });
    const curb = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
    const start = -145,
      end = track.length + 145;
    // Small chunks keep the far side of the hairpin out of most draw lists.
    for (let d0 = start; d0 < end; d0 += 152) {
      const d1 = min(end, d0 + 152),
        slices = Math.ceil((d1 - d0) / 1.3);
      const p = group(parent);
      const frames = Array.from({ length: slices + 1 }, (_, i) => track.frame(mix(d0, d1, i / slices)));
      const surface = grid(d0 < 1610 && d1 > 1300 ? 16 : 4, slices, (u, v, i, j) => {
        const q = frames[j],
          pt = q.pos.clone().addScaledVector(q.right, (u * 2 - 1) * barrier);
        const d = mix(d0, d1, v);
        pt.v = d / 35.12;
        const inside = clamp(min(d - 617, 773 - d) / 12);
        const lamp = 0.5 + 0.5 * cos(((d - 620) * PI) / 5.75);
        pt.tint = blend(0xffffff, blend(0x646884, 0x8dacc5, lamp * lamp), inside);
        const shade = 1 - 0.164 * clamp((abs(u - 0.5) - 0.405) * 11);
        pt.tint.multiplyScalar(shade);
        return pt;
      });
      const rd = mesh(p, surface, tarmac);
      rd.castShadow = false;
      for (const s of [-1, 1]) {
        const wall = grid(1, slices, (u, v, i, j) => {
          const q = frames[j],
            d = mix(d0, d1, v);
          const pt = q.pos
            .clone()
            .addScaledVector(q.right, s * barrier)
            .addScaledVector(q.up, u * 0.94 - 0.06);
          pt.u = (-d / 34.4) * s;
          const row = (Math.floor(d0 / 152) + (s > 0 ? 1 : 0)) & 1;
          pt.v = row * 0.5 + 0.009 + u * 0.482;
          return pt;
        });
        mesh(p, wall, boards);
        const shape = [
          [barrier, 0.871, 0xffeee0],
          [9.15, 0.871, 0xf7d7b0],
          [9.15, 0.041, 0xa28878],
          [11.69, 0.041, 0xe5d9bc],
          [11.69, -1.2, 0x5c5858],
          [11.24, -1.5, 0x4e4351],
        ];
        const foot = grid(
          shape.length - 1,
          slices,
          (u, v, i, j) => {
            const q = frames[j],
              d = mix(d0, d1, v),
              [x, h, c] = shape[i];
            const pt = q.pos
              .clone()
              .addScaledVector(q.right, s * x)
              .addScaledVector(q.up, h);
            pt.tint = tintSide(d, i, c);
            return pt;
          },
          s < 0
        );
        const edge = mesh(p, foot, curb);
        edge.castShadow = false;
      }
    }
    function tintSide(d, i, c) {
      if (d > 39 && d < 530 && i >= 2) return color(i === 3 ? 0xb76a4e : 0x993e2b);
      if (((d > 550 && d < 910) || (d > 1190 && d < 1550)) && i >= 2) return color(i === 3 ? 0xbac768 : 0x679252);
      return color(c);
    }
    const lines = new Batch();
    for (const side of [false, true]) {
      for (let i = 0; i < 7; i++) {
        const d = i === 6 ? 0 : 30 - 10 * (i >> 1) - (i % 2) * 3,
          x = i === 6 ? 0 : i % 2 ? 2.9 : -2.9;
        const a = side ? track.length - d : d;
        lines.on(track, a, side ? -x : x, 0.038, side ? PI : 0);
        for (const s of [-1, 1]) lines.box(milk, s * 1.48, 0, -1.43, 0.133, 0.012, 1.38);
        lines.box(milk, 0, 0, -2.04, 3.08, 0.012, 0.13);
      }
    }
    lines.send(parent, GP.cityMat, false);
    const lamps = gates(parent, track);
    return { map, lamps, headlamps: GP.headlamps(tarmac) };
  }
  function markers(parent, track) {
    const rand = random(777);
    const posts = new Scatter(
      parent,
      (b) => {
        b.box(0x433e49, 0, 0.66, 0, 0.23, 1.15, 0.26);
        b.box(0xffdf78, 0, 1.108, 0, 0.268, 0.19, 0.271);
        b.box(milk, 0, 0.724, 0, 0.26, 0.25, 0.269);
      },
      GP.cityMat,
      false
    );
    for (let d = -50; d < track.length + 81; d += 8.6) for (const s of [-1, 1]) posts.on(track, d, 9 * s);
    posts.send();
    const chevron = new Scatter(
      parent,
      (b) => {
        b.box(0x342738, 0, 1.09, 0, 0.14, 2.1, 0.144);
        b.box(0x352837, 0, 1.97, 0, 1.39, 1.54, 0.158);
        b.box(honey, 0, 1.97, 0, 1.29, 1.431, 0.168);
        for (const k of [-1, 1]) b.beam(0x241d2b, -0.286, 1.97 + k * 0.587, 0, 0.319, 1.97, 0, 0.302, 0.185);
      },
      GP.cityMat,
      false
    );
    for (let d = 58; d < track.length - 41; d += 13) {
      const q = track.frame(d);
      if (abs(q.bend) < 0.00485 && !(d > 1390 && d < 1494)) continue;
      const s = q.bend > 0 ? 1 : -1;
      chevron.on(track, d, -s * 9.668, 0, s * 0.73 + (s < 0 ? PI : 0), 1.22);
    }
    chevron.send();
    const flags = new Scatter(
      parent,
      (b) => {
        b.cylinder(0x574554, 0, 2.81, 0, 0.062, 5.72, 0.049, 7);
        b.oval(milk, 0, 5.69, 0, 0.116);
        b.box(0xffffff, 0.621, 4.106, 0, 1.119, 3, 0.034);
        b.box(0xfffaed, 0.62, 2.795, 0, 1.13, 0.18, 0.052);
        for (const s of [-1, 1]) {
          b.oval(0x31263a, 0.62, 4.202, s * 0.028, 0.305, 0.248, 0.049, true);
          for (const k of [-1, 1]) {
            b.oval(0x31263a, 0.62 + k * 0.14, 4.59, s * 0.028, 0.092, 0.13, 0.046);
            b.oval(0x31263a, 0.62 + k * 0.331, 4.451, s * 0.028, 0.087, 0.117, 0.046);
          }
        }
      },
      GP.cityMat,
      false
    );
    const colors = [iris, honey, pink, milk, 0x98e8ee];
    const lamp = new Scatter(parent, (b) => {
      const steel = 0x33424b;
      b.cylinder(steel, 0, 0.54, 0, 0.246, 1.08, 0.17, 8);
      b.cylinder(steel, 0, 3.45, 0, 0.098, 6.11, 0.071, 7);
      b.cylinder(0xb78f61, 0, 6.45, 0, 0.193, 0.27, 0.18, 9);
      b.beam(steel, 0, 5.53, 0, 0.835, 6.486, 0, 0.074);
      b.box(steel, 0.65, 6.557, 0, 1.614, 0.175, 0.182);
      b.cylinder(steel, 1.33, 6.33, 0, 0.39, 0.266, 0.203, 10);
      b.oval(GP.lamp(0xfff3cb, 0xffdc96), 1.33, 6.139, 0, 0.275, 0.286, 0.275, true);
    });
    for (const s of [-1, 1]) {
      for (let d = -67; d < track.length + 53; d += 14.2) {
        if ((d > 46 && d < 513) || (d > 613 && d < 765) || (d > 1390 && d < 1515)) continue;
        if (d < 48 || d > track.length - 162 || (d > 2700 && d < 2840) || rand() > 0.74) {
          flags.on(track, d, s * 9.58, 0, s > 0 ? PI - 0.42 : 0.42, 1, true, colors[(rand() * colors.length) | 0]);
        }
      }
      for (let d = 547; d < track.length + 42; d += 35.5) {
        if ((d > 607 && d < 772) || (d > 1190 && d < 1630) || (d > 1980 && d < 2310)) continue;
        lamp.on(track, d, s * 10.355, 0, s > 0 ? PI : 0, 1, false);
      }
    }
    lamp.send();
    flags.send();
  }
  Object.assign(GP, { road, markers });
})();
