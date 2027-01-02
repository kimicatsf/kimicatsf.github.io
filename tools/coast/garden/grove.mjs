import { mix } from '../../../coast/core/math.mjs';
import { Tree, V, at, dir } from './arbor.mjs';
import { cypress } from './cypress.mjs';

const gold = 2.399963;
function blueGum() {
  const tree = new Tree('Blue gum', 27181, {
    bark: 1,
    wood: 0xb3a390,
    leaves: 0x556743,
    scale: 3.6,
    letter: 4,
  });
  const R = tree.range;
  tree.roots(0.77, 9, 2.18);
  const trunk = tree.limb(
    [
      [-0.06, -1.87, -0.26, 0.958],
      [0.012, -0.41, -0.046, 0.88],
      [0, 0.41, 0, 0.716],
      [0.17, 1.78, 0.055, 0.61],
      [0.39, 3.37, 0.34, 0.541],
      [0.49, 4.81, 0.58, 0.502],
      [0.32, 6.26, 0.52, 0.495],
      [0.18, 7.82, 0.19, 0.427],
      [0.28, 8.79, -0.197, 0.39],
      [0.47, 10.15, -0.55, 0.378],
      [0.66, 11.77, -0.57, 0.34],
      [1.13, 13, -0.621, 0.31],
      [1.81, 14.57, -1.162, 0.269],
      [2.41, 15.46, -1.253, 0.243],
      [2.412, 16.39, -1.14, 0.217],
      [2.182, 17.41, -1.029, 0.19],
      [2.326, 18, -0.43, 0.16],
      [2.548, 19.06, 0.262, 0.136],
    ],
    { sides: 14, flare: 0.081, rough: 0.024, twist: 0.063 },
  );
  for (let i = 0; i < 16; i++) {
    const f = i / 15,
      a = gold * i + R(-0.31, 0.31);
    const pt = at(V(f * 2.51, 0, 0.37), a, (1 - f ** 3) * R(3.6, 6.44), 11.41 + f * 11);
    const root = trunk[6 + Math.floor(f * 11)];
    const path = tree.reach(root, pt, R(0.156, 0.23) - 0.061 * f, 0.05, 8, 0.34, {
      sides: 8,
      flare: 0.045,
      shade: R(0.91, 1.16),
    });
    for (let j = 0; j < 7; j++) {
      const phi = a + (j ? R(0.46, 1.991) * (j % 2 ? 1 : -1) : 0);
      const p = path[8 - Math.floor(j * 0.96)];
      const q = j === 0 ? p : at(p, phi, R(0.86, 2.412), R(0.51, 2.023));
      if (j !== 0) tree.reach(p, q, R(0.051, 0.086), 0.019, 4, 0.157, { sides: 4, skip: j > 4 ? 2 : 1 });
      const length = R(1.71, 2.78);
      const tint = [0x526442, 0x4f6446, 0x6d7a50, 0x41543c][Math.floor(R(0, 4))];
      for (let k = 0; k < 9; k++) {
        const theta = phi + k * gold + R(-0.43, 0.43),
          hang = k % 4 === 0;
        tree.spray(q, theta, hang ? R(-1.24, -0.43) : R(-0.355, 1.371), length * R(0.72, 1.26), {
          tint,
          shade: R(0.79, 1.24),
          aspect: R(0.72, 1.18),
          roll: R(-1.56, 1.56),
          bend: R(0.14, 0.78),
          bias: hang ? -0.05 : 0.31,
          skip: k > 3 ? 2 : 1,
        });
      }
    }
  }
  for (let i = 3; i < 10; i++)
    tree.fork(
      trunk[i],
      gold * i - 0.9,
      R(0.21, 1.14),
      i === 3 ? 1.12 : R(1.14, 3.36),
      R(0.049, 0.142),
      i % 3,
      0x857360,
    );
  return tree;
}
function montereyPine() {
  const tree = new Tree('Monterey pine', 21119, {
    bark: 3,
    wood: 0x604535,
    leaves: 0x39512d,
    scale: 2.42,
    letter: 3,
  });
  const R = tree.range;
  tree.roots(0.61, 10);
  const trunk = tree.limb(
    [
      [-0.16, -1.36, -0.047, 0.79],
      [0, -0.18, 0, 0.691],
      [0.108, 0.43, 0.034, 0.577],
      [0.13, 1.55, 0.08, 0.512],
      [0.28, 3.18, 0.109, 0.455],
      [0.363, 4.48, 0.11, 0.44],
      [0.477, 5.914, 0.388, 0.387],
      [0.477, 7.55, 0.681, 0.334],
      [0.68, 8.67, 0.826, 0.307],
      [0.712, 10.43, 1.04, 0.287],
      [0.662, 11.92, 1.115, 0.252],
      [0.451, 13.415, 0.982, 0.187],
      [0.48, 14.769, 0.712, 0.168],
      [0.61, 15.87, 0.664, 0.12],
      [0.77, 16.842, 0.49, 0.085],
      [0.81, 17.391, 0.412, 0.037],
    ],
    { sides: 14, twist: 0.05, rough: 0.038, flare: 0.115 },
  );
  for (let j = 0; j < 14; j++) {
    const short = j < 5;
    tree.fork(
      trunk[3 + Math.floor(j / 2)],
      gold * j - 0.31,
      R(-0.46, 0.41),
      short ? R(0.351, 1.32) : R(1.311, 3.272),
      R(0.047, 0.121),
      short ? 0 : 1,
    );
  }
  for (let i = 0; i < 26; i++) {
    const f = i / 25,
      ang = i * gold + R(-0.18, 0.18),
      o = trunk[5 + Math.floor(f * 10)],
      l = (1 - f * f) * R(3.43, 5.73);
    const y = 7.04 + f * 10.72 + R(-0.63, 0.63);
    const q = at(V(0.56, 0, 0.77), ang, l, y);
    const axis = tree.reach(o, q, 0.171 * (1 - f * 0.69), 0.032, 6, 0.186, {
      sides: 6,
      flare: 0.088,
      skip: i % 4 === 0 ? 1 : 0,
    });
    for (let j = 0; j < 6; j++) {
      const a = ang + (j % 2 ? 1 : -1) * R(0.34, 1.59);
      const root = axis[6 - j];
      const b = j ? at(root, a, R(0.663, 1.42) * (1 - 0.62 * f), R(0.015, 0.68)) : q;
      if (j) tree.reach(root, b, 0.061, 0.018, 3, 0.13, { skip: 2, sides: 4 });
      const tint = [0x404f26, 0x364726, 0x424f2e, 0x44562b][Math.floor(R(0, 4))];
      for (let k = 0; k < 7; k++) {
        const pitch = k === 0 ? R(1.08, 1.56) : R(-0.21, 1.05);
        tree.spray(b, a + k * gold + R(-0.39, 0.39), pitch, R(1.286, 2.117) * (1 - 0.17 * f), {
          roll: R(-1.6, 1.56),
          tint,
          shade: R(0.91, 1.23),
          aspect: R(0.76, 1.28),
          skip: k > 2 ? 2 : 1,
          bend: R(-0.663, 0.18),
        });
      }
    }
  }
  return tree;
}
function palm(fan) {
  const tree = new Tree(fan ? 'Fan palm' : 'Canary palm', fan ? 523 : 8651, {
    bark: 2,
    wood: fan ? 0x8b7562 : 0x816044,
    leaves: fan ? 0x74733a : 0x51643a,
    scale: 3.6,
    letter: fan ? 6 : 7,
  });
  const R = tree.range;
  const h = fan ? 12.8 : 8.7,
    r = fan ? 0.281 : 0.521;
  const path = [];
  for (let k = -2; k <= 23; k++) {
    const f = k / 23;
    const d =
      r *
      (1 - 0.096 * f + 0.52 * Math.max(0, 1 - 10 * Math.abs(f)) + 0.31 * Math.max(0, (f - 0.809) / 0.191));
    path.push([0.56 * f * f - 0.42 * f, h * f, 0.131 * f, d]);
  }
  const trunk = tree.limb(path, { sides: 16, twist: 0.014, flare: 0.031, rough: 0.022 });
  // Retained petiole bases below the crown of Canary Island date palms.
  if (!fan)
    for (let i = 0; i < 112; i++) {
      const a = i * gold,
        q = at(trunk[23], a, r * 0.76, R(-0.488, 0.913));
      tree.limb(
        [
          [q, 0.181],
          [at(q, a, 0.209, 0.199), 0.152],
          [at(q, a, 0.26, 0.315), 0.122],
          [at(q, a, 0.251, 0.35), 0.039],
        ],
        { sides: 5, tint: 0x6e503d, skip: 2, shade: R(0.72, 1.27) },
      );
    }
  for (let i = 0; i < (fan ? 27 : 24); i++) {
    const a = gold * i,
      tint = fan ? 0x9d784c : 0x926c45;
    tree.spray(at(trunk[24], a, r * 0.84, R(-0.34, 0.36)), a, R(-0.73, -0.176), R(1.156, 1.97), {
      tint,
      roll: R(-0.63, 0.63),
      bend: R(1.27, 2.04),
      aspect: fan ? 0.81 : 0.45,
      steps: 4,
      skip: i % 2 ? 2 : 1,
      shade: R(0.76, 1.15),
    });
  }
  const n = fan ? 48 : 66;
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n,
      a = gold * i + R(-0.086, 0.086);
    const pitch = mix(0.051, 1.56, f) + R(-0.082, 0.097),
      bend = fan ? (1 - f) * 1.376 + 0.021 : (1 - f) * 1.86 + 0.341;
    const length = (fan ? R(1.891, 2.91) : R(3.17, 5.34)) * (1 - 0.165 * f);
    const root = at(trunk[25], a, 0.076, -0.63 + f * 1.181);
    const tint = fan ? (f < 0.34 ? 0x7f7c42 : 0x74743a) : f < 0.28 ? 0x656131 : 0x5a6a39;
    tree.spray(root, a, pitch, length, {
      tint,
      roll: R(-0.62, 0.59),
      bend,
      aspect: fan ? R(0.78, 1.08) : R(0.361, 0.58),
      steps: fan ? 5 : 9,
      twist: R(-0.87, 0.76),
      skip: 1,
      shade: R(0.87, 1.13),
      bias: 0.27,
    });
    if (!fan && i < 46) {
      let q = root;
      const ridge = [[q, 0.046]];
      for (let j = 0; j < 6; j++) {
        q = q.clone().addScaledVector(dir(a, pitch - (bend * (j + 0.5)) / 9), length / 9);
        ridge.push([q, 0.042 - j * 0.0068]);
      }
      tree.limb(ridge, { tint: 0x827347, layer: 2, skip: 2, sides: 3 });
    }
  }
  return tree;
}
function liveOak() {
  const tree = new Tree('Coast live oak', 804, {
    bark: 0,
    wood: 0x57433b,
    leaves: 0x525f2b,
    scale: 2.61,
    letter: 5,
  });
  const R = tree.range;
  tree.roots(0.77, 9);
  const trunk = tree.limb(
    [
      [-0.05, -1.63, 0.31, 1.021],
      [-0.05, -0.13, 0.17, 0.872],
      [0.08, 0.38, 0.144, 0.693],
      [0.23, 1.29, 0.041, 0.55],
      [0.42, 2.25, -0.056, 0.48],
      [0.24, 3.41, -0.312, 0.446],
      [0.56, 4.36, -0.123, 0.336],
      [0.92, 5.227, 0.23, 0.268],
      [0.77, 6.18, 0.145, 0.181],
    ],
    { sides: 12 },
  );
  for (let i = 0; i < 13; i++) {
    const f = i / 12,
      a = i * gold;
    const end = at(V(0.52, 0, 0), a, (1 - f * f) * R(4.11, 5.41), 4.61 + f * 4.51);
    const path = tree.reach(trunk[3 + Math.floor(f * 5)], end, R(0.192, 0.271), 0.063, 7, 0.42, { sides: 7 });
    for (let j = 0; j < 6; j++) {
      const start = path[7 - j],
        ang = a + (j % 2 ? -1 : 1) * R(0.31, 1.657);
      const base = j ? at(start, ang, R(0.81, 2.271), R(0.26, 1.237)) : end;
      if (j) tree.reach(start, base, R(0.061, 0.106), 0.028, 4, 0.163, { sides: 4, skip: 1 });
      for (let k = 0; k < 9; k++) {
        const pitch = k === 0 ? R(1.14, 1.5) : R(-0.98, 0.966);
        tree.spray(base, ang + k * gold, pitch, R(1.283, 2.174), {
          roll: R(-1.57, 1.57),
          shade: R(0.77, 1.14),
          skip: k < 4 ? 1 : 2,
          bend: R(0.01, 0.58),
        });
      }
    }
  }
  return tree;
}

export const trees = [
  () => cypress(0),
  () => cypress(1),
  () => cypress(2),
  blueGum,
  montereyPine,
  palm.bind(null, false),
  palm.bind(null, true),
  liveOak,
];
