import { onshore } from './aero.mjs';
import { sin } from './scalar.mjs';
import { Route } from './route.mjs';
import { TAU, band, smooth } from './math.mjs';

const { abs, sqrt } = Math;

// Inside and exit kerbs, in station order. The paint runs all the way to the
// profile edge. The fade is over metres along the road, never over time.
export const KERBS = [
  [1, 20, 91],
  [-1, 232, 321],
  [1, 588, 674],
  [-1, 701, 794],
  [1, 795, 835],
  [-1, 1032, 1156],
  [1, 1182, 1250],
  [-1, 1330, 1404],
  [1, 1408, 1482],
  [-1, 1497, 1554],
  [-1, 1590, 1670],
  [1, 1764, 1830],
  [1, 1916, 2007],
  [-1, 2016, 2076],
  [1, 2250, 2355],
  [-1, 2518, 2668],
  [1, 2700, 2792],
  [1, 2960, 3045],
  [1, 3070, 3166],
];

export class Circuit extends Route {
  constructor() {
    super();
    this.wind = onshore;
    this.before = {};
    this.after = {};
    this.kerbIndex = Array.from({ length: Math.ceil(this.length / 32) }, (_, i) =>
      KERBS.filter(([, a, b]) => a < (i + 1) * 32 && b >= i * 32),
    );
  }

  kerbScale(s, sign) {
    const runs = this.kerbIndex[Math.floor(s / 32)];
    for (let i = 0; i < runs.length; i++) {
      const [side, a, b] = runs[i];
      if (side === sign && s > a && s < b) return band(s, a, a + 5, b - 5, b);
    }
    return 0;
  }

  // A ragged seam crosses the width of the track. Mesh vertices and all four
  // contact patches use this exact same mask, including at station zero.
  loose(s, d) {
    const join = s > this.gravel - 15;
    const station = join ? s - this.gravel : s;
    if (s > this.length - 15) s -= this.length;
    else if (station > 14) return join ? 1 : 0;
    const edge =
      join && s > 0 ? station + 0.225 * d + 0.36 * sin(d * 2.4) : -s - 0.175 * d + 0.3 * sin(d * 3.67);
    return smooth(-3.4, 4.5, edge);
  }

  // Continuous height field in road coordinates. Small features are band
  // limited as the footprint has finite size. The fragment shader handles
  // flakes of aggregate too small for a tire to feel individually.
  surface(f, d, material) {
    const s = f.s,
      side = d < 0 ? -1 : 1,
      a = abs(d),
      edge = a - f.half;
    const dirt = this.loose(s, d),
      w = (TAU * s) / this.length;
    const kerb =
      edge > 0 && edge < 1.14
        ? this.kerbScale(s, side) * smooth(0, 0.46, edge) * smooth(1.14, 0.85, edge)
        : 0;
    const apron =
      band(s, 735, 805, 964, 1034) * (side > 0 ? 2.4 : 0.6) +
      band(s, 1296, 1352, 1458, 1506) * (side < 0 ? 2.7 : 0);
    let shoulder = smooth(0.43 + apron, 1.21 + apron, edge + 0.09 * sin(w * 277)) * (1 - 0.96 * kerb);
    // Material swept outward by local maintenance builds two shallow
    // windrows. Their position is fixed to the road, including across the
    // lap seam. Keep the barrier sill and mapped hard-pack unchanged.
    let mound = 0;
    if (dirt > 0 && edge > -1.71 && edge < 2.81) {
      const wander =
        0.279 * sin(w * 73 + side * 3.83) +
        0.167 * sin(w * 169 + d * 0.58) +
        0.087 * sin(w * 319 + side * 2.38);
      const border = edge - wander;
      const fill = dirt * band(edge, -1.71, -1.09, 2.09, 2.81);
      const approach = smooth(-1.27, 0.582, border);
      shoulder += fill * (1 - shoulder) * approach;
      const ridge = band(border, -0.88, 0.245, 0.294, 1.223);
      const height = 0.057 + 0.013 * sin(w * 103 + side) + 0.008 * sin(w * 212 + side * 7.81);
      const corrugation = 0.011 * sin(w * 1287 + d * 5.3) + 0.007 * sin(w * 641 + d * 4.636);
      mound = fill * (ridge * height + approach * corrugation);
    }
    // Convex drainage crown. Hump and crossfall carry through each shoulder.
    const crown = -0.0105 * (sqrt(d * d + 1.69) - 1.3);
    let r = 0.0018 * sin(w * 407 + d * 0.85) + 0.0014 * sin(w * 217 - d * 1.87);
    if (kerb > 0) r += kerb * (0.052 + 0.005 * sin((s * TAU) / 0.87));
    if (shoulder > 0)
      r += shoulder * (-0.026 + 0.007 * sin(w * 1261 + d * 3.2) + 0.006 * sin(w * 642 - d * 1.8));
    let rut = 0;
    if (dirt > 0) {
      // Broad channels and shallow transverse ripples in the packed section.
      const tread = abs(d - 0.63 * sin(w * 31) - 0.35 * sin(w * 13)) - 1.05;
      rut = 1 - smooth(0.13, 0.65, abs(tread));
      r +=
        dirt *
        (-0.011 * rut +
          0.0138 * sin(w * 221 + d * 1.23) +
          0.0052 * sin(w * 411 - d * 0.84) +
          0.0019 * sin(w * 859 - d * 1.71) +
          0.00105 * sin(w * 1511 + 0.55 * d) +
          0.00062 * sin(w * 2027 + 1.91 * d));
    }
    r += mound;
    if (material) {
      material.gravel = dirt;
      material.shoulder = shoulder;
      material.kerb = kerb;
      material.rut = rut;
      material.roughness = r;
      material.windrow = mound;
    }
    return f.y + f.bank * d + crown + r;
  }

  at(s, d = 0, o = {}) {
    this.frame(s, o);
    o.d = d;
    o.px = o.x - o.fz * d;
    o.pz = o.z + o.fx * d;
    o.h = this.surface(o, d, o);
    return o;
  }

  // Normal of the actual offset surface. On an inside line a metre of
  // centreline covers less than a metre under the wheel (the 1-k*d factor).
  // Use a symmetric footprint and differentiate across joins, ruts and paint.
  normal(o) {
    const s = o.s,
      d = o.d;
    const metric = Math.max(0.26, 1 - o.k * d);
    const ds = 0.115 / metric;
    const ahead = this.frame(s + ds, this.after),
      behind = this.frame(s - ds, this.before);
    const slope = (this.surface(ahead, d) - this.surface(behind, d)) / 0.23;
    const cross = (this.surface(o, d + 0.1) - this.surface(o, d - 0.1)) / 0.2;
    const norm = 1 / sqrt(1 + slope * slope + cross * cross);
    o.grade = slope;
    o.cross = cross;
    o.nx = (-slope * o.fx + cross * o.fz) * norm;
    o.nz = (-slope * o.fz - cross * o.fx) * norm;
    o.ny = norm;
    return o;
  }

  contact(x, z, hint, o = {}) {
    this.project(x, z, hint, o);
    o.px = x;
    o.pz = z;
    o.h = this.surface(o, o.d, o);
    return this.normal(o);
  }
}
