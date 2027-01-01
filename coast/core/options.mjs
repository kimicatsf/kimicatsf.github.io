// Independent of the graphics context. A driver can change graphics
// settings or read the controls before the first world finishes loading.
export const SEATS = ['chase', 'low', 'driver', 'hood', 'bumper'];
export const CAMERA_NAMES = ['Chase', 'Close', 'Cockpit', 'Bonnet', 'Bumper'];
export const LOOKS = ['Outside', 'Headlights', 'The wing', 'Cockpit', 'Co-driver'];
export const QUALITIES = ['auto', 'ultra', 'sport', 'lite'];
export const WEATHER = ['fog', 'sunrise', 'day', 'dusk'];
export const RIVALS = [1, 2, 7, 'best', 'solo'];
export const cycles = {
  seat: SEATS,
  quality: QUALITIES,
  sky: WEATHER,
  steering: ['sport', 'direct', 'wheel'],
  level: [0, 1, 2],
  hud: ['full', 'slim', 'off'],
  touch: ['auto', 'on', 'off'],
  lesson: [0, 1, 2, 3, 4, 5, 6, 7, 8],
  rival: RIVALS,
};
export function advance(list, key, sign = 1) {
  const n = list.length,
    at = list.indexOf(key);
  return list[at < 0 ? 0 : (((at + sign) % n) + n) % n];
}

export const defaults = Object.freeze({
  sky: 'fog',
  seat: 'chase',
  quality: 'auto',
  level: 0,
  rival: 1,
  lesson: 0,
  steering: 'sport',
  tc: true,
  abs: true,
  esc: true,
  auto: true,
  braking: false,
  guide: true,
  imperial: true,
  reduced: false,
  blur: 0.76,
  touch: 'auto',
  vibration: 0.68,
  hud: 'full',
  volume: 0.77,
  engine: 1,
  effects: 1,
  ambient: 1,
  muted: false,
});

export function preferences(data, reduced = false) {
  const result = { ...defaults, reduced };
  for (const [k, def] of Object.entries(defaults)) {
    const value = data?.[k];
    if (cycles[k]) {
      if (cycles[k].includes(value)) result[k] = value;
    } else if (typeof def === 'boolean') {
      if (typeof value === 'boolean') result[k] = value;
    } else if (Number.isFinite(value) && value >= 0 && value <= 1) result[k] = value;
  }
  return result;
}

export function setup(mode, p, scheme) {
  const { level, steering, braking, tc, abs, esc, auto, lesson } = p;
  return { mode, scheme, level, steering, braking, lesson, aids: { tc, abs, esc, auto } };
}
