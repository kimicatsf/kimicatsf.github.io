import { Review } from './review.mjs';
import { media } from './media.mjs';
import { Motor } from '../sound/kernel.mjs';
import { Snapshot } from '../sound/snapshot.mjs';
import { soundView } from '../sound/stereo.mjs';
import { tickAt } from '../core/clip.mjs';

const hz = 48000;
const paint = () => new Promise((resolve) => requestAnimationFrame(resolve));

// Render the actual view again at delivery aspect. The race being driven,
// the replay the player was watching and the camera for this clip all
// have independent playheads. Only the immutable tape is shared.
export class ClipCamera {
  constructor(game) {
    const m = game.review;
    this.game = game;
    this.director = new Review(m.source, { seat: m.seat });
    this.director.focus = m.focus;
    this.director.hideGhost = m.hideGhost;
    const s = this.director.session;
    this.mic = new Snapshot();
    s.stepHooks.push((r) => this.mic.tick(r));
    s.resetHooks.push(() => this.mic.reset());
    game.drive.attach(s);
  }
  resize(canvas, width, height) {
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const stage = this.game.drive.venue.stage;
    if (stage.viewport?.[0] !== width || stage.viewport?.[1] !== height || !stage.viewport?.[3])
      stage.resize(width, height, 1, true);
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.director.session.cut = true;
    this.director.last = null;
  }
  expose(tick, dt, overlay, preview = false) {
    const { director: m, game: g, ctx } = this;
    const s = m.session,
      venue = g.drive.venue;
    s.seek(tick, preview);
    venue.render(dt, 1, {
      seat: m.seat,
      director: m,
      imperial: g.p.imperial,
      blur: dt ? g.p.blur : 0,
      reduced: g.p.reduced,
    });
    ctx.drawImage(g.dom.view, 0, 0);
    overlay(ctx, m, s.race);
    return venue.shot.cameraKey ?? venue.lens.last;
  }
  // State changes are sampled at video rate. The car still runs at 120 Hz
  // and audio is synthesized in stereo at 48 kHz. No microphone or screen
  // recording permissions are involved.
  sound(motor, samples, i, spec, key) {
    const { game: g, director: m } = this;
    const v = g.drive.venue;
    motor.state.set(
      this.mic.take(
        m.session.race,
        soundView(v, g.p, {
          seat: m.seat,
          external: !!v.shot.external,
          cut: key,
          cameraVelocity: v.shot.cameraVelocity,
        }),
      ),
    );
    const n = hz / spec.fps,
      from = n * i;
    const l = samples.getChannelData(0),
      r = samples.getChannelData(1);
    motor.play(l, r, from, from + n);
    for (let j = from; j < from + n; j++) {
      const gain = Math.min(1, j / (hz * 0.045), (l.length - 1 - j) / (hz * 0.095));
      l[j] = Math.max(-0.98, Math.min(0.98, l[j] * gain));
      r[j] = Math.max(-0.98, Math.min(0.98, r[j] * gain));
    }
  }
  async export(canvas, spec, overlay, audio, task) {
    const valid = () => !task.cancelled && this.game.scene === 'clips';
    const { movie, available } = await import(media('mux.js'));
    const kind = await available(spec, audio, task.webm);
    if (!valid()) return;
    if (!kind) throw Error('format');
    const data = audio ? await this.game.audio.preload() : null;
    if (audio && !data) throw Error('sound');
    if (!valid()) return;
    const synth = audio ? new Motor(data.module, hz, data.bank) : null;
    const samples = audio
      ? new AudioBuffer({ numberOfChannels: 2, sampleRate: hz, length: spec.frames * (hz / spec.fps) })
      : null;
    this.resize(canvas, spec.width, spec.height);
    const output = movie(canvas, spec, kind, audio);
    task.kind = kind;
    task.encoder = output;
    try {
      await output.start();
      if (!valid()) return;
      const { session } = this.director;
      // Warm up the damped camera and temporal filters on the approach.
      // Keep impacts before the cut out of the exported sound.
      session.preview = true;
      const warm = Math.min(
        Math.floor((spec.start - session.tape.first) / spec.step),
        Math.round(spec.fps * 0.21),
      );
      for (let i = -warm; i < 0; i++) {
        this.expose(tickAt(spec, i), 1 / spec.fps, () => {});
        if (i % 4 === 0) await paint();
        if (!valid()) return;
      }
      this.mic.reset();
      let last,
        poster,
        stamp = performance.now();
      for (let i = 0; i < spec.frames; i++) {
        if (!valid()) return;
        const cut = this.expose(tickAt(spec, i), 1 / spec.fps, overlay);
        if (i === 0) poster = canvas.toDataURL('image/jpeg', 0.92);
        if (audio) this.sound(synth, samples, i, spec, cut);
        await output.frame(i, i === 0 || cut !== last);
        if (!valid()) return;
        last = cut;
        task.progress((i + 1) / spec.frames);
        if (performance.now() - stamp > 30) {
          await paint();
          stamp = performance.now();
        }
      }
      if (!valid()) return;
      const file = await output.finish(samples);
      if (valid()) return { file, kind, poster };
    } finally {
      await output.cancel();
      task.encoder = null;
    }
  }
  close() {
    const g = this.game,
      m = g.review;
    if (!m || g.failed) return;
    g.drive.attach(m.session);
    g.drive.apply();
    m.session.preview = true;
    m.cut();
    m.play(false);
    m.wake();
  }
}
