// The course service trucks borrow the cream horizontal band and gold
// door lettering of the city's emergency fleet. This is a fictional crew.
import { paint, STEEL, GLASS, tint } from './kit.mjs';
import { raceway } from './paddock.mjs';
import { vanWheel } from './transport.mjs';
import { garageLots, pavement } from './serviceSite.mjs';
import { cast, relief } from './letters.mjs';
import { contactLayer, patch } from './occlusion.mjs';
import { printed } from './press.mjs';
import { stroke } from './sculpt.mjs';

const { white, mint, honey, red, iron, silver, nickel, teal, milk, carbon, asphalt, concrete } = raceway;
const ink = paint(0x141519, 0, 0.655, 0.412, 0.049);
const shut = paint(0x303031, 0, 0.453, 0.46, 0.103);
const glass = paint(0x182123, GLASS, 0.14, 0.21, 0.129);
const satin = paint(0xc0bbb6, STEEL, 0.275, 0.294, 0.615);
const rim = paint(0xf3eede, STEEL, 0.213, 0.221, 0.648);
const reflector = paint(0xd5e2e1, GLASS, 0.137, 0.244, 0.178, 0.07);
const tangerine = paint(0xed7a11, 0, 0.249, 0.22, 0.167, 0.226);
const scarlet = paint(0xb02816, 0, 0.272, 0.172, 0.221, 0.196);
const colours = {
  medic: {
    paint: paint(0x98221c, STEEL, 0.271, 0.233, 0.091),
    band: white,
    edge: paint(0x5d2216),
    name: 'RACE MEDIC',
  },
  coverage: { paint: paint(0xf5ecdc, STEEL, 0.322, 0.319, 0.061), band: teal, edge: mint, name: 'LIVE' },
  recovery: { paint: paint(0x213b38, STEEL, 0.312, 0.198, 0.119), band: honey, edge: mint, name: 'RECOVERY' },
};
const sides = [-1, 1],
  pi = Math.PI;

function frontCab(p, coat) {
  const { paint: base, band } = coat;
  // Vary the widths at the sill, waist and roof through a set of body
  // stations. Finish the quarter lights and bonnet with separate strips.
  const sections = [
    [0.28, 0.493, 1.041, 1.372, 2.109, 0.918],
    [0.6, 0.483, 1.055, 1.372, 2.137, 0.93],
    [1.126, 0.472, 1.058, 1.369, 2.139, 0.928],
    [1.271, 0.489, 1.05, 1.361, 2.104, 0.924],
    [1.852, 0.497, 1.039, 1.342, 1.444, 0.958],
    [2.061, 0.52, 1.041, 1.316, 1.433, 0.958],
    [2.834, 0.549, 1.021, 1.267, 1.371, 0.937],
    [2.976, 0.59, 0.996, 1.243, 1.335, 0.905],
    [3.184, 0.61, 0.874, 1.192, 1.277, 0.804],
  ];
  for (const s of sides) {
    let prev;
    for (const [i, [z, b, w, y, t, r]] of sections.entries()) {
      const row = [
        [0, b],
        [w - 0.08, b],
        [w - 0.015, b + 0.088],
        [w, 0.936],
        [w + 0.002, y],
        [w - 0.034, y + 0.046],
        [r, t - 0.021],
        [r - 0.054, t + 0.013],
        [0.538 * r, t + 0.023],
        [0, t + 0.028],
      ].map(([x, h]) => [s * x, h, z]);
      if (prev)
        for (let j = 0; j < row.length - 1; j++) {
          const vertices = [prev[j], prev[j + 1], row[j + 1], row[j]];
          p.face(
            s === 1 ? vertices : vertices.reverse(),
            j === 0 ? ink : j === 3 ? band : i === 4 && j >= 6 ? glass : base,
          );
        }
      if (i === sections.length - 1) p.face(s === 1 ? row : row.slice().reverse(), base);
      prev = row;
    }
    // Gaskets and side windows, following the inward batter of the roof.
    const pane = (u, material) => {
      const pts = [
        [0.425 + u, 1.416 + u],
        [1.706 - 1.92 * u, 1.407 + u],
        [1.169 - u, 2.042 - u],
        [0.436 + u, 2.008 - u],
      ];
      const polygon = pts.map(([z, y]) => [s * (1.051 - (y - 1.406) * 0.155 + 0.174 * u), y, z]);
      p.face(s === 1 ? polygon.reverse() : polygon, material);
    };
    pane(0, ink);
    pane(0.042, glass);
    p.beam([s * 1.056, 1.425, 0.57], [s * 0.953, 2.053, 0.565], 0.052, 0.053, ink);
    p.beam([s * 1.071, 1.412, 1.367], [s * 0.98, 1.839, 1.367], 0.04, 0.033, ink);
    p.beam([s * 0.874, 2.126, 1.253], [s * 0.947, 1.45, 1.86], 0.069, 0.077, base);
    p.box(s * 1.036, 0.87, 0.978, 0.092, 0.043, 1.171, satin);
    p.box(s * 1.052, 0.659, 1.017, 0.063, 0.072, 1.26, coat.edge);
    p.box(s * 1.061, 1.277, 0.611, 0.033, 0.085, 0.219, ink);
    p.box(s * 1.083, 1.291, 0.607, 0.018, 0.029, 0.164, rim);
    p.box(s * 1.043, 1.19, 1.715, 0.036, 0.068, 0.068, blackSeal);
    p.box(s * 1.049, 0.427, 1.106, 0.181, 0.101, 1.411, nickel);
    p.box(s * 1.084, 0.463, 1.101, 0.117, 0.031, 1.337, rim);
    const logo = p.pivot(s * 1.075, 1.145, 1.136, s < 0 ? 0 : pi);
    logo.tube([0.009, 0, 0], [-0.014, 0, 0], 0.149, coat.edge, 16);
    logo.tube([-0.014, 0, 0], [-0.027, 0, 0], 0.125, honey, 16);
    relief(logo, -0.043, 0.009, 0, 0.173, ink, 0);
    // Mirror arm and split convex reflector.
    const arm = p.pivot(s * 1.004, 1.541, 1.523);
    arm.beam([0, -0.064, 0.011], [s * 0.202, -0.152, 0.077], 0.044, 0.04, ink);
    arm.beam([s * 0.202, -0.152, 0.077], [s * 0.259, 0, 0.027], 0.033, 0.039, ink);
    arm.box(s * 0.259, 0.059, 0, 0.19, 0.31, 0.113, ink);
    arm.box(s * 0.259, 0.096, -0.063, 0.146, 0.191, 0.021, reflector);
    arm.box(s * 0.259, -0.034, -0.066, 0.144, 0.048, 0.024, satin);
    arm.box(s * 0.24, 0.088, 0.063, 0.107, 0.056, 0.024, tangerine);
    // Recessed headlamp pods with three separate optics.
    const head = p.pivot(s * 0.771, 1.006, 3.098, -s * 0.346);
    head.box(0, 0, 0, 0.373, 0.392, 0.226, satin);
    head.box(0, 0.032, 0.104, 0.317, 0.307, 0.062, ink);
    head.box(0, 0.081, 0.14, 0.293, 0.136, 0.027, reflector);
    head.box(0, -0.066, 0.139, 0.283, 0.091, 0.039, white);
    head.box(s * 0.146, 0.179, 0.046, 0.061, 0.119, 0.17, tangerine);
    head.box(0, 0.225, 0.079, 0.288, 0.045, 0.07, tangerine);
    for (let i = 0; i < 4; i++) head.box((i - 1.5) * 0.054, 0.077, 0.161, 0.011, 0.106, 0.009, silver);
    p.beam([s * 0.692, 0.53, 3.25], [s * 1.021, 0.524, 2.991], 0.25, 0.204, satin);
    p.box(s * 0.711, 0.546, 3.337, 0.205, 0.094, 0.05, ink);
    p.box(s * 0.711, 0.549, 3.369, 0.124, 0.065, 0.027, reflector);
    p.tube([s * 0.062, 1.486, 1.837], [s * 0.683, 1.519, 1.821], 0.013, ink, 6);
    p.beam([0.063 + s * 0.215, 1.464, 1.873], [s * 0.412, 1.51, 1.806], 0.014, 0.021, ink);
  }
  p.box(0, 0.549, 3.247, 1.577, 0.244, 0.23, satin);
  p.box(0, 0.686, 3.207, 1.672, 0.082, 0.202, ink);
  p.box(0, 0.986, 3.163, 1.201, 0.62, 0.151, rim);
  p.box(0, 0.969, 3.234, 1.123, 0.471, 0.099, ink);
  for (let j = 0; j < 6; j++) p.box(0, 0.788 + 0.067 * j, 3.287, 1.083, 0.029, 0.033, satin);
  p.box(0, 0.977, 3.303, 0.293, 0.125, 0.054, blackSeal);
  p.tube([0, 0.966, 3.322], [0, 0.966, 3.35], 0.074, coat.edge, 9);
  p.box(0, 0.559, 3.37, 0.371, 0.189, 0.043, ink);
  p.box(0, 0.553, 3.402, 0.317, 0.142, 0.039, milk);
}
const blackSeal = paint(0x212226, STEEL, 0.446, 0.56, 0.311);

function wheels(p, r = 0.398) {
  for (const z of [2.178, -1.917])
    for (const s of sides) {
      const back = z < 0;
      const x = back ? 1.153 : 0.994;
      const q = p.pivot(s * x, r + 0.002, z, s < 0 ? 0 : pi);
      q.tube([0.173, 0, 0], [-0.083, 0, 0], r + 0.103, ink, 24);
      vanWheel(q, r, false);
      vanWheel(q, r);
      const R = r + 0.128;
      for (let j = 0; j < 12; j++) {
        const mark = (k) => [-0.082, R * Math.sin((k * pi) / 12), R * Math.cos((k * pi) / 12)];
        q.beam(mark(j), mark(j + 1), 0.06, 0.072, back ? milk : coatLip);
      }
      q.box(0.128, -0.143, s * 0.494, 0.353, 0.325, 0.042, ink);
    }
}
const coatLip = tint(satin, 0.679);

function ambulance(p) {
  const coat = colours.medic,
    body = coat.paint;
  frontCab(p, coat);
  p.box(0, 0.542, -0.527, 1.734, 0.422, 5.262, ink);
  p.box(0, 1.618, -1.523, 2.366, 2.279, 3.865, body);
  p.box(0, 2.816, -1.52, 2.411, 0.134, 3.912, white);
  p.box(0, 0.439, -1.521, 2.412, 0.105, 3.918, satin);
  p.box(0, 1.14, -1.521, 2.387, 0.39, 3.94, white);
  p.box(0, 0.843, -1.529, 2.381, 0.061, 3.93, coat.edge);
  const cab = p.pivot(0, 0, 0.423, -pi / 2);
  cab.box(0, 2.502, 0, 0.045, 0.422, 2.361, body);
  for (let i = -3; i <= 3; i++) {
    const centre = i === 0;
    const z = 0.314 * i;
    const housing = centre ? reflector : i % 2 === 0 ? tangerine : scarlet;
    cab.box(-0.043, 2.52, z, 0.086, 0.249, 0.286, rim);
    cab.box(-0.097, 2.52, z, 0.056, 0.197, 0.231, housing);
    for (const y of [2.483, 2.549]) cab.box(-0.13, y, z, 0.012, 0.017, 0.198, i % 3 ? white : scarlet);
  }
  cab.box(-0.073, 2.268, 0, 0.143, 0.05, 1.838, blackSeal);
  for (const s of sides) {
    const q = p.pivot(0, 0, -1.511, s < 0 ? 0 : pi);
    const z = (a) => -s * a;
    for (const k of sides) {
      q.box(-1.183, 1.596, 1.94 * k, 0.061, 2.314, 0.067, rim);
      q.box(-1.201, 2.544, 1.647 * k, 0.042, 0.263, 0.284, silver);
      q.box(-1.238, 2.545, 1.647 * k, 0.048, 0.191, 0.216, k === -s ? scarlet : tangerine);
    }
    q.box(-1.211, 1.632, z(1.18), 0.058, 2.166, 1.041, coat.edge);
    q.box(-1.247, 1.632, z(1.18), 0.028, 2.128, 0.997, body);
    q.box(-1.267, 1.145, z(1.18), 0.021, 0.382, 0.998, milk);
    q.box(-1.275, 1.944, z(1.189), 0.036, 0.636, 0.707, rim);
    q.box(-1.298, 1.946, z(1.187), 0.036, 0.582, 0.671, glass);
    q.box(-1.324, 1.947, z(1.187), 0.027, 0.597, 0.036, silver);
    q.box(-1.298, 1.385, z(0.817), 0.033, 0.206, 0.082, ink);
    q.box(-1.318, 1.387, z(0.819), 0.033, 0.129, 0.052, rim);
    for (const zz of [-1.66, 0.388]) {
      q.box(-1.217, 0.699, z(zz), 0.076, 0.522, 0.487, coat.edge);
      q.box(-1.261, 0.693, z(zz), 0.019, 0.464, 0.443, body);
      q.box(-1.286, 0.775, z(zz), 0.027, 0.147, 0.103, rim);
    }
    cast(q, -1.205, 2.271, z(-0.637), 'SAN FRANCISCO', 0.171, rim, {
      width: 2.117,
      depth: 0,
      spacing: 0.06,
      resolution: 2,
    });
    cast(q, -1.213, 1.628, z(-0.634), coat.name, 0.178, honey, {
      width: 1.673,
      depth: 0,
      spacing: 0.097,
      resolution: 2,
    });
    const logo = q.pivot(-1.213, 1.939, z(-0.64));
    logo.tube([0.012, 0, 0], [-0.017, 0, 0], 0.173, honey, 22);
    logo.tube([-0.016, 0, 0], [-0.023, 0, 0], 0.151, body, 22);
    relief(logo, -0.043, 0, 0, 0.218, white, 0);
    p.box(s * 0.526, 1.576, -3.467, 0.939, 2.032, 0.064, coat.edge);
    p.box(s * 0.526, 1.587, -3.5, 0.905, 1.998, 0.046, body);
    p.box(s * 0.526, 1.129, -3.541, 0.909, 0.379, 0.056, white);
    p.box(s * 0.526, 1.89, -3.562, 0.63, 0.771, 0.048, ink);
    p.box(s * 0.526, 1.89, -3.594, 0.581, 0.702, 0.033, glass);
    for (let i = 0; i < 3; i++) {
      p.box(s * 1.086, 0.74 + 0.18 * i, -3.485, 0.151, 0.13, 0.046, silver);
      p.box(
        s * 1.086,
        0.74 + 0.18 * i,
        -3.52,
        0.138,
        0.117,
        0.034,
        i === 2 ? scarlet : i === 1 ? tangerine : reflector,
      );
    }
    p.box(s * 0.985, 2.567, -3.487, 0.215, 0.177, 0.045, scarlet);
    p.box(s * 0.164, 1.363, -3.586, 0.155, 0.074, 0.068, ink);
  }
  p.box(0, 0.359, -3.636, 2.335, 0.137, 0.346, nickel);
  for (let j = -1; j <= 1; j++) p.box(0.405 * j, 2.811, -3.485, 0.167, 0.063, 0.044, red);
  wheels(p);
}

function truck(p, coat) {
  frontCab(p, coat);
  p.box(0, 0.526, -0.391, 1.63, 0.304, 5.417, ink);
  p.box(0, 1.058, -0.244, 2.057, 1.184, 1.182, coat.paint);
  p.box(0, 1.779, -0.235, 1.851, 0.666, 1.124, coat.paint);
  p.box(0, 2.126, 0.041, 1.934, 0.098, 2.038, coat.paint);
  p.box(0, 1.751, -0.825, 1.568, 0.558, 0.063, glass);
  p.box(0, 0.777, -2.016, 2.279, 0.664, 2.331, coat.paint);
  p.box(0, 1.031, -2.051, 2.308, 0.264, 2.277, coat.band);
  p.box(0, 1.192, -2.053, 2.245, 0.122, 2.307, carbon);
  for (const s of sides) {
    p.box(s * 1.111, 1.287, -2.019, 0.089, 0.122, 2.322, coat.paint);
    p.box(s * 0.961, 1.743, -0.217, 0.084, 0.548, 0.896, glass);
    p.box(s * 1.029, 1.141, -0.217, 0.059, 0.409, 1.166, coat.band);
    p.box(s * 1.061, 1.257, 0.028, 0.027, 0.069, 0.186, ink);
    p.box(s * 1.091, 0.986, -3.183, 0.132, 0.272, 0.091, scarlet);
    p.box(s * 1.056, 0.923, -3.243, 0.108, 0.074, 0.057, reflector);
    p.box(s * 0.906, 1.494, -1.017, 0.081, 0.846, 0.134, silver);
    p.beam([s * 0.916, 1.234, -1.664], [s * 0.906, 1.872, -1.013], 0.088, 0.104, nickel);
  }
  p.box(0, 1.894, -1.025, 1.934, 0.108, 0.182, rim);
  p.box(0, 0.477, -3.214, 2.218, 0.152, 0.215, nickel);
  p.box(0, 0.94, -3.226, 1.866, 0.487, 0.087, coat.paint);
  const tail = p.pivot(0, 0, -3.278, pi * 0.5);
  cast(tail, -0.026, 0.955, 0, coat.name, 0.217, milk, { width: 1.409, depth: 0, spacing: 0.126 });
  p.box(0, 2.192, 0.349, 1.702, 0.077, 0.297, ink);
  p.box(0, 2.281, 0.356, 1.604, 0.126, 0.227, tangerine);
  for (let j = -2; j <= 2; j++) p.box(j * 0.312, 2.29, 0.363, 0.146, 0.13, 0.242, reflector);
  for (let j = 0; j < 3; j++) p.box(0.603, 1.244, -1.693 - j * 0.574, 0.536, 0.316, 0.534, iron);
  for (const s of sides) {
    p.box(-0.34 + 0.311 * s, 1.403, -2.221, 0.055, 0.491, 1.923, silver);
    p.box(-0.34 + 0.311 * s, 1.386, -2.221, 0.079, 0.126, 2.169, red);
  }
  wheels(p);
}

export function canopy(p, size, height, main, trim) {
  // Four tie-downs, a scissor frame and fabric sloping into a short ridge.
  const w = size / 2,
    z = w - 0.207,
    peak = height + w * 0.365;
  for (let i = 0; i < 4; i++) {
    const q = p.pivot(0, 0, 0, (i * pi) / 2);
    q.box(-z, height * 0.5, -z, 0.052, height, 0.051, satin);
    q.box(-z, 0.024, -z, 0.577, 0.053, 0.457, shut);
    q.box(-z, 0.136, -z, 0.439, 0.191, 0.318, iron);
    q.box(-z, 0.24, -z, 0.286, 0.022, 0.181, nickel);
    for (const d of [-0.539, -0.109]) q.box(-z, height + d, -z, 0.072, 0.089, 0.079, shut);
    for (let j = 0; j < 4; j++)
      for (const s of sides) {
        const start = (j / 2 - 1) * z;
        q.beam(
          [-z, height - 0.33 + s * 0.219, start],
          [-z, height - 0.33 - s * 0.219, start + z * 0.5],
          0.03,
          0.038,
          nickel,
        );
      }
    q.beam([-z, height - 0.062, -z], [0, peak - 0.034, 0], 0.056, 0.032, silver);
    q.box(-w, height - 0.164, 0, 0.043, 0.341, size + 0.028, main);
    q.box(-w - 0.015, height - 0.307, 0, 0.047, 0.061, size + 0.061, trim);
    // Facets along each skirt give the canvas a little sag.
    const row = (j, t) => {
      const k = j / 8;
      return [
        -w * t,
        peak * (1 - t) + height * t - 0.064 * Math.sin(pi * t) - 0.039 * Math.sin(k * pi) * t,
        (k - 0.5) * size * t,
      ];
    };
    for (let j = 0; j < 8; j++)
      for (let v = 0; v < 3; v++) {
        const a = row(j, (v + 1) / 3),
          b = row(j + 1, (v + 1) / 3),
          c = row(j + 1, v / 3),
          d = row(j, v / 3);
        const ribbon = j === 0 || j === 7 ? trim : main;
        const vertices = v ? [a, b, c, d] : [a, b, c];
        q.face(vertices, ribbon);
        q.face(vertices.reverse(), tint(ribbon, 0.946));
      }
  }
  p.tube([0, peak - 0.127, 0], [0, peak + 0.11, 0], 0.054, shut, 9);
}

function truckShadow(p) {
  patch(p, 0, 0.012, -0.028, 1.988, 4.383, 0.882, 0.421);
  patch(p, 0, 0.014, -0.387, 1.512, 3.604, 0.834, 0.684);
  for (const s of sides)
    for (const z of [2.178, -1.917]) patch(p, s * (z < 0 ? 1.138 : 0.999), 0.02, z, 0.349, 0.456, 0.902);
}

export function response(town) {
  const { medical, media, teams } = garageLots(town.road);
  const shade = contactLayer(town, 'Service truck contact');
  const base = medical.inBatch(town.batch('Medics', { to: 296 }));
  const [mid, w, length] = pavement.medical;
  base.box(mid, -0.579, 0, w, 1.159, length, concrete);
  base.box(0.246, -0.016, 0, 17.52, 0.059, 19.13, asphalt);
  for (const z of [-5.779, 2.039, 8.012]) base.box(-0.971, 0.021, z, 13.611, 0.012, 0.103, milk);
  for (const x of [-8.343, 8.481]) {
    base.box(x, 0.027, 0.029, 0.112, 0.021, 18.47, white);
    base.box(x + 0.317, 0.025, 0.035, 0.088, 0.017, 18.51, honey);
  }
  const service = town.batch('Course vehicles', { to: 211 });
  const first = medical.pivot(-3.294, 0.018, 3.146, 0.343);
  ambulance(first.inBatch(service));
  const rescue = teams.pivot(1.341, 0.013, 12.635, 0.704);
  const news = media.pivot(0.734, 0.014, 9.66, 2.431);
  truck(rescue.inBatch(service), colours.recovery);
  truck(news.inBatch(service), colours.coverage);
  for (const f of [first, rescue, news]) truckShadow(f.inBatch(shade));
  const q = medical.pivot(0.052, 0.011, -4.077);
  canopy(q.inBatch(base), 6.48, 3.188, white, red);
  const tent = q.inBatch(base);
  tent.box(3.091, 1.582, 0, 0.044, 3.103, 6.07, creamCanvas);
  tent.box(3.06, 1.48, 0, 0.044, 0.515, 6.104, red);
  const emblem = tent.pivot(3.016, 1.49, 0);
  emblem.tube([0.012, 0, 0], [-0.016, 0, 0], 0.823, white, 24);
  paw(emblem.pivot(-0.046, 0, 0), 1.37, teal);
  cast(tent, -3.29, 3.103, 0, 'MEDICAL', 0.169, ink, { depth: 0, weight: 800, width: 2.061 });
  for (const s of sides) {
    paw(tent.pivot(-3.311, 3.058, s * 1.41), 0.205, teal);
  }
  patch(q.inBatch(shade), 0, 0.013, 0, 4.358, 4.382, 0.345, 0.697);
  const cover = news;
  const antenna = cover.inBatch(service);
  antenna.box(0.606, 1.747, -0.097, 0.059, 1.144, 0.068, ink);
  stroke(
    antenna,
    [
      [0.62, 1.93, -0.19],
      [0.699, 2.29, -0.032],
      [0.756, 2.503, -0.101],
      [0.778, 2.931, -0.248],
    ],
    0.013,
    blackSeal,
    { segments: 5 },
  );
  const backs = town.batch('Spares', { to: 159 });
  for (const x of [-2.398, -1.184])
    for (const z of [11.131, 12.497]) {
      const rack = media.inBatch(backs);
      rack.box(x, 0.438, z, 0.85, 0.785, 0.921, iron);
      rack.box(x, 0.854, z, 0.844, 0.081, 0.933, satin);
      for (const side of sides) rack.box(x - 0.426, 0.438, z + 0.342 * side, 0.044, 0.807, 0.039, rim);
      printed(rack, x - 0.447, 0.511, z, 0.53, 'cheek');
    }
}
const creamCanvas = paint(0xe8dac2, 17, 0.731, 0.462);

function paw(p, w, emblem) {
  const toe = (y, z, d) => p.tube([0.003, y * w, z * w], [-0.025 * w, y * w, z * w], d * w, emblem, 14);
  for (const side of sides) {
    toe(0.261, 0.132 * side, 0.102);
    toe(0.105, 0.329 * side, 0.098);
    toe(-0.185, 0.102 * side, 0.164);
  }
  toe(-0.111, 0, 0.178);
}
