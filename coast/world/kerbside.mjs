export { boundary, edgeStyle, sections } from '../core/boundary.mjs';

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
