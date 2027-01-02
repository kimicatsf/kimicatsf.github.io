import { opening } from './pupil.mjs';
import { Plate } from './plate.mjs';
import { ratios } from './photograph.mjs';
const { round, max, min, sqrt, ceil } = Math;

// File sizes are matched to the frame budget. A square negative should
// take roughly the same graphics memory as the panoramic equivalent.
export function paper(shape, quality) {
  const sizes = {
    lite: [
      [1280, 720],
      [1200, 800],
      [1024, 1024],
      [928, 1160],
      [720, 1280],
    ],
    sport: [
      [1920, 1080],
      [1728, 1152],
      [1440, 1440],
      [1280, 1600],
      [1080, 1920],
    ],
    ultra: [
      [2560, 1440],
      [2304, 1536],
      [1920, 1920],
      [1728, 2160],
      [1440, 2560],
    ],
  };
  return sizes[quality][shape];
}
export function contactSize(shape, quality, width, height, ratio) {
  const [x, y] = ratios[shape];
  const [fw, fh] = paper(shape, quality);
  const d = min(width / x, height / y);
  const pixels = quality === 'lite' ? 620000 : quality === 'sport' ? 960000 : 1.81e6;
  const k = max(1, round(min(d * max(1, ratio), fw / x, fh / y, sqrt(pixels / (x * y)))));
  return [x * k, y * k];
}
export function samples(photo, quality, final) {
  const short = photo.exposure === 0 || photo.car.speed < 0.3;
  // More taps when a wheel covers a long arc during one exposure.
  const sweep = short ? 0 : (photo.car.speed / photo.exposure) * 2 ** photo.zoom;
  const level = quality === 'ultra' ? 1 : quality === 'sport' ? 0.81 : 0.57;
  const pupil = opening(photo.mm, photo.plane, photo.fNumber);
  // Project the pupil from the focus plane onto a 54 mm gate.
  // A blur radius of 1% of the long edge uses the full sample budget.
  const focal = photo.mm * 0.001;
  const blur = pupil ? min(1, (pupil * focal) / max(0.000001, 0.00054 * photo.plane)) : 0;
  if (final) return min(96, max(8, 8 * ceil((level * (8 + max(126 * sweep, 56 * blur))) / 8)));
  return min(24, max(8, 4 * ceil((level * (6 + max(39 * sweep, 13 * blur))) / 4)));
}

export class Printer {
  constructor(venue) {
    this.venue = venue;
    this.plate = new Plate(venue.stage.film);
  }
  open(photo, screen) {
    this.stop();
    this.photo = photo;
    this.screen = screen;
    this.ctx = screen.getContext('2d', { alpha: false });
    this.revise();
  }
  stop() {
    this.cancel();
    this.plate.idle();
    this.photo = this.screen = this.ctx = null;
  }
  cancel() {
    this.plate.close();
    this.job = null;
  }
  revise() {
    this.cancel();
    if (this.photo) this.photo.dirty = true;
    this.due = Infinity;
  }
  get output() {
    return paper(this.photo.shape, this.venue.stage.quality);
  }
  fit([w, h]) {
    const { stage } = this.venue;
    const { frame } = stage.film;
    if (frame.width !== w || frame.height !== h) stage.resize(w, h, 1, true);
    stage.film.cut = true;
  }
  show() {
    const canvas = this.venue.stage.renderer.domElement;
    const { screen, ctx } = this;
    if (screen.width !== canvas.width || screen.height !== canvas.height) {
      screen.width = canvas.width;
      screen.height = canvas.height;
    }
    ctx.drawImage(canvas, 0, 0);
  }
  draft(size, ms) {
    this.cancel();
    this.fit(size);
    this.photo.render(this.venue);
    this.show();
    this.photo.dirty = false;
    this.due = ms + 104;
  }
  start(final, size = this.output) {
    const { photo, venue, plate } = this;
    this.cancel();
    this.due = Infinity;
    if (final) this.fit(size);
    // Prepare the central time before integration. Camera springs
    // and the selected plane are common to the whole exposure.
    photo.render(venue);
    plate.open();
    const { quality } = venue.stage;
    this.job = { final, n: samples(photo, quality, final), group: quality === 'lite' ? 1 : final ? 3 : 2 };
  }
  next() {
    const { photo, venue, plate, job } = this;
    const until = min(job.n, plate.count + job.group);
    for (let i = plate.count; i < until; i++) {
      const t = photo.exposure ? photo.moment.instant(photo.exposure, i, job.n) : 0;
      photo.render(venue, t);
    }
    if (plate.count < job.n) return false;
    plate.present();
    this.show();
    this.cancel();
    return true;
  }
  tap(x, y) {
    const { stage } = this.venue;
    const p = this.photo;
    // A finished exposure's final sample need not coincide with
    // the playhead. Meter at the selected instant and unblurred depth.
    this.cancel();
    p.render(this.venue);
    p.lock = this.plate.read(stage.camera, x, y);
    this.revise();
  }
}
