// Dry gravel. Loaded tires clear a loose skin, exposing more of the
// compact base. Each event gets its own field. It lives in circuit
// coordinates and wraps through the join to asphalt, including in reverse.
import { clamp, mix, smooth } from './math.mjs';

export const ACROSS = 160,
  ROWS = 2208, // Whole 32-row blocks spanning both joins, including run-in.
  SX = 8,
  SY = 2,
  RUN_IN = 16;
const LINES = 32,
  BYTES = ACROSS * LINES,
  BLOCKS = ROWS / LINES;
const clean = new Uint8Array(BYTES);
const { abs, min, floor, round } = Math;

export class Sweep {
  constructor(road) {
    this.offset = road.gravel - RUN_IN;
    if ((road.length - this.offset + RUN_IN) * SY > ROWS) throw Error('Short gravel map');
    this.length = road.length;
    this.revision = 0;
    this.blocks = Array(BLOCKS).fill(clean);
    this.owned = new Uint8Array(BLOCKS);
  }
  // One snapshot shares all untouched strips with the last. A chase
  // replay need only retain new strips where wheels passed in three seconds.
  checkpoint() {
    this.owned.fill(0);
    return this.blocks.slice();
  }
  restore(stamp) {
    this.blocks = stamp.slice();
    this.owned.fill(0);
    this.revision++;
  }
  copy(bytes) {
    for (let i = 0; i < BLOCKS; i++) bytes.set(this.blocks[i], i * BYTES);
  }
  longitudinal(s) {
    return (s + (s < this.length * 0.5 ? this.length : 0) - this.offset) * SY - 0.5;
  }
  read(s, d) {
    const y = this.longitudinal(s);
    const x = d * SX + ACROSS * 0.5 - 0.5;
    if (x < 0 || x >= ACROSS - 1 || y < 0 || y >= ROWS - 1) return 0;
    const i = floor(x),
      j = floor(y);
    const a = this.blocks[j >> 5],
      b = this.blocks[(j + 1) >> 5];
    const at = (j & 31) * ACROSS + i,
      below = ((j + 1) & 31) * ACROSS + i;
    return mix(mix(a[at], a[at + 1], x - i), mix(b[below], b[below + 1], x - i), y - j) / 255;
  }
  // Elapsed time alone cannot leave tracks. Integrate tire travel, normal
  // load, sliding distance and gravel content. A standing start can churn
  // the loose top layer. A parked or airborne wheel changes nothing.
  contact(w, dt) {
    const g = w.ground;
    if (g.gravel <= 0.003 || w.load < 64) return;
    const along = abs(w.u),
      slide = w.scrub;
    const travel = dt * min(81, along + slide * 0.69);
    if (travel < 0.003) return;
    const load = clamp(w.load / 3210, 0.01, 1.46);
    const power =
      travel * SY * g.gravel * (1 - 0.662 * g.shoulder) * (0.134 + min(0.125, slide * 0.017)) * load;
    const x = g.d * SX + ACROSS * 0.5 - 0.5,
      y = this.longitudinal(g.s);
    if (x < 1 || x >= ACROSS - 2 || y < 0 || y >= ROWS - 1) return;
    const u = floor(x),
      v = floor(y);
    for (let j = v; j <= v + 1; j++) {
      const t = power * (1 - abs(j - y));
      if (t < 0.00195) continue;
      const block = j >> 5;
      let bytes = this.blocks[block];
      const row = (j & 31) * ACROSS;
      for (let i = u - 1; i <= u + 2; i++) {
        const k = row + i;
        const f = 1 - smooth(0.48, 1.693, abs(x - i));
        const q = bytes[k];
        const amount = min(255 - q, round((255 - q) * t * f));
        if (!amount) continue;
        if (!this.owned[block]) {
          this.blocks[block] = bytes = bytes.slice();
          this.owned[block] = 1;
        }
        bytes[k] = q + amount;
        this.revision++;
      }
    }
  }
}
