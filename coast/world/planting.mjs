// The compressed survey contains ten scalar fields and a signed species
// identifier. World positions are in 1/32 m, scale and gradient in 1/1024.
export const FIELD = 22;
export function decodePlants(data) {
  const read = new DataView(data.buffer, data.byteOffset, data.byteLength);
  if (data.byteLength % FIELD) throw Error('Truncated planting plan');
  const a = [];
  for (let i = 0; i < data.byteLength; i += FIELD) {
    const id = read.getInt16(i, true);
    a.push({
      species: Math.abs(id) - 1,
      reverse: id < 0,
      x: read.getInt16(i + 2, true) / 32 + 512,
      y: read.getInt16(i + 4, true) / 32,
      z: read.getInt16(i + 6, true) / 32,
      width: read.getInt16(i + 8, true) / 1024,
      height: read.getInt16(i + 10, true) / 1024,
      yaw: read.getInt16(i + 12, true) / 4096,
      warm: read.getInt16(i + 14, true) / 1024,
      light: read.getInt16(i + 16, true) / 1024,
      sx: read.getInt16(i + 18, true) / 1024,
      sz: read.getInt16(i + 20, true) / 1024,
    });
  }
  return a;
}
