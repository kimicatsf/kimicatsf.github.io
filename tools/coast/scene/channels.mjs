import { constants, gzipSync, zstdCompressSync } from 'node:zlib';

// Delta-code the five survey coordinates independently. The high byte
// of a small signed step is usually zero. Keeping those bytes together
// also exposes repetitions of the same facade or section of railing.
// The sixth lane of the original 12-byte record was alignment padding.
export function channels(coords, paint, count) {
  const out = Buffer.allocUnsafe(22 * count);
  for (let j = 0; j < 5; j++) {
    let last = 0,
      offset = 2 * j * count;
    for (let i = 0; i < count; i++) {
      const v = coords[i * 6 + j],
        delta = ((v - last) << 16) >> 16;
      last = v;
      const step = (delta << 1) ^ (delta >> 31);
      out[offset + i] = step;
      out[offset + count + i] = step >> 8;
    }
  }
  // Normals, baked sky visibility and material bytes can repeat over
  // hundreds of successive corners. Keep each in a separate plane.
  for (let j = 0; j < 12; j++) {
    const base = (10 + j) * count;
    for (let i = 0; i < count; i++) out[base + i] = paint[12 * i + j];
  }
  return out;
}

export function encodeDistrict(groups, payload) {
  const encoded = Buffer.from(JSON.stringify({ version: 2, groups }));
  const size = Buffer.alloc(4);
  size.writeUInt32LE(encoded.length);
  const geometry = zstdCompressSync(Buffer.concat(payload), {
    params: { [constants.ZSTD_c_compressionLevel]: 19 },
  });
  // The ordinary .bin envelope compresses the JSON (including large
  // transformation tables) and checksums the complete file. Zstandard
  // uses a larger window for the correlated geometry of a district.
  return gzipSync(Buffer.concat([size, encoded, geometry]), { level: 9 });
}
