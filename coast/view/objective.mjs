// A fictional symmetric photographic objective. All distances in mm.
// Each row specifies signed radius, axial thickness, index after the
// interface, clear radius and the coating's design wavelength (nm).
// A radius of zero marks the diaphragm.
export const prescription = [
  [22.1, 4.8, 1.693, 14.6, 531],
  [81.2, 0.41, 1, 14.1, 489],
  [18.6, 5.62, 1.632, 12.63, 541],
  [92.4, 1.68, 1.787, 10, 0],
  [14.81, 5.23, 1, 8.73, 569],
  [0, 5.52, 1, 1.842, 0],
  [-14.52, 1.53, 1.759, 8.38, 590],
  [74, 5.49, 1.642, 10.76, 0],
  [-18.5, 0.74, 1, 12.35, 545],
  [-92.95, 4.32, 1.693, 13.2, 499],
  [-23.35, 0, 1, 13.61, 536],
];

export function trace(surfaces, back = -1, forward = -1) {
  // The first component is height above the optical axis. The second
  // measures slope in the same global coordinate system on both legs.
  let a = 1,
    b = 0,
    c = 0,
    d = 1;
  let direction = 1,
    path = 0;
  const pupils = [];
  for (let i = 0; i < surfaces.length; i += direction) {
    const [r, t, index, extent] = surfaces[i];
    const n = i === 0 ? 1 : surfaces[i - 1][2];
    pupils.push({ a, b, extent, i, stop: r === 0 });
    if (r !== 0) {
      const reflect = (path === 0 && i === back) || (path === 1 && i === forward);
      const ratio = direction === 1 ? n / index : index / n;
      const change = (reflect ? -2 : ratio - 1) / r;
      const scale = reflect ? -1 : ratio;
      c = change * a + scale * c;
      d = change * b + scale * d;
      if (reflect) {
        direction *= -1;
        path++;
      }
    }
    const travel = direction > 0 ? t : -surfaces[i - 1][1];
    a += c * travel;
    b += d * travel;
  }
  return { a, b, c, d, pupils };
}

export function focus(spec = prescription) {
  const result = spec.map((element) => element.slice());
  const { a, c } = trace(result);
  result.at(-1)[1] -= a / c;
  return result;
}

// Single quarter-wave coating at normal incidence. Front and rear
// incidence have the same reflectance here. Ignore polarization.
export function coating(glass, design, lambda, layer = 1.38) {
  const a = (1 - layer) / (1 + layer);
  const b = (layer - glass) / (layer + glass);
  const phase = 2 * a * b * Math.cos((Math.PI * design) / lambda);
  return (a * a + b * b + phase) / (1 + a * a * b * b + phase);
}

const band = [627, 536, 457];
export function paths(objective = focus()) {
  const { b: focal } = trace(objective);
  const tint = objective.map((surface, i) => {
    const glass = Math.max(surface[2], objective[i - 1]?.[2] ?? 1);
    return band.map((w) => coating(glass, surface[4], w));
  });
  const paths = [];
  for (let i = 1; i < objective.length; i++)
    for (let j = 0; j < i; j++) {
      if (!objective[i][4] || !objective[j][4]) continue;
      const { a, b, pupils } = trace(objective, i, j);
      const frames = pupils
        .map((ray) => ({
          at: (b - (a * ray.b) / ray.a) / focal,
          extent: Math.abs((a * ray.extent) / ray.a) / focal,
          stop: ray.stop,
        }))
        .sort((x, y) => x.extent - y.extent);
      // The centres of all the possible stops lie on a line through the
      // optical axis. Find the maximum incident slope with any overlap.
      let range = Infinity;
      for (let m = 0; m < frames.length; m++) {
        const u = frames[m];
        for (let n = 0; n < m; n++) {
          const v = frames[n];
          range = Math.min(range, (u.extent + v.extent) / Math.abs(u.at - v.at));
        }
      }
      // Suppress stops whose entire projected area encloses a smaller
      // stop for every possible angle of incidence in the shot.
      const visible = frames.filter(
        (v, k) => !frames.slice(0, k).some((u) => u.extent + Math.abs(v.at - u.at) * range <= v.extent),
      );
      const loss = tint[i].map((r, k) => r * tint[j][k]);
      paths.push({ i, j, range, frames: visible, loss, gain: 1 / (a * a) });
    }
  return paths;
}
