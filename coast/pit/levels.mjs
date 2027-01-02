// The garage game borrows the display baseline and the response of
// Auto to missed frames, but keeps its own statistics. It must not
// reduce the next race's quality or include deliberately skipped frames.
import { Budget } from '../view/budget.mjs';

const regular = [16, 10, 6, 4, 2];
const small = [16, 16, 16, 9, 5];

export class CoatBudget {
  constructor(budget, compact) {
    this.quality = new Budget(budget.mode, { mobile: compact });
    this.quality.target = budget.target;
    this.compact = compact;
    this.quality.level = budget.mode === 'auto' ? Math.min(2, budget.level) : budget.level;
    this.applied = -1;
    this.last = null;
  }
  sample(now, full, game, kit) {
    const budget = this.quality;
    if (full && this.last !== null) budget.measure(0.001 * (now - this.last));
    this.last = full ? now : null;
    // No new allocation during the variable hold or the pounce.
    if (game.stage === 'out' || game.lights >= 3 || game.stage === 'swing' || budget.level === this.applied)
      return null;
    this.applied = budget.level;
    const group = (this.compact ? small : regular)[budget.level];
    const hair = kit.hair.geometry;
    hair.instanceCount = hair.userData.ends[group];
    kit.uniforms.settings.value.x = 0.119 * Math.min(1.52, (16 / group) ** 0.27);
    // At level 2 the stage is already fit to the mobile pixel budget.
    return this.compact ? budget.scale : [1, 0.93, 0.84, 0.736, 0.628][budget.level];
  }
}
