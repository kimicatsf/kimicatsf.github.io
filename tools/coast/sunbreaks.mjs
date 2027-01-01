// Convert the measured upper hemisphere to a mobile colour plate and
// a plan view of the broken cloud layer. The source is a few pixels
// wide and must be taken out of the plate before the clouds can move.
import { smooth, mix, sat } from '../../coast/core/math.mjs';

export function highClouds(rgb, w, h, save) {
  const x0 = 2437.5,
    y0 = 479.5;
  if (w !== 4096 || h !== 2048) throw Error('Calibrated to the Kloofendal 48-degree 4K exposure');
  const rad = (2 * Math.PI) / w;
  const elevation = Math.PI / 2 - y0 * rad;
  const tint = [0.346, 0.538, 1.106];
  const n = 768,
    span = 2.65;
  const projection = Buffer.alloc(3 * n * n);
  const sky = Buffer.alloc((3 * w * h) / 2);
  // Distance from the captured disc measured on the unit sphere.
  // Interpolate into the clear side of the plate so a second bright
  // source cannot drift out of alignment with the directional light.
  const s = Math.sin(elevation),
    c = Math.cos(elevation);
  for (let j = 0; j < h / 2; j++) {
    const e = Math.PI / 2 - (j + 0.5) * rad;
    const a = s * Math.sin(e),
      b = c * Math.cos(e);
    for (let i = 0; i < w; i++) {
      const k = j * w + i;
      const angle = Math.sqrt(Math.max(0, 2 - 2 * (a + b * Math.cos((i + 0.5 - x0) * rad))));
      // Blue ambient light in the forward scattering lobe can be
      // many stops brighter than the rest of the blue sky.
      const far = smooth(0.036, 0.098, angle);
      const attenuation = mix(0.91, 1, smooth(0.08, 0.239, angle));
      for (let channel = 0; channel < 3; channel++) {
        const source = rgb[k * 4 + channel];
        const l = mix(tint[channel], source, far) * attenuation;
        rgb[k * 4 + channel] = l;
        sky[k * 3 + channel] = Math.round(sat(Math.log2(1 + l * 8) / 7) * 255);
      }
    }
  }
  // Use the red-to-blue ratio so that a grey cloud and the sunlit edge
  // of a white cloud will both attenuate the sun. Integrate the footprint
  // of the solar disc over the layer, not just its centre ray.
  function transmission(right, along) {
    const d = along + c / s;
    const u = x0 + Math.atan2(right, d) / rad;
    const v = Math.atan(Math.hypot(d, right)) / rad;
    const j = Math.floor(v),
      i = (Math.floor(u) + w) % w;
    const index = (j * w + i) * 4;
    const r = rgb[index],
      b = rgb[index + 2];
    return smooth(0.126, 0.52, (b - r) / Math.max(0.013, b));
  }
  for (let y = 0; y < n; y++) {
    const along = ((n - y - 0.5) / n - 0.5) * span;
    for (let x = 0; x < n; x++) {
      const right = ((x + 0.5) / n - 0.5) * span;
      let mask = 0;
      for (let i = 0; i < 21; i++) {
        const offset = 0.009 * Math.sqrt((i + 0.5) / 21);
        const a = i * 2.399963;
        mask += transmission(right + offset * Math.cos(a), along + offset * Math.sin(a) * 1.39);
      }
      const base = 3 * (y * n + x);
      projection.fill(Math.round((255 * mask) / 21), base, base + 3);
    }
  }
  save('sunbreaks', projection, n, n, 94);
  save('tide', sky, w, h / 2, 91);
}
