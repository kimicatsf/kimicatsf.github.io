// Bake a still of Pounce's actual rig for each occupied interior. Node
// supplies the same skin weights, paw joints and separate ear angles as
// the game. Each room gets a single settled pose for the Cycles pass.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as T from '../../../coast/vendor/engine.mjs';
import { unpack } from '../../../coast/pit/cast.mjs';
import { Poses, SILL } from '../../../coast/pit/pose.mjs';
import { smooth } from '../../../coast/core/math.mjs';

const studies = {
  // Bookshop, low table, window, bed, kitchen, table, window, pillow.
  0: { pitch: -0.17, yaw: -0.43, roll: 0.12, rightEar: 0.46, alert: 0.7 },
  8: { pitch: -0.26, yaw: 0.47, roll: -0.24, lean: 0.41, turnX: 2.31, leftEar: 0.35 },
  9: { pitch: -0.19, yaw: 0.123, roll: -0.136, alert: 0.911, leftEar: 0.16, wave: 0.46 },
  11: {
    pitch: 0.231,
    yaw: 0.29,
    turnY: -19,
    roll: 0.15,
    forward: 6.11,
    leftEar: 0.73,
    rightEar: 0.51,
    wave: -1.13,
  },
  12: { pitch: -0.311, yaw: -0.017, roll: 0.261, leftEar: 0.45, hit: -0.107, side: 1, wave: -0.59 },
  13: {
    pitch: 0.028,
    yaw: -0.31,
    turnY: -11,
    turnX: -3.1,
    forward: 4.83,
    rightEar: 0.19,
    roll: 0.381,
    wave: 1.2,
  },
  14: {
    pitch: -0.29,
    yaw: -0.309,
    roll: -0.054,
    turnY: 1.32,
    turnX: -2.37,
    hit: -0.138,
    side: -1,
    rightEar: 0.52,
  },
  15: {
    pitch: 0.178,
    turnY: -17,
    yaw: -0.42,
    roll: -0.28,
    leftEar: 0.72,
    rightEar: 0.77,
    forward: 8,
    wave: -1.41,
  },
};
const g = unpack(gunzipSync(readFileSync(new URL('../../../coast/media/pit/snow.bin', import.meta.url))));
const { position, uv, mark, normal } = g.attributes;
const joints = Array.from({ length: 12 }, () => new T.Matrix4());
const kit = new Poses(
  Object.fromEntries(
    Object.entries({
      aim: new T.Vector2(),
      sweep: new T.Vector2(),
      joints,
      focus: 0,
      dilation: 0,
      squint: 0,
    }).map(([key, value]) => [key, { value }]),
  ),
);
const room = Number(process.argv[2]);
if (!(room in studies)) throw Error('No window study ' + room);
kit.at({ time: room * 0.137, ...studies[room] });
const v = new T.Vector3(),
  a = new T.Vector3(),
  b = new T.Vector3(),
  n = new T.Vector3();
const row = 8,
  count = position.count;
const data = new Float32Array(row * count);
const view = new T.Vector3(0, 0.164, 1);
for (let i = 0; i < count; i++) {
  v.fromBufferAttribute(position, i);
  const band = mark.getX(i),
    alpha = mark.getW(i) / 255;
  const left = joints[mark.getY(i)],
    right = joints[mark.getZ(i)];
  a.copy(v).applyMatrix4(left).lerp(b.copy(v).applyMatrix4(right), alpha);
  if (band >= 6 && band <= 9) {
    n.fromBufferAttribute(normal, i).transformDirection(left);
    n.cross(view).normalize();
    const width = band === 6 ? 0.433 : band === 7 ? 0.309 : band === 8 ? 0.273 : 0.148;
    a.addScaledVector(n, (uv.getX(i) * 2 - 1) * width * (1 - 0.92 * uv.getY(i)));
  }
  // Fold the trunk down onto a horizontal surface behind the wrists.
  // Squeeze only the lower ribs. Leave the neck and jaw articulated.
  if (band === 10 && a.y < -39) {
    const t = Math.min(1, (-39 - a.y) / 122);
    a.y = -39 + (SILL + 39) * Math.sin(t * Math.PI * 0.5);
    a.x *= 1 - 0.37 * smooth(0.77, 1, t);
    a.z -= 8.3 * t;
  }
  if (band === 16) a.y += (SILL + 131) * smooth(-31, -115, a.y);
  if (band === 11 || band === 12) {
    // Relax the elbows on the table. Use a smooth lower limit to keep
    // the skin in contact across the bend.
    const d = a.y - SILL;
    a.y = SILL + 0.5 * (d + Math.sqrt(d * d + 5));
  }
  const ex = (Math.abs(v.x) - 21.64) / 11.21;
  const ey = (v.y + 0.763 - 1.87 * ex + 0.35 * ex * ex) / 10.54;
  // X right, -Z into the room, Y up. UVs are top-down in the game.
  const open = band === 0 && v.z > 26;
  data.set(
    [a.x, -a.z, a.y - SILL, uv.getX(i), 1 - uv.getY(i), band, open ? v.x / 11.21 : 10, open ? ey : 10],
    i * row,
  );
}
const index = Uint32Array.from(g.index.array);
const raw = (arr) => Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength);
process.stdout.write(
  Buffer.concat([raw(Uint32Array.of(0x314c4c53, count, index.length, row)), raw(data), raw(index)]),
);
