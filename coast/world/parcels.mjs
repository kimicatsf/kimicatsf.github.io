import * as T from '../vendor/engine.mjs';
import { createDecoder } from '../vendor/decoder.mjs';
import { binary } from '../view/media.mjs';
export { binary };

// Layout is paired with tools/coast/scene/channels.mjs. Restore the
// quantized survey before converting to world space so a shared edge
// has exactly the same bits in every district.
function attribute(bytes, channel, count, step, origin) {
  const width = step.length;
  const values = new Float32Array(count * width);
  for (let j = 0; j < width; j++) {
    const base = (channel + j) * 2 * count;
    let coordinate = 0;
    for (let i = 0; i < count; i++) {
      const z = bytes[base + i] | (bytes[base + count + i] << 8);
      coordinate = (coordinate + ((z >>> 1) ^ -(z & 1))) & 65535;
      values[i * width + j] = coordinate * step[j] + origin[j];
    }
  }
  return values;
}

export async function unpack(bytes, zstd = createDecoder()) {
  const decoder = T.MeshoptDecoder;
  const n = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(0, true);
  const header = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + n)));
  if (header.version !== 2) throw new Error('Unsupported district version');
  let size = 0;
  for (const {
    sizes: [count, , indexBytes],
  } of header.groups)
    size += count * 22 + indexBytes;
  await Promise.all([decoder.ready, zstd.init()]);
  const data = zstd.decode(bytes.subarray(4 + n), size);
  if (data.length !== size) throw Error('Truncated district data');
  let offset = 0;
  const output = [];
  for (const { name, flags, step, origin, sizes } of header.groups) {
    const [count, length, indexBytes] = sizes;
    const points = data.subarray(offset, offset + count * 10);
    const positions = attribute(points, 0, count, step.slice(0, 3), origin),
      uv = attribute(points, 3, count, step.slice(3), origin.slice(3));
    offset += count * 10;
    const paint = new Uint8Array(count * 12);
    for (let j = 0; j < 12; j++) {
      for (let i = 0; i < count; i++) paint[i * 12 + j] = data[offset++];
    }
    const ix = count >= 65535 ? new Uint32Array(length) : new Uint16Array(length);
    decoder.decodeIndexBuffer(
      new Uint8Array(ix.buffer),
      length,
      ix.BYTES_PER_ELEMENT,
      data.subarray(offset, offset + indexBytes),
    );
    offset += indexBytes;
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
  return output;
}

// Reuse the decoder across one complete scene. Once the caller lets
// go of this function no live scene or stage holds the decoder heap.
export function districtLoader() {
  const zstd = createDecoder();
  return async (file) => unpack(await binary(file + '.bin'), zstd);
}
