// Artist-designed visor. Calculate the change from Honey to Seafoam
// offline for one nonabsorbing coating stack. No spectral shader or new
// sampler. Approximate broadband illumination by a 6504 K black body and
// balance each channel against a perfect mirror. Nanometres throughout.
//
// Wyman, Sloan & Shirley 2013, eq. 4, table 1, CIE 1931 observer fit.
// https://jcgt.org/published/0002/02/01/
// Byrnes 2016, plane waves through thin films, Fresnel sign convention.
// https://arxiv.org/abs/1603.02720
const index = [1, 1.39, 2.27, 1.39, 2.27, 1.586];
const thickness = [0, 232.92, 169.09, 168.86, 94.94];

function light(w) {
  const band = (gain, center, l, r) => {
    const t = (w - center) * (w < center ? l : r);
    return gain * Math.exp(-0.5 * t * t);
  };
  const x =
    band(0.362, 442, 0.0624, 0.0374) + band(1.056, 599.8, 0.0264, 0.0323) - band(0.065, 501.1, 0.049, 0.0382);
  const y = band(0.821, 568.8, 0.0213, 0.0247) + band(0.286, 530.9, 0.0613, 0.0322);
  const z = band(1.217, 437, 0.0845, 0.0278) + band(0.681, 459, 0.0385, 0.0725);
  const power = 1 / ((w * 0.001) ** 5 * Math.expm1(14387770 / (w * 6504)));
  return [
    3.2406 * x - 1.5372 * y - 0.4986 * z,
    -0.9689 * x + 1.8758 * y + 0.0415 * z,
    0.0557 * x - 0.204 * y + 1.057 * z,
  ].map((a) => a * power);
}

export function coating(cosine) {
  // Snell's law with incident index one. Components parallel to the
  // surface are conserved. The phase comes from the normal component.
  const q = index.map((n) => Math.sqrt(n * n - 1 + cosine * cosine));
  const phase = q.map((n, i) => 4 * Math.PI * n * thickness[i]);
  const fresnel = (p) => {
    const k = q.map((a, i) => (p ? a / (index[i] * index[i]) : a));
    return thickness.map((_, i) => (k[i] - k[i + 1]) / (k[i] + k[i + 1]));
  };
  const s = fresnel(false);
  const p = fresnel(true);
  function polar(r, lambda) {
    // Add one interface at a time, from the substrate back toward air.
    // With A the accumulated complex amplitude and e the round trip
    // phase of this layer, A' = (r + e A) / (1 + r e A).
    let re = r.at(-1),
      im = 0;
    for (let i = r.length - 2; i >= 0; --i) {
      const phi = phase[i + 1] / lambda;
      const a = re * Math.cos(phi) - im * Math.sin(phi);
      const b = re * Math.sin(phi) + im * Math.cos(phi);
      const u = 1 + r[i] * a,
        v = r[i] * b;
      const inv = 1 / (u * u + v * v);
      re = ((r[i] + a) * u + b * v) * inv;
      im = (b * u - (r[i] + a) * v) * inv;
    }
    return re * re + im * im;
  }
  const response = [0, 0, 0],
    white = [0, 0, 0];
  for (let w = 380; w <= 780; w++) {
    const gain = 0.5 * (polar(s, w) + polar(p, w));
    light(w).forEach((v, i) => {
      response[i] += v * gain;
      white[i] += v;
    });
  }
  return response.map((c, i) => c / white[i]);
}

export function visorRamp() {
  return Array.from({ length: 64 }, (_, i) =>
    coating(i / 63).map((c) => Math.round(Math.min(1, Math.max(0, c)) * 255)),
  );
}
