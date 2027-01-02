// Quantized parametric surfaces. The stream keeps each component in
// a separate delta chain, least significant bytes first.
import * as T from '../vendor/engine.mjs';
import { binary, media } from '../view/media.mjs';
import { plate } from '../view/residency.mjs';

export function unpack(bytes) {
  const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (header.getUint32(0) !== 0x4b494d33) throw Error('Unknown portrait');
  const count = header.getUint32(4, true),
    total = header.getUint32(8, true);
  const type = count <= 65535 ? Uint16Array : Uint32Array;
  if (12 + 22 * count + total * type.BYTES_PER_ELEMENT !== bytes.byteLength)
    throw Error('Incomplete surface');
  let cursor = 12;
  function read(size, width, Class) {
    const out = new Class(size * width);
    for (let k = 0; k < width; k++) {
      for (let j = 0; j < Class.BYTES_PER_ELEMENT; j++) {
        for (let i = k; i < out.length; i += width) out[i] |= bytes[cursor++] << (j * 8);
      }
      for (let i = width + k; i < out.length; i += width) out[i] += out[i - width];
    }
    return out;
  }
  const x = read(count, 7, Int16Array);
  const position = new Float32Array(3 * count),
    normal = new Float32Array(3 * count),
    uv = new Float32Array(2 * count);
  for (let i = 0, k = 0; i < count; i++) {
    for (let j = 0; j < 3; j++) position[3 * i + j] = x[k++] / 64;
    const a = x[k++] / 8191,
      b = x[k++] / 8191,
      c = 1 - Math.abs(a) - Math.abs(b);
    normal[i * 3] = c >= 0 ? a : Math.sign(a) * (1 - Math.abs(b));
    normal[i * 3 + 1] = c >= 0 ? b : Math.sign(b) * (1 - Math.abs(a));
    normal[i * 3 + 2] = c;
    uv[2 * i] = x[k++] / 32767;
    uv[2 * i + 1] = x[k++] / 32767;
  }
  const g = new T.BufferGeometry();
  const fur = read(count, 8, Uint8Array),
    ambient = new Uint8Array(count),
    mark = new Uint8Array(count * 4),
    guide = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    for (let j = 0; j < 4; j++) mark[i * 4 + j] = fur[i * 8 + j];
    for (let j = 0; j < 3; j++) guide[i * 3 + j] = (fur[i * 8 + 4 + j] - 128) / 12;
    ambient[i] = fur[i * 8 + 7];
  }
  for (const [key, array, size] of [
    ['position', position, 3],
    ['normal', normal, 3],
    ['uv', uv, 2],
    ['mark', mark, 4],
    ['comb', guide, 3],
  ]) {
    g.setAttribute(key, new T.BufferAttribute(array, size));
  }
  g.setAttribute('ambient', new T.BufferAttribute(ambient, 1, true));
  g.setIndex(new T.BufferAttribute(read(total, 1, type), 1));
  return g;
}

export async function sculpt(compact = false) {
  const [file, atlas] = await Promise.all([
    binary(compact ? 'compact/pit/snow.bin' : 'pit/snow.bin'),
    new T.TextureLoader().loadAsync(media(plate('pit/hide.webp', compact))),
  ]);
  atlas.flipY = false;
  atlas.anisotropy = 4;
  return { geometry: unpack(file), atlas };
}
