import { writeFileSync } from 'node:fs';
import { channels, encodeDistrict } from './channels.mjs';
import { MeshoptEncoder as encoder } from 'meshoptimizer';

// Polygon builders give every face its own corners for projection and
// ambient occlusion. Only share after both are baked and quantized. The
// key includes every byte consumed by the shader, including joint, variant,
// color and AO. Keep triangle order and winding intact.
function share(coords, color, indices) {
  const a = Buffer.from(coords.buffer);
  const b = Buffer.from(color.buffer);
  const seen = new Map();
  const remap = new Uint32Array(coords.length / 6);
  for (let i = 0; i < remap.length; i++) {
    const p = i * 12;
    const id = a.toString('latin1', p, p + 12) + b.toString('latin1', p, p + 12);
    let target = seen.get(id);
    if (target == null) {
      target = seen.size;
      seen.set(id, target);
      if (target < i) {
        a.copyWithin(target * 12, p, p + 12);
        b.copyWithin(target * 12, p, p + 12);
      }
    }
    remap[i] = target;
  }
  return { count: seen.size, triangles: Uint32Array.from(indices, (i) => remap[i]) };
}

// The same row house can appear in a mirror, on the car, in a
// shadow and in the main view. Store two shorter draw ranges in the
// same element buffer. Shortest altitude is twice area / longest
// side. The long, thin faces on a window casing go last, even when
// their diagonals span several metres.
function relief(p, indices) {
  const house = [],
    trim = [],
    fine = [];
  for (let i = 0; i < indices.length; i += 3) {
    const a = 3 * indices[i],
      b = 3 * indices[i + 1],
      c = 3 * indices[i + 2];
    const x = p[b] - p[a],
      y = p[b + 1] - p[a + 1],
      z = p[b + 2] - p[a + 2],
      u = p[c] - p[a],
      v = p[c + 1] - p[a + 1],
      w = p[c + 2] - p[a + 2];
    const l = Math.max(Math.hypot(x, y, z), Math.hypot(u, v, w), Math.hypot(u - x, v - y, w - z));
    const width = Math.hypot(y * w - z * v, z * u - x * w, x * v - y * u) / l;
    const list = width < 0.085 ? fine : width < 0.155 ? trim : house;
    list.push(a / 3, b / 3, c / 3);
  }
  return { facade: [house.length, house.length + trim.length], order: house.concat(trim, fine) };
}

function encodeBatch({ name, p, n, uv, ink, indices, flags }, payload) {
  let count = p.length / 3;
  if (n.length !== count * 3 || ink.length !== count * 9 || uv.length !== count * 2)
    throw Error('Bad attributes in ' + name);
  const min = [Infinity, Infinity, Infinity, Infinity, Infinity],
    max = min.map((v) => -v);
  for (let i = 0; i < count; i++)
    for (let j = 0; j < 5; j++) {
      const a = j < 3 ? p[i * 3 + j] : uv[i * 2 + j - 3];
      if (!Number.isFinite(a)) throw Error('Invalid coordinate in ' + name);
      if (a < min[j]) min[j] = a;
      if (a > max[j]) max[j] = a;
    }
  // Power-of-two snapping keeps separately exported joint locations on
  // the same grid. Preserve sub-millimetre details in the nearby batches.
  const step = min.map((a, j) =>
    Math.max(j < 3 ? 1 / 2048 : 1 / 8192, Math.pow(2, Math.ceil(Math.log2((max[j] - a) / 65532)))),
  );
  const origin = min.map((a, j) => Math.floor(a / step[j]) * step[j]);
  const coords = new Uint16Array(count * 6);
  const color = new Uint8Array(count * 12);
  for (let i = 0; i < count; i++) {
    for (let j = 0; j < 5; j++) {
      const a = j < 3 ? p[i * 3 + j] : uv[i * 2 + j - 3];
      coords[6 * i + j] = Math.round((a - origin[j]) / step[j]);
    }
    for (let j = 0; j < 3; j++) color[i * 12 + j] = Math.round(127.5 * (n[3 * i + j] + 1));
    color[i * 12 + 3] = ink[9 * i + 8];
    for (let j = 0; j < 8; j++) color[i * 12 + 4 + j] = ink[9 * i + j];
  }
  if (flags.rig === 'seat' || flags.rig === 'crew') {
    const result = share(coords, color, indices);
    count = result.count;
    indices = result.triangles;
  }
  if (flags.facade) {
    const { facade, order } = relief(p, indices);
    flags = { ...flags, facade };
    indices = order;
  }
  const faces = encoder.encodeIndexBuffer(
    new Uint8Array(Uint32Array.from(indices).buffer),
    indices.length,
    4,
  );
  payload.push(channels(coords, color, count), faces);
  return {
    name,
    flags,
    step,
    origin,
    sizes: [count, indices.length, faces.length],
  };
}

export async function encodeTown(town) {
  await encoder.ready;
  const payload = [];
  const used = town.batches.filter((b) => b.indices.length);
  const groups = used.map((b) => encodeBatch(b, payload));
  const data = encodeDistrict(groups, payload);
  const vertices = groups.reduce((s, v) => s + v.sizes[0], 0);
  const faces = used.reduce((s, v) => s + v.indices.length / 3, 0);
  return { data, batches: groups.length, vertices, faces };
}

export async function pack(town, path) {
  const { data, batches, vertices, faces } = await encodeTown(town);
  writeFileSync(path, data);
  console.log(batches, 'batches', vertices, 'vertices', faces, 'triangles', data.length, 'bytes');
}
