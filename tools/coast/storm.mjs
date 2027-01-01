// The catchment and the audible rain use the same design storm.
export const MILLIMETRES_PER_HOUR = 22;

// Marshall–Palmer spectrum with an Atlas-type sea-level fall velocity.
// Integrate once here, then emit the larger, individually audible drops
// as a few bins. The finer end contributes to the continuous noise bed.
// Normalizing by the vertical volume flux keeps the total water budget.
export function rainBands(rate = MILLIMETRES_PER_HOUR) {
  const slope = 4.1 * rate ** -0.21;
  const bins = Array.from({ length: 12 }, () => ({ n: 0, diameter: 0, fall: 0 }));
  let water = 0;
  for (let i = 0; i < 5000; i++) {
    const d = (i + 0.5) * 0.001; // mm
    const n = 8000 * Math.exp(-slope * d) * 0.001; // drops per cubic metre
    const fall = Math.max(0, 9.65 - 10.3 * Math.exp(-0.6 * d)); // m/s
    water += (n * Math.PI * d ** 3 * fall * 0.0036) / 6;
    if (i < 800) continue;
    const band = bins[Math.floor((i - 800) / 350)];
    band.n += n;
    band.diameter += n * d;
    band.fall += n * fall;
  }
  return bins.map(({ n, diameter, fall }) => [(n * rate) / water, diameter / n, fall / n]);
}
