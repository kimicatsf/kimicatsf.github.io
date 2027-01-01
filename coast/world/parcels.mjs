import * as T from '../vendor/engine.mjs';
import { media } from '../view/stage.mjs';

// Both the height survey and the district packages use gzip inside the
// file, so standalone data URLs and a static HTTP server behave alike.
export async function binary(file) {
  const raw = await fetch(media(file));
  if (!raw.ok) throw new Error('Cannot load ' + file);
  const stream = raw.body.pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function unpack(bytes) {
  const decoder = T.MeshoptDecoder;
  await decoder.ready;
  const n = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true);
  const header = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + n)));
  if (header.version !== 1) throw new Error('Unsupported district version');
  let offset = 4 + n;
  const take = (n) => {
    offset += n;
    return bytes.subarray(offset - n, offset);
  };
  const output = [];
  for (const { name, flags, step, origin, sizes } of header.groups) {
    const [count, length, a, b, c] = sizes;
    const coords = new Uint16Array(count * 6);
    const paint = new Uint8Array(count * 12);
    const ix = count >= 65535 ? new Uint32Array(length) : new Uint16Array(length);
    decoder.decodeVertexBuffer(new Uint8Array(coords.buffer), count, 12, take(a));
    decoder.decodeVertexBuffer(paint, count, 12, take(b));
    decoder.decodeIndexBuffer(new Uint8Array(ix.buffer), length, ix.BYTES_PER_ELEMENT, take(c));
    const positions = new Float32Array(count * 3),
      uv = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      positions[3 * i] = coords[i * 6] * step[0] + origin[0];
      positions[3 * i + 1] = coords[i * 6 + 1] * step[1] + origin[1];
      positions[3 * i + 2] = coords[i * 6 + 2] * step[2] + origin[2];
      uv[2 * i] = coords[i * 6 + 3] * step[3] + origin[3];
      uv[2 * i + 1] = coords[i * 6 + 4] * step[4] + origin[4];
    }
    const g = new T.BufferGeometry();
    const block = new T.InterleavedBuffer(paint, 12);
    g.setAttribute('position', new T.BufferAttribute(positions, 3));
    g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    g.setAttribute('axisAO', new T.InterleavedBufferAttribute(block, 4, 0, true));
    g.setAttribute('finish', new T.InterleavedBufferAttribute(block, 4, 4, true));
    g.setAttribute('surface', new T.InterleavedBufferAttribute(block, 4, 8, true));
    g.setIndex(new T.BufferAttribute(ix, 1));
    g.computeBoundingSphere();
    output.push({ name, flags, g });
  }
  if (offset !== bytes.length) throw Error('Truncated district data');
  return output;
}

export async function district(file) {
  return unpack(await binary(file + '.bin'));
}
