// Read only the indexed primitives and the three CC0 surface maps from
// these glTF scans. The runtime never loads these large source files.
import { readFileSync } from 'node:fs';
import { skirts } from './fill.mjs';
import { basename, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { clamp, mix } from '../../../coast/core/math.mjs';
export const ready = Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);

export const size = 512;
const lum = (p, i) => 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
const byte = (x) => clamp(Math.round(x), 0, 255);

function readModel(dir, key) {
  const file = JSON.parse(readFileSync(join(dir, key + '_1k.gltf'), 'utf8'));
  if (file.meshes.length !== 1 || file.nodes[0].rotation || file.nodes[0].scale)
    throw Error('Unexpected scan layout ' + key);
  const bytes = readFileSync(join(dir, basename(file.buffers[0].uri)));
  function get(i) {
    const a = file.accessors[i],
      v = file.bufferViews[a.bufferView];
    const View = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array }[a.componentType];
    const dim = { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type];
    if (!View || !dim || (v.byteStride && v.byteStride !== dim * View.BYTES_PER_ELEMENT))
      throw Error('Unsupported model data');
    return new View(
      bytes.buffer,
      bytes.byteOffset + (a.byteOffset || 0) + (v.byteOffset || 0),
      a.count * dim,
    );
  }
  const { attributes: f, indices } = file.meshes[0].primitives[0];
  return {
    pos: get(f.POSITION),
    n: get(f.NORMAL),
    uv: get(f.TEXCOORD_0),
    ix: Uint32Array.from(get(indices)),
  };
}

function image(dir, key) {
  return execFileSync(
    process.env.FFMPEG || 'ffmpeg',
    [
      '-loglevel',
      'error',
      '-i',
      join(dir, key + '_1k.jpg'),
      '-vf',
      'scale=' + size + ':' + size + ':flags=lanczos',
      '-frames:v',
      '1',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgb24',
      'pipe:1',
    ],
    { maxBuffer: size * size * 3 },
  );
}
function pack(dir, key) {
  const imageName = key + '_';
  const diff = image(dir, imageName + 'diff'),
    norm = image(dir, imageName + 'nor_gl'),
    arm = image(dir, imageName + 'arm');
  const surface = Buffer.alloc(diff.length);
  let m = 0;
  for (let i = 0; i < diff.length; i += 3) m += lum(diff, i);
  m /= diff.length / 3;
  for (let i = 0; i < diff.length; i += 3) {
    const l = (lum(diff, i) - m) * 1.373 + 128 + (arm[i] - 218) * 0.31;
    const x = (norm[i] - 127.5) * 1.29,
      y = (norm[i + 1] - 127.5) * 1.29;
    surface[i] = byte(l + x);
    surface[i + 1] = byte(l - 0.5094 * x - 0.1942 * y);
    surface[i + 2] = byte(l + y);
  }
  function sample(u, v) {
    const x = Math.floor(u * size),
      y = Math.floor(v * size);
    let a = 0,
      r = 0,
      g = 0,
      b = 0,
      rough = 0;
    for (let j = -3; j <= 3; j++)
      for (let k = -3; k <= 3; k++) {
        const p = 3 * (clamp(x + k, 0, size - 1) + size * clamp(y + j, 0, size - 1));
        r += diff[p];
        g += diff[p + 1];
        b += diff[p + 2];
        a += arm[p];
        rough += arm[p + 1];
      }
    const t = (r * 0.299 + g * 0.587 + b * 0.114) / 49;
    const tone = 118 + 0.69 * (t - m);
    const f = (q) => byte(tone + 0.84 * (q / 49 - t));
    return [f(r), f(g), f(b), byte(rough / 49), 0, 0, 0, 0, byte(mix(255, a / 49, 0.92))];
  }
  return { sample, surface };
}

function transform(src, angle, type) {
  const lean = type === 0 ? 0.56 : type === 1 ? 0.368 : 0;
  const q = Math.cos(lean),
    r = Math.sin(lean);
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const min = [1e8, 1e8, 1e8],
    max = [-1e8, -1e8, -1e8];
  const avg = [0, 0, 0];
  for (let k = 0; k < src.pos.length; k += 3) {
    for (const v of [src.pos, src.n]) {
      const x = v[k],
        z = v[k + 2];
      v[k] = x * c - z * s;
      const y = v[k + 1],
        b = x * s + z * c;
      v[k + 1] = y * q - b * r;
      v[k + 2] = y * r + b * q;
    }
    for (let i = 0; i < 3; i++) {
      const x = src.pos[k + i];
      min[i] = Math.min(min[i], x);
      max[i] = Math.max(max[i], x);
      avg[i] += src.n[k + i];
    }
  }
  const size = min.map((a, i) => max[i] - a);
  const center = min.map((a, i) => (max[i] + a) * 0.5);
  const dir = (Math.atan2(avg[0], avg[2]) * 180) / Math.PI;
  return { size, center, dir };
}

export function scan(dir, key, angle, targets, type) {
  const raw = readModel(dir, key);
  const { size, center, dir: normalDirection } = transform(raw, angle, type);
  const { surface, sample } = pack(dir, key);
  const batches = [];
  let previous = raw.ix;
  for (const [lod, target] of targets.entries()) {
    const attrs = lod ? [0.003, 0.003] : [0.051, 0.051];
    const [ix, err] = MeshoptSimplifier.simplifyWithAttributes(
      previous,
      raw.pos,
      3,
      raw.uv,
      2,
      attrs,
      null,
      target * 3,
      1,
      ['Permissive', 'Prune', 'RegularizeLight'],
    );
    previous = ix;
    const indices = ix.slice();
    const { pos, uv, n } = raw;
    const [remap, count] = MeshoptEncoder.reorderMesh(indices, true, true);
    const m = {
      p: new Array(count * 3),
      n: new Array(count * 3),
      uv: new Array(count * 2),
      ink: new Array(count * 9),
      name: key,
      indices,
      flags: { type, lod, error: +err.toFixed(6) },
    };
    for (let i = 0; i < remap.length; i++) {
      const j = remap[i];
      if (j === 4294967295) continue;
      let sum = 0;
      for (let k = 0; k < 3; k++) {
        m.p[j * 3 + k] = (pos[i * 3 + k] - center[k]) / size[k];
        const nd = n[i * 3 + k] * size[k];
        m.n[j * 3 + k] = nd;
        sum += nd * nd;
      }
      if (type === 0 || type === 1) {
        // The capture ends abruptly at the lip. Roll the peripheral
        // material back into the bank and transport the scan normals
        // with the inverse transpose of the new tangent basis.
        const x = m.p[j * 3],
          y = m.p[j * 3 + 1],
          z = m.p[j * 3 + 2];
        const base = 0.441;
        // The western edge is a planar crop, especially near the
        // overhang. Curl it into the volume and break its silhouette.
        const half = x < 0 ? 5.83 : 3.94;
        const sweep = 0.027 * Math.sin(13 * x + 21 * y) + 0.023 * Math.sin(34 * x - 19 * y);
        const tail = 0.19 - half * x ** 4 - 2.82 * y ** 4 + sweep;
        m.p[3 * j + 2] = Math.max(-0.495, z * base + tail);
        const nz = m.n[j * 3 + 2] / base;
        m.n[j * 3] += nz * 4 * half * x ** 3;
        m.n[j * 3 + 1] += nz * 11.28 * y ** 3;
        m.n[j * 3 + 2] = nz;
        sum = m.n[j * 3] ** 2 + m.n[j * 3 + 1] ** 2 + nz ** 2;
      }
      const len = Math.sqrt(sum) || 1;
      for (let k = 0; k < 3; k++) m.n[j * 3 + k] /= len;
      const u = uv[i * 2],
        v = uv[i * 2 + 1];
      m.uv[j * 2] = u;
      m.uv[j * 2 + 1] = 1 - v;
      const ink = sample(u, v);
      for (let k = 0; k < 9; k++) m.ink[j * 9 + k] = ink[k];
    }
    skirts(m, type);
    batches.push(m);
  }
  console.log(
    key,
    'size',
    size.map((x) => x.toFixed(2)).join('x'),
    'outward',
    Math.round(normalDirection),
    batches.map((m) => m.indices.length / 3 + ' faces ±' + m.flags.error).join(' · '),
  );
  return { batches, surface };
}
