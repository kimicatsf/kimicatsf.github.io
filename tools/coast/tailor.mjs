// This is an intermediate rewrite of studio/export.py's uncompressed
// buffers. gltfpack then remaps the indices and drops unused vertices.
// Keep the two mirror centres, curvature, halo, ceramic face, glass and
// paddle travel identical across hardware. Lock the die-cut artwork.
import { MeshoptSimplifier as reducer } from 'meshoptimizer';
import { readFileSync, writeFileSync } from 'node:fs';

export async function tailor(input, output) {
  await reducer.ready;
  const source = readFileSync(input);
  const jsonBytes = source.readUInt32LE(12);
  const doc = JSON.parse(source.toString('utf8', 20, 20 + jsonBytes));
  if (doc.asset.generator !== 'Kimi Coast • Blender body shop') throw Error('Expected body shop export');
  const base = source.byteOffset + 28 + jsonBytes;
  const raw = (i, Type = Float32Array) => {
    const accessor = doc.accessors[i];
    const v = doc.bufferViews[accessor.bufferView];
    return new Type(source.buffer, base + v.byteOffset, v.byteLength / 4);
  };
  const fixed = new Set([12, 13, 15, 27, 40, 41, 42, 43, 46, 52, 53, 54, 60]);
  for (const { name, primitives } of doc.meshes) {
    if (
      [
        'Kitten',
        'Lucky',
        'Steering',
        'Hydraulic',
        'LeftMirror',
        'RightMirror',
        'Glass',
        'Pillar',
        'Upshift',
        'Downshift',
      ].includes(name)
    )
      continue;
    const { attributes: a, indices: i } = primitives[0];
    const src = raw(i, Uint32Array),
      pos = raw(a.POSITION);
    const norm = raw(a.NORMAL),
      surface = raw(a.TEXCOORD_1);
    const locks = new Uint8Array(pos.length / 3);
    const fields = new Float32Array(locks.length * 4);
    for (let j = 0; j < locks.length; j++) {
      const y = pos[3 * j + 1],
        z = pos[3 * j + 2];
      const panel = name === 'Cabin' && y > 0.565 && z < -0.467 && z > -0.63;
      const openings = name === 'Body' && z > -0.735 && z < 0.024 && y > 0.534;
      if (panel || openings || fixed.has(Math.round(surface[2 * j] * 63))) locks[j] = 1;
      for (let k = 0; k < 3; k++) fields[j * 4 + k] = norm[j * 3 + k];
      fields[j * 4 + 3] = surface[2 * j + 1];
    }
    const roller = name === 'Wheel' || name === 'Drive';
    const fraction = name === 'Body' ? 0.196 : roller ? 0.256 : 0.262;
    // Paint on the helmet sits less than a millimetre above the shell.
    // Preserve all six freckles (Chestnut, 60) and keep the fine curves
    // above the base paint when the helmet is inspected off the car.
    // The glove loft needs its extra wrist folds. With 1.6 mm allowed,
    // some adjacent triangles collapse to a single line in print space.
    const error =
      name === 'Helmet'
        ? 0.00084
        : name === 'Body'
          ? 0.0045
          : name === 'Cabin'
            ? 0.0025
            : roller
              ? 0.005
              : ['Hands', 'RightHand'].includes(name)
                ? 0.0013
                : 0.0031;
    const [dst] = reducer.simplifyWithAttributes(
      src,
      pos,
      3,
      fields,
      4,
      [0.008, 0.008, 0.008, 0.004],
      locks,
      3 * Math.floor((src.length * fraction) / 3),
      error,
      ['RegularizeLight', 'ErrorAbsolute'],
    );
    src.set(dst);
    doc.accessors[i].count = dst.length;
    console.log('Lite', name, src.length / 3, 'to', dst.length / 3);
  }
  const bytes = Buffer.from(JSON.stringify(doc));
  if (bytes.length > jsonBytes) throw Error('Header overflow');
  source.fill(32, 20, 20 + jsonBytes);
  bytes.copy(source, 20);
  writeFileSync(output, source);
}
