// Cast and pinned lettering for the architecture. Outline the site's
// local variable font once, offline. Space each glyph by its actual
// advance and give each contour a separate return in the darker metal.
import { readFileSync } from 'node:fs';
import { ShapePath, ShapeUtils } from 'three';
import { create } from 'fontkit';
import { tint } from './kit.mjs';
const font = create(readFileSync(new URL('../../../assets/DMSans.woff2', import.meta.url)));
const faces = new Map();
const types = new Map();
function curves(letter, weight, resolution, opticalSize) {
  const face = weight + ':' + opticalSize;
  const key = letter + ':' + face + '/' + resolution;
  if (types.has(key)) return types.get(key);
  if (!faces.has(face)) faces.set(face, font.getVariation({ wght: weight, opsz: opticalSize }));
  const shape = faces.get(face).glyphForCodePoint(letter.codePointAt(0));
  const advance = shape.advanceWidth / font.unitsPerEm;
  const g = new ShapePath();
  for (const { command, args } of shape.path.commands) {
    if (command === 'closePath') g.currentPath.closePath();
    else if (['moveTo', 'lineTo', 'quadraticCurveTo', 'bezierCurveTo'].includes(command))
      g[command](...args.map((v) => v / font.unitsPerEm));
    else throw Error('Unknown glyph command ' + command);
  }
  const outlines = [];
  const clean = (path) => {
    const raw = path.getPoints(resolution),
      out = [];
    for (const p of raw) {
      if (!out.length || p.distanceToSquared(out.at(-1)) > 1e-10) out.push(p);
    }
    if (out.length > 1 && out[0].distanceToSquared(out.at(-1)) < 1e-10) out.pop();
    return out;
  };
  if (g.subPaths.length) {
    for (const shape of g.toShapes(false)) {
      const stroke = clean(shape),
        holes = shape.holes.map(clean);
      if (ShapeUtils.isClockWise(stroke)) stroke.reverse();
      for (const hole of holes) if (!ShapeUtils.isClockWise(hole)) hole.reverse();
      const triangles = ShapeUtils.triangulateShape(stroke, holes);
      const rings = [stroke, ...holes],
        points = rings.flat();
      // Refuse a fill that bridges a counter or a stroke intersection.
      const expected = rings.reduce((a, ring) => a + ShapeUtils.area(ring), 0);
      const actual = triangles.reduce(
        (a, tri) => a + Math.abs(ShapeUtils.area(tri.map((i) => points[i]))),
        0,
      );
      if (Math.abs(expected - actual) > 0.0002) throw Error('Outline failed triangulation: ' + key);
      outlines.push({ rings, points, triangles });
    }
  }
  const type = { outlines, advance };
  types.set(key, type);
  return type;
}
export function cast(
  frame,
  x,
  y,
  z,
  text,
  height,
  finish,
  {
    weight = 700,
    spacing = 0.13,
    depth = 0.063,
    edge = tint(finish, 0.621),
    width = null,
    resolution = 3,
  } = {},
) {
  // At smaller optical sizes DM Sans overlaps the strokes at the
  // bottom of a lowercase w. Use its display cut on mixed-case signs.
  const opticalSize = /[a-z]/.test(text) ? 40 : 32;
  const letters = Array.from(text, (ch) => curves(ch, weight, resolution, opticalSize));
  const w = letters.reduce((n, c) => n + c.advance + spacing, -spacing);
  const scale = height / 0.7;
  const unit = width ? width / w : scale;
  let start = -0.5 * w;
  for (const letter of letters) {
    const at = (p, d = 0) => [x + d, y + (p.y - 0.35) * scale, z + (p.x + start) * unit];
    for (const { rings, points, triangles } of letter.outlines) {
      for (const [a, b, c] of triangles) {
        const face = [at(points[a]), at(points[b]), at(points[c])];
        if (ShapeUtils.isClockWise([points[a], points[b], points[c]])) face.reverse();
        frame.face(face, finish);
      }
      if (depth > 0) {
        for (const loop of rings)
          for (let j = 0; j < loop.length; j++) {
            const a = loop[j],
              b = loop[(j + 1) % loop.length];
            frame.face([at(a), at(a, depth), at(b, depth), at(b)], edge);
          }
      }
    }
    start += letter.advance + spacing;
  }
  return w * unit;
}

// Two absolute, closed paths on the car's nose. Preserve the original
// curves when casting the mark into the portal or a wheel medallion.
const nose = readFileSync(new URL('../../../assets/kimi-single-seater.svg', import.meta.url), 'utf8')
  .split('<g id="nose-graphics">')[1]
  .split('</g>')[0];
const stripes = [];
for (const [, d] of nose.matchAll(/<path d="([^"]+)"/g)) {
  const shape = new ShapePath();
  for (const [, cmd, spec] of d.matchAll(/([A-Za-z])([^A-Za-z]*)/g)) {
    const args = spec.trim().split(/[ ,]+/).map(Number);
    if (cmd === 'M') shape.moveTo(...args);
    else if (cmd === 'C') shape.bezierCurveTo(...args);
    else if (cmd === 'Q') shape.quadraticCurveTo(...args);
    else if (cmd === 'L') shape.lineTo(...args);
    else if (cmd === 'Z') shape.currentPath.closePath();
    else throw Error('New SVG command in cheek ' + cmd);
  }
  const points = shape.currentPath.getPoints(5);
  if (points[0].equals(points.at(-1))) points.pop();
  if (!ShapeUtils.isClockWise(points)) points.reverse();
  stripes.push({ points, tris: ShapeUtils.triangulateShape(points, []) });
}
export function relief(frame, x, y, z, width, finish, depth = 0.065) {
  for (const { points, tris } of stripes) {
    const at = (i, q = 0) => [
      x + q,
      y + ((109 - points[i].y) * width) / 330,
      z + ((points[i].x - 170) * width) / 330,
    ];
    for (const [a, b, c] of tris) {
      const tri = [at(a), at(b), at(c)];
      if (!ShapeUtils.isClockWise([points[a], points[b], points[c]])) tri.reverse();
      frame.face(tri, finish);
    }
    for (let i = 0; i < points.length; i++) {
      const j = (i + 1) % points.length;
      frame.face([at(i), at(i, depth), at(j, depth), at(j)], tint(finish, 0.643));
    }
  }
}
