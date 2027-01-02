// Road stations for the stone overlook and the crest on the gravel
// approach to the lighthouse. Only a real car can startle the birds.
// Recording the time once lets a slow driver or a camera stay to watch.
export const roosts = [
  [1753.4, 1756.9, 1758.7],
  [3343.44, 3345.87, 3348.16, 3350.54, 3352.91, 3355.3],
];
export function disturb(flights, pack, t) {
  for (let i = 0; i < roosts.length; i++) {
    if (flights[i] !== Infinity) continue;
    const points = roosts[i];
    for (const c of pack) {
      if (c.ghost || c.staged) continue;
      const distance = 22 + Math.min(50, c.speed) * 0.834;
      const s = c.frame.s;
      if (s < points[0] - distance || s > points[points.length - 1] + distance) continue;
      flights[i] = t;
      break;
    }
  }
}
