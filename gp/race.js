/* Fixed-step race simulation. No dependency on the renderer, DOM or wall clock. */
(() => {
  'use strict';
  const GP = KimiGP;
  const { clamp, mix, damp } = GP;
  const { sin, abs, sign, max, min, sqrt } = Math;
  const STEP = 1 / 120,
    HALF = 8.5,
    EDGE = HALF - 1.12;
  const events = [
    { id: 'rush', title: 'Bay Rush', description: 'Seven cats. First to the flag wins.', reverse: false },
    { id: 'dusk', title: 'Golden Hour', description: 'Race in reverse against a faster grid.', reverse: true },
    {
      id: 'trial',
      title: 'Time Trial',
      description: 'Chase your best ghost on a clear track.',
      trial: true,
      reverse: false,
    },
    {
      id: 'night',
      title: 'Midnight Zoomies',
      description: 'Finish first with at least 77 fish.',
      hunt: true,
      reverse: false,
    },
  ];
  const grid = [
    { name: 'Sunny', number: '17', paint: 1 },
    { name: 'Kiki Dee', number: '22', paint: 2 },
    { name: 'Karl', number: '49', paint: 3 },
    { name: 'Olivia', number: '29', paint: 4 },
    { name: 'Tuna', number: '39', paint: 5 },
    { name: 'Mochi', number: '06', paint: 6 },
  ];
  const districts = [
    [0, 'Golden Gate'],
    [540, 'Presidio'],
    [870, 'Painted Ladies'],
    [1180, 'Twin Peaks'],
    [1390, 'The Tip'],
    [1540, 'Cable Car Hill'],
    [1950, 'Chinatown'],
    [2400, 'Ferry Building'],
    [2710, 'Pier 39'],
    [2960, 'The Hook'],
  ];
  function zone(d) {
    let i = districts.length - 1;
    while (i > 0 && districts[i][0] > d) i--;
    return districts[i][1];
  }
  // Fish draw a racing line through the bends. Some lucky sevens take the long way around.
  // prettier-ignore
  const lines = [
    [54,0,0],[142,-2,-3.7],[230,-3.7,-1],[332,1.4,3.5],[453,4,2.5],
    [551,-1,-2],[628,1.2,4.5],[731,2,-2],[805,-4,-3],[914,0,2],
    [1008,1,0],[1114,-2,-4.4],[1236,-4,-2],[1320,0,-1.8],
    [1442,3.6,4.2],[1545,2,-1.7],[1650,-3.4,-4.2],[1760,-1.8,1],
    [1860,4,4.5],[1960,3.4,3],[2081,1.3,-2],[2190,-4.1,-3.2],
    [2315,-1.5,1.5],[2421,2.5,4],[2520,1.5,0],[2631,-1,-3],
    [2720,-3.7,-4.1],[2830,-1,1],[2932,3.5,3],[3035,1.5,2.8],[3131,4,3]
  ];
  function makeItems(length, reverse) {
    const items = [];
    function add(type, d, x, id = 0) {
      items.push({ type, d: reverse ? length - d : d, x: reverse ? -x : x, id, taken: false });
    }
    for (const [d, x, a] of lines) {
      const gap = d === 1442 ? 7.5 : 13;
      for (let i = -1; i <= 1; i++) add('fish', d + gap * i, mix(x, a, (i + 1) * 0.5));
    }
    for (const [d, x] of [
      [266, -2],
      [856, -3],
      [1281, -1],
      [1805, 3],
      [2253, -2.7],
      [2757, -3],
      [3082, 4],
    ])
      add('pad', d, x);
    for (const [d, x] of [
      [374, 3.7],
      [1049, -1.1],
      [1870, 3.6],
      [2583, -1.8],
      [2862, 1.7],
    ])
      add('ramp', d, x);
    [
      [504, -4.7],
      [1408, -4.5],
      [2693, 4.8],
    ].forEach(([d, x], i) => add('seven', d, x, i));
    for (const [d, x] of [
      [202, 3.5],
      [406, -2],
      [683, -3.2],
      [900, 4.1],
      [1150, 2.1],
      [1620, 3.5],
      [1764, -4.8],
      [2015, -3.5],
      [2165, 2.5],
      [2380, -2.6],
      [2550, 4.7],
      [2823, -5],
      [3030, -3.4],
    ])
      add('yarn', d, x);
    if (reverse)
      for (const [d, x] of [
        [136, -0.3],
        [530, 2.5],
        [756, 4.6],
        [1083, 3.7],
        [1677, -1.2],
        [2087, 4.8],
        [2440, -3.3],
        [2930, -2.9],
      ])
        add('yarn', d, x);
    return items.sort((a, b) => a.d - b.d);
  }
  function itemX(it, time) {
    return it.type === 'yarn' ? it.x + 1.2 * sin(it.d * 2.7 + time * 1.85) : it.x;
  }
  function vehicle(d, x) {
    return {
      d,
      x,
      v: 0,
      vx: 0,
      lift: 0,
      pitch: 0,
      roll: 0,
      yaw: 0,
      steer: 0,
      bend: 0,
      spin: 0,
      air: 0,
      boost: 0,
      hit: 0,
      wall: 0,
      finish: 0,
    };
  }
  // Record a pose every 50 ms. Quantization keeps a whole run comfortably below 50 kB.
  function sampleGhost(samples, time) {
    if (!samples || samples.length < 10 || time < 0) return;
    const t = time * 20,
      k = Math.floor(t) * 5;
    if (k + 9 >= samples.length) return;
    const read = (i, s) => mix(samples[k + i], samples[k + 5 + i], t % 1) / s;
    return { d: read(0, 10), x: read(1, 100), lift: read(2, 100), yaw: read(3, 100), pitch: read(4, 100) };
  }

  class Race {
    constructor(track, mode = 0, ghost = null) {
      this.track = track;
      this.event = events[mode];
      this.reverse = this.event.reverse;
      this.length = track.length;
      this.mode = mode;
      this.p = vehicle(0, 0);
      this.rivals = this.event.trial
        ? []
        : grid.map((driver, i) => ({
            ...driver,
            ...vehicle(30 - 10 * (i >> 1) - (i % 2) * 3, i % 2 ? 2.9 : -2.9),
            index: i,
            skill: 1.035 - i * 0.027,
            lock: 0,
          }));
      this.items = makeItems(this.length, this.reverse);
      this.time = 0;
      this.ticks = 0;
      this.done = false;
      this.rank = 1 + this.rivals.length;
      this.charges = 1;
      this.sevens = 0;
      this.fish = 0;
      this.draft = 0;
      this.slide = 0;
      this.sliding = false;
      this.pounces = 0;
      this.drifts = 0;
      this.flips = 0;
      this.biggestLeap = 0;
      this.airtime = 0;
      this.passes = 0;
      this.cool = 0;
      this.slideLevel = 0;
      this.maxDrift = 0;
      this.perfect = false;
      this.streak = 0;
      this.bestStreak = 0;
      this.harvest = 0;
      this.zone = zone(this.forward(0));
      this.queue = [];
      this.tape = [0, 0, 0, 0, 0];
      this.ghost = ghost;
      this.topSpeed = 0;
      this.lines = this.reverse ? [this.length - 1950, this.length - 870, this.length] : [870, 1950, this.length];
      this.splits = [];
    }
    forward(d) {
      return this.reverse ? this.length - d : d;
    }
    frame(d) {
      return this.track.frame(d, this.reverse);
    }
    bend(d) {
      const track = this.track;
      const i = clamp(Math.round(this.forward(d) / track.gap), 0, track.frames.length - 1);
      return track.frames[i].bend * (this.reverse ? -1 : 1);
    }
    emit(type, value) {
      this.queue.push({ type, value, time: this.time });
    }
    // Corner speed uses current and upcoming curvature. Brake before the tight tip in either direction.
    limit(car, base) {
      let cap = base;
      const s = car.d;
      for (let n = 0; n <= 96; n += 12) {
        const k = abs(this.bend(s + n));
        if (k < 0.009) continue;
        cap = min(cap, sqrt(24 / k + 15 * n));
      }
      return cap;
    }
    launch(car, duration, height) {
      car.air = car.flight = duration;
      car.height = height;
      car.twist = 0;
      car.spinning = false;
    }
    leap(car, dt) {
      if (car.air <= 0) return;
      car.air = max(0, car.air - dt);
      const t = 1 - car.air / car.flight;
      car.lift = 4 * t * (1 - t) * car.height;
      car.pitch = sin((1 - t) * Math.PI * 2 - Math.PI) * 0.105;
      if (car === this.p) {
        this.airtime += dt;
        if (car.spinning) {
          const u = clamp((car.spinStart - car.air) / (car.spinStart - 0.065));
          car.twist = car.spinSide * GP.TAU * GP.ease(u);
        }
        if (car.air < 1e-6) {
          car.air = car.lift = car.pitch = car.twist = 0;
          this.biggestLeap = max(this.biggestLeap, car.flight);
          this.emit('land', car.height);
          if (car.spinning) {
            this.flips++;
            this.refill(0.37);
            car.v += min(6, car.v * 0.21);
            car.boost = max(car.boost, 1.31);
            car.spinning = false;
            this.emit('fourpaw', this.flips);
          }
        }
      }
    }
    pounce() {
      const p = this.p;
      if (this.done) return;
      if (p.air > 0.39 && p.flight > 1 && !p.spinning) {
        // A ramp trick is free. Latest take-off still leaves time to land on four paws.
        p.spinning = true;
        p.spinStart = p.air;
        p.spinSide = p.steer < 0 ? 1 : -1;
        this.emit('twist');
        return;
      }
      if (p.air > 0.18 || this.cool > 0) return;
      if (this.time < 0.285 && !this.perfect) {
        this.perfect = true;
        p.v += 6.3;
        p.boost = 1.69;
        this.cool = 0.97;
        this.emit('launch');
        return;
      }
      if (this.charges < 1) {
        this.emit('empty');
        return;
      }
      this.charges -= 1;
      this.cool = 1.37;
      this.pounces++;
      p.boost = max(p.boost, 1.34);
      p.v += min(7, p.v * 0.24);
      this.launch(p, 0.74, 2.15);
      this.emit('pounce');
    }
    refill(howMuch) {
      const old = this.charges;
      this.charges = min(2, this.charges + howMuch);
      if (abs(this.charges - Math.round(this.charges)) < 1e-7) this.charges = Math.round(this.charges);
      if (Math.floor(old) < Math.floor(this.charges)) this.emit('ready');
    }
    collect() {
      const p = this.p;
      for (const it of this.items) {
        if (it.taken || it.d < p.d - 4) continue;
        if (it.d > p.d + 5) break;
        const dx = abs(itemX(it, this.time) - p.x),
          dz = it.d - p.d;
        switch (it.type) {
          case 'fish':
          case 'seven': {
            const lucky = it.type === 'seven';
            const radius = lucky ? 2.36 : (p.boost > 0 ? 3.25 : 2.16) + (this.event.hunt ? 0.52 : 0);
            if (dx > radius || abs(dz) > 1.85) break;
            it.taken = true;
            if (lucky) {
              this.sevens++;
              this.emit('seven', this.sevens);
              this.refill(1);
              p.boost = max(p.boost, 1.1);
            } else {
              this.fish++;
              this.streak++;
              this.bestStreak = max(this.bestStreak, this.streak);
              this.harvest = 2.75;
              this.refill(0.1);
              p.v = min(75, p.v + 1.3);
              if (this.event.hunt && this.fish === 77) {
                p.boost = max(p.boost, 2.22);
                this.refill(1.5);
                this.emit('midnight');
              }
              this.emit('fish', this.streak);
            }
            break;
          }
          case 'pad':
            if (dx < 2.65 && abs(dz) < 2.4 && p.lift < 0.62) {
              it.taken = true;
              p.boost = max(p.boost, 1.27);
              this.emit('pad');
            }
            break;
          case 'ramp':
            if (dx < 2.62 && abs(dz) < 2.65 && p.air === 0) {
              it.taken = true;
              this.launch(p, 1.03, 2.95);
              p.boost = max(p.boost, 1.16);
              this.refill(0.26);
              this.emit('ramp');
            }
            break;
          case 'yarn':
            if (dx < 1.74 && abs(dz) < 1.9 && p.lift < 1.24) {
              it.taken = true;
              if (p.boost > 0.05) {
                this.emit('swat');
                this.refill(0.24);
              } else if (p.hit <= 0) {
                p.v *= 0.7;
                p.hit = 0.64;
                p.vx += p.x > it.x ? 5 : -5;
                this.streak = 0;
                this.slide = 0;
                this.emit('yarn');
              }
            }
            break;
        }
      }
    }
    // Steering is continuous across the width. Curvature pushes the car outwards;
    // cutting inside reduces true distance travelled. The rail always returns the car.
    drive(dt, control) {
      const p = this.p;
      p.steer = damp(p.steer, control.steer, 13.5, dt);
      const turn = this.bend(p.d);
      p.bend = damp(p.bend, turn, 10, dt);
      const accel = p.boost > 0;
      // Squeeze the brake while turning for a tighter slide. Straight-line braking
      // remains available, including for drivers setting up a late apex.
      const handbrake = control.brake && abs(p.steer) > 0.23 && !p.air;
      const braking = control.brake && !handbrake;
      const pace = this.limit(p, (this.reverse ? 56 : 52) + (accel ? 17 : 0));
      const edge = clamp((abs(p.x) - 6.24) / 1.11);
      const target = (braking ? min(pace, 17) : handbrake ? pace * 0.89 : pace) * (1 - 0.34 * edge);
      const gain = p.v < target ? (p.v < 17 ? 21 : accel ? 28 : 11.8) : braking ? 36 : 19;
      p.v += clamp(target - p.v, -gain * dt, gain * dt);
      const pull = clamp(p.bend * p.v * p.v * 0.154, -6.2, 6.2);
      const authority = clamp(p.v / 16, 0.08, 1) * (p.air ? 0.75 : 1);
      const side = p.steer * (11.6 + p.v * 0.021) * (handbrake ? 1.095 : 1) - pull;
      p.vx = damp(p.vx, side * authority, p.air ? 4.9 : 8.9, dt);
      p.x += p.vx * dt;
      if (abs(p.x) > EDGE) {
        p.x = sign(p.x) * EDGE;
        p.vx = -sign(p.x) * 2.5;
        if (p.wall <= 0) {
          p.wall = 0.78;
          p.v *= 0.864;
          this.streak = 0;
          this.slide = 0;
          this.emit('rail', sign(p.x));
        }
      }
      const drifting = abs(p.steer) > 0.43 && p.bend * p.steer > 0.00132 && !p.wall && !p.hit && !p.air && p.v > 16;
      if (drifting) {
        this.slide += dt * (handbrake ? 1.98 : 1);
        const level = this.slide > 0.86 ? 3 : this.slide > 0.52 ? 2 : this.slide > 0.258 ? 1 : 0;
        if (level > this.slideLevel) {
          this.sliding = true;
          this.slideLevel = level;
          this.maxDrift = max(this.maxDrift, level);
          this.emit('drift', level);
        }
      } else {
        if (this.sliding && p.wall <= 0 && p.hit <= 0) {
          this.drifts++;
          p.boost = max(p.boost, [0, 0.39, 0.79, 1.22][this.slideLevel]);
          p.v += min(this.slideLevel * 1.24, p.v * 0.11);
          this.refill(0.081 + this.slideLevel * 0.101);
          this.emit('release', this.slideLevel);
        }
        this.sliding = false;
        this.slide = this.slideLevel = 0;
      }
      const angle = this.sliding ? (handbrake ? 0.343 : 0.238) : 0.059;
      p.yaw = damp(p.yaw, clamp(-p.vx * 0.013 - p.steer * angle, -0.48, 0.48), 9, dt);
      p.roll = damp(p.roll, p.steer * 0.048 + clamp(p.bend * 2, -0.035, 0.035), 9, dt);
      const dist = (p.v * dt * (1 - 0.037 * abs(p.steer))) / clamp(1 - turn * p.x, 0.795, 1.205);
      p.d += dist;
      p.spin += p.v * dt;
      this.topSpeed = max(this.topSpeed, p.v);
      this.leap(p, dt);
      this.collect();
      if (this.harvest <= 0) this.streak = 0;
      this.harvest -= dt;
      for (const k of ['boost', 'wall', 'hit']) p[k] = max(0, p[k] - dt);
      this.cool = max(0, this.cool - dt);
    }
    // Short-range contact on the banked ribbon. Resolve along the nearest clear
    // axis. Repeating the pass propagates a three-car squeeze through the pack.
    separate(a, b) {
      if (abs(a.d - b.d) > 5.1 || abs(a.x - b.x) > 2.84 || abs(a.lift - b.lift) > 1.54) return;
      const curvature = this.bend((a.d + b.d) * 0.5);
      const scale = clamp(1 - curvature * (a.x + b.x) * 0.5, 0.76, 1.245);
      const gap = abs(a.d - b.d) * scale;
      const length = 3.72;
      if (gap >= length) return;
      const yaw = abs(a.yaw - b.yaw);
      const width = 2.18 + min(0.47, yaw * 1.05) - 0.22 * clamp((gap - 2.66) / 0.88);
      const dx = a.x - b.x;
      const overlap = width - abs(dx);
      if (overlap <= 0) return;
      const player = a === this.p;
      const front = a.d >= b.d ? a : b,
        back = front === a ? b : a;
      if (gap > 2.32 && length - gap < overlap) {
        // A nose-to-tail impact regulates closing speed. Never push the human
        // backwards or let a pursuing rival push them across the finish line.
        const v = max(0, back.v - front.v);
        if (back === this.p) {
          front.d += (length - gap) / scale;
          front.v += v * (back.boost > 0.04 ? 0.84 : 0.55);
          back.v -= v * (back.boost > 0.04 ? 0.04 : 0.31);
        } else {
          back.d -= (length - gap) / scale;
          back.v -= v * 0.914;
        }
      } else {
        const side = sign(dx) || 1;
        const impulse = min(4, max(0, (b.vx - a.vx) * side) * 0.59);
        const share = player ? (a.boost > 0 ? 0.032 : 0.214) : 0.5;
        const limitA = player ? EDGE : 7.09;
        const pushA = min(limitA - a.x * side, share * overlap);
        const pushB = min(7.09 + b.x * side, overlap - pushA);
        b.x -= side * pushB;
        a.x = clamp(a.x + side * (overlap - pushB), -limitA, limitA);
        a.vx += side * impulse * 2 * share;
        b.vx -= side * impulse * 2 * (1 - share);
      }
    }
    settleTraffic() {
      for (let pass = 0; pass < 3; pass++) {
        for (let i = 0; i < this.rivals.length; i++) {
          const a = this.rivals[i];
          for (let j = i + 1; j < this.rivals.length; j++) this.separate(a, this.rivals[j]);
          this.separate(this.p, a);
        }
      }
    }
    opponents(dt) {
      const p = this.p,
        hard = this.reverse;
      let drafting = false,
        ahead = 0;
      for (const car of this.rivals) {
        car.previous = car.d;
        const i = car.index,
          t = this.time;
        const turn = this.bend(car.d),
          look = this.bend(car.d + 28);
        const chicane = sin(car.d * 0.012 + i * 2.438);
        let aim = clamp(look * 260, -3.1, 3.1) + 2.1 * chicane + (i % 2 ? 0.81 : -0.81);
        // Pick a clean lane to pass slower traffic.
        let ceiling = Infinity;
        for (const other of this.rivals) {
          if (other === car) continue;
          const gap = other.d - car.d;
          if (gap < 0 || gap >= 16) continue;
          if (abs(other.x - aim) < 2.74) {
            const pass = abs(other.x) > 3.26 ? -sign(other.x) : sign(car.x - other.x) || (i % 2 ? -1 : 1);
            aim = other.x + pass * 2.94;
          }
          if (abs(other.x - car.x) < 2.07 && gap < 10) {
            ceiling = min(ceiling, other.v + 1.91 * max(0, gap - 3.6));
          }
        }
        if (abs(p.d - car.d) < 12.8 && abs(p.x - aim) < 2.56 && p.lift < 1.3) {
          // Leave a car's width on the straight rather than shoving the driver repeatedly.
          const away = abs(p.x) > 4.13 ? -sign(p.x) : sign(car.x - p.x) || (i % 2 ? 1 : -1);
          aim = p.x + away * 3.19;
        }
        aim = clamp(aim, -5.7, 5.7);
        car.vx = damp(car.vx, clamp((aim - car.x) * 2.55, -7.8, 7.8), 5, dt);
        car.x = clamp(car.x + car.vx * dt, -7.09, 7.09);
        // The field spends its boost early, then saves for a sprint. Apply a bounded
        // catch-up modifier to the target, still subject to acceleration and corner speed.
        const tow = clamp((p.d - car.d) * 0.18, -5.4, 11);
        const push = 1 - clamp((car.d - 1124) / 1236);
        const burst = (sin(car.d * 0.015 + i * 7.8) > 0.695 && t > 3) || car.air > 0;
        const pace =
          (hard ? 64.8 : 58.6) * car.skill +
          (burst ? 11.6 : 0) +
          (hard ? 2 : 8) * push +
          tow +
          5.5 * sin(car.d * 0.009 + i * 1.74);
        const target = min(ceiling, this.limit(car, min(hard ? 75 : 73, pace)));
        const gain = car.v < target ? (t < 2.7 ? 23.4 - i * 0.66 : 12.8 + i * 0.32) : 20;
        car.v += clamp(target - car.v, -gain * dt, gain * dt);
        car.steer = clamp(car.vx * 0.088 + look * 30, -1, 1);
        car.yaw = -car.vx * 0.017 - car.steer * 0.063;
        car.roll = car.steer * 0.045;
        car.boost = burst ? 0.5 : 0;
        car.d += (dt * car.v) / clamp(1 - car.x * turn, 0.85, 1.15);
        if (!car.air && car.d < this.length - 90) {
          const ramp = this.items.find((o) => o.type === 'ramp' && o.d >= car.d + 1.85 && o.d < car.d + 2.65);
          if (ramp && abs(car.x - ramp.x) < 2.5) this.launch(car, 1.03, 2.95);
        }
        car.spin += car.v * dt;
        car.lock = max(0, car.lock - dt);
        this.leap(car, dt);
        const dz = car.d - p.d,
          dx = car.x - p.x;
        if (abs(dz) < 3.66 && abs(dx) < 2.215 && abs(p.lift - car.lift) < 1.45 && !car.lock) {
          const s = sign(dx) || 1;
          if (p.boost > 0.01) {
            car.vx += s * 6;
            car.v *= 0.925;
            this.emit('pass');
          } else {
            p.vx -= s * 3.44;
            car.vx += s * 4.41;
            if (dz > 2.83 && p.v > car.v) p.v *= 0.971;
            this.emit('tap', -s);
          }
          car.lock = 0.96;
        }
      }
      this.settleTraffic();
      for (const car of this.rivals) {
        if (!car.finish && car.d >= this.length) {
          car.finish = this.crossing(car.previous, car.d, this.length);
        }
        const dz = car.d - p.d;
        if (dz > 0) ahead++;
        if (dz > 3.35 && dz < 19 && abs(car.x - p.x) < 2.12) drafting = true;
      }
      if (drafting && !p.air) {
        const old = this.draft;
        this.draft = min(1, this.draft + dt * 1.6);
        this.refill(dt * 0.23);
        if (old < 1 && this.draft === 1) {
          this.emit('tow');
          p.boost = max(p.boost, 0.69);
        }
      } else this.draft = max(0, this.draft - 3.7 * dt);
      if (this.rank > ahead + 1) {
        this.passes++;
        this.emit('overtake', ahead + 1);
      }
      this.rank = ahead + 1;
    }
    // Interpolate each timing loop within the last fixed step. Two cars can
    // cross on the same 120 Hz tick and still finish milliseconds apart.
    crossing(from, to, line) {
      return this.time - STEP * clamp((to - line) / max(0.0001, to - from));
    }
    standings() {
      if (!this.done) return [];
      const rows = [{ number: '77', name: 'Kimi', time: this.time }];
      if (!this.rivals.length) return rows;
      // Let the trailing field run out to the flag. Use a copy so opening
      // results has no effect on the recorded race or the victory shot.
      const tail = new Race(this.track, this.mode);
      tail.rivals = this.rivals.map((r) => ({ ...r }));
      tail.p = { ...this.p };
      tail.ticks = this.ticks;
      for (let i = 0; i < 120 * 90 && tail.rivals.some((car) => !car.finish); i++) {
        tail.time = ++tail.ticks * STEP;
        tail.p.d += STEP * max(32, tail.p.v);
        tail.opponents(STEP);
        tail.queue.length = 0;
      }
      for (const { number, name, finish, paint } of tail.rivals)
        rows.push({ number, name, time: finish || Infinity, paint });
      return rows.sort((a, b) => a.time - b.time);
    }
    step(control) {
      if (this.done) return;
      const p = this.p,
        prev = p.d;
      this.time = ++this.ticks * STEP;
      if (control.pounce) this.pounce();
      this.drive(STEP, control);
      this.opponents(STEP);
      const next = zone(this.forward(p.d));
      if (this.zone !== next) {
        this.zone = next;
        this.emit('zone', next);
      }
      if (this.ticks % 6 === 0) {
        this.tape.push(
          Math.round(p.d * 10),
          Math.round(p.x * 100),
          Math.round(p.lift * 100),
          Math.round(p.yaw * 100),
          Math.round(p.pitch * 100)
        );
      }
      const line = this.lines[this.splits.length];
      if (p.d >= line) this.splits.push(this.crossing(prev, p.d, line));
      if (p.d >= this.length) {
        this.done = true;
        this.time = this.splits[2];
        this.rank = 1 + this.rivals.filter((car) => car.finish && car.finish < this.time).length;
        p.d = this.length;
        this.emit('finish');
      }
    }
  }
  Object.assign(GP, { Race, STEP, HALF, EDGE, events, drivers: grid, districts, itemX, zone, sampleGhost });
})();
