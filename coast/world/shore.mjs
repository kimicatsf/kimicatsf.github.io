import { randomStream, mix, TAU, clamp } from '../core/math.mjs';
import { keeperPath, pointXZ, HEADLAND } from './headland.mjs';
import { rock } from './outcrops.mjs';
import { edge } from './kerbside.mjs';
import { WEST, NORTH, STEP, COLS, ROWS } from './height.mjs';

// Linear light multipliers on the survey samples. Chert beds above
// the cut, greenstone on the exposed western faces and a salt patina
// on the boulders at the waterline.
const oxide = [0.782, 0.634, 0.706];
const russet = [0.628, 0.491, 0.589];
const slate = [0.471, 0.613, 0.831];
const schist = [0.617, 0.728, 0.913];
const green = [0.466, 0.682, 0.759];
const sand = [0.782, 0.856, 1.075];
const chalk = [0.743, 0.798, 0.917];
const dry = [oxide, russet, oxide, sand, slate];
const stratified = [oxide, russet, russet, oxide, schist];
const mafic = [slate, slate, schist, chalk, green];
const talus = [schist, sand, sand, slate, oxide];
const salt = [slate, slate, schist, green, slate, green];

export function coastline(road, terrain) {
  const rng = randomStream(171903);
  const R = (a, b) => mix(a, b, rng());
  const pick = (items) => items[Math.floor(rng() * items.length)];
  const stones = [];
  function deposit(type, x, y, z, w, h, d, yaw, pitch, roll, colors, folds = 0.71, lichen = 0.26) {
    const light = R(0.73, 1.11);
    const tint = pick(colors).map((v) => v * light);
    const opts = { tint, bands: folds * R(0.73, 1.17), lichen: lichen * R(0.43, 1.34), seed: R(0, TAU) };
    const p = rock(type, x, y, z, w, h, d, yaw, pitch, roll, opts);
    stones.push(p);
    return p;
  }

  function boulder(
    x,
    z,
    w,
    colors,
    axis = R(0, TAU),
    emerge = 0.14,
    h = w * R(0.54, 0.87),
    d = w * R(0.57, 1.02),
  ) {
    const type = rng() < 0.41 ? 5 : 2;
    const dx = Math.cos(axis) * w * 0.34,
      dz = Math.sin(axis) * w * 0.34;
    const grade = (terrain.at(x + dx, z + dz) - terrain.at(x - dx, z - dz)) / (0.68 * w);
    const tilt = Math.atan(grade) * 0.76 + R(-0.14, 0.14);
    const y = terrain.at(x, z) + h * emerge;
    if (y < -0.4 || y + h * 0.41 < 0.38) return;
    deposit(type, x, y, z, w, h, d, axis, tilt, R(-0.37, 0.31), colors, 0.553, 0.62);
  }
  // Key positions are measured outwards from the barrier. The surface
  // at the uphill shoulder embeds each scan into the slope. Keep most
  // of the ragged base below grade where it meets a fall of scree.
  function scarp(s, side, r, type, w, h, d, turn, fold, colors, tilt = -0.21, rise = 0.086) {
    const e = edge(road, s, side);
    const [x, , z] = e.at(r, 0);
    const yaw = Math.atan2(e.fz, e.fx) + (side > 0 ? Math.PI : 0) + turn;
    const grade = Math.atan(road.frame(s).dy) * -side;
    const y = terrain.at(x, z) + h * rise;
    const back = type < 2 ? 0.112 : 0;
    deposit(type, x, y - h * back * 0.43, z, w, h, d, yaw, grade + fold, tilt + back, colors, 0.91, 0.304);
  }
  function scree(a, b, side, colors, min = 1.51, max = 10, mean = 5.3) {
    for (let q = a + 2; q < b; q += R(0.55, 1.63) * mean) {
      const count = R(0, 6);
      const gap = R(min, max);
      const scale = Math.min(gap * 1.16, R(1.074, 4.36));
      const axis = R(-1, 1);
      for (let j = 0; j < count; j++) {
        const s = q + (j ? R(-1.41, 1.41) * scale : 0);
        const e = edge(road, s, side);
        const w = j ? R(0.091, 0.55) * scale : scale;
        const [x, , z] = e.at(Math.max(0.94 + w * 0.773, gap + (j ? R(-scale, scale) : 0)), 0);
        boulder(x, z, w, colors, Math.atan2(e.fz, e.fx) + axis + R(-0.77, 0.77), R(-0.097, 0.143));
      }
    }
  }
  function ledges(a, b, side, r, colors, lo, hi, yaw) {
    for (let s = a; s < b;) {
      const w = R(lo, hi),
        h = R(0.462, 0.91) * w;
      const type = pick([1, 1, 2, 0, 2, 2, 5]);
      scarp(
        s,
        side,
        Math.max(w * 0.63, r + R(-1.76, 1.76)),
        type,
        w,
        h,
        w * R(0.454, 0.746),
        R(-0.21, 0.21),
        yaw + R(-0.088, 0.088),
        colors,
        R(-0.32, 0.052),
        R(-0.107, 0.024),
      );
      s += w * R(0.46, 1.18);
    }
  }
  // Opening descent and the easy left onto the strait.
  ledges(389, 458, -1, 11, dry, 8, 17, -0.225);
  scree(379, 469, -1, talus, 1.77, 14);
  scree(496, 612, -1, mafic, 1.86, 10, 9.87);
  ledges(628, 689, -1, 10, mafic, 6, 15, -0.154);
  scree(628, 679, -1, mafic, 1.53, 9);
  scarp(1072, 1, 19.45, 3, 46, 22, 21, -0.244, -0.059, dry, -0.32, -0.047);
  scarp(1097, 1, 24.155, 0, 32, 36, 30, -0.316, 0.053, dry, -0.17, -0.109);
  scarp(1149, 1, 18.611, 3, 52, 18, 20, -0.208, -0.11, dry, -0.284, -0.163);
  ledges(1048, 1111, 1, 9.4, stratified, 6, 15, -0.158);
  ledges(1128, 1175, 1, 9.1, dry, 6, 15, 0.057);
  scree(1036, 1178, 1, talus);
  scree(1078, 1154, -1, salt, 2.13, 11, 7.73);

  // The road rises away from the old fort. A low median preserves
  // a clear view of traffic approaching the switchback.
  scree(1352, 1412, 1, talus, 4, 9, 9.41);
  scree(1498, 1543, 1, mafic, 3, 6, 6.33);
  scree(1510, 1672, -1, mafic, 2.4, 9);
  ledges(1681, 1725, 1, 12, mafic, 8, 17, -0.235);
  scree(1666, 1735, 1, mafic);
  scarp(1828, 1, 15.298, 3, 36.392, 16, 15, -0.269, 0.005, mafic, -0.257, -0.062);
  scarp(1857, 1, 29, 1, 33, 35, 32, -0.21, 0.217, stratified, -0.19, -0.055);
  scarp(1902, 1, 34.831, 3, 73.49, 46, 35, -0.255, -0.074, stratified, -0.23, -0.032);
  ledges(1814, 1862, 1, 9, mafic, 6, 12, -0.135);
  ledges(1879, 1947, 1, 12.4, mafic, 7, 20, 0.214);
  scree(1809, 1953, 1, talus, 1.88, 11);
  scree(1838, 1952, -1, mafic, 2.4, 7.1, 10.6);
  ledges(2386, 2419, 1, 9, talus, 7, 14, -0.175);
  scree(2381, 2418, 1, talus);

  // Ocean side of the tunnel and the long climb to the light.
  scarp(2641, -1, 17, 1, 24, 18, 19, 0.215, -0.231, mafic, -0.24, -0.074);
  scree(2626, 2667, -1, mafic);
  scarp(2649, 1, 17.41, 3, 62, 23, 23, -0.167, 0.083, mafic, -0.24, -0.047);
  ledges(2623, 2714, 1, 10, mafic, 6.2, 14.5, 0.145);
  scarp(2712, 1, 22.436, 0, 32, 31, 34, -0.274, 0.174, talus, -0.414, -0.102);
  scarp(2782, 1, 30.21, 3, 72, 37, 26.1, -0.201, -0.113, dry, -0.36, -0.114);
  ledges(2765, 2838, 1, 16, dry, 11, 24, -0.186);
  scarp(2848, 1, 31.317, 0, 42, 46, 41, -0.344, -0.132, stratified, -0.243, -0.036);
  scarp(2871, 1, 24.22, 1, 37, 44, 35, -0.319, 0.132, stratified, -0.241, -0.067);
  scarp(2898, 1, 24.791, 3, 42.147, 33, 26, -0.356, -0.074, dry, -0.21, -0.083);
  scarp(2933, 1, 18, 3, 41, 32, 24, -0.062, -0.075, stratified, -0.245, -0.047);
  scarp(2962, 1, 14, 1, 19, 21, 20, 0.132, -0.26, dry, -0.22, -0.045);
  ledges(2835, 2891, 1, 9.4, stratified, 7.3, 15, -0.195);
  ledges(2908, 2996, 1, 8.6, dry, 8.3, 14, 0.241);
  ledges(2971, 3028, 1, 20, dry, 13, 28, 0.14);
  scree(2624, 2717, 1, mafic);
  scree(2759, 3008, 1, talus, 1.41, 8, 4.97);
  scree(2738, 2772, -1, mafic);
  scree(2893, 2980, -1, mafic, 1.67, 11, 8.9);
  scree(3003, 3107, -1, mafic, 1.87, 9, 8.4);
  ledges(3169, 3213, -1, 15, mafic, 9, 17, 0.153);
  scree(3168, 3217, -1, mafic);

  // Cross-country return through the cut. The next ridge appears on
  // the left of the saddle. Low broken pieces here give lateral motion
  // cues where the asphalt and striped kerbs have ended.
  ledges(3201, 3239, 1, 11, talus, 6, 14, 0.131);
  scree(3203, 3288, 1, mafic, 1.47, 9, 4.23);
  scree(3260, 3356, -1, mafic, 1.65, 10, 6.7);
  scarp(3402, 1, 15.549, 0, 19, 16, 18, -0.152, 0.031, dry, -0.23, -0.032);
  ledges(3378, 3426, 1, 8, stratified, 6, 12, 0.073);
  scree(3340, 3449, 1, talus, 1.48, 9, 4.2);
  ledges(3443, 3476, -1, 12, mafic, 6, 16, -0.17);
  scree(3411, 3499, -1, mafic, 1.75, 13, 4.6);
  ledges(3507, 3546, 1, 11, mafic, 7, 13, -0.176);
  scree(3483, 3601, 1, mafic, 1.48, 10, 5.12);
  scree(3534, 3585, -1, talus, 1.62, 8);
  ledges(3652, 3677, -1, 10, mafic, 6, 15, 0.043);
  scarp(3708, -1, 17.769, 3, 44.573, 18, 16, 0.187, 0.047, mafic, -0.308, -0.071);
  scarp(3739, -1, 17, 1, 22, 24, 19, -0.023, -0.09, talus, -0.271, -0.08);
  ledges(3718, 3764, -1, 8.37, talus, 6, 13, -0.112);
  scree(3640, 3770, -1, talus, 1.86, 8.1, 5.2);
  scarp(3667, 1, 15.55, 1, 22, 23, 20, -0.334, 0.302, stratified, -0.238, -0.032);
  scarp(3693, 1, 20.21, 3, 39, 25, 21, -0.244, -0.084, stratified, -0.14, -0.032);
  scarp(3710, 1, 13.4, 0, 23, 23, 19, 0.173, 0.264, dry, -0.179, -0.057);
  scarp(3736, 1, 15.4, 3, 42, 28, 18, -0.158, 0.129, dry, -0.21, -0.096);
  scarp(3764, 1, 14, 0, 22, 17, 18, 0.047, -0.21, dry, -0.271, -0.069);
  ledges(3646, 3736, 1, 7.93, dry, 5.8, 12, 0.19);
  ledges(3743, 3803, 1, 8, stratified, 6, 14, -0.19);
  scree(3632, 3824, 1, talus, 1.71, 8, 3.68);
  scree(3799, 3862, -1, mafic, 2, 9, 6);
  scree(3833, 3925, 1, salt, 2, 12, 9);
  scarp(3979, -1, 19.52, 3, 46, 21, 22, 0.27, 0.035, mafic, -0.342, -0.1);
  ledges(3949, 4025, -1, 11, mafic, 7, 16, 0.173);
  ledges(3997, 4035, 1, 9.2, talus, 7, 12, -0.115);
  scree(3938, 4047, -1, mafic, 1.41, 12, 4.89);
  scree(3976, 4059, 1, talus, 1.56, 8.3, 5.1);

  // Shelves along the coast follow actual contours, including the
  // recessed shore at the fort and the inset channel at the wharf.
  function foot(s, target = 0) {
    const e = edge(road, s, -1);
    let lo = 5,
      hi = 146;
    for (let i = 0; i < 12; i++) {
      const d = (lo + hi) * 0.5;
      const [x, , z] = e.at(d, 0);
      if (terrain.at(x, z) > target) lo = d;
      else hi = d;
    }
    const [x, , z] = e.at(hi, 0);
    return { x, z, angle: Math.atan2(e.fz, e.fx) + Math.PI, y: terrain.at(x, z) };
  }
  function reef(a, b, lo, hi) {
    for (let s = a; s < b;) {
      const { x, z, angle, y } = foot(s, R(-1.4, 1.5));
      const w = R(lo, hi);
      if (Math.abs(y) < 4) {
        deposit(
          4,
          x,
          y,
          z,
          w,
          w * R(0.147, 0.249),
          w * R(0.4, 0.67),
          angle + R(-0.48, 0.48),
          R(-0.124, 0.15),
          R(-0.157, 0.215),
          salt,
          0.3,
          0.376,
        );
        if (rng() < 0.36) {
          boulder(x, z, w * 0.61, mafic, angle + R(-0.48, 0.48), 0.054, w * R(0.33, 0.793));
        }
      }
      s += w * R(0.56, 1.21);
    }
  }
  reef(477, 692, 20, 45);
  reef(996, 1244, 13, 36);
  reef(1244, 1396, 11, 23);
  reef(1410, 1614, 14, 27);
  reef(1620, 1988, 18, 39);
  reef(2387, 2598, 21, 39);
  reef(2621, 3144, 19, 48);
  reef(3211, 3948, 16, 49);

  // The top of a sea stack is a fractured mass with a shallower fan
  // at the waterline on its lee side. Leave a few clear boating lanes.
  function stack(x, z, w, h, d, yaw, tilt, colors = salt) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    deposit(2, x, -0.82, z, w, 2.11 * h + 2, d, yaw, tilt, 0.19, colors);
    for (let i = 0; i < 6; i++) {
      const u = R(-0.956, 0.917) * w,
        v = R(-0.512, 0.606) * d;
      const k = R(0.69, 1) * Math.exp(-0.691 * Math.abs(u / w) - Math.abs(v / d));
      deposit(
        pick([2, 5]),
        x + c * u - s * v,
        -0.49,
        z + s * u + c * v,
        w * k,
        2.06 * h * k,
        d * k,
        yaw + R(-0.42, 0.53),
        tilt + R(-0.26, 0.276),
        R(-0.251, 0.2),
        colors,
      );
    }
    deposit(
      4,
      x - w * c * 0.921,
      -0.64,
      z - w * s * 0.921,
      1.9 * w,
      0.31 * w,
      1.48 * d,
      yaw,
      0.006,
      -0.06,
      salt,
      0.36,
      0.06,
    );
  }
  for (const [s, g, w, h, d, yaw, tilt] of [
    [543, 25, 14, 11, 14, -0.33, -0.24],
    [565, 48, 23, 28, 17, -0.42, -0.38],
    [590, 19, 9, 6, 7, 0.13, -0.29],
    [1038, 36, 15, 6.2, 11, -0.44, -0.16],
    [1081, 68, 17, 8.6, 14, -0.34, 0.04],
    [1344, 64, 10, 6.3, 8, 0.36, -0.21],
    [1519, 51, 18, 15, 11, 0.16, -0.42],
    [1538, 43, 8, 5, 10, 0.08, -0.38],
    [1675, 28, 27, 24, 14, 0.35, 0.19],
    [1711, 45, 12, 9, 12, 0.24, 0.13],
    [1829, 49, 17, 9, 9, -0.4, -0.29],
    [2547, 17, 14, 13, 11, 0.32, -0.41],
    [2627, 56, 27, 20, 17, 0.26, -0.35],
    [2688, 36, 9, 6, 12, 0.23, -0.29],
    [2809, 25, 18, 16, 12, -0.45, 0.31],
    [2839, 48, 22, 28, 14, -0.62, 0.29],
    [2847, 63, 12, 17, 9, -0.54, 0.17],
    [2938, 23, 29, 24, 21, 0.22, -0.3],
    [2965, 97, 16, 9, 19, 0.31, -0.27],
    [3126, 34, 28, 32, 14, 0.24, -0.41],
    [3134, 48, 16, 22, 15, 0.25, -0.23],
    [3150, 31, 14, 12, 13, 0.34, -0.37],
    [3325, 38, 23, 27, 18, -0.17, 0.19],
    [3352, 47, 14, 12, 12, 0.02, 0.28],
    [3488, 68, 47, 34, 26, 0.43, -0.36],
    [3508, 42, 21, 15, 18, 0.31, -0.35],
    [3552, 44, 12, 17, 14, 0.41, -0.27],
    [3775, 61, 41, 38, 27, -0.17, -0.26],
    [3694, 23, 22, 16, 21, 0.27, -0.35],
    [3583, 51, 10, 17, 12, 0.33, -0.39],
    [3624, 42, 22, 25, 16, 0.34, -0.26],
  ]) {
    const { x, z, angle } = foot(s);
    stack(x - g * Math.sin(angle), z + g * Math.cos(angle), w, h, d, angle + yaw, tilt);
  }
  // Folded Franciscan rock rises just short of the parapet. Ribbing
  // cuts obliquely across the dark bulb of the point at the water.
  for (const s of [-1, 1]) {
    for (let u = 45; u < 91; u += R(6.8, 10.1)) {
      const v = R(10.883, 14.088) * s;
      const [x, z] = pointXZ(u, v);
      const y = R(17.2, 23.441),
        h = Math.min((50 - y) * 1.923, R(45, 64));
      deposit(
        pick([2, 2, 5]),
        x,
        y,
        z,
        R(16, 26),
        h * 0.878,
        R(13, 19),
        HEADLAND.bearing + R(-0.121, 0.183) + (s > 0 ? 0 : Math.PI),
        R(0.041, 0.23),
        -0.202,
        mafic,
        0.89,
        0.46,
      );
    }
  }
  for (const [u, v, w, h] of [
    [41, -2, 17, 24],
    [36, -6, 10, 16],
    [95, 5, 21, 34],
    [85, -16, 17, 22],
    [52, -17, 15, 19],
  ]) {
    const [x, z] = pointXZ(u, v);
    deposit(2, x, 0.21, z, w, 2.075 * h, 0.746 * w, HEADLAND.bearing - 0.312, 0.215, 0.189, salt);
  }
  for (const [u, v, y, type, w, h, d, turn, tilt, lean] of [
    [43.45, -3.69, 34.65, 2, 23, 35, 15, -0.152, -0.204, 0.217],
    [54.17, -11.87, 38.48, 2, 22, 34.6, 16, 0.452, 0.203, -0.331],
    [63.06, -11.19, 39.68, 2, 24, 29.81, 14, -0.143, 0.173, -0.313],
    [71.3, -11.43, 37.73, 2, 18, 30, 12, 0.557, 0.451, 0.021],
    [80.71, -10.446, 36.33, 2, 18.3, 32.1, 16, -0.346, -0.27, -0.267],
    [36.11, -3.14, 22.13, 2, 21.23, 32.41, 14.17, 0.672, 0.284, -0.191],
    [30.91, -8.31, 20.91, 5, 19.23, 23.63, 15.57, 0.762, -0.25, -0.26],
    [8.33, -5.23, 38.472, 1, 13.998, 31.487, 12.43, -1.54, 0.346, -0.158],
    [13.664, -12.834, 41.883, 3, 17.554, 25.649, 13.114, -0.651, 0.331, -0.441],
  ]) {
    const [x, z] = pointXZ(u, v);
    deposit(type, x, y, z, w, h, d, HEADLAND.bearing + Math.PI + turn, tilt, lean, mafic, 1.041, 0.71);
  }
  for (let u = 47; u < 84; u += R(2.6, 5.1)) {
    const [x, z] = pointXZ(u, R(-11.1, -9));
    const size = R(7.1, 14.8),
      h = R(8, 15.2);
    const y = Math.min(terrain.at(x, z) + R(-1.87, 1.42), (u < 66 ? 56.7 : 53.3) - h * 0.53);
    deposit(
      pick([5, 2, 2]),
      x,
      y,
      z,
      size,
      h,
      size * 0.794,
      HEADLAND.bearing + R(-0.91, 0.13),
      R(-0.28, 0.38),
      R(-0.17, 0.123),
      mafic,
      0.86,
      0.792,
    );
  }
  // Broken blocks at the end of each formation turn the bedding
  // back into the hillside when the driver looks over a shoulder.
  const ribs = [
    // station, side, offset from the wall, diameter, relief, turn
    [1092.82, 1, 11.26, 14.353, 7.971, -0.37, dry, -0.007],
    [1097.4, 1, 18.83, 19.46, 9.3, 0.337, dry],
    [1107.3, 1, 24.86, 19.46, 14.476, -0.427, dry],
    [1174.2, 1, 8.53, 11.97, 5.92, -0.131, dry],
    [1176.7, 1, 17.74, 19.2, 8.184, 0.383, dry],
    [1809.2, 1, 8.85, 10.17, 5.437, -0.227, mafic],
    [1849.3, 1, 11.71, 14.8, 6.38, 0.337, mafic],
    [1940.247, 1, 8.276, 12.15, 8.225, 0.38, stratified],
    [1948.2, 1, 18.19, 21.28, 12.37, -0.487, stratified],
    [1951.73, 1, 31.04, 30.26, 16.44, 0.731, stratified],
    [2651.41, -1, 16.71, 17.78, 7.91, 0.212, mafic],
    [2677.63, 1, 19.67, 17.13, 7.27, -0.533, mafic],
    [2725.1, 1, 23.99, 18.31, 8.78, 0.41, mafic],
    [2815.8, 1, 14.72, 19.27, 9.3, -0.813, dry, -0.13],
    [2817.7, 1, 27.92, 23.66, 14.46, 0.517, stratified],
    [2823.1, 1, 39.16, 31.67, 11.62, -0.14, dry],
    [2861.71, 1, 29.86, 33.87, 21.8, 0.537, stratified],
    [2915.89, 1, 7.14, 10.84, 7.77, -0.282, dry],
    [2921.15, 1, 17.423, 18.71, 12.11, 0.415, dry],
    [2924.91, 1, 26.21, 24.4, 14.218, -0.231, dry],
    [2955.25, 1, 8.526, 10.08, 6.09, -0.528, dry],
    [3014.3, 1, 18.789, 15.13, 7.23, 0.62, dry],
    [3204.1, 1, 10.312, 8.876, 4.117, -0.633, talus],
    [3395.2, 1, 16.16, 13.48, 7.232, -0.456, dry],
    [3665.46, -1, 10.2, 11.6, 6.238, 0.62, mafic],
    [3710.93, 1, 8.438, 10.77, 6.73, -0.304, dry],
    [3713.77, 1, 16.25, 17.539, 11.168, 0.375, dry],
    [3715.22, 1, 27.84, 26.256, 13.691, 0.372, stratified],
    [3734.21, -1, 7.998, 12.19, 10.52, -0.313, mafic],
    [3738.51, -1, 13.12, 14.16, 8.627, 0.277, mafic],
    [3751.72, -1, 21.53, 16.16, 12.516, -0.712, mafic],
    [3756.51, 1, 17.02, 18.821, 9.771, 0.231, dry],
    [3999.44, -1, 11.6, 13.412, 9.567, 0.328, mafic],
    [4002.19, -1, 18.06, 21.18, 11.21, -0.14, mafic],
    [3730.22, -1, 9.666, 11.08, 8.431, -0.357, mafic],
    [3735.51, -1, 4.578, 5.25, 4.321, 0.568, mafic],
    [3678.918, -1, 16.24, 19.025, 9.724, -0.527, mafic],
    [2912.97, 1, 5.214, 6.736, 4.11, 0.758, dry],
    [1935.847, 1, 6.732, 9.358, 5.277, -0.22, dry],
    [1845.861, 1, 7.335, 7.241, 3.476, 0.776, talus],
    [451.958, -1, 13.163, 14.191, 6.944, 0.38, dry],
    [3709.191, 1, 4.982, 6.24, 3.414, -0.224, dry],
    [1089.3, 1, 7.24, 10.243, 4.772, 0.232, dry],
    [1172.5, 1, 5.67, 7.493, 4.227, 0.838, talus],
    [2820.48, 1, 26.871, 17.32, 9.517, -0.123, stratified],
  ];
  for (const [s, side, r, w, h, a, palette, depth = 0.13] of ribs) {
    const e = edge(road, s, side);
    const yaw = Math.atan2(e.fz, e.fx) + a + (rng() < 0.5 ? Math.PI : 0);
    const [x, , z] = e.at(r, 0);
    deposit(
      pick([2, 2, 5]),
      x,
      terrain.at(x, z) + h * depth,
      z,
      w,
      1.617 * h,
      w * 0.8,
      yaw,
      R(-0.33, 0.29),
      R(-0.32, 0.152),
      palette,
      1,
      0.44,
    );
  }
  // Smaller pieces of the same formation accumulate at the toe.
  for (const [a, b, side, colors] of [
    [1080, 1110, 1, talus],
    [1128, 1179, 1, dry],
    [1926, 1951, 1, stratified],
    [2771, 2822, 1, dry],
    [2845, 2866, 1, talus],
    [2907, 2949, 1, stratified],
    [3662, 3705, 1, stratified],
    [3733, 3748, -1, mafic],
    [3980, 4009, -1, mafic],
  ]) {
    for (let q = a + R(0, 3.4); q < b; q += R(3.2, 8.91)) {
      const w = R(3.74, 8.72),
        r = R(0.594, 0.959) * w + 1.393;
      const e = edge(road, q, side);
      const [x, , z] = e.at(r, 0);
      const yaw = Math.atan2(e.fz, e.fx) + R(-0.648, 0.653);
      boulder(x, z, w, colors, yaw, R(-0.04, 0.175), w * R(0.345, 0.571), w * R(0.488, 0.713));
    }
    scree(a, b, side, colors, 1.43, 5.71, 2.926);
  }
  scarp(2821.4, 1, 7.539, 2, 10.241, 6.12, 6.59, 0.244, 0.027, dry, -0.19, 0.119);
  scarp(2825.1, 1, 10.988, 5, 8.28, 5.78, 7.81, -0.369, 0.172, mafic, -0.34, 0.025);
  scarp(2810.9, 1, 9.308, 2, 12.631, 6.338, 9.24, -0.17, 0.23, stratified, -0.21, 0.053);
  scarp(1097.67, 1, 9.75, 2, 11.163, 8.674, 8.88, 0.31, 0.173, dry, -0.19, 0.047);
  // The western bluff rises above the bend where gravel gives way to
  // the houses. Two dark ribs break the grass around the lupines.
  const jade = [green, schist, green, slate, green];
  scarp(4150.3, -1, 13.6, 5, 6.73, 4.29, 4.6, -0.39, 0.173, mafic, -0.285, -0.04);
  scarp(4197.3, -1, 17.1, 4, 23.7, 12.8, 9.41, 0.13, -0.21, jade, -0.262, -0.126);
  scarp(4198.8, -1, 12.26, 1, 13.3, 5.77, 4.92, 0.11, -0.284, jade, -0.27, -0.024);
  scarp(4202.8, -1, 15.7, 0, 8.44, 6.07, 4.83, -0.03, -0.283, jade, -0.22, -0.017);
  scarp(4214.7, -1, 9.8, 2, 4.74, 3.365, 3.6, -0.372, 0.122, jade, -0.242, 0.04);
  scarp(4225, -1, 16.7, 0, 10.79, 5.839, 7.25, 0.07, 0.196, jade, -0.229, -0.068);
  scarp(4247.9, -1, 13.78, 4, 14.28, 7.96, 7.625, -0.137, 0.29, mafic, -0.262, -0.093);
  scarp(4250.4, -1, 8.742, 5, 6.369, 4.52, 3.912, -0.316, 0.375, mafic, -0.246, 0.051);
  scree(4146, 4159, -1, mafic, 4.4, 13, 4.31);
  scree(4181, 4208, -1, jade, 3.23, 13, 2.84);
  scree(4211, 4228, -1, mafic, 4.19, 10.8, 3.12);
  scree(4242, 4256, -1, jade, 3.88, 10, 3.04);
  return stones.filter((p) => p.y < 45 || !keeperPath(p.x, p.z, p.radius * 0.919));
}

// Project each intertidal boulder onto the horizontal wave field.
// Evaluate a raft of ellipsoids in specimen coordinates at sea level.
// Do not change the land mesh or the heights used for roots and tyres.
export function tideline(terrain, rocks) {
  const y = terrain.y.slice();
  for (const p of rocks) {
    if (Math.abs(p.y) > p.radius || p.radius < 1.2) continue;
    const cols = p.type === 4 ? 4 : 1;
    const u0 = Math.max(0, Math.ceil((p.x - p.radius - WEST) / STEP));
    const u1 = Math.min(COLS - 1, Math.floor((p.x + p.radius - WEST) / STEP));
    const v0 = Math.max(0, Math.ceil((p.z - p.radius - NORTH) / STEP));
    const v1 = Math.min(ROWS - 1, Math.floor((p.z + p.radius - NORTH) / STEP));
    const { X, Y, Z } = p;
    const a = 1 / (p.w * p.w),
      b = 1 / (p.h * p.h),
      c = 1 / (p.d * p.d);
    for (let v = v0; v <= v1; v++)
      for (let u = u0; u <= u1; u++) {
        const k = u + v * COLS;
        if (y[k] > 0) continue;
        const dx = WEST + u * STEP - p.x,
          dz = NORTH + v * STEP - p.z;
        const dot = (q) => dx * q[0] - p.y * q[1] + dz * q[2];
        const wx = dot(X) * a,
          wz = dot(Z) * c,
          wy = dot(Y) * b;
        const x = wx * cols;
        const xt =
          x - clamp(Math.round(x - 0.5 * (cols - 1)) + 0.5 * (cols - 1), 0.5 * (1 - cols), 0.5 * (cols - 1));
        const q = xt * xt + wz * wz + wy * wy;
        const h = (0.442 - Math.sqrt(q)) * Math.min(p.d, p.h);
        if (h > y[k]) y[k] = h;
      }
  }
  return { y };
}
