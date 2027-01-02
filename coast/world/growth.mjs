import * as T from '../vendor/engine.mjs';

// At the switch to a coarser mesh each surface ends on its counterpart.
// Surplus branchlets close to their axes while the stronger sprays expand.
// Only ring and row counts travel over the network.
function couple(fine, coarse) {
  const high = fine.g.attributes.position.array,
    low = coarse.g.attributes.position.array;
  const h = fine.flags.blocks,
    l = coarse.flags.blocks;
  const ao = fine.g.attributes.axisAO,
    ao2 = coarse.g.attributes.axisAO;
  const target = new Float32Array((high.length / 3) * 4);
  let dst = 0,
    src = 0,
    part = 0;
  for (const item of h) {
    const a = Math.abs(item),
      b = item > 0 ? l[part++] : 0;
    const u = a % 32,
      v = Math.floor(a / 32),
      su = b % 32,
      sv = Math.floor(b / 32);
    for (let r = 0; r < v; r++) {
      const f = (r / (v - 1)) * (sv - 1),
        bottom = Math.floor(f),
        top = Math.min(bottom + 1, sv - 1);
      const t = f - bottom;
      for (let c = 0; c < u; c++) {
        const i = dst + r * u + c;
        if (item < 0) {
          const start = dst + (u === 2 ? 0 : r * u),
            count = u === 2 ? 2 : u - 1;
          for (let j = 0; j < count; j++)
            for (let k = 0; k < 3; k++) target[4 * i + k] += high[3 * (start + j) + k] / count;
          target[4 * i + 3] = ao.getW(i);
        } else {
          const col = Math.round(((su - 1) * c) / (u - 1));
          const first = src + bottom * su + col,
            last = src + top * su + col;
          for (let k = 0; k < 3; k++)
            target[4 * i + k] = (1 - t) * low[3 * first + k] + t * low[3 * last + k];
          target[4 * i + 3] = (1 - t) * ao2.getW(first) + t * ao2.getW(last);
        }
      }
    }
    dst += u * v;
    src += su * sv;
  }
  if (dst * 3 !== high.length || src * 3 !== low.length || part !== l.length)
    throw Error('Unpaired specimen ' + fine.name);
  return target;
}

export function connectSprays(specimens) {
  for (let i = 0; i < specimens.length; i += 2) {
    const fine = specimens[i],
      coarse = specimens[i + 1];
    if (fine.g.attributes.retreat) continue;
    fine.g.setAttribute('retreat', new T.BufferAttribute(couple(fine, coarse), 4));
    // Its interpolation weight is zero. Alias an existing buffer.
    coarse.g.setAttribute('retreat', coarse.g.attributes.axisAO);
  }
}
