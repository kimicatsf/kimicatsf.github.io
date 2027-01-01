// The support points of the real car keep an orbit clear of the
// menu on an unusual aspect ratio. Bake them once in body coordinates.
import { writeFileSync, readFileSync } from 'node:fs';
import { GLTFLoader, MeshoptDecoder, Vector3, Scene } from '../../coast/vendor/engine.mjs';
import { makeModel } from '../../coast/view/paint.mjs';
import { METRICS } from '../../coast/core/rig.mjs';

const bytes = readFileSync(new URL('../../coast/media/formula.glb', import.meta.url));
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const { scene } = await loader.parseAsync(
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  '',
);
scene.updateMatrixWorld(true);
const panels = {};
scene.traverse((mesh) => {
  if (mesh.geometry) panels[mesh.name] = mesh.geometry.applyMatrix4(mesh.matrixWorld);
});
const { car, hubs } = makeModel({ scene: new Scene(), maps: {}, uniforms: {} }, { panels });
hubs[0].upright.rotation.y = -0.137;
hubs[1].upright.rotation.y = -0.152;
car.updateMatrixWorld(true);
const data = [];
const p = new Vector3();
car.traverse((mesh) => {
  if (!mesh.geometry) return;
  const a = mesh.geometry.attributes.position;
  for (let i = 0; i < a.count; i++) {
    p.fromBufferAttribute(a, i).applyMatrix4(mesh.matrixWorld);
    data.push(-p.z, p.x, p.y - METRICS.sprungHeight);
  }
});
const v = new Float32Array(data);
const vertices = new Set();
const count = 811;
for (let i = 0; i < count; i++) {
  const angle = i * 2.39996323,
    h = ((i + 0.5) * 2) / count - 1,
    r = Math.sqrt(1 - h * h);
  const x = r * Math.cos(angle),
    y = r * Math.sin(angle);
  let index = -1,
    best = -1e9;
  for (let j = 0; j < v.length; j += 3) {
    const s = x * v[j] + y * v[j + 1] + h * v[j + 2];
    if (s > best) {
      best = s;
      index = j;
    }
  }
  vertices.add(index);
}
const positions = [...vertices].flatMap((k) => [0, 1, 2].map((j) => Math.round(v[k + j] * 1000)));
const out = new URL('../../coast/view/outline.mjs', import.meta.url);
const result =
  '// From tools/coast/outline.mjs. Forward, right, up in millimetres.\nexport const outline = ' +
  JSON.stringify(positions) +
  ';\n';
console.log('Support points', vertices.size);
if (process.argv.includes('--check')) {
  if (readFileSync(out, 'utf8') !== result) throw Error('Rebuild support points');
} else writeFileSync(out, result);
