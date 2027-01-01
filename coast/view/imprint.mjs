import * as T from '../vendor/engine.mjs';
import { WIDTH, HEIGHT, PAGES, ROWS, PX } from '../core/transfer.mjs';

const pitch = HEIGHT + 2;
const perPage = pitch * WIDTH;

// Cache only the pages and gutters that changed. A seek restores tile
// references in Transfer, so no stale rubber can cross a replay cut.
export class Imprint {
  constructor(road) {
    const bytes = new Uint8Array(perPage * PAGES).fill(128);
    const texture = (this.map = new T.DataArrayTexture(bytes, WIDTH, pitch, PAGES));
    texture.format = T.RedFormat;
    texture.minFilter = texture.magFilter = T.LinearFilter;
    this.initialized = false;
    texture.onUpdate = () => {
      this.initialized = true;
    };
    texture.needsUpdate = true;
    this.layout = new T.Vector4(0.5, PX / WIDTH, ROWS / road.length, HEIGHT);
    this.saved = Array(PAGES).fill(null);
    this.versions = new Uint32Array(PAGES);
    this.field = null;
    this.revision = -1;
  }
  sync(field) {
    if (field === this.field && field.revision === this.revision) return;
    this.field = field;
    this.revision = field.revision;
    const map = this.map,
      bytes = map.image.data;
    let changed = false;
    for (let k = 0; k < PAGES; k++) {
      const block = field.blocks[k];
      const last = this.saved[k];
      if (last === block && this.versions[k] === block.revision) continue;
      this.saved[k] = block;
      this.versions[k] = block.revision;
      if (!last && !block.revision) continue;
      changed = true;
      for (let j = 0; j < HEIGHT; j++) field.copyRow(k * HEIGHT + j, bytes, k * perPage + (j + 1) * WIDTH);
      const before = (k + PAGES - 1) % PAGES,
        after = (k + 1) % PAGES;
      field.copyRow(k * HEIGHT, bytes, before * perPage + (HEIGHT + 1) * WIDTH);
      field.copyRow((k + 1) * HEIGHT - 1, bytes, after * perPage);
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
