#pragma once
#include "arch.h"

// The film releases at the left stud, then crackles as it folds.
// Trigger the two catches only on forward crossings. Entering a replay
// partway through a gesture must not produce a second snap.
struct Tear {
  Knob tension, rustle;
  Ring plastic, cuff;
  Mode edge, suede;
  Ding tab, crease;
  float last, pan, pull;
  bool ready;
  void init() {
    edge.tune(4213, 1.27f);
    suede.tune(1189, 1.02f);
  }
  void set(float phase, float t) {
    if (ready && phase - last < .19f) {
      if (last < .414f && phase >= .414f) {
        tab.strike(1931, .0023f, .123f);
        crease.strike(763, .0052f, .079f);
      }
      if (last < .667f && phase >= .667f) {
        tab.strike(2428, .0038f, .083f);
        crease.strike(1112, .0047f, .067f);
      }
    }
    last = phase;
    ready = true;
    const float r = sat((phase - .398f) / .288f);
    pan = -.46f + .57f * r;
    pull = tension.toward(4 * r * (1 - r), 122, t);
    rustle.toward(sat(1 - absVal(phase - .293f) * 6.11f) +
                      sat(1 - absVal(phase - .838f) * 7.24f),
                  46, t);
  }
  void add(Pair &p, float white, float weight) {
    const float grain = absVal(white);
    if (pull > .25f && grain > 1.f - 253.f * dt)
      crease.strike(906 + 422.f * white, .0013f, .041f * pull);
    const float crinkle = plastic.band(white, edge);
    const float fold = cuff.band(white, suede);
    p.split((tab.tick() + crease.tick() + .153f * pull * crinkle) * weight,
            pan);
    p.split(.091f * rustle.x * fold * weight, -.43f);
  }
};

struct Controls {
  Knob shoes, low, slip, palm;
  Random dash;
  Ding latch, pin, click, pump;
  Ring left, right, leather, bushing;
  Mode pad[2], seam, shaft;
  Tear film;
  float filmGain;
  float lever, press, angle, rack, weight, brakes, vibration, tick, lastValve,
      norm;
  bool ready;
  void init() {
    dash.seed = 0x5132ddc3u;
    film.init();
    seam.tune(1230, 2);
    shaft.tune(383, 3.72f);
    tick = relax(dt / .018f);
    norm = root(hz / 48000);
  }
  void set(const Frame &f, float t) {
    const Vehicle &v = f.car[0];
    if (ready) {
      if ((lever < .096f && f.hand >= .096f) ||
          (lever >= .096f && f.hand < .096f)) {
        latch.strike(661, .0161f, .073f);
        pin.strike(168, .026f, .169f);
        click.strike(2273, .004f, .062f);
      }
      if (press > .015f && v.brake <= .015f) {
        pin.strike(228, .0162f, .038f);
        click.strike(2020, .0032f, .017f);
      }
      if (f.traction > .15f && lastValve < .15f)
        pump.strike(401, .021f, .042f);
    }
    lastValve = f.traction;
    ready = true;
    lever = f.hand;
    press = v.brake;
    weight = palm.toward(f.cabin, 36, t);
    if (f.steering != angle)
      rack = sat(absVal(f.steering - angle) * 42);
    angle = f.steering;
    rack *= 1 - relax(t * 21);
    pad[0].tune(2871 + .56f * lesser(f.leftDisc, 800), 15.81f);
    pad[1].tune(2985 + .62f * lesser(f.rightDisc, 800), 18.28f);
    const float pedal = sat(v.brake * 3) * (1 - .69f * v.brake);
    brakes = pedal * sat(v.speed * .73f) * square(sat(1 - v.speed * .092f)) *
             (1 - f.staged);
    vibration = limit(absVal(f.rightG) * .72f + absVal(f.forwardG) * .33f +
                          absVal(f.verticalG - 1) * .89f,
                      0, 2);
    film.set(v.film, t);
    filmGain = 1 - .459f * f.wet;
  }
  Pair sample() {
    const float a = dash.noise(), b = dash.noise();
    const float squeak = shoes.to(brakes, tick) * norm;
    const float l = left.band(a, pad[0]), r = right.band(b, pad[1]);
    const float knock = latch.tick() + pin.tick() + click.tick() + pump.tick();
    const float gloves = slip.to(rack, tick) * leather.band(a, seam) * .044f;
    const float stress =
        low.to(vibration, tick) * bushing.band(b, shaft) * .034f;
    Pair p = {};
    p.split((.186f + .814f * weight) * knock +
                .759f * weight * (gloves + stress),
            .19f);
    p.add((l + .52f * r) * squeak * .328f, (r + .52f * l) * squeak * .328f);
    film.add(p, b, (.012f + .988f * weight) * filmGain);
    return p;
  }
};
