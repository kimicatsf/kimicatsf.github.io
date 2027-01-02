// Continue the actual field after Kimi takes the flag. This independent
// copy has the same tires, tactics and swept surface. It can never change
// the player's recording, affect an award or extend the replay.
export class Standings {
  constructor(live) {
    if (!live.race.finished) throw Error('The driver has not finished yet');
    this.pending = live.race.reports.some((r) => !r.finish);
    this.race = this.pending ? live.tape.player().seek(live.tape.count) : live.race;
    this.last = this.race.ticks;
    this.serial = 0;
    this.winner = this.race.order[0].finish;
  }
  advance(budget = 4, now = () => performance.now()) {
    if (!this.pending) return false;
    const r = this.race;
    const end = now() + budget;
    let arrivals = 0;
    do {
      const n = r.notices.length;
      r.tick();
      for (let i = n; i < r.notices.length; i++) if (r.notices[i].kind === 'finish') arrivals++;
      if (!r.order.at(-1).finish && r.cooldown < 300) continue;
      this.pending = false;
      break;
    } while (now() < end);
    if (this.pending && !arrivals && r.ticks - this.last < 60) return false;
    this.last = r.ticks;
    this.serial++;
    return true;
  }
  rows() {
    const r = this.race;
    return r.order.map((t) => ({
      entry: t.entry,
      rank: t.rank,
      grid: t.grid,
      fastest: t.best,
      time: t.finish,
      gap: t.finish ? t.finish - this.winner : null,
      remaining: t.finish ? 0 : Math.max(0, r.road.length * r.laps - t.distance),
    }));
  }
}
