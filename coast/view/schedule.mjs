// A six-frame cycle on the smallest preset. Even frames update one
// mirror, two odd frames refresh the paint, and the last odd frame
// is free for the next distant sun map. All cameras refresh on cuts.
export function reflectionDue(frame, quality, mirrors) {
  if (quality !== 'lite') return true;
  if (!mirrors) return frame % 3 === 0;
  const phase = frame % 6;
  return phase === 1 || phase === 3;
}

// The flat part of the 366 m map extends 153 m in every direction.
// Its centre leads the near one by 72 m. Even after another 24 m of
// drift there is room for the 37 m half-width of the near field.
// An abrupt turn can still request a map outside the preferred slot.
export function farStep(frame, quality) {
  if (quality !== 'lite') return 14;
  return frame % 6 === 5 ? 12 : 24;
}
