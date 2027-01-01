// Browser-side camera negative. The only mocked device is the standard
// gamepad. Timing is 2 ordinary control ticks per captured 60 Hz picture.
import { Recorder, fps } from './recorder.mjs';
import { Wheel, TestPad } from './tester.mjs';
import { Broadcast, onCar } from '../../../coast/view/broadcast.mjs';
import { RATE } from '../../../coast/core/step.mjs';
export class Take {
  constructor(g, config) {
    this.g = g;
    this.config = config;
    this.pad = new TestPad();
    this.rec = new Recorder(g, config.width, config.height);
    this.actions = new Map(config.cuts?.map(([time, seat]) => [Math.round(time * fps), seat]));
    this.log = [];
  }
  async load() {
    const { g, config: c, rec, pad } = this;
    const {
      mode = 'sprint',
      seed = 77,
      seat = 'chase',
      quality = 'ultra',
      sky = 'sunrise',
      wet = false,
      level = 0,
      hud = 'full',
      steering = 'wheel',
      scheme = 0,
      rival = 1,
      guide = true,
      metric = false,
      lesson = 0,
    } = c;
    this.select(seat);
    Object.assign(g.p, { quality, sky, wet, level, hud, rival, lesson, steering, guide, imperial: !metric });
    pad.connect();
    g.journal.data.scheme = scheme;
    g.drive.apply();
    // Only the grid seed is fixed. All variation within that race is
    // the game’s normal driver and traffic model.
    await g.launch(mode, seed);
    cancelAnimationFrame(g.frame);
    if (g.scene !== 'race') throw Error('Unable to start a live event');
    if (g.session.race.wet !== wet) throw Error('This event does not support the requested road surface');
    g.dom.change.hidden = true;
    g.hud.idle = 15;
    const r = g.session.race;
    this.director = new Broadcast(r);
    this.shots = [];
    if (!c.raw) this.pilot = new Wheel(r, c.pilot);
    this.start = -r.time;
    this.cue = 0;
    this.done = false;
    rec.listen(g.session);
    for (let i = 0; i < 11; i++) g.drive.venue.render(1 / fps, 1, g.drive.drivingView());
    const codec = await rec.open(c.bitrate);
    return { mode, wet: r.wet, seed: r.seed, lights: this.start, codec };
  }
  select(seat) {
    this.rig = seat === 'cinema' || onCar[seat] ? seat : null;
    this.g.p.seat = this.rig ? 'chase' : seat;
  }
  frame(lens, pack, time, dt, options) {
    return this.director.frame(lens, pack, time, dt, options, 0, this.rig);
  }
  tick() {
    const { g, config: c } = this;
    const next = c.raw ? c.raw[this.cue] : this.pilot.read();
    if (!next && !g.session.race.finished) throw Error('Ran out of input samples before finish');
    if (g.scene !== 'race') throw Error('Event interrupted');
    this.pad.move(next ?? {});
    g.controls.poll();
    g.drive.liveStep();
    this.cue++;
  }
  async pull(n) {
    const { g, config: c, rec } = this;
    const r = g.session.race;
    for (let i = 0; i < n && !this.done; i++) {
      const cut = this.actions.get(rec.count);
      if (cut) this.select(cut);
      for (let k = 0; k < RATE / fps; k++) this.tick();
      const { venue } = g.drive;
      if (this.rig) venue.render(1 / fps, 1, { director: this, imperial: g.p.imperial, blur: g.p.blur });
      else g.drive.draw(1 / fps, 1);
      const lens = venue.shot.cameraKey ?? venue.lens.last;
      const change = lens !== this.last;
      if (change) {
        this.last = lens;
        this.shots.push([rec.count, lens]);
      }
      if (!(rec.count % 6)) {
        const p = r.player;
        this.log.push([
          rec.count,
          r.time,
          p.frame.s,
          p.speed,
          p.steer,
          p.brake,
          p.throttle,
          p.engine.gear,
          p.engine.rpm,
          r.you.rank,
          r.you.toNext,
          r.you.toPrev,
        ]);
      }
      await rec.capture({
        key: change,
        hud: !this.rig && g.p.hud !== 'off',
        sound: {
          cut: lens,
          cameraVelocity: venue.shot.cameraVelocity,
        },
      });
      if (r.cooldown >= 1.8 || rec.count >= Math.round(c.duration * fps)) this.done = true;
    }
    const data = await rec.pull(this.done);
    return {
      ...data,
      done: this.done,
      log: this.done ? this.log : null,
      shots: this.done ? this.shots : undefined,
      at: r.time,
      speed: r.player.speed,
      finish: r.you.finish,
      issue: g.session.log.now.issue,
      top: r.you.peak,
      splits: r.you.splits,
      impacts: r.you.impacts,
      wall: r.you.wall,
      rank: r.you.rank,
      err: g.drive.venue.stage.renderer.getContext().getError(),
    };
  }
}
