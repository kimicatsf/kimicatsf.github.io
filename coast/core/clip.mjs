import { RATE } from './step.mjs';
import { clamp } from './math.mjs';

export const LENGTHS = [5, 10, 15];
export const RATIOS = [
  [16, 9],
  [9, 16],
  [1, 1],
];
export const PROFILES = [
  { short: 720, fps: 30, bitrate: 10000000 },
  { short: 720, fps: 60, bitrate: 16000000 },
  { short: 1080, fps: 60, bitrate: 28000000 },
];

// A clip is centred as closely as possible on the frame the driver chose.
// Slide the window at either end rather than holding a duplicate picture.
// Every frame falls on a recorded tick, even for a truncated free drive.
export function clipRange({ from, end, cursor }, length, shape, profile) {
  if (
    !Number.isSafeInteger(from) ||
    from < 0 ||
    !Number.isSafeInteger(end) ||
    end < from ||
    !Number.isFinite(cursor) ||
    !LENGTHS.includes(length) ||
    !Number.isInteger(shape) ||
    !Number.isInteger(profile) ||
    !RATIOS[shape] ||
    !PROFILES[profile]
  )
    throw RangeError('Invalid clip');
  const { short, fps, bitrate } = PROFILES[profile],
    [x, y] = RATIOS[shape],
    step = RATE / fps;
  const width = (short * x) / Math.min(x, y),
    height = (short * y) / Math.min(x, y);
  const frames = Math.min(length * fps, Math.floor((end - from) / step) + 1);
  const span = (frames - 1) * step;
  const at = clamp(Math.round(cursor), from, end);
  const start = clamp(at - Math.floor(frames / 2) * step, from, end - span);
  return { width, height, fps, bitrate, frames, start, at, last: start + span, step, seconds: frames / fps };
}

export const tickAt = (range, i) => range.start + range.step * i;
