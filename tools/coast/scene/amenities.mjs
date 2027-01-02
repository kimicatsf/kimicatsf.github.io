import { raceway } from './paddock.mjs';
import { paint, GLASS } from './kit.mjs';
import { garageLots, fieldTeam } from './serviceSite.mjs';
import { contactLayer, soles, patch } from './occlusion.mjs';
import { stroke } from './sculpt.mjs';

const { milk, white, red, mint, carbon, iron, silver, nickel, honey, teal } = raceway;
const orange = paint(0xf66018, 0, 0.479, 0.331, 0, 0.167),
  dark = paint(0x191a1b, 0, 0.762, 0.204),
  panel = paint(0x233037, GLASS, 0.189, 0.139, 0.14, 0.071),
  led = paint(0x8abca5, 0, 0.441, 0.21, 0.086, 1.38);
const sides = [-1, 1];

export function cone(p) {
  p.box(0, 0.031, 0, 0.418, 0.06, 0.413, carbon);
  p.box(0.004, 0.067, 0.002, 0.362, 0.028, 0.36, dark);
  const tube = (a, b, m) => p.tube([0, a, 0], [0, b, 0], 0.178 - 0.178 * a, m, 11, 0.178 - 0.178 * b, false);
  tube(0.059, 0.309, orange);
  tube(0.309, 0.382, white);
  tube(0.382, 0.462, orange);
  tube(0.462, 0.607, white);
  tube(0.607, 0.761, orange);
  p.tube([0, 0.749, 0], [0, 0.765, 0], 0.047, orange, 10);
  p.tube([0, 0.761, 0], [0, 0.768, 0], 0.031, dark, 9);
}
function folding(p) {
  p.box(0, 0.817, 0, 0.802, 0.075, 2.177, milk);
  p.box(0, 0.759, 0, 0.76, 0.049, 2.113, iron);
  for (const s of sides) {
    p.tube([s * 0.299, 0.666, -1.02], [s * 0.299, 0.666, 1.02], 0.026, nickel, 7);
    p.beam([s * 0.299, 0.021, -0.866], [s * 0.299, 0.733, 0.673], 0.041, 0.041, silver);
    p.beam([s * 0.242, 0.021, 0.866], [s * 0.242, 0.733, -0.673], 0.041, 0.043, silver);
    for (const z of [-0.859, 0.859]) p.box(s * 0.28, 0.035, z, 0.146, 0.071, 0.129, dark);
  }
}
function timing(p) {
  p.box(0, 0.885, 0, 0.344, 0.052, 0.583, carbon);
  p.box(0.059, 1.154, 0, 0.099, 0.496, 0.107, silver);
  p.box(0, 1.295, 0, 0.083, 0.484, 0.772, dark);
  p.box(-0.049, 1.296, 0, 0.018, 0.432, 0.727, panel);
  p.box(-0.216, 0.877, 0, 0.177, 0.046, 0.489, carbon);
  p.box(-0.221, 0.901, 0.02, 0.122, 0.013, 0.4, iron);
  p.box(-0.069, 1.438, 0, 0.01, 0.05, 0.648, led);
  for (let i = 0; i < 5; i++) {
    const y = 1.369 - i * 0.052;
    p.box(-0.063, y, -0.308, 0.01, 0.027, 0.036, i < 2 ? honey : mint);
    p.box(-0.063, y, -0.194, 0.01, 0.027, 0.103, milk);
    p.box(-0.063, y, 0.019, 0.01, 0.027, 0.161, milk);
    const w = [0.071, 0.137, 0.046, 0.095, 0.082][i];
    p.box(-0.063, y, 0.163 + w * 0.5, 0.01, 0.027, w, i % 2 ? led : red);
  }
}
function duffel(p) {
  p.box(0, 0.148, 0, 0.362, 0.292, 0.547, red);
  p.box(0, 0.091, 0, 0.389, 0.144, 0.565, dark);
  p.box(0, 0.185, 0, 0.4, 0.05, 0.555, milk);
  p.box(0, 0.231, 0, 0.38, 0.036, 0.561, orange);
  for (const side of sides) {
    p.box(-0.196, 0.18, side * 0.159, 0.054, 0.268, 0.051, carbon);
    p.box(0, 0.313, side * 0.159, 0.421, 0.029, 0.054, iron);
  }
  stroke(
    p,
    [
      [0, 0.305, -0.161],
      [0, 0.401, -0.144],
      [0, 0.417, 0.019],
      [0, 0.401, 0.156],
      [0, 0.291, 0.169],
    ],
    0.023,
    carbon,
    { segments: 6, steps: 3 },
  );
}
function bottle(p) {
  p.tube([0, 0.033, 0], [0, 0.527, 0], 0.084, iron, 9, 0.078);
  p.tube([0, 0.503, 0], [0, 0.584, 0], 0.078, white, 9, 0.043);
  p.tube([0, 0.575, 0], [0, 0.655, 0], 0.034, teal, 7);
  p.tube([0, 0.651, 0], [0, 0.681, 0], 0.056, silver, 8);
}

const bulb = paint(0xf6fcff, 21, 0.296, 0.028, 0, 8.3);
function floodlights(p) {
  for (let i = 0; i < 3; i++) {
    const f = p.pivot(0, 0, 0, (i * Math.PI * 2) / 3);
    f.beam([0, 1.14, 0], [0.842, 0.038, 0], 0.051, 0.051, iron);
    f.box(0.824, 0.045, 0, 0.149, 0.089, 0.195, carbon);
  }
  p.tube([0, 0.036, 0], [0, 4.72, 0], 0.066, silver, 8, 0.039);
  p.tube([0, 2.915, 0], [0, 3.152, 0], 0.104, nickel, 8);
  p.box(0, 4.086, 0, 0.116, 0.084, 1.875, nickel);
  for (const z of [-0.655, 0, 0.655]) {
    const f = p.pivot(0, 4.388, z, -z * 0.547, 0.454);
    f.box(0, 0, 0, 0.169, 0.409, 0.55, iron);
    f.box(-0.083, 0, 0, 0.057, 0.377, 0.516, silver);
    f.box(-0.116, 0, 0, 0.017, 0.328, 0.486, milk);
    for (let j = 0; j < 4; j++) f.box(-0.134, -0.122 + j * 0.078, 0, 0.016, 0.031, 0.476, bulb);
  }
}

export function facilities(town) {
  const { teams, media, medical } = garageLots(town.road);
  const fixtures = town.batch('Trackside tools', { to: 158, probe: false });
  const shade = contactLayer(town, 'Under the tent');
  fieldTeam(town.road, (group) => group.forEach(([f]) => soles(f.inBatch(shade))));
  const cones = [],
    work = [],
    screens = [],
    bags = [];
  const put = (f, x, z, s) => {
    const q = f.pivot(x, 0.011, z, s);
    cones.push(q);
    patch(q.inBatch(shade), 0, 0.022, 0, 0.375, 0.38, 0.712, 0.46);
  };
  for (let i = 0; i < 5; i++) put(medical, -6.68, -8.13 + i * 3.611, i * 0.131);
  for (let i = 0; i < 6; i++) put(teams, -3.56, 6.927 + 2.217 * i, 0.41 + i * 0.9);
  for (let i = 0; i < 4; i++) put(media, -6.457, -14.49 + i * 2.909, 0.573 - i * 0.64);
  for (let i = 0; i < 3; i++) put(media, -6.757, 6.94 + i * 3.435, 0.72 + i * 0.14);
  for (const [f, x, z] of [
    [media, -2.006, -4.69],
    [medical, -0.682, -5.922],
    [teams, -1.371, -2.096],
    [teams, -1.16, -16.564],
  ]) {
    const q = f.pivot(x, 0.016, z);
    work.push(q);
    patch(q.inBatch(shade), 0, 0.016, 0, 0.97, 1.401, 0.613, 0.43);
    if (f === medical) {
      bags.push(q.pivot(0.037, 0.864, -0.509), q.pivot(-0.026, 0.864, 0.42), q.pivot(0.262, 0.013, 0.18));
      for (const a of [0.611, 0.826]) bottle(q.inBatch(fixtures).pivot(-0.153, 0.01, a));
    } else {
      for (const s of sides) screens.push(q.pivot(0.017, 0, 0.489 * s, -s * 0.161));
      for (const s of sides) {
        const n = q.inBatch(fixtures).pivot(0, 0, s * 0.476);
        stroke(
          n,
          [
            [0.112, 1.159, 0],
            [0.318, 0.981, 0.077],
            [0.472, 0.779, 0.072],
            [0.478, 0.118, 0.186],
            [0.679, 0.041, 0.271],
            [0.958, 0.027, 0.454],
          ],
          0.014,
          carbon,
          { steps: 3, segments: 5 },
        );
      }
    }
  }
  cone(town.repeat('Cones', cones, { to: 158 }));
  folding(town.repeat('Folding tables', work, { to: 126, probe: false }));
  timing(town.repeat('Timing stations', screens, { to: 107, probe: false }));
  duffel(town.repeat('Medic packs', bags, { to: 105, probe: false }));
  const lamps = [
    teams.pivot(-0.424, 0.015, 18.939, -0.973),
    media.pivot(-0.253, 0.013, -13.511),
    medical.pivot(5.384, 0.019, 1.837, 0.238),
    teams.pivot(-2.007, 0.014, -6.421, 1.47),
  ];
  floodlights(town.repeat('Portable floods', lamps, { to: 206 }));
  for (const f of lamps) patch(f.inBatch(shade), 0, 0.021, 0, 1, 1, 0.438);
}
