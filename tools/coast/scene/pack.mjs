import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { MeshoptEncoder as encoder } from 'meshoptimizer';

function encodeBatch({ name, p, n, uv, ink, indices, flags }, payload) {
  const count = p.length / 3;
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
  const geometry = encoder.encodeVertexBuffer(new Uint8Array(coords.buffer), count, 12);
  const surface = encoder.encodeVertexBuffer(color, count, 12);
  const faces = encoder.encodeIndexBuffer(
    new Uint8Array(Uint32Array.from(indices).buffer),
    indices.length,
    4,
  );
  payload.push(geometry, surface, faces);
  return {
    name,
    flags,
    step,
    origin,
    sizes: [count, indices.length, geometry.length, surface.length, faces.length],
  };
}

export async function pack(town, path) {
  await encoder.ready;
  const payload = [];
  const used = town.batches.filter((b) => b.indices.length);
  const groups = used.map((b) => encodeBatch(b, payload));
  const encoded = Buffer.from(JSON.stringify({ version: 1, groups }));
  const size = Buffer.alloc(4);
  size.writeUInt32LE(encoded.length);
  const data = gzipSync(Buffer.concat([size, encoded, ...payload]), { level: 9 });
  writeFileSync(path, data);
  const vertices = used.reduce((s, v) => s + v.p.length / 3, 0);
  const faces = used.reduce((s, v) => s + v.indices.length / 3, 0);
  console.log(groups.length, 'batches', vertices, 'vertices', faces, 'triangles', data.length, 'bytes');
}
