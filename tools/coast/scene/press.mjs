// The mounted sign's height is expressed on a 1000-unit wide drawing.
// Art and physical lettering share the same x-facing wall convention.
import { paint } from './kit.mjs';

export const stock = {
  kimi: 224,
  sill: 462,
  sardines: 483,
  sunny: 823,
  flowers: 435,
  oscar: 1000,
  wharf: 1000,
  race: 592,
  coast: 199,
  port: 452,
  tao: 561,
  fetch: 431,
  july: 1364,
  books: 1090,
  freight: 306,
  cheek: 704,
};
export function printed(
  p,
  x,
  y,
  z,
  w,
  name,
  { rough = 0.75, wear = 0.354, glow = 0.034, colour = 'ffffff', height = 0 } = {},
) {
  const id = Object.keys(stock).indexOf(name);
  if (id < 0) throw Error('Unknown print ' + name);
  const h = height || (w * stock[name]) / 1000;
  const finish = paint(colour, 48 + id, rough, wear, 0, glow);
  const a = z - w * 0.5,
    b = z + w * 0.5,
    base = y - h * 0.5,
    top = y + h * 0.5;
  p.face(
    [
      [x, base, a],
      [x, base, b],
      [x, top, b],
      [x, top, a],
    ],
    finish,
    {
      uv: [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
    },
  );
  return h;
}
