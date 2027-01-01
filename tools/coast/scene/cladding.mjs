// Low-rise fronts have variable bay spacing and a whole number of
// floors. Map them in courses, not metres, so a window can't wrap
// around the corner or end halfway through a parapet.
import { randomStream } from '../../../coast/core/math.mjs';
import { paint, tint } from './kit.mjs';

const pitch = [2.86, 3.63, 3.32, 3.51, 2.62, 4.85, 4.03];
const story = [3.21, 3.04, 3.46, 3.7, 4.12, 4.27, 3.52];
const trim = paint('ab9d88');
const mechanical = ['908b7d', '6b6864', '676c6a', 'b8b2a9'].map((c) => paint(c));

export function panel(p, w, h, d, bottom, wall, roof, family, value, base = 0) {
  const x = w * 0.5,
    z = d * 0.5;
  const corners = [
    [x, -z],
    [-x, -z],
    [-x, z],
    [x, z],
  ];
  const level = Math.max(1, Math.round((h - base) / story[family]));
  const low = (level * (bottom - base)) / (h - base);
  const spacing = pitch[family] * (0.906 + 0.19 * value);
  for (let side = 0; side < 4; side++) {
    const [a, b] = corners[side];
    const [u, v] = corners[(side + 1) % 4];
    const cols = Math.max(1, Math.round((side % 2 ? d : w) / spacing));
    const surface = wall.surface.slice();
    surface[3] = Math.round(value * 255);
    surface[4] = family + 19;
    surface[5] = cols;
    surface[6] = level;
    p.face(
      [
        [a, bottom, b],
        [u, bottom, v],
        [u, h, v],
        [a, h, b],
      ],
      { surface, repeat: 1 },
      {
        uv: [
          [0, low],
          [cols, low],
          [cols, level],
          [0, level],
        ],
        ao: [0.58, 0.58, 1, 1],
      },
    );
  }
  p.face(
    corners.map(([a, b]) => [a, h, b]),
    roof,
  );
}

function seed(p) {
  const [x, y, z] = p.o;
  return Math.imul(Math.round(x * 81), 3119) ^ Math.imul(Math.round(z * 60), 1361) ^ Math.round(y * 10);
}

export function apartments(p, h, w, d, wall, cap, bottom) {
  const r = randomStream(seed(p));
  const home = wall.surface[4] === 16;
  const high = h > 32;
  const family = home ? [0, 1, 6, 0, 2] : high ? [2, 3, 4, 5, 2, 3] : [3, 2, 4, 5, 0, 4];
  const kind = family[Math.floor(r() * family.length)];
  const tone = tint(wall, (home ? 0.811 : 0.74) + r() * 0.288);
  panel(p, w, h, d, bottom, tone, cap, kind, r());
  const coast = p.o[2] < 1800;
  // Raised lift rooms, small groups of HVAC boxes and occasional flues.
  if (coast || high) {
    const x0 = (r() - 0.5) * w * 0.48;
    const z0 = (r() - 0.5) * d * 0.46;
    const n = 1 + Math.floor(r() * 3);
    const unit = mechanical[Math.floor(4 * r())];
    for (let i = 0; i < n; i++) {
      const height = 0.55 + 1.56 * r();
      const x = x0 + (i - (n - 1) * 0.5) * Math.min(4.65, w * 0.22);
      p.box(x, h + height * 0.48, z0, Math.min(w * 0.198, 1.56 + r() * 2.38), height, 1.3 + r() * 2.9, unit);
    }
    if (r() < 0.243) p.box(-w * 0.26, h + 2.8, -d * 0.33, 0.49, 6.1, 0.49, trim);
    if (r() < 0.48) {
      const y = 1.35 + r() * 0.76;
      p.box(-w * 0.29, h + 0.5 * y, d * 0.28, w * 0.323, y, d * 0.28, r() < 0.5 ? tone : cap);
    }
    if (high && kind !== 3 && r() < 0.67) {
      const w2 = w * 0.205;
      for (const s of [-1, 1])
        panel(
          p.pivot(s * w * 0.33, 0, -d * 0.5),
          w2,
          h * (0.87 + r() * 0.11),
          d * 0.26,
          bottom,
          tone,
          cap,
          kind,
          r(),
        );
    }
  }
}
