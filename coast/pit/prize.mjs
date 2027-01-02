// The co-driver figurine is part of the player's full-size race car.
// Re-use the toy's folds, mounting them between the porcelain paws
// once, in the existing mesh. No extra texture, material or draw call.
import * as T from '../vendor/engine.mjs';
import { JIG } from '../core/cell.mjs';
import { smooth } from '../core/math.mjs';
import { folds } from './crinkle.mjs';
import { TOY } from './pose.mjs';

// Local millimetres on shelf.py's velvet plinth. Blender Z points up.
const radius = 7.49;
const scale = 0.001 * JIG.charmScale;
const center = new T.Vector3(0, 17.6 + radius, 28.19)
  .applyAxisAngle(new T.Vector3(0, 1, 0), -0.67)
  .multiplyScalar(scale)
  .add(new T.Vector3(JIG.charm[0], JIG.charm[2], -JIG.charm[1]));

function grow(old, count) {
  const items = old.itemSize,
    data = new old.array.constructor((old.count + count) * items);
  // Normals in the release GLB are signed 16-bit triples padded to
  // eight-byte boundaries. Copy raw components without the padding.
  if (old.isInterleavedBufferAttribute) {
    for (let i = 0; i < old.count; i++) {
      const offset = old.offset + i * old.data.stride;
      for (let j = 0; j < items; j++) data[i * items + j] = old.array[offset + j];
    }
  } else data.set(old.array);
  return new T.BufferAttribute(data, items, old.normalized);
}

export function withPrize(source) {
  const g = new T.BufferGeometry();
  const toy = folds();
  const { position, normal, uv } = toy.attributes;
  const n = source.attributes.position.count,
    k = position.count;
  const base = source.index.count;
  for (const [name, a] of Object.entries(source.attributes)) g.setAttribute(name, grow(a, k));
  g.setIndex(grow(source.index, k));
  const a = g.attributes,
    p = new T.Vector3(),
    N = new T.Vector3();
  for (let i = 0; i < n; i++) {
    // A contact shadow from the folds onto the velvet and toe tips.
    const d = p.fromBufferAttribute(a.position, i).distanceTo(center) / scale;
    if (d < 2 * radius) a.uv1.setY(i, a.uv1.getY(i) * (0.52 + 0.48 * smooth(radius * 0.916, radius * 2, d)));
  }
  for (let i = 0; i < k; i++) {
    p.fromBufferAttribute(position, i);
    N.fromBufferAttribute(normal, i);
    const r = p.length() / TOY.radius;
    const ao = (0.44 + 0.56 * smooth(0.72, 1, r)) * (0.87 + (0.13 * p.y) / TOY.radius);
    p.multiplyScalar((radius / TOY.radius) * scale).add(center);
    const j = n + i;
    a.position.setXYZ(j, p.x, p.y, p.z);
    a.normal.setXYZ(j, N.x, N.y, N.z);
    // Chrome with a negative U identifies the four foil dyes.
    a.uv.setXY(j, -1 - uv.getX(i), uv.getY(i));
    a.uv1.setXY(j, 29 / 63, ao);
    a.color?.setXYZW(j, 1, 1, 1, 1);
    g.index.setX(base + i, j);
  }
  toy.dispose();
  g.name = source.name;
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

export function givePrize(fleet) {
  const base = fleet.player.nodes.Lucky;
  if (!base || base.userData.trophy) return;
  const source = base.geometry;
  base.geometry = withPrize(source);
  base.userData.trophy = true;
  source.dispose();
}
