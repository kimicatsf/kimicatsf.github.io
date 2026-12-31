/* Recreate the last race at the same simulation ticks, independent of display refresh.
   Only changes to the player's controls are retained. Nothing is sent or persisted. */
(() => {
  'use strict';
  const GP = KimiGP;
  class Recording {
    constructor() {
      this.moves = [];
      this.clock = 0;
    }
    write(tick, input) {
      const moves = this.moves,
        last = moves[moves.length - 1];
      const { steer, brake, pounce } = input;
      if (!last || last.steer !== steer || last.brake !== brake || last.pounce !== pounce) {
        moves.push({ tick, steer, brake, pounce });
      }
    }
  }
  class Playback {
    constructor(result, recording) {
      this.result = result;
      this.recording = recording;
      this.duration = result.time;
      this.reset();
    }
    reset() {
      const { track, mode, ghost } = this.result;
      this.race = new GP.Race(track, mode, ghost);
      this.index = 0;
      this.cursor = 0;
    }
    advance(seconds) {
      this.cursor = GP.clamp(this.cursor + seconds, 0, this.duration);
      const goal = this.cursor >= this.duration ? this.result.ticks : Math.floor(this.cursor / GP.STEP + 1e-7);
      const { race } = this;
      const moves = this.recording.moves;
      while (race.ticks < goal && !race.done) {
        const next = moves[this.index + 1];
        if (next && next.tick <= race.ticks) this.index++;
        race.step(moves[this.index]);
      }
    }
    seek(seconds) {
      if (seconds < this.cursor) this.reset();
      this.advance(seconds - this.cursor);
      this.race.queue.length = 0;
    }
  }
  Object.assign(GP, { Recording, Playback });
})();
