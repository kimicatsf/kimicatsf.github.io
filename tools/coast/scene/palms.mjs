// Use the same station list for the planting survey and the tree wells.
export function* waterfrontPalms() {
  for (let s = 2010; s < 2396; s += 19.6) {
    if (s > 2162 && s < 2212) continue;
    // The gap on approach lines up with the observation wheel.
    yield [Math.abs(s - 2108) < 0.1 ? 2199 : s, -14.5];
  }
  for (let s = 2016; s < 2379; s += 29.5) {
    if ((s > 2085 && s < 2135) || (s > 2228 && s < 2261)) continue;
    yield [s, 14.43];
  }
}
