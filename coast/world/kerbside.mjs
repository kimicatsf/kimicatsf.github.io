import { boundary, edgeStyle, sections } from '../core/boundary.mjs';
export { boundary, edgeStyle, sections };
export function panelCount(start, end, style) {
  const spacing = style.blocks ? 1.7 : style.wall ? 3.87 : style.timber ? 2.71 : style.wood ? 2.03 : 2.46;
  return Math.ceil((end - start) / spacing);
}
// Split wide posts on tight radii. In particular the inner hairpin has
// less length available for the same change in yaw.
export function panelDivisions(road, s, size) {
  const radius = Math.max(
    Math.abs(road.frame(s + size * 0.5).k),
    Math.abs(road.frame(s).k),
    Math.abs(road.frame(s + size).k),
  );
  return Math.ceil(Math.max(1, size * Math.sqrt(radius / 0.082)));
}

// Sample the actual chord supporting a trackside object. The analytic
// edge runs through the rail endpoints, but not through the flat boards.
export function cap(road, s, side, out) {
  const list = sections(side);
  let j = list.length - 1;
  while (j > 0 && list[j][0] > s) j--;
  const [start, name] = list[j],
    end = list[j + 1]?.[0] ?? road.length;
  const style = edgeStyle[name],
    height = railHeight(style);
  const size = (end - start) / panelCount(start, end, style);
  const base = start + size * Math.floor((s - start) / size);
  const step = size / panelDivisions(road, base, size);
  const pos = base + step * Math.floor((s - base) / step);
  const a = edge(road, pos, side).at(out, height);
  const b = edge(road, pos + step, side).at(out, height);
  const u = (s - pos) / step;
  const x = b[0] - a[0],
    y = b[1] - a[1],
    z = b[2] - a[2];
  return {
    x: a[0] + x * u,
    y: a[1] + y * u,
    z: a[2] + z * u,
    bank: Math.atan2(y, Math.hypot(x, z)),
    az: Math.atan2(z, x),
  };
}

export function railHeight(style) {
  return style.wall || (style.timber ? 0.91 : style.rails === 1 ? 0.796 : 0.418 + (style.rails - 1) * 0.321);
}

export function occlusion(style) {
  return style.wall ? (style.blocks ? 0.62 : 0.67) : style.timber ? 0.39 : 0.29 + 0.083 * style.rails;
}

export function edge(road, s, side) {
  const f = road.frame(s);
  const d = side > 0 ? f.right : -f.left;
  const change = (side > 0 ? f.dright : -f.dleft) / Math.max(0.22, 1 - f.k * d);
  const a = road.at(s, d, f);
  const norm = 1 / Math.sqrt(1 + change * change);
  const fx = (a.fx - a.fz * change) * norm,
    fz = (a.fz + a.fx * change) * norm;
  const rx = -fz * side,
    rz = fx * side;
  function at(out, h, along = 0) {
    return [a.px + rx * out + along * fx, a.h + h, a.pz + rz * out + along * fz];
  }
  return { s, side, x: a.px, z: a.pz, y: a.h, fx, fz, rx, rz, at };
}
