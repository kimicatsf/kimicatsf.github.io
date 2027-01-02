import { Replay } from '../session.mjs';
import { RATE } from '../core/step.mjs';
import { wrap } from '../core/math.mjs';
import { Printer } from './printer.mjs';
import { Photograph } from './photograph.mjs';

export const stops = [
  { name: 'Fort Point', at: 1130, yaw: 150, height: 0.76, reach: 7.55, zoom: -0.19, aperture: 5 },
  { name: 'The hairpin', at: 1441, mode: 'cinema', zoom: 0.28 },
  { name: 'Bay Run', at: 1842, mode: 'cinema', zoom: 0.31, aperture: 5 },
  { name: 'The tunnel', at: 2557, mode: 'view', seat: 'driver', zoom: -0.02, aperture: 6 },
  { name: 'Headlands', at: 3863, mode: 'cinema', zoom: 0.21 },
  { name: 'Painted row', at: 145, mode: 'cinema', zoom: 0.32 },
  { name: 'Pit straight', at: 870, yaw: -36, height: 0.71, reach: 7.19, zoom: -0.1 },
];

// Rebuild the pose and particles on a private replay. Never use an
// incoming picture as artwork. The printer always draws a fresh view.
export class Trip {
  constructor(drive, { tape, trace }, scheme) {
    const road = tape.road;
    this.lap = trace;
    const options = { mode: 'trial', scheme, wet: tape.options.wet };
    this.view = new Replay({ road, tape, options, log: { now: trace, laps: [trace], best: trace } });
    this.printer = drive.printer ??= new Printer(drive.venue);
    this.drive = drive;
    this.image = document.createElement('canvas');
  }
  expose(index, settings) {
    const { lap, view, printer, drive } = this;
    const { imperial, reduced } = settings;
    if (drive.venue.session !== view) drive.attach(view);
    const place = (this.place = stops[index]);
    const d = wrap(place.at - lap.from, lap.length);
    const tick = view.race.duration + RATE * lap.timeAt(d);
    view.seek(Math.ceil(tick));
    const photo = new Photograph(view, { tick, imperial, reduced, seat: place.seat ?? 'chase' });
    if (place.mode) photo.change(place.mode);
    for (const key of ['yaw', 'height', 'reach', 'zoom', 'aperture', 'shutter'])
      if (place[key] != null) photo[key] = place[key];
    printer.open(photo, this.image);
    const w = printer.venue.stage.quality === 'lite' ? 1280 : 1440;
    printer.start(true, [w, (w * 9) / 16]);
  }
  get progress() {
    return this.printer.job ? this.printer.plate.count / this.printer.job.n : 1;
  }
  advance() {
    return this.printer.next();
  }
  close() {
    this.printer.stop();
  }
}
