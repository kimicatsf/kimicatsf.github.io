// Wrap the two different foreleg markings from the website artwork
// around the casting. A close photo must also read from the sides.
import { readFileSync } from 'node:fs';
import { ShapePath, ShapeUtils } from 'three';
import { Frame, normal, dot, cross, sub } from './kit.mjs';
import { TAU, smooth } from '../../../coast/core/math.mjs';
import { egg } from './crew.mjs';

const drawing = readFileSync(new URL('../../../assets/kimi-icon-paws.svg', import.meta.url), 'utf8');
const { sin, cos } = Math;
function paths(name) {
  const group = drawing.split('id="pic-' + name + '-markings">')[1].split('</g>')[0];
  const paths = [];
  for (const [, d] of group.matchAll(/<path d="([^"]+)"/g)) {
    const shape = new ShapePath();
    for (const [, cmd, text] of d.matchAll(/([A-Za-z])([^A-Za-z]*)/g)) {
      const a = text.trim().split(/[ ,]+/).map(Number);
      if (cmd === 'M') shape.moveTo(...a);
      else if (cmd === 'C') shape.bezierCurveTo(...a);
      else if (cmd === 'Q') shape.quadraticCurveTo(...a);
      else if (cmd === 'L') shape.lineTo(...a);
      else if (cmd === 'Z') shape.currentPath.closePath();
      else throw Error('Unexpected command in paw plate: ' + cmd);
    }
    for (const part of shape.subPaths) {
      const ring = part.getPoints(4);
      if (ring.at(-1).equals(ring[0])) ring.pop();
      paths.push(ring);
    }
  }
  return paths;
}
const long = paths('long'),
  short = paths('short');
function inset(p, ring, surface, finish) {
  const faces = ShapeUtils.triangulateShape(ring, []);
  // Recursively split long triangles before projection so the ends of a
  // curl stay above the base bronze. Use the same cutoff on either side.
  const put = (a, b, c) => {
    const ab = a.distanceToSquared(b),
      bc = b.distanceToSquared(c),
      ac = c.distanceToSquared(a);
    const max = Math.max(ab, bc, ac);
    if (max > 13 ** 2) {
      if (ab !== max) return bc === max ? put(b, c, a) : put(c, a, b);
      const m = a.clone().lerp(b, 0.5);
      put(a, m, c);
      put(m, b, c);
    } else {
      const vertices = [a, b, c].map(({ x, y }) => surface(x, y));
      const points = vertices.map((v) => v.p),
        normals = vertices.map((v) => v.n);
      if (dot(normals[0], cross(sub(points[1], points[0]), sub(points[2], points[0]))) < 0) {
        points.reverse();
        normals.reverse();
      }
      p.face(points, finish, { normals });
    }
  };
  for (const [i, j, k] of faces) put(ring[i], ring[j], ring[k]);
}
export function foreleg(p, s, coat, ink) {
  const left = s < 0,
    end = left ? 1.053 : 0.887;
  const z = s * (left ? 0.421 : 0.459);
  const at = (t, q, lift = 0) => {
    const radius = 0.129 + 0.025 * smooth(0.59, 0.935, t) + 0.022 * smooth(0.4, -0.114, t);
    const h = 0.882 + Math.cos(q) * (radius + lift);
    const spread = (radius + 0.005 + lift) * Math.sin(q);
    return [-0.044 - sin(t) * h, 2.409 + cos(t) * h, z + spread];
  };
  const skin = (t, q, lift = 0) => {
    const e = 0.0001;
    const f = sub(at(t + e, q), at(t - e, q)),
      r = sub(at(t, q + e), at(t, q - e));
    return { p: at(t, q, lift), n: normal(cross(f, r)) };
  };
  const n = 18,
    k = 14;
  let last;
  for (let i = 0; i <= k; i++) {
    const t = -0.157 + ((end + 0.157) * i) / k;
    const row = Array.from({ length: n }, (_, j) => skin(t, (j * TAU) / n));
    if (last)
      for (let j = 0; j < n; j++) {
        const b = (j + 1) % n;
        const v = [last[j], row[j], row[b], last[b]];
        p.face(
          v.map((x) => x.p),
          coat,
          { normals: v.map((x) => x.n) },
        );
      }
    last = row;
  }
  for (const ring of left ? long : short) {
    inset(
      p,
      ring,
      (x, y) => {
        const origin = left ? 133 - 0.089 * y : 393 - 0.228 * y;
        return skin(0.189 + (y * (end - 0.234)) / 201, (x - origin) * 0.0154, 0.0037);
      },
      ink,
    );
  }
  const tip = p.pivot(-0.044 - 0.882 * sin(end), 2.409 + 0.882 * cos(end), z);
  const pad = new Frame(p.data, tip.o, p.vec(cos(end), sin(end), 0), p.vec(-sin(end), cos(end), 0), p.R);
  egg(pad, -0.021, 0.002, 0, 0.137, 0.153, 0.175, coat, 16, 9);
  // Four round toes. The middle pair extends slightly further over
  // the shelf than the two on the outside.
  for (const j of [-1.5, -0.5, 0.5, 1.5]) {
    const outer = Math.abs(j) > 1;
    egg(pad, outer ? -0.105 : -0.135, 0.018, j * 0.083, 0.112, outer ? 0.082 : 0.111, 0.062, coat, 10, 6);
  }
}
