import { clamp } from './math.mjs';
import { course, LESSONS } from './lessons.mjs';

// Use equal road distance, including the whole standing launch for the
// first sector and the correct timing offset for a rolling practice run.
function range(lap, a, b) {
  const first = a <= 0 ? 0 : lap.timeAt(a);
  const end = b >= lap.length - 1e-6 ? lap.duration : lap.timeAt(b);
  return end - first;
}
function areas(lap) {
  if (lap.length < lap.road.length - 0.1) {
    const lesson = LESSONS.find((item) => item.from === lap.from);
    if (!lesson) throw Error('Unknown timed section');
    return [{ lesson, start: 0, end: lap.length }];
  }
  return LESSONS.map((lesson) => {
    const stage = course(lap.road, lesson.id);
    return { lesson, start: stage.start, end: stage.goal };
  });
}

const { max, min, abs } = Math;
// Detect the first sustained application in a connected braking zone.
// Merge short releases from feathering a key. A brake trace is input
// pressure at the pedal, before modulation by the four ABS valves.
function braking(lap, from, to) {
  const list = [],
    p = {};
  let open = null,
    last = -Infinity;
  for (let d = from; d < to; d++) {
    lap.at(d, p);
    if (p.brake < 0.095) continue;
    if (!open || d - last > 15) {
      open = { start: d, end: d, applied: 0 };
      list.push(open);
    }
    open.applied += p.brake;
    last = open.end = d;
  }
  return list.filter((x) => x.end - x.start >= 3 && x.applied > 1.38);
}

function analyse(lap, rival, area, sign) {
  const { start, end } = area;
  // Locate the strongest change in relative time over 150 metres.
  // Restrict the window to this section. Span starts and ends are exact.
  let amount = -Infinity,
    left = start,
    right = end;
  const n = Math.ceil((end - start - 150) / 2);
  for (let j = 0; j <= n; j++) {
    const a = start + ((end - start - 150) * j) / n;
    const b = a + 150;
    const change = range(lap, a, b) - range(rival, a, b);
    if (sign * change > amount) {
      amount = sign * change;
      left = a;
      right = b;
    }
  }
  const low = max(start, left - 140),
    high = min(end, right + 36);
  const you = braking(lap, low, high),
    other = braking(rival, low, high);
  let lift = null,
    relevance = -Infinity;
  for (const b of other) {
    for (const a of you) {
      const separation = abs(a.start - b.start);
      if (separation >= 74 || a.start === low || b.start === low) continue;
      const overlap = min(a.end, b.end) - max(a.start, b.start);
      const score = overlap + 0.32 * min(a.applied, b.applied) - 0.11 * separation;
      if (score > relevance && overlap >= 2) {
        relevance = score;
        lift = { your: a.start, other: b.start, change: a.start - b.start };
      }
    }
  }
  let where = left,
    biggest = -Infinity;
  const a = {},
    b = {};
  for (let d = left; d <= right; d++) {
    lap.at(d, a);
    rival.at(d, b);
    const diff = sign * (b.speed - a.speed);
    if (diff > biggest) {
      biggest = diff;
      where = d;
    }
  }
  return {
    from: left,
    to: right,
    delta: sign * amount,
    lift,
    where,
    your: lap.at(where),
    other: rival.at(where),
  };
}

export function compare(lap, rival = null, selected = null) {
  if (!lap?.duration) throw Error('Finish a timed run first');
  if (rival && (rival.from !== lap.from || abs(lap.length - rival.length) > 0.001 || !rival.duration))
    throw Error('The runs have different start or finish points');
  const sections = areas(lap).map((area) => {
    const { start, end } = area;
    const yours = range(lap, start, end);
    const theirs = rival ? range(rival, start, end) : null;
    return { ...area, yours, theirs, delta: rival ? yours - theirs : null };
  });
  let focus = sections[0],
    sign = 1;
  if (lap.issue) {
    const location = clamp(lap.incidentAt, 0, lap.length);
    focus = sections.find((s) => location <= s.end) ?? sections.at(-1);
  } else if (rival) {
    const best = sections.reduce((a, b) => (a.delta < b.delta ? a : b));
    const worst = sections.reduce((a, b) => (a.delta > b.delta ? a : b));
    focus = worst.delta > 0.049 ? worst : best;
  }
  const alarm = lap.issue ? focus : null;
  if (selected != null) {
    focus = sections.find((s) => s.lesson.id === selected);
    if (!focus) throw Error('Outside the timed section');
  }
  if (focus.delta < 0) sign = -1;
  const key = rival ? analyse(lap, rival, focus, sign) : null;
  const issue = alarm === focus ? lap.issue : '';
  let here = issue ? lap.incidentAt : (key?.where ?? lap.topAt);
  if (!rival && !issue && selected != null) {
    // With no comparison lap, use the strongest brake application here.
    const p = {};
    let peak = 0.09;
    here = (focus.start + focus.end) / 2;
    for (let d = focus.start; d < focus.end; d++) {
      const b = lap.at(d, p).brake;
      if (b <= peak) continue;
      peak = b;
      here = d;
    }
  }
  const point = clamp(here, 0, lap.length);
  if (!rival && !lap.issue && selected == null)
    focus = sections.find((s) => point <= s.end) ?? sections.at(-1);
  return {
    lap,
    rival,
    sections,
    focus,
    key,
    point,
    issue,
    delta: rival ? lap.duration - rival.duration : null,
  };
}

// A short, driver-facing observation. Do not infer causality from the
// comparison or call a brake point optimal because one driver used it.
export function observation(result, imperial = false) {
  const { key, focus, issue } = result;
  if (issue)
    return {
      Recovery: 'Recoveries keep the clock running. Try the section again for a clean time.',
      Barrier: 'You touched a barrier. Check the line just before contact.',
      Contact: 'There was contact. Watch the replay for the space on entry.',
      'Track limits': 'All four tires left the course. Keep a tire on the road or the kerb.',
    }[issue];
  const tip = result.lap?.wet ? focus.lesson.rain : focus.lesson.tip;
  if (!key) return tip;
  const measurements = imperial ? 3.28084 : 1;
  const velocity = (v) => Math.round(v * (imperial ? 2.2369363 : 3.6));
  const { lift, other, your } = key;
  if (lift && abs(lift.change) >= 4) {
    return `Braking began ${Math.round(abs(lift.change) * measurements)} ${imperial ? 'ft' : 'm'} ${lift.change > 0 ? 'later' : 'earlier'} than on the reference run.`;
  }
  if (abs(other.speed - your.speed) > 1.26) {
    return `You reached the marked point at ${velocity(your.speed)} ${imperial ? 'mph' : 'km/h'}. The reference car was doing ${velocity(other.speed)}.`;
  }
  if (abs(focus.delta) < 0.001) return 'You matched the reference through this section.';
  return tip;
}
