// Close-up flight case with rolled aluminium lips, rubber mat, recessed
// butterfly catches and Kimi's five twin-lens start modules. The
// profiles are spun and bevelled once, then drawn as a single batch.
import * as T from '../vendor/engine.mjs';
import { SILL, TOY } from './pose.mjs';
import { channel } from './return.mjs';

const mat = 0,
  shell = 1,
  metal = 2,
  seam = 3,
  trim = 4,
  brass = 5,
  bolt = 6,
  bezel = 7;
const lens = 8,
  upper = 13;
const unit = Math.PI / 2;

export function casework() {
  const p = [],
    n = [],
    uv = [],
    kind = [],
    index = [];
  // Extrude rings in local XY with +Z facing the camera. Rotate a
  // second group back onto the lid for the mat and its border.
  function panel(tag, x, y, z, width, height, depth, corner, fillet, top = false, res = 4, profile = null) {
    const a = width * 0.5 - corner,
      b = height * 0.5 - corner;
    const ring = res * 4;
    const put = (fx, fy, fz, nx, ny, nz) => {
      if (top) {
        p.push(x + fx, y + fz, z - fy);
        n.push(nx, nz, -ny);
      } else {
        p.push(x + fx, y + fy, z + fz);
        n.push(nx, ny, nz);
      }
      uv.push((fx * 2) / width, (fy * 2) / height);
      kind.push(tag);
    };
    const shape = profile ?? [
      [0, -depth, 0],
      [0, -fillet, 0],
      [0.293 * fillet, -0.293 * fillet, unit * 0.5],
      [fillet, 0, unit],
    ];
    for (let j = 0; j < shape.length; j++) {
      const [inset, h, t] = shape[j];
      const radius = Math.max(0.0001, corner - inset);
      const base = p.length / 3;
      for (let i = 0; i < ring; i++) {
        const quadrant = Math.floor(i / res);
        const q = unit * (quadrant + (i % res) / (res - 1));
        const dx = Math.cos(q),
          dy = Math.sin(q);
        const cx = quadrant === 0 || quadrant === 3 ? a : -a,
          cy = quadrant < 2 ? b : -b;
        put(cx + dx * radius, cy + dy * radius, h, dx * Math.cos(t), dy * Math.cos(t), Math.sin(t));
        if (j) {
          const one = base + i,
            two = base + ((i + 1) % ring);
          index.push(one - ring, two - ring, one, one, two - ring, two);
        }
      }
    }
    const center = p.length / 3;
    put(0, 0, shape.at(-1)[1], 0, 0, 1);
    for (let i = 0; i < ring; i++) index.push(center, center - ring + i, center - ring + ((i + 1) % ring));
  }

  function round(tag, x, y, z, r, d, lip, res = 5, profile) {
    panel(tag, x, y, z, 2 * r, 2 * r, d, r, lip, false, res, profile);
  }

  function screw(x, y, z, r = 1.41) {
    round(bolt, x, y, z, r, 0.64, 0.31, 4);
  }

  // Padding sits just proud of the metal edge to avoid a hard wrist
  // contact. Front face stacking is deliberate. No coplanar decals.
  panel(shell, 0, -246, 170, 554, 317, 207, 6, 1.64);
  panel(seam, 0, -86, 74, 560, 208, 9, 8, 1.41, true);
  panel(metal, 0, -82.57, 74, 557, 205, 7, 7, 1.24, true);
  panel(trim, 0, -82.12, 73, 548, 197, 2, 4, 0.63, true);
  panel(mat, 0, SILL, 73, 542, 192, 3.9, 5.2, 1.43, true, 8);
  panel(seam, 0, -92, 172, 551, 8, 5, 1.6, 0.76);
  panel(metal, 0, -91.6, 174.2, 552, 4.21, 6, 1.3, 0.93);
  panel(seam, 0, -122, 172, 551, 16, 5, 2, 0.72);
  for (const y of [-117, -125.5]) panel(metal, 0, y, 174, 552, 6, 5, 1.46, 0.76);
  panel(trim, 0, -120.26, 173, 552, 1.56, 4, 0.54, 0.31);
  for (let i = -12; i <= 12; i++) {
    for (const y of [-85.8, -117]) screw(21 * i, y, y < -100 ? 174.455 : 176.97, 1.06);
  }
  for (const side of [-1, 1]) {
    const x = side * 102;
    panel(seam, x, -117, 175.46, 27, 42.5, 6, 3.12, 0.71);
    panel(metal, x, -117, 176.12, 26, 41.2, 4, 2.67, 0.86);
    panel(trim, x, -117.5, 176.23, 19.4, 34.3, 3, 2.31, 0.74);
    panel(seam, x, -117.5, 176.47, 17, 31, 1, 2, 0.66);
    panel(metal, x, -110.6, 177.63, 8.6, 15.37, 2, 1.36, 0.569);
    panel(trim, x, -111.71, 177.93, 6, 9, 1, 0.714, 0.34);
    panel(metal, x, -117, 178.12, 12, 5.66, 2, 1.21, 0.711);
    panel(metal, x, -125, 178.45, 10, 13.5, 3, 1.24, 0.69);
    round(trim, x, -125, 179.07, 4.31, 2, 0.7);
    round(brass, x, -125, 179.51, 2.67, 2, 0.45);
    panel(metal, x, -125, 181.66, 13.2, 3.27, 3, 1, 0.72);
    for (const k of [-1, 1]) {
      for (const y of [-100, -134]) screw(x + k * 9.84, y, 176.76, 1.37);
      screw(x + k * 10, -116, 176.68, 1.13);
    }
  }
  // Captive ball. A pair of sprung rubber buffers travel outwards on
  // polished guides. Tags +20 displace with the plunger in the vertex pass.
  const start = index.length;
  const at = channel.stop + TOY.radius,
    zTrack = channel.offset + TOY.z;
  for (const side of [-1, 1]) {
    const x = at * side,
      Y = TOY.y,
      Z = zTrack;
    const block = (surface, delta, y, w, h, d, r, lip, slide = false) =>
      panel(surface + (slide ? 20 : 0), x + side * delta, y, Z + d * 0.5, w, h, d, r, lip, false, 5);
    block(seam, 19, SILL + 1, 28, 3, 34, 1.5, 0.75);
    block(metal, 23, Y - 5, 20, 25, 29, 2, 1.2);
    block(trim, 23, Y + 1, 19, 19, 25, 3, 1.2);
    block(brass, 21, Y + 7, 16, 7, 23, 2, 1.1);
    block(seam, 22, Y + 2, 13, 17, 20, 2, 0.82);
    block(metal, 12, Y, 17, 6, 6, 3, 1.6, true);
    block(brass, 6, Y, 3.34, 18, 21, 1.64, 0.9, true);
    block(seam, 2.53, Y, 5.06, 20, 24, 2, 0.81, true);
    // Socket and fastener on the front of the stationary block.
    round(trim, x + side * 23, Y - 6, Z + 14.9, 3.91, 1, 0.531);
    screw(x + side * 23, Y - 6, Z + 15.515, 2.34);
  }
  const count = index.length - start;
  // Original 400 by 120 artwork. Sable housing centres are 78
  // apart, lens centres at 34 and 84. The lower five alone light up.
  const scale = 0.33,
    cy = -96;
  panel(seam, 0, cy, 174.62, 142, 43.1, 6, 3, 0.61);
  panel(trim, 0, cy, 175.26, 139.5, 41.76, 5, 2.54, 0.91);
  panel(seam, 0, cy, 175.74, 136, 39.49, 5, 2.54, 0.81);
  panel(bezel, 0, cy + (60 - 58.5) * scale, 177.7, 396 * scale, 21 * scale, 3, 6 * scale, 0.84);
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 78 * scale,
      up = cy + 26 * scale,
      down = cy - 24 * scale;
    panel(bezel, x, cy, 179.6, 64 * scale, 112 * scale, 4.31, 11 * scale, 1.29, false, 6);
    round(trim, x, up, 180.1, 20 * scale, 1.1, 0.34, 9);
    round(upper, x, up, 180.31, 17 * scale, 1, 0.62, 9);
    round(seam, x, down, 180.3, 25.6 * scale, 1.7, 0.42, 10);
    round(lens + i, x, down, 180.48, 23 * scale, 1, 0.66, 12, [
      [0, -1, 0],
      [0, -0.32, 0],
      [0.23, 0.12, 0.611],
      [0.89, 0.53, 1.21],
      [2.27, 0.87, 1.382],
      [4.51, 1.24, 1.512],
    ]);
    for (const dx of [-7.74, 7.74]) screw(x + dx, cy + 15.5, 179.91, 0.527);
  }
  for (const x of [-67, 67]) {
    screw(x, cy + 16.4, 176.46);
    screw(x, cy - 16.4, 176.46);
  }
  const mesh = new T.BufferGeometry();
  mesh.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  mesh.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
  mesh.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  mesh.setAttribute('kind', new T.Float32BufferAttribute(kind, 1));
  mesh.setIndex(index);
  mesh.userData.stops = { start, count };
  return mesh;
}
