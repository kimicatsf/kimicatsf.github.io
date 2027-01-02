// Decode the actual shipped plates via the game's texture path. The
// file is lossless because even the smallest freckles cover six pixels.
import assert from 'node:assert/strict';
import { visit } from './browser.mjs';

await visit(
  async (page) => {
    const plates = await page.evaluate(async () => {
      const { layers } = await import('/coast/view/stage.mjs');
      const atlas = await layers('expressions.webp', 5);
      const { data, width: w, height: h, depth } = atlas.image;
      function shapes(tile, channel) {
        const ink = new Uint8Array(w * h);
        for (let i = 0; i < ink.length; i++) ink[i] = +(data[(tile * ink.length + i) * 4 + channel] >= 127);
        const parts = [];
        for (let i = 0; i < ink.length; i++)
          if (ink[i]) {
            const queue = [i];
            let x = 0,
              y = 0;
            ink[i] = 0;
            for (const pos of queue) {
              const u = pos % w,
                v = Math.floor(pos / w);
              x += u;
              y += v;
              for (let a = Math.max(0, u - 1); a <= Math.min(w - 1, u + 1); a++) {
                for (let b = Math.max(0, v - 1); b <= Math.min(h - 1, v + 1); b++) {
                  const q = b * w + a;
                  if (ink[q]) {
                    ink[q] = 0;
                    queue.push(q);
                  }
                }
              }
            }
            const n = queue.length;
            if (n >= 4) parts.push({ x: x / n, y: y / n, n });
          }
        return parts;
      }
      const tiles = Array.from({ length: depth }, (_, i) => [0, 1, 2].map((channel) => shapes(i, channel)));
      atlas.dispose();
      return { w, h, tiles };
    });
    const { w, h, tiles } = plates;
    assert.deepEqual([w, h, tiles.length], [192, 192, 5]);
    const paired = (shapes) => {
      assert.equal(shapes.length, 2);
      assert.equal(shapes.filter((p) => p.x < w / 2).length, 1);
    };
    for (const index of [0, 1]) {
      const [eyes, irises, glints] = tiles[index];
      for (const pair of [eyes, irises, glints]) paired(pair);
      for (const point of glints) assert.ok(point.n > 45 && point.y > h * 0.54);
      for (const point of irises) assert.ok(point.n > 245 && point.y > h * 0.5);
      const [ink, , pink] = tiles[3 + index];
      assert.equal(pink.length, index);
      if (index) assert.ok(pink[0].n > 195 && pink[0].y < h * 0.41);
      const dots = ink.filter((p) => p.y > h * 0.425);
      const whiskers = ink.filter((p) => Math.abs(p.x - w * 0.5) > 25);
      assert.equal(whiskers.length, 4);
      assert.equal(dots.length, 6 * index);
      for (const side of [-1, 1])
        assert.equal(dots.filter((p) => (p.x - w * 0.5) * side > 0).length, index * 3);
    }
    const [stripes, rosettes] = tiles[2];
    paired(stripes.filter((p) => p.y > h * 0.65));
    paired(stripes.filter((p) => p.y < h * 0.6));
    assert.equal(rosettes.length, 18);
    console.log(
      "Kimi's micro and small eyes, glints, whiskers, freckles and coat survived the browser decode",
    );
  },
  { html: '<!doctype html><title>Face plates</title>' },
);
