// Paired low-discrepancy points in a seven-bladed iris, rounded at
// wide apertures. Sample the whole lens independently of the order in
// which cars and transparent objects are drawn.
const { cos, sin, sqrt, min, max, PI } = Math;
const golden = PI * (3 - sqrt(5));
function fraction(i) {
  let v = 0;
  for (let k = 0.5; i; i >>= 1, k *= 0.5) if (i & 1) v += k;
  return v;
}
export function iris(i, stop) {
  const n = i >> 1;
  const a = n * golden;
  const b = ((a + PI / 7) % ((2 * PI) / 7)) - PI / 7;
  const corner = cos(PI / 7) / cos(b);
  const shape = 1 - min(1, stop * 0.15) * (1 - corner);
  const r = sqrt(fraction(n + 1)) * shape * (i % 2 ? -1 : 1);
  return [cos(a) * r, sin(a) * r];
}
export function opening(mm, plane, stop) {
  if (!stop) return 0;
  const focal = mm * 0.001;
  const circle = (0.5 * focal * plane) / (stop * max(0.01, plane - focal));
  // Limit the blur at infinity on very long lenses. Do not clip through
  // cockpit glass or ask a phone to resolve a hundred-pixel specular disc.
  return min(circle, 0.081, (0.00054 * plane) / focal);
}
export function expose(camera, mm, plane, stop, index) {
  const radius = opening(mm, plane, stop);
  if (!radius) return;
  const [x, y] = iris(index, stop);
  const dx = radius * x,
    dy = radius * y;
  camera.translateX(dx);
  camera.translateY(dy);
  // Translate the pupil and shift the film in opposite directions.
  // Every point on the focus plane projects to the same pixel.
  const p = camera.projectionMatrix.elements;
  p[8] -= (p[0] * dx) / plane;
  p[9] -= (p[5] * dy) / plane;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.updateMatrixWorld();
}
