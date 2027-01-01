import { compare } from './debrief.mjs';
import { clamp, mix, wrap } from './math.mjs';
import { RATE } from './step.mjs';

export const span = 1000;

// A common driver for the graphs, marker in the map and replay edit
// point. No alignment by wheel rotation or by frame number. A point
// on a slow lap can be seconds later than the same point on a quick lap.
export class Desk {
  constructor(session) {
    this.source = session;
    this.laps = session.log.laps.filter((l) => l.duration > 0);
    this.zoom = false;
    this.channel = 0;
    this.setLap(this.laps.indexOf(session.log.best));
  }
  setLap(index) {
    this.index = index < 0 ? this.laps.length - 1 : index;
    const lap = (this.lap = this.laps[this.index]);
    if (!lap) throw Error('No completed lap');
    const other = this.laps.filter((l) => l !== lap && l.clean).sort((a, b) => a.duration - b.duration);
    this.reference = this.source.target?.trace ?? other[0] ?? null;
    this.highlight = compare(lap, this.reference);
    this.hints = new Map([[this.highlight.focus.lesson.id, this.highlight]]);
    this.section = this.highlight.focus;
    this.go(this.highlight.point);
  }
  turn(step) {
    const i = this.sections.indexOf(this.section);
    const next = this.sections[wrap(i + step, this.sections.length)];
    this.section = next;
    this.go(this.note.point);
  }
  get note() {
    const i = this.section.lesson.id;
    if (!this.hints.has(i)) this.hints.set(i, compare(this.lap, this.reference, i));
    return this.hints.get(i);
  }
  get sections() {
    return this.highlight.sections;
  }
  get bounds() {
    if (this.zoom) return [this.section.start, this.section.end];
    return [0, this.lap.length];
  }
  get lesson() {
    return this.section.lesson;
  }
  get position() {
    const [from, to] = this.bounds;
    return clamp((this.d - from) / (to - from), 0, 1);
  }
  get indexAtPoint() {
    const r = this.source.race;
    return r.duration + Math.round((this.lap.start + this.current.time) * RATE);
  }
  get canWatch() {
    const i = this.indexAtPoint,
      t = this.source.tape;
    return i >= t.first && i <= t.count;
  }
  get current() {
    return this.lap.at(this.d);
  }
  slide(x) {
    const [from, to] = this.bounds;
    this.go(mix(from, to, clamp(x, 0, 1)), this.zoom);
  }
  go(distance, locked = false) {
    const d = (this.d = clamp(distance, 0, this.lap.length));
    if (!locked && !(d >= this.section.start && d <= this.section.end)) {
      this.section = this.sections.find((s) => d >= s.start && d <= s.end) ?? this.sections.at(-1);
    }
  }
  locate(s) {
    const d = wrap(s - this.lap.from, this.lap.road.length);
    if (d > this.lap.length + 0.01) return false;
    this.go(d);
    return true;
  }
  get metrics() {
    const p = this.current;
    const rival = this.reference?.at(this.d);
    const delta = rival ? p.time - rival.time : null;
    return { p, rival, delta };
  }
}
const names = [
  'distance_m',
  'time_s',
  'station_m',
  'speed_kmh',
  'line_right_m',
  'throttle_pct',
  'brake_pct',
  'handbrake_pct',
  'steer_deg',
  'lateral_g',
  'longitudinal_g',
  'rpm',
  'gear',
  'body_slip_deg',
  'tire_use',
  'ABS_active',
  'TC_cut',
  'ESC',
  'gravel',
  'tread_front_C',
  'tread_rear_C',
  'pressure_front_bar',
  'pressure_rear_bar',
  'disc_front_C',
  'disc_rear_C',
  'load_front_N',
  'load_rear_N',
  'lateral_mu_front',
  'lateral_mu_rear',
  'max_use_front_pct',
  'max_use_rear_pct',
  'max_scrub_front_mps',
  'max_scrub_rear_mps',
  'grit_front_pct',
  'grit_rear_pct',
  'grit_FL_pct',
  'grit_FR_pct',
  'grit_RL_pct',
  'grit_RR_pct',
  'wind_tail_kmh',
  'wind_right_kmh',
  'drag_saved_pct',
  'drag_N',
  'downforce_N',
  'aero_right_N',
  'aero_yaw_right_Nm',
  'film_front_mm',
  'film_rear_mm',
  'tread_damp_front_pct',
  'tread_damp_rear_pct',
  'peak_water_lift_front_pct',
  'peak_water_lift_rear_pct',
  'wet_lateral_loss_front_pct',
  'wet_lateral_loss_rear_pct',
  'film_FL_mm',
  'film_FR_mm',
  'film_RL_mm',
  'film_RR_mm',
];
const deg = 180 / Math.PI;
function sample(p) {
  return [
    p.distance,
    p.time,
    p.s,
    p.speed * 3.6,
    p.line,
    p.throttle * 100,
    p.brake * 100,
    p.hand * 100,
    p.steer * deg,
    p.lateral,
    p.forward,
    p.rpm,
    p.gear,
    p.slip * deg,
    p.usage,
    p.abs,
    p.tc,
    p.esc,
    p.dirt,
    p.frontTread,
    p.rearTread,
    p.frontPressure,
    p.rearPressure,
    p.frontDisc,
    p.rearDisc,
    p.frontLoad,
    p.rearLoad,
    p.frontGrip,
    p.rearGrip,
    p.frontUse * 100,
    p.rearUse * 100,
    p.frontScrub,
    p.rearScrub,
    p.frontGrit * 100,
    p.rearGrit * 100,
    p.gritFL * 100,
    p.gritFR * 100,
    p.gritRL * 100,
    p.gritRR * 100,
    p.tailwind * 3.6,
    p.crosswind * 3.6,
    p.relief * 100,
    p.aeroDrag,
    p.downforce,
    p.aeroSide,
    p.aeroYaw,
    p.frontFilm,
    p.rearFilm,
    p.frontDamp * 100,
    p.rearDamp * 100,
    p.frontLift * 100,
    p.rearLift * 100,
    p.frontLoss * 100,
    p.rearLoss * 100,
    p.waterFL,
    p.waterFR,
    p.waterRL,
    p.waterRR,
  ];
}
function csvNumber(x) {
  if (!Number.isFinite(x)) throw Error('Invalid telemetry');
  return String(Math.round(x * 1e6) / 1e6);
}
// Export the sample times the physics logger actually saw. A stopped or
// reversing car will leave a longer interval before its next reading.
export function timingCSV(lap) {
  const rows = [names.join(',')];
  const p = {};
  for (let i = 0; i < lap.count; i++) {
    const a = sample(lap.at(lap.bounds[i], p));
    rows.push(a.map(csvNumber).join(','));
  }
  return rows.join('\r\n') + '\r\n';
}
