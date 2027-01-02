import { smooth, mix } from '../../../coast/core/math.mjs';
import { Tree, V, at, yaw } from './arbor.mjs';

const dried = [0x8f816e, 0x796b57, 0xaca092];
const live = [0x3b4a2a, 0x41572d, 0x344627, 0x4d612e, 0x56632f, 0x515827];
function bough(tree, root, end, radius, fan, scale = 1) {
  const R = tree.range,
    random = tree.rng;
  const a = yaw(root, end);
  const warp = Math.min(root.distanceTo(end) * 0.16, 0.331);
  const spine = tree.reach(root, end, radius, 0.065, 7, warp, {
    sides: radius > 0.22 ? 9 : 6,
    shade: R(0.94, 1.14),
  });
  if (random() < 0.76) {
    const s = random() < 0.5 ? 1 : -1;
    tree.fork(
      spine[3],
      a + s * R(0.56, 1.41),
      R(-0.51, 0.27),
      R(0.91, 2.18),
      Math.min(0.068, radius * 0.45),
      1,
      dried[Math.floor(random() * 3)],
    );
  }
  // The last few feet of growth bend away from ocean winds. Each lobe
  // grows from a different point of the parent, flattening at its upper rim.
  const offset = R(-0.43, 0.43);
  for (let i = 0; i < fan; i++) {
    const r = i === 0 ? 0 : (i - 1) / (fan - 2) - 0.5;
    const j = i === 0 ? 7 : i <= 2 ? 5 : i <= 4 ? 4 : 3;
    const o = spine[j];
    const side = i & 1 ? -1 : 1;
    const phi = i === 0 ? a + offset : a + side * R(0.52, 1.97) + r * 0.82;
    const q = i === 0 ? o : at(o, phi, R(0.73, 1.95) * scale, R(0.12, 0.89));
    if (i !== 0) {
      q.y = mix(q.y, end.y + R(-0.77, 0.34), 0.42);
      tree.reach(o, q, 0.062, 0.017, 4, R(0.067, 0.237), { sides: 4, skip: 1, shade: R(0.94, 1.26) });
    }
    // A few silver twigs project below the green mass.
    if (i && random() < 0.731)
      tree.spray(q, phi, R(-0.26, 0.29), R(0.82, 1.63), {
        tile: 2,
        tint: 0x978472,
        roll: R(-1.57, 1.57),
        skip: 2,
      });
    const h = R(1.66, 2.45) * scale,
      light = R(0.86, 1.074);
    const tint = live[Math.floor(live.length * random())];
    const n = 7 + Math.floor(random() * 4);
    for (let k = 0; k < n; k++) {
      let ang = phi + (k === 0 ? 0 : k % 2 === 0 ? 1 : -1) * (0.28 * k + R(-0.36, 0.36));
      ang += Math.sin(-ang) * 0.29;
      const pitch = k === 0 ? R(0.055, 0.21) : k < 4 ? R(-0.12, 0.39) : R(0.066, 0.751);
      const radius = h * R(0.68, 1.25) * (1 - 0.3 * pitch);
      const roll = k === 0 ? R(-0.19, 0.21) : R(-0.69, 0.73);
      tree.spray(q, ang, pitch, radius, {
        tile: random() < 0.54 ? 1 : 0,
        tint,
        roll,
        shade: light * R(0.81, 1.052),
        aspect: R(0.63, 0.96),
        bias: R(0.08, 0.37),
        bend: R(-0.24, 0.21),
        skip: k < 4 ? 1 : 2,
        flex: R(0.69, 1.27),
      });
    }
  }
}

export function cypress(form) {
  const tree = new Tree(['Windward', 'Lands End', 'Presidio'][form], 2715 + 15019 * form, {
    scale: 2.48,
    wood: 0x726455,
  });
  const R = tree.range;
  if (form === 0) {
    tree.roots(0.769, 11);
    const stem = tree.limb(
      [
        [-0.13, -2.24, 0.11, 1.09],
        [-0.04, -0.52, -0.07, 1.01],
        [0, 0.02, 0, 0.875],
        [0.09, 0.51, 0.027, 0.723],
        [0.07, 1.48, 0.22, 0.59],
        [0.39, 2.35, 0.175, 0.56],
        [0.51, 3.03, 0.057, 0.49],
        [0.73, 3.86, 0.15, 0.48],
        [1.36, 4.65, 0.33, 0.415],
        [1.42, 5.57, 0.26, 0.34],
        [1.65, 6.13, 0.411, 0.272],
        [2.06, 6.86, 0.68, 0.236],
        [2.42, 7.68, 1.18, 0.19],
      ],
      { sides: 15, flare: 0.18, twist: 0.116 },
    );
    const split = tree.limb(
      [
        [stem[4], 0.423],
        [-0.26, 2.28, -0.29, 0.38],
        [-0.77, 2.946, -0.68, 0.358],
        [-1.22, 3.57, -0.725, 0.286],
        [-1.52, 4.35, -0.9, 0.278],
        [-1.85, 4.79, -1.24, 0.226],
        [-1.97, 5.53, -1.32, 0.193],
        [-2.44, 6.31, -1.35, 0.164],
      ],
      { sides: 10, twist: 0.21 },
    );
    const lee = tree.limb(
      [
        [stem[6], 0.37],
        [1.4, 3.69, -0.374, 0.322],
        [1.72, 4.38, -1.14, 0.274],
        [2.11, 5.27, -1.361, 0.264],
        [3.01, 5.79, -1.94, 0.24],
        [3.27, 6.61, -2.38, 0.201],
      ],
      { sides: 9 },
    );
    bough(tree, stem[7], V(0.47, 7.11, 4.72), 0.224, 5);
    bough(tree, stem[9], V(4.61, 7.38, 3.86), 0.217, 6);
    bough(tree, stem[11], V(6.56, 9.53, 0.76), 0.19, 6);
    bough(tree, stem[12], V(3.39, 10.23, 2.22), 0.18, 6);
    bough(tree, stem[10], V(-0.713, 9.71, 1.44), 0.204, 5);
    bough(tree, split[3], V(-3.73, 5.59, 1.24), 0.21, 4, 0.9);
    bough(tree, split[5], V(-2.71, 7.32, -3.67), 0.167, 5, 0.95);
    bough(tree, split[7], V(-3.59, 8.62, -0.43), 0.213, 5);
    bough(tree, split[7], V(-1.62, 8.71, -1.767), 0.144, 4);
    bough(tree, lee[4], V(3.33, 8.46, -5.23), 0.189, 5);
    bough(tree, lee[5], V(5.57, 9.151, -2.44), 0.209, 5);
    bough(tree, stem[10], V(1.78, 10, -1.45), 0.189, 6);
    tree.fork(stem[5], 1.57, 0.19, 2.19, 0.124, 2);
    tree.fork(split[4], -2.51, 0.34, 2.75, 0.172, 2);
    tree.fork(lee[2], -0.441, 0.17, 2.33, 0.111, 1);
    tree.fork(stem[8], 0.38, 0.051, 3.24, 0.158, 2);
  } else if (form === 1) {
    tree.roots(0.92, 14, 2.67);
    const stem = tree.limb(
      [
        [-0.32, -1.535, 0.094, 0.97],
        [-0.18, -0.462, 0.046, 0.944],
        [0, 0.18, 0, 0.885],
        [0.41, 0.94, 0.05, 0.713],
        [0.73, 1.37, -0.19, 0.62],
        [1.36, 1.946, -0.57, 0.551],
        [1.79, 2.34, -0.89, 0.493],
        [2.66, 2.84, -1.03, 0.439],
        [3.04, 3.71, -0.86, 0.387],
        [3.755, 4.184, -1.01, 0.312],
        [4.45, 4.45, -0.87, 0.286],
        [4.97, 5.26, -1.8, 0.23],
      ],
      { sides: 14, flare: 0.19, rough: 0.098, twist: 0.155 },
    );
    const broken = tree.limb(
      [
        [stem[4], 0.41],
        [1.038, 2.17, 0.54, 0.347],
        [1.11, 3.08, 0.781, 0.318],
        [0.87, 3.863, 1.21, 0.269],
        [1.36, 4.54, 1.65, 0.259],
        [1.52, 5.37, 1.71, 0.207],
        [1.12, 5.99, 1.401, 0.196],
      ],
      { sides: 10, twist: 0.221 },
    );
    const sky = tree.limb(
      [
        [stem[7], 0.294],
        [3.06, 3.38, 0.219, 0.251],
        [3.45, 4.17, 0.611, 0.23],
        [4.23, 4.63, 0.74, 0.216],
        [4.382, 5.515, 0.958, 0.207],
        [4.84, 6.13, 0.857, 0.176],
      ],
      { sides: 8 },
    );
    bough(tree, stem[7], V(2.02, 5, -3.61), 0.189, 4, 0.82);
    bough(tree, stem[8], V(3.89, 6.15, -3.834), 0.143, 4);
    bough(tree, stem[11], V(7.25, 6.86, -2.44), 0.208, 6);
    bough(tree, stem[11], V(8, 7.321, 0.18), 0.176, 4, 1.11);
    bough(tree, sky[5], V(6.13, 7.26, 2.04), 0.17, 5);
    bough(tree, sky[5], V(4.38, 7.64, 0.89), 0.18, 6);
    bough(tree, sky[1], V(4.24, 5.32, 3.56), 0.17, 5, 0.93);
    bough(tree, broken[6], V(0.25, 6.26, 1.98), 0.162, 4, 0.94);
    bough(tree, broken[6], V(2.35, 7.39, 0.24), 0.156, 5, 0.964);
    bough(tree, broken[4], V(0.93, 5.61, 3.27), 0.154, 3, 0.85);
    tree.fork(stem[6], -1.82, 0.58, 2.51, 0.16, 2);
    tree.fork(stem[8], 0.04, -0.02, 2.98, 0.147, 2);
    tree.fork(broken[2], 3.03, 0.41, 2.61, 0.179, 2);
    tree.fork(broken[4], 1.45, 0.17, 2.13, 0.113, 2);
  } else {
    tree.roots(0.711, 10);
    const stem = tree.limb(
      [
        [0.06, -2, -0.05, 0.932],
        [0, -0.17, 0, 0.819],
        [0.079, 0.41, -0.186, 0.653],
        [-0.12, 1.36, -0.21, 0.54],
        [0.05, 2.4, -0.16, 0.483],
        [0.22, 3.1, 0.15, 0.492],
        [0.117, 4.44, 0.47, 0.431],
        [0.165, 5.41, 0.48, 0.398],
        [0.472, 6.17, 0.361, 0.371],
        [0.39, 7.31, 0.263, 0.33],
        [0.62, 8.42, 0.469, 0.284],
        [0.75, 9.67, 1.03, 0.216],
        [1.33, 10.68, 1.04, 0.209],
        [1.39, 11.32, 1.17, 0.191],
      ],
      { sides: 13, twist: 0.084, flare: 0.165 },
    );
    for (let i = 0; i < 13; i++) {
      const t = i / 12,
        a = 2.399 * i + R(-0.23, 0.23),
        height = i < 2 ? R(6.84, 8.04) : 8.29 + t * 5.4;
      const radius = (1 - t ** 3) * R(3.817, 5.37);
      const pt = at(V(t, 0, 0.5), a, radius, height);
      bough(
        tree,
        stem[Math.min(13, 5 + Math.floor(t * 9))],
        pt,
        0.27 - 0.078 * t,
        5 + (i % 2),
        i < 2 ? 0.85 : 1.16,
      );
    }
    for (let j = 0; j < 8; j++)
      tree.fork(stem[3 + j], j * 2.39, R(0.054, 0.724), R(0.39, 2.37), R(0.058, 0.138), (j % 2) + 1);
  }
  // Salt wind prunes the high side. The low branches grow sideways
  // instead. Apply the deformation once to each shared joint.
  const points = new Set(tree.stems.flatMap((s) => s.line));
  for (const p of tree.cards) points.add(p.o);
  for (const p of points) {
    const t = smooth(1, 7, p.y);
    const c = smooth(3.61, 9.64, p.y);
    p.x =
      p.x * (1 + t * (form === 2 ? 0.061 : 0.197)) +
      (form === 1 ? 0.391 : form === 0 ? 0.186 : 0.016) * c * p.y;
    p.z *= 1 + t * 0.123;
    p.y += Math.sin(0.72 * p.x - 0.17 * p.z) * 0.34 * t;
    if (form !== 2) p.y -= (form === 0 ? 0.18 : 0.211) * Math.max(0, p.y - 4.16);
  }
  return tree;
}
