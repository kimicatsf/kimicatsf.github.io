import * as T from '../vendor/engine.mjs';
import { WIDTH, HEIGHT, PAGES, ROWS, PX } from '../core/transfer.mjs';

// Keep physics, stored marks and replay at full resolution. On a
// compact device average each 2 x 2 cell before uploading to the GPU.
// Preserve a complete filtered pixel above and below each layer.
function shrink(field, y, out, offset, pair) {
  field.copyRow(y, pair, 0);
  field.copyRow(y + 1, pair, WIDTH);
  for (let i = 0; i < WIDTH; i += 2) {
    const sum = pair[i] + pair[i + 1] + pair[WIDTH + i] + pair[WIDTH + i + 1];
    out[offset++] = (sum + 2) >> 2;
  }
}

// Cache only the pages and gutters that changed. A seek restores tile
// references in Transfer, so no stale rubber can cross a replay cut.
export class Imprint {
  constructor(road, compact = false) {
    const stride = compact ? 2 : 1;
    this.pair = compact ? new Uint8Array(2 * WIDTH) : null;
    const w = WIDTH / stride,
      h = HEIGHT / stride;
    const bytes = new Uint8Array(w * (h + 2) * PAGES).fill(128);
    const texture = (this.map = new T.DataArrayTexture(bytes, w, h + 2, PAGES));
    texture.format = T.RedFormat;
    texture.minFilter = texture.magFilter = T.LinearFilter;
    this.initialized = false;
    texture.onUpdate = () => {
      this.initialized = true;
    };
    texture.needsUpdate = true;
    this.layout = new T.Vector4(0.5, PX / WIDTH, ROWS / stride / road.length, h);
    this.saved = Array(PAGES).fill(null);
    this.versions = new Uint32Array(PAGES);
    this.field = null;
    this.revision = -1;
  }
  sync(field) {
    if (field === this.field && field.revision === this.revision) return;
    this.field = field;
    this.revision = field.revision;
    const map = this.map;
    const { data: bytes, width: w, height: pitch } = map.image;
    const perPage = w * pitch;
    let changed = false;
    for (let k = 0; k < PAGES; k++) {
      const block = field.blocks[k];
      const last = this.saved[k];
      if (last === block && this.versions[k] === block.revision) continue;
      this.saved[k] = block;
      this.versions[k] = block.revision;
      if (!last && !block.revision) continue;
      changed = true;
      const start = k * perPage + w;
      for (let j = 0; j < pitch - 2; j++) {
        if (this.pair) shrink(field, k * HEIGHT + 2 * j, bytes, start + j * w, this.pair);
        else field.copyRow(k * HEIGHT + j, bytes, start + j * w);
      }
      const before = (k + PAGES - 1) % PAGES,
        after = (k + 1) % PAGES;
      bytes.copyWithin((before + 1) * perPage - w, start, start + w);
      bytes.copyWithin(after * perPage, start + (pitch - 3) * w, start + (pitch - 2) * w);
      if (this.initialized) {
        map.addLayerUpdate(k);
        map.addLayerUpdate(before);
        map.addLayerUpdate(after);
      }
    }
    if (changed) map.needsUpdate = true;
  }
}

export const contactPrint = /*glsl*/ `
uniform highp sampler2DArray marks;
uniform vec4 printLayout;
float readMarks(float s,float d){
  float row=s*printLayout.z;
  float page=floor(row/printLayout.w);
  vec3 coord=vec3(printLayout.x+d*printLayout.y,(1.+row-page*printLayout.w)/(printLayout.w+2.),mod(page,${PAGES}.));
  return (texture(marks,coord).r*255.-128.)/128.;
}
`;
