import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Vector3 } from 'three';
import { smooth, sat, clamp, TAU, mix } from '../../../coast/core/math.mjs';
import { pack } from '../scene/pack.mjs';
import { size, media, output, ff, preview, mosaic } from './ink.mjs';
import { trees } from './grove.mjs';
const len = 8,
  res = 176;
const masks = execFileSync(
  ff,
  [
    '-loglevel',
    'error',
    '-i',
    fileURLToPath(new URL('leaves.webp', media)),
    '-frames:v',
    '1',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgb24',
    'pipe:1',
  ],
  { maxBuffer: 3 * 4 * 4 * size * size },
);
const sheet = size * 4;
const byte = (x) => Math.round(255 * sat(x));
const now = () => Math.round(performance.now()) / 1e3;
const art = !!process.env.ART;

function measure(m) {
  let x0 = 1e6,
    y0 = 1e6,
    z0 = 1e6,
    x1 = -1e6,
    y1 = -1e6,
    z1 = -1e6;
  const p = m.p;
  for (let i = 0; i < p.length; i += 3) {
    x0 = Math.min(x0, p[i]);
    x1 = Math.max(x1, p[i]);
    z0 = Math.min(z0, p[i + 2]);
    z1 = Math.max(z1, p[i + 2]);
    y0 = Math.min(y0, p[i + 1]);
    y1 = Math.max(y1, p[i + 1]);
  }
  const x = (x0 + x1) * 0.5,
    z = (z0 + z1) * 0.5;
  let w = 0;
  for (let i = 0; i < p.length; i += 3) w = Math.max(w, Math.hypot(p[i] - x, p[i + 2] - z));
  return [x, (y0 + y1) * 0.5, z, w * 2.022, (y1 - y0) * 1.022];
}

function view(mesh, frame, angle, elevation, pixels) {
  const [cx, cy, cz, w, h] = frame;
  const peak = Math.sin(elevation);
  const sin = Math.sin(angle),
    cos = Math.cos(angle),
    level = Math.cos(elevation);
  const front = new Vector3(cos * level, peak, sin * level),
    right = new Vector3(sin, 0, -cos),
    rise = new Vector3().crossVectors(front, right);
  const { p } = mesh,
    proj = new Float32Array(p.length);
  function project(p, proj) {
    for (let k = 0; k < p.length; k += 3) {
      const x = p[k] - cx,
        y = p[k + 1] - cy,
        z = p[k + 2] - cz;
      proj[k] = pixels * (0.5 + (x * right.x + z * right.z) / w);
      proj[k + 1] = pixels * (0.5 - (x * rise.x + y * rise.y + z * rise.z) / h);
      proj[k + 2] = x * front.x + y * front.y + z * front.z;
    }
  }
  project(p, proj);
  return { proj, front, right, rise, pixels, project };
}
// Orthographic cutout rasterization. Both sides of a frond count, empty
// space between its individual leaves remains open to sky rays.
function raster(mesh, eye, color) {
  const { proj, pixels: n } = eye;
  const depth = new Float32Array(n * n).fill(-1e4),
    { indices: ix, uv, ink } = mesh;
  for (let j = 0; j < ix.length; j += 3) {
    const ia = ix[j],
      ib = ix[j + 1],
      ic = ix[j + 2];
    const a = 3 * ia,
      b = 3 * ib,
      c = 3 * ic;
    const x = proj[a],
      y = proj[a + 1],
      z = proj[a + 2];
    const x1 = proj[b],
      x2 = proj[c],
      y1 = proj[b + 1],
      y2 = proj[c + 1];
    const left = Math.max(0, Math.ceil(Math.min(x, x1, x2) - 0.5)),
      right = Math.min(n - 1, Math.floor(Math.max(x, x1, x2) - 0.5));
    const top = Math.max(0, Math.ceil(Math.min(y, y1, y2) - 0.5)),
      bottom = Math.min(n - 1, Math.floor(Math.max(y, y1, y2) - 0.5));
    if (top > bottom || left > right) continue;
    const u = x1 - x,
      v = y1 - y,
      r = x2 - x,
      s = y2 - y,
      k = u * s - v * r;
    if (Math.abs(k) < 1e-6) continue;
    const inv = 1 / k;
    const dz1 = proj[b + 2] - z,
      dz2 = proj[c + 2] - z;
    const f = ink[ia * 9 + 3] - 4;
    const ua = uv[ia * 2],
      ub = uv[ib * 2] - ua,
      uc = uv[ic * 2] - ua;
    const va = uv[ia * 2 + 1],
      vb = uv[ib * 2 + 1] - va,
      vc = uv[ic * 2 + 1] - va;
    for (let l = top; l <= bottom; l++) {
      const py = l + 0.5 - y;
      for (let i = left; i <= right; i++) {
        const px = i + 0.5 - x;
        const b0 = inv * (s * px - r * py),
          b1 = inv * (u * py - v * px);
        if (b0 < 0 || b1 < 0 || b1 + b0 > 1) continue;
        const d = z + dz1 * b0 + dz2 * b1,
          off = i + n * l;
        if (depth[off] >= d) continue;
        let sample = -1;
        if (f >= 0) {
          const tx = clamp(Math.floor((ua + ub * b0 + uc * b1) * size), 0, size - 1) + (f % 4) * size;
          const ty = clamp(Math.floor((1 - va - vb * b0 - vc * b1) * size), 0, size - 1) + (f >> 2) * size;
          sample = 3 * (tx + sheet * ty);
          if (masks[sample + 1] < 110) continue;
        }
        depth[off] = d;
        if (color) color(off, ia, ib, ic, b0, b1, sample);
      }
    }
  }
  return depth;
}

function bake(specimens, frame) {
  const count = Number(process.env.RAYS ?? 64);
  if (!count) return;
  const extent = Math.hypot(frame[3], frame[4]);
  const survey = frame.slice();
  survey[3] = survey[4] = extent;
  const n = 172;
  const sums = specimens.map((m) => ({
    total: new Float64Array(m.p.length / 3),
    clear: new Float64Array(m.p.length / 3),
  }));
  for (let i = 0; i < count; i++) {
    const azimuth = i * 2.3999632297,
      elevation = Math.asin((i + 0.5) / count);
    const eye = view(specimens[0], survey, azimuth, elevation, n);
    const { front } = eye;
    const depth = raster(specimens[0], eye);
    for (let j = 0; j < specimens.length; j++) {
      const m = specimens[j],
        sum = sums[j];
      const v = j === 0 ? eye.proj : new Float32Array(m.p.length);
      if (j) eye.project(m.p, v);
      for (let l = 0, k = 0; l < v.length; l += 3, k++) {
        const dot = m.n[l] * front.x + m.n[l + 1] * front.y + m.n[l + 2] * front.z;
        const weight = (m.ink[k * 9 + 3] < 4 ? Math.max(0, dot) : 0.5 + 0.45 * dot) * (0.31 + 0.69 * front.y);
        if (weight <= 0) continue;
        let t = 0;
        for (const d of [0, 1, n, n + 1]) {
          const idx = Math.round(v[l]) + n * Math.round(v[l + 1]) + d - 1 - n;
          const diff = depth[idx] - v[l + 2];
          t += 1 - smooth(0.093, 0.461, diff);
        }
        sum.total[k] += weight;
        sum.clear[k] += t * weight * 0.25;
      }
    }
  }
  for (const [j, m] of specimens.entries()) {
    for (let k = 0; k < m.p.length / 3; k++) {
      const sky = sums[j].clear[k] / Math.max(1e-5, sums[j].total[k]);
      const leaf = m.ink[k * 9 + 3] >= 4;
      const soil = 0.54 + 0.46 * smooth(-0.09, 0.77, m.p[k * 3 + 1]);
      const t = leaf ? 0.155 + 0.845 * Math.pow(sky, 1.58) : 0.222 + 0.778 * sky;
      m.ink[k * 9 + 8] = byte(soil * t);
    }
  }
}

// Far views store diffuse colour with sky occlusion in the top sheet and
// outward normal plus coverage below. Sun direction is still applied live.
function silhouette(mesh, frame, index) {
  const factor = 3,
    n = res * factor,
    eye = view(mesh, frame, (index * TAU) / len, 0, n);
  const { ink, n: norm } = mesh,
    { right } = eye;
  const color = new Uint8Array(n * n * 3),
    light = new Uint8Array(n * n * 3);
  const paint = (off, ia, ib, ic, b, c, mask) => {
    const a = 1 - b - c,
      ne = 3 * off;
    const attr = (k) => a * ink[9 * ia + k] + b * ink[9 * ib + k] + c * ink[9 * ic + k];
    const direction = (k) => a * norm[3 * ia + k] + b * norm[3 * ib + k] + c * norm[3 * ic + k];
    const ao = attr(8) / 255;
    let tone = 1,
      wood = 0;
    if (mask !== -1) {
      const alpha = masks[mask + 1];
      const l = clamp(masks[mask] / alpha, 0, 1.14);
      wood = smooth(0.15, 0.42, masks[mask + 2] / alpha);
      tone = Math.sqrt(Math.max(0.25, 0.13 + 1.39 * l));
    }
    const scale = Math.sqrt(0.158 + 0.842 * ao) * tone;
    color[ne] = Math.min(255, Math.round(scale * mix(attr(0), 111, wood)));
    color[ne + 1] = Math.min(255, Math.round(scale * mix(attr(1), 87, wood)));
    color[ne + 2] = Math.min(255, Math.round(scale * mix(attr(2), 63, wood)));
    const x = direction(0),
      y = direction(1),
      z = direction(2);
    const inv = 0.495 / Math.max(0.1, Math.sqrt(x * x + y * y + z * z));
    light[ne] = byte(0.5 + (x * right.x + z * right.z) * inv);
    light[ne + 1] = 255;
    light[ne + 2] = byte(0.5 + y * inv);
  };
  raster(mesh, eye, paint);
  function reduce(src) {
    const dst = Buffer.alloc(res * res * 3);
    for (let j = 0; j < res; j++)
      for (let i = 0; i < res; i++) {
        for (let c = 0; c < 3; c++) {
          let sum = 0;
          for (let u = 0; u < factor; u++)
            for (let v = 0; v < factor; v++) {
              sum += src[3 * ((j * factor + u) * n + i * factor + v) + c];
            }
          dst[3 * (j * res + i) + c] = Math.round(sum / (factor * factor));
        }
      }
    return dst;
  }
  return [reduce(color), reduce(light)];
}

const batches = [],
  colors = [],
  light = [];
const chosen = process.env.TREE ? process.env.TREE.split(',').map(Number) : trees.map((_, i) => i);
for (const id of chosen) {
  const t0 = now();
  const specimen = trees[id]();
  const group = [specimen.mesh(0), specimen.mesh(1)];
  const frame = measure(group[0]);
  bake(group, frame);
  for (const mesh of group) {
    mesh.flags.frame = frame.map((x) => Math.round(x * 1000) / 1000);
    mesh.flags.species = id;
    batches.push(mesh);
  }
  for (let i = 0; i < len; i++) {
    const [c, l] = silhouette(group[0], frame, i);
    colors.push(c);
    light.push(l);
  }
  if (art)
    console.log(
      specimen.name,
      (now() - t0).toFixed(2),
      'seconds',
      group.map((b) => b.indices.length / 3),
    );
}
const { w, h, pixels } = mosaic([...colors, ...light], res, len);
if (art) {
  const p = Buffer.alloc(((w * h) / 2) * 3);
  for (let i = 0; i < p.length; i += 3) {
    const a = pixels[i + p.length + 1] / 255;
    for (let j = 0; j < 3; j++) p[i + j] = Math.min(255, pixels[i + j] * 1.655 + (1 - a) * (237 + j * 5));
  }
  preview('forest', p, w, h / 2);
}
if (!process.env.TREE) {
  output(fileURLToPath(new URL('canopy.webp', media)), pixels, w, h, 84);
  await pack({ batches }, new URL('garden.bin', media));
}
