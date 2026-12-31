/* Race instruments and the marshal's course drawing.
   The two maps read the same arc-length samples the cars drive on. */
(() => {
  'use strict';
  const GP = KimiGP;
  const { clamp, mix, TAU, random, damp } = GP;
  const { floor, round, min, max, abs, cos, sin, PI } = Math;
  const ink = '#32241B',
    milk = '#FFF6E5',
    iris = '#A5CFBD',
    honey = '#F0B650',
    pink = '#EFA2AF';
  const black = '#261d1c',
    gold = '#ffcf54',
    white = '#fffaf0',
    speedColor = '#80ffe8';
  const two = (v) => String(v).padStart(2, '0');
  const milliseconds = (time) => Math.floor(time * 1000 + 1e-6);
  function timeText(time, detail = true) {
    const ms = milliseconds(time);
    return (
      floor(ms / 60000) +
      ':' +
      two(floor(ms / 1000) % 60) +
      '.' +
      String(ms % 1000)
        .padStart(3, '0')
        .slice(0, detail ? 3 : 2)
    );
  }
  const suffix = (n) => (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');

  function label(ctx, word, x, y, size, color = milk, align = 'left', weight = 900, slant = 0, outline = 0) {
    ctx.save();
    ctx.translate(x, y);
    if (slant) ctx.transform(1, 0, -slant, 1, 0, 0);
    ctx.fillStyle = color;
    ctx.font = weight + ' ' + size + 'px "DM Sans", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = align;
    if (outline) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = outline;
      ctx.strokeStyle = black;
      ctx.strokeText(word, 0, 0);
    }
    ctx.fillText(word, 0, 0);
    ctx.restore();
  }
  function rect(ctx, x, y, width, height, radius, fill, stroke = null, lw = 2) {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
  }
  function dot(ctx, x, y, r, fill, outline = null, lw = 2) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = fill;
    ctx.fill();
    if (outline) {
      ctx.strokeStyle = outline;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
  }
  const fish = new Path2D('M-8 -1Q3 -12 16 0Q4 12 -8 1L-16 7L-16 -7Z');
  const bolt = new Path2D('M3 -12 L-9 2 L-2 2 L-4 12 L9 -3 L2 -3Z');
  function icon(ctx, path, x, y, scale, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 1.62;
    ctx.fill(path);
    ctx.stroke(path);
    if (path === fish) dot(ctx, 9, -1, 1.54, ink);
    ctx.restore();
  }
  function checker(ctx, x, y, size) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.14);
    rect(ctx, -2, -2, size * 5 + 4, size * 3 + 4, 3, ink);
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 3; j++)
        if ((i + j) % 2 === 0) {
          ctx.fillStyle = milk;
          ctx.fillRect(i * size, j * size, size + 0.03, size + 0.03);
        }
    ctx.restore();
  }
  function flag(ctx, at) {
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.strokeStyle = ink;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(4, -36);
    ctx.stroke();
    checker(ctx, 5, -35, 6.5);
    ctx.restore();
  }
  // The guide and HUD draw the same open pair of stripes at any scale.
  class MapView {
    constructor(track) {
      this.track = track;
      this.path = new Path2D();
      this.points = track.frames.map(({ pos }, i) => {
        const x = pos.x / track.scale + 13,
          y = pos.z / track.scale + 34;
        if (!i) this.path.moveTo(x, y);
        else if (!(i % 5) || i === track.frames.length - 1) this.path.lineTo(x, y);
        return { x, y };
      });
      this.first = this.points[0];
      this.last = this.points[this.points.length - 1];
    }
    at(d) {
      const k = clamp(d / this.track.gap, 0, this.points.length - 1);
      const a = this.points[floor(k)],
        b = this.points[Math.ceil(k)];
      return { x: mix(a.x, b.x, k % 1), y: mix(a.y, b.y, k % 1) };
    }
    draw(ctx, race) {
      const reverse = race?.reverse;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      GP.cheek(ctx, 0, 0, 344, ink);
      ctx.strokeStyle = ink;
      ctx.lineWidth = race ? 24 : 7;
      ctx.stroke(this.path);
      ctx.strokeStyle = race ? white : iris;
      ctx.lineWidth = race ? 13 : 3;
      ctx.stroke(this.path);
      if (!race) {
        dot(ctx, this.first.x, this.first.y, 10, honey, ink, 4);
        flag(ctx, this.last);
        label(ctx, 'START', 9, 72, 17, ink, 'left', 1000, 0.1);
        label(ctx, 'FINISH', 68, 201, 17, ink, 'left', 1000, 0.1);
        for (const d of [856, 1630, 2693]) {
          const p = this.at(d);
          dot(ctx, p.x, p.y, 7, pink, ink, 3);
        }
        return;
      }
      // Trace progress on the flat projection. Use samples at
      // the true driven distance and include the moving endpoint even on steep hills.
      ctx.beginPath();
      const end = round(race.forward(race.p.d) / this.track.gap);
      const stride = reverse ? -8 : 8;
      for (let i = reverse ? this.points.length - 1 : 0; reverse ? i > end : i < end; i += stride) {
        const p = this.points[i];
        ctx.lineTo(p.x, p.y);
      }
      const me = this.at(race.forward(race.p.d));
      ctx.lineTo(me.x, me.y);
      ctx.strokeStyle = iris;
      ctx.lineWidth = 13;
      ctx.stroke();
      flag(ctx, reverse ? this.first : this.last);
      for (const it of race.items) {
        if (it.type !== 'seven' || it.taken || it.d < race.p.d - 4) continue;
        const a = this.at(race.forward(it.d));
        dot(ctx, a.x, a.y, 10, gold, black, 3.5);
      }
      for (const r of race.rivals) {
        const p = this.at(race.forward(r.d));
        dot(ctx, p.x, p.y, 8.2, '#ff96b5', black, 3.5);
      }
      const ghost = GP.sampleGhost(race.ghost, race.time);
      if (ghost) {
        const p = this.at(race.forward(ghost.d));
        dot(ctx, p.x, p.y, 10, speedColor, black, 4);
      }
      dot(ctx, me.x, me.y, 18, milk, black, 4.5);
      dot(ctx, me.x, me.y, 11.3, '#158d7a');
    }
    guide(canvas) {
      const c = canvas.getContext('2d');
      c.save();
      c.clearRect(0, 0, canvas.width, canvas.height);
      c.scale(2, 2);
      c.translate(15, 9);
      this.draw(c, null);
      c.restore();
    }
  }

  function split(samples, distance) {
    if (!samples || samples.length < 10) return 0;
    let low = 0,
      high = floor(samples.length / 5) - 1;
    const d = distance * 10;
    while (high - low > 1) {
      const j = (high + low) >> 1;
      if (samples[j * 5] < d) low = j;
      else high = j;
    }
    const a = samples[low * 5],
      b = samples[high * 5];
    return (low + clamp((d - a) / max(1, b - a))) / 20;
  }
  // The chase camera shows cars alongside. From the tub, give each blind
  // spot a number board for the closest car. Track lateral coordinates are
  // already in the driver's frame, even in the reverse event.
  function alongside(race, side) {
    const p = race.p;
    let nearest,
      score = Infinity;
    for (const other of race.rivals) {
      const offset = side * (other.x - p.x),
        lead = other.d - p.d;
      if (offset < 0.94 || offset > 6.8 || lead < -8.6 || lead > 3.2 || abs(other.lift - p.lift) > 1.75) continue;
      const distance = offset * offset + lead * lead;
      if (distance < score) {
        score = distance;
        nearest = other;
      }
    }
    return nearest;
  }
  function sectorDelta(race, bests) {
    const i = race.splits.length - 1;
    if (i < 0 || i > 1 || !bests?.[i] || race.time - race.splits[i] > 2.6) return null;
    const value = milliseconds(race.splits[i]) - milliseconds(race.splits[i - 1] || 0);
    return value - bests[i];
  }
  class HUD {
    constructor(canvas, track) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.map = new MapView(track);
      this.reduced = false;
      const rand = random(77177);
      this.streaks = Array.from({ length: 58 }, () => [
        rand() * TAU,
        rand(),
        0.12 + rand() * 0.69,
        0.35 + rand() * 1.53,
      ]);
      this.rain = Array.from({ length: 138 }, () => [
        rand(),
        rand(),
        rand(),
        rand() * 2 - 1,
        [iris, pink, gold, milk, '#fd692f'][floor(rand() * 5)],
      ]);
      this.resize();
    }
    resize() {
      const w = (this.width = innerWidth),
        h = (this.height = innerHeight);
      this.density = min(devicePixelRatio || 1, 2, Math.sqrt(3500000 / (w * h)));
      this.canvas.width = round(w * this.density);
      this.canvas.height = round(h * this.density);
      this.ctx.setTransform(this.density, 0, 0, this.density, 0, 0);
      this.scale = clamp(min(w / 1250, h / 720), 0.69, 1.67);
      this.portrait = w < h;
      this.short = h < 511;
      const rules = getComputedStyle(document.body);
      // Resolve env() in CSS by reading the actual controls' box.
      const tools = document.querySelector('.tools');
      const r = tools.getBoundingClientRect();
      this.inset = max(12, w - r.right);
      if (!r.width) this.inset = 16;
      this.top = max(10, r.y || parseFloat(rules.paddingTop) || 0);
      this.bottom = max(13, Math.min(w, h) * 0.032);
      this.sides = clamp(0.0205 * w, 14, 46);
      this.shadow = this.ctx.createLinearGradient(0, 0, 0, h);
      this.shadow.addColorStop(0, 'rgba(31,18,13,.32)');
      this.shadow.addColorStop(0.22, 'rgba(31,18,13,0)');
      this.shadow.addColorStop(0.68, 'rgba(31,18,13,0)');
      this.shadow.addColorStop(1, 'rgba(28,17,17,.38)');
    }
    reset(mode, touch, record, bestSectors) {
      this.bestSectors = bestSectors;
      this.time = 0;
      this.msg = null;
      this.flick = 0;
      this.front = 0;
      this.touch = touch;
      this.pb = record;
      this.zoneTime = 0;
      this.speed = 0;
      this.burst = 0;
      this.updatePlace = 0;
      this.color = mode === 3 ? speedColor : mode === 1 ? pink : iris;
      this.resize();
    }
    callout(text, color, priority, span = 0.89) {
      if (!this.msg || this.msg.end < this.time || priority > this.msg.priority) {
        this.msg = { text, color, priority, begin: this.time, end: this.time + span };
      }
    }
    cues(events, race) {
      for (const e of events) {
        switch (e.type) {
          case 'fish':
            this.flick = 1;
            if (e.value >= 9 && e.value % 9 === 0) this.callout(e.value + ' fish combo!', gold, 2);
            break;
          case 'midnight':
            this.callout('77 fish! Zoomies!', speedColor, 8, 1.42);
            break;
          case 'seven':
            this.callout(e.value === 3 ? 'Lucky 777!' : 'Lucky seven!', gold, 6, 1.33);
            break;
          case 'launch':
            this.callout('Perfect start!', speedColor, 5, 1.58);
            break;
          case 'twist':
            this.callout('Cat twist!', pink, 4, 0.76);
            break;
          case 'fourpaw':
            this.callout('Four paws!', speedColor, 4, 0.87);
            break;
          case 'ramp':
            this.callout(
              this.pad ? 'Press A to twist' : this.touch ? 'Tap bolt to twist' : 'Space to twist',
              milk,
              3,
              0.55
            );
            break;
          case 'tow':
            this.callout('Slipstream!', speedColor, 2);
            break;
          case 'pounce':
            if (race.pounces === 1) this.callout('Pounce!', speedColor, 2, 0.78);
            break;
          case 'yarn':
            this.callout('Tangled!', pink, 3);
            break;
          case 'swat':
            this.callout('Yarn swat!', pink, 2);
            break;
          case 'overtake':
            this.updatePlace = 1;
            if (e.value === 1) this.callout('In the lead!', gold, 4, 1.26);
            break;
          case 'drift':
            if (e.value === 1) this.callout('Drift!', gold, 1, 0.58);
            if (e.value === 2) this.callout('Super drift!', speedColor, 2, 0.65);
            if (e.value === 3) this.callout('Max drift!', pink, 3, 0.7);
            break;
          case 'empty':
            this.callout('Catch more fish', milk, 1, 0.9);
            break;
          case 'zone':
            this.zoneTime = 1;
            break;
        }
      }
      if (race.p.d >= race.length - 210 && !this.front) {
        this.front = 1;
        this.callout('Final stretch', milk, 5, 1.12);
      }
    }
    velocity(c, time, k) {
      const w = this.width,
        h = this.height;
      const cx = w * 0.5,
        cy = h * 0.431;
      c.save();
      c.translate(cx, cy);
      c.lineCap = 'round';
      for (const [angle, seed, speed, thick] of this.streaks) {
        const dx = cos(angle) * cx,
          dy = sin(angle) * h * 0.55;
        const a = (seed + time * (1.71 + speed * 1.81)) % 1;
        const t = 0.62 + a * 0.66,
          u = t + 0.21 * speed;
        c.beginPath();
        c.moveTo(dx * t, dy * t);
        c.lineTo(dx * u, dy * u);
        c.strokeStyle = 'rgba(219,255,252,' + k * sin(PI * a) * 0.29 + ')';
        c.lineWidth = this.scale * thick;
        c.stroke();
      }
      c.restore();
    }
    rank(c, r) {
      const s = this.scale,
        t = this.time;
      const compact = this.portrait || this.short;
      const u = compact ? min(0.85, this.width / 505, s * 1.07) : s;
      c.save();
      c.translate(this.inset + 2, this.top);
      c.scale(u, u);
      const trial = r.event.trial;
      // Position, stopwatch and neighborhood stay in one eye movement.
      if (!trial) {
        c.save();
        c.transform(1, 0, -0.1, 1, 6, 0);
        rect(c, 0, 3, 98, 76, 15, black);
        rect(c, 0, 0, 98, 75, 15, this.color, black, 3.4);
        c.restore();
        const pop = this.reduced ? 0 : this.updatePlace;
        label(c, r.rank, 34, 40, 65 + pop * 6, black, 'center', 1000, 0.09);
        label(c, suffix(r.rank), 74, 25, 23, black, 'center', 950, 0.1);
        label(c, '/ 7', 72, 53, 19, black, 'center', 950, 0.08);
        c.translate(111, 0);
      }
      const width = trial ? 194 : 173;
      c.save();
      c.transform(1, 0, -0.066, 1, 3, 0);
      rect(c, 0, 0, width, 75, 12, 'rgba(42,30,26,.89)', milk, 2.25);
      c.restore();
      label(c, timeText(t), width / 2 + 2, 24, trial ? 34 : 32, white, 'center', 920, 0.036);
      const showDelta = trial && r.ghost && r.time > 0.2;
      if (showDelta) {
        const delta = r.time - split(r.ghost, r.p.d);
        const word = (delta < -0.004 ? '−' : '+') + abs(delta).toFixed(2) + ' s';
        label(c, word, width / 2 - 2, 55, 21, delta <= 0 ? speedColor : pink, 'center', 910, 0.04);
      } else {
        label(c, r.zone, width / 2 - 2, 54, 19, this.color, 'center', 820);
      }
      if (!trial) c.translate(-111, 0);
      const extra = r.event.hunt ? 44 : 0;
      rect(c, 0, 86, 173 + extra, 39, 18, 'rgba(42,30,26,.87)', milk, 2);
      icon(c, fish, 27, 105, 1 + (this.reduced ? 0 : this.flick * 0.26), gold);
      label(
        c,
        r.fish + (extra ? ' / 77' : ''),
        63 + extra * 0.5,
        107,
        23,
        extra && r.fish >= 77 ? speedColor : white,
        'center',
        960
      );
      c.translate(extra, 0);
      rect(c, 85, 94, 1.7, 23, 1, '#fdf4df77');
      for (let i = 0; i < 3; i++)
        label(c, '7', 106 + i * 23, 107, 25, r.sevens > i ? gold : '#a3998e', 'center', 1000, 0.1);
      const delta = sectorDelta(r, this.bestSectors);
      if (delta !== null && (!compact || this.height > 660 || !this.portrait)) {
        // A short sector comparison uses the PB slot, leaving the middle
        // of the screen free for the upcoming road.
        const word = (delta < 0 ? '−' : '+') + (abs(delta) / 1000).toFixed(3);
        rect(c, 0, 134, 173, 37, 15, black, milk, 2);
        label(c, 'S' + r.splits.length, 25, 153, 19, white, 'center', 900, 0.1);
        label(c, word + ' s', 102, 154, 20, delta <= 0 ? speedColor : pink, 'center', 900, 0.045);
      } else if (trial && (r.target || this.pb > 0) && !compact) {
        rect(c, 0, 134, 173, 34, 15, 'rgba(42,30,26,.82)');
        label(
          c,
          (r.family ? r.family.name + '  ' : r.target ? 'VS  ' : 'PB  ') + timeText(r.target || this.pb),
          86,
          151,
          r.family ? 16 : 18,
          milk,
          'center',
          880
        );
      }
      c.restore();
    }

    spotter(c, r, side) {
      const car = alongside(r, side);
      if (!car) return;
      const lead = car.d - r.p.d;
      const color = '#' + GP.liveries[car.paint].trim.toString(16).padStart(6, '0');
      const s = this.scale,
        x = side === 1 ? this.width - this.inset : this.inset;
      const y = this.height * (this.short ? 0.57 : 0.54);
      c.save();
      c.translate(x - side * 39 * s, y);
      c.scale(s, s);
      c.globalAlpha = clamp((lead + 8.6) / 3) * clamp((3.2 - lead) / 1.32);
      rect(c, -25, -17, 50, 34, 10, black, milk, 2);
      label(c, car.number, 0, 1, 23, color, 'center', 980, 0.08);
      // The chevron points back as the other driver drops behind.
      c.scale(side, 1);
      c.translate(36, 0);
      c.rotate(clamp(-lead * 0.161, 0, 0.94));
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.beginPath();
      c.moveTo(-4, -11);
      c.lineTo(6, 0);
      c.lineTo(-4, 11);
      c.lineWidth = 11;
      c.strokeStyle = black;
      c.stroke();
      c.lineWidth = 6;
      c.strokeStyle = lead > -3.6 ? gold : milk;
      c.stroke();
      c.restore();
    }
    location(c, r) {
      const w = this.width,
        h = this.height;
      const mini = this.portrait || this.short || this.touch;
      const size = mini ? min(w * 0.292, h * 0.404, 178) : this.scale * 222;
      const x = mini ? w - size - this.inset : this.sides + 6;
      const y = mini ? this.top + max(45, min(w * 0.0356, 64)) + 17 : h - this.bottom - size * 0.627;
      c.save();
      c.translate(x, y);
      c.scale(size / 344, size / 344);
      this.map.draw(c, r);
      c.restore();
    }
    instruments(c, r, lookBack) {
      const w = this.width,
        h = this.height,
        touch = this.touch,
        s = this.scale;
      const inside = this.onboard && !lookBack;
      if (inside && touch) return;
      const compact = touch && w < 680;
      const u = compact ? clamp((w - 180) / 214, 0.65, 0.78) : s;
      let x = w - this.sides - 123 * u;
      let y = h - this.bottom - 66 * u;
      if (touch) {
        x = w * 0.5;
        y = h - (w < 431 ? max(107, h * 0.142) : max(72, h * 0.097));
        if (!this.portrait && w > 490) {
          x = w * (w < 694 ? 0.646 : 0.694);
          y = h - max(49, h * 0.102);
        }
      }
      c.save();
      c.translate(x, y);
      c.scale(u, u);
      const twist = r.p.air > 0.39 && r.p.flight > 1 && !r.p.spinning;
      const boost = r.p.boost > 0,
        available = twist || (r.charges >= 1 && r.cool === 0 && r.p.air <= 0.18);
      const tint = boost ? speedColor : milk;
      if (!inside) {
        const speed = GP.speedText(r.p.v, this.mph);
        if (!touch) {
          label(c, speed, 49, -36, 67, tint, 'right', 1000, 0.147, 7);
          label(c, this.mph ? 'MPH' : 'KM/H', 89, -24, 20, white, 'center', 950, 0.08, 4);
        } else {
          label(c, speed, 24, -14, 43, tint, 'right', 1000, 0.147, 6);
          label(c, this.mph ? 'MPH' : 'KM/H', 31, -9, 17, white, 'left', 900, 0.1, 4);
        }
        const width = touch ? (compact ? 173 : 216) : 239;
        c.save();
        c.transform(1, 0, -0.136, 1, -width / 2, touch ? 12 : 6);
        rect(c, -4, -4, width + 8, 28, 8, black, milk, 2.5);
        for (let i = 0; i < 2; i++) {
          const v = clamp(r.charges - i);
          const x = i * (width / 2 + 2),
            l = width * 0.5 - 2;
          rect(c, x, 0, l, 20, 5, '#594a43');
          if (v > 0.012)
            rect(c, x, 0, l * v, 20, min(5, (l * v) / 2), v === 1 ? (available ? speedColor : iris) : honey);
          if (v === 1) {
            c.save();
            c.globalAlpha = 0.62;
            rect(c, x + 3, 2, l - 6, 3, 2, white);
            c.restore();
          }
        }
        c.restore();
      }
      if (!touch) {
        const color = available ? white : '#ffe4b2';
        if (available) {
          icon(c, bolt, -99, 51, 1, twist ? pink : color);
          label(c, twist ? 'TWIST' : 'POUNCE', -78, 53, 20, color, 'left', 960, 0.105, 3);
          rect(c, 37, 37, 80, 28, 7, 'rgba(42,30,26,.77)', color, 2);
          label(c, this.pad ? 'A' : 'SPACE', 77, 52, 15, color, 'center', 860);
        } else if (r.charges < 1) {
          const left = max(1, Math.ceil((1 - r.charges) * 10 - 1e-5));
          icon(c, fish, -93, 52, 0.9, gold);
          label(c, left + ' TO RECHARGE', -68, 53, 19, milk, 'left', 920, 0.08, 4);
        } else {
          label(c, 'RECHARGING', 0, 53, 19, milk, 'center', 910, 0.08, 4);
        }
      }
      c.restore();
    }
    banner(c, word, y, color, amount, size = 1, slant = true) {
      // Composite the lettering and plate together. WebKit can drop just the
      // lettering when a transformed fillText changes opacity over a WebGL frame.
      if (amount <= 0) return;
      const upper = word.toUpperCase();
      const plate = (this.plate ??= document.createElement('canvas'));
      if (this.plateText !== upper || this.plateColor !== color) {
        const ctx = plate.getContext('2d'),
          fs = 44;
        ctx.font = '1000 44px "DM Sans", sans-serif';
        const width = ctx.measureText(upper).width + fs * 1.23;
        plate.width = 3 * Math.ceil(width + 12);
        plate.height = 3 * 84;
        ctx.setTransform(3, 0, 0, 3, plate.width / 2, plate.height / 2);
        rect(ctx, -width / 2, -fs * 0.698 + 5, width, fs * 1.41, fs * 0.253, black);
        rect(ctx, -width / 2, -fs * 0.698, width, fs * 1.41, fs * 0.253, color, black, 3.6);
        label(ctx, upper, 0, fs * 0.045, fs, black, 'center', 1000);
        this.plateText = upper;
        this.plateColor = color;
      }
      const w = plate.width / 3,
        s = min(this.scale * size, (this.width * 0.84) / w) * (this.reduced ? 1 : mix(0.77, 1, amount));
      c.save();
      c.globalAlpha = amount;
      c.translate(this.width / 2, y);
      c.scale(s, s);
      if (slant) c.rotate(-0.043);
      c.transform(1, 0, -0.155, 1, 0, 0);
      c.drawImage(plate, -w / 2, -42, w, 84);
      c.restore();
    }
    message(c, r, lights, lookBack) {
      const t = r.time,
        w = this.width,
        h = this.height;
      if (lights >= 0) {
        if (this.onboard) {
          const s = min(this.scale, w / 395);
          c.save();
          c.translate(w / 2, this.portrait ? h * 0.186 : h * 0.135);
          c.scale(s, s);
          rect(c, -121, -28, 242, 56, 15, black, milk, 2.2);
          for (let i = 0; i < 5; i++) dot(c, (i - 2) * 47, 0, 18, i < lights ? '#ff4a36' : '#5d3c32', '#17101c', 2);
          c.restore();
        }
        const how = this.pad
          ? 'Stick to steer   ·   A to pounce'
          : this.touch
            ? 'Hold arrows to steer   ·   Tap bolt to pounce'
            : '←  →   Steer       SPACE   Pounce';
        const launch = this.pad ? 'Press A' : this.touch ? 'Tap the bolt' : 'Press Space';
        const instruction = lights >= 4 ? launch + ' at lights out for a boost' : how;
        const wide = min(this.scale * 427, w * 0.9);
        const u = wide / 427;
        const y = this.touch ? (this.portrait ? h * 0.263 : h * 0.805) : h * 0.941;
        c.save();
        c.translate(w / 2, y);
        c.scale(u, u);
        rect(c, -213, -23, 426, 46, 23, 'rgba(41,29,26,.91)', milk, 2);
        label(c, instruction, 0, 2, this.touch ? 19 : 20, white, 'center', 860);
        c.restore();
        return;
      }
      const y = this.portrait ? max(153, h * 0.226) : h * 0.145;
      if (t < 0.703) {
        this.banner(
          c,
          r.perfect ? 'Perfect start!' : 'Go!',
          y,
          speedColor,
          r.perfect ? 1 : clamp((0.72 - t) * 5),
          r.perfect ? 0.71 : 1.22
        );
        return;
      }
      if (lookBack) {
        this.banner(c, 'Rear view', y, milk, 1, 0.61, false);
        return;
      }
      if (this.msg && this.msg.end > t) {
        const m = this.msg;
        this.banner(c, m.text, y, m.color, min(1, (t - m.begin) * 16, (m.end - t) * 5.4), 0.71);
      } else if (this.zoneTime > 0.04 && r.event.trial && r.ghost) {
        this.banner(c, r.zone, y, milk, min(1, this.zoneTime * 3), 0.58, false);
      }
    }
    confetti(c, t) {
      if (this.reduced || t > 4) return;
      const w = this.width,
        h = this.height,
        s = this.scale;
      for (const [a, b, speed, drift, color] of this.rain) {
        const k = t - b * 1.24;
        if (k < 0) continue;
        const x = w * (a + drift * k * 0.075) + sin(k * 8 + b * 16) * 14;
        const y = h * (k * (0.41 + speed * 0.15) + k * k * 0.046) - 13;
        if (y > h + 20) continue;
        c.save();
        c.translate(x, y);
        c.rotate(k * 5.5 * drift + a * 34);
        c.fillStyle = color;
        c.fillRect(-6 * s * cos(a + t * 6), -4 * s, 12 * s * cos(a + t * 6), 8 * s);
        c.restore();
      }
    }
    render(r, dt, lights, after, tokens, lookBack = false) {
      this.time = r.time;
      this.cues(tokens, r);
      this.flick = damp(this.flick, 0, 12, dt);
      this.updatePlace = damp(this.updatePlace, 0, 9, dt);
      this.zoneTime = max(0, this.zoneTime - dt * 0.81);
      this.burst = damp(this.burst, r.p.boost > 0 && r.p.v > 44 ? 1 : 0, 9, dt);
      const c = this.ctx,
        w = this.width,
        h = this.height;
      c.clearRect(0, 0, w, h);
      if (r.done) {
        this.confetti(c, after);
        if (after < 1.67) this.banner(c, 'Finish!', h * 0.139, honey, clamp((1.67 - after) * 4), 1.27);
        return;
      }
      c.fillStyle = this.shadow;
      c.fillRect(0, 0, w, h);
      if (!this.reduced && this.burst > 0.015) this.velocity(c, r.time, this.burst);
      this.rank(c, r);
      this.location(c, r);
      if (this.onboard && !lookBack && r.rivals.length) {
        this.spotter(c, r, -1);
        this.spotter(c, r, 1);
      }
      this.instruments(c, r, lookBack);
      this.message(c, r, lights, lookBack);
    }
  }
  Object.assign(GP, { MapView, HUD, timeText, suffix, split, milliseconds, alongside, sectorDelta });
})();
