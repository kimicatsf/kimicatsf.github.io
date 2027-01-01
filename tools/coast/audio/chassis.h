#pragma once
#include "arch.h"

// Follow the actual wash phase, including the motor reversal and the
// pause at full travel. The rubber edge sweeps across the stereo image.
struct Blade {
  Knob travel, hose, motor, glass;
  Ring swipe, washer;
  Mode edge, nozzle;
  Ding stop, link;
  Phase screw;
  float last, g, rate, parked, speed;
  bool ready;
  void init() {
    edge.tune(439, 1.41f);
    nozzle.tune(2316, 1.32f);
    rate = poleHz(653);
    parked = relax(dt / .021f);
  }
  void set(float phase, float t, float wet) {
    if (ready && ((last < .522f && phase >= .522f) || (last < 1 && phase == 1))) {
      stop.strike(152, .033f, .094f);
      link.strike(767, .0064f, .032f);
    }
    if (ready && phase < last) {
      stop.strike(206, .014f, .043f);
      link.strike(1323, .0029f, .034f);
    }
    last = phase;
    ready = true;
    const float q = phase < .54f ? sat((phase - .053f) / .471f) : sat((1 - phase) / .46f);
    g = travel.toward(q * q * (3 - 2 * q), 73, t);
    speed = 4 * q * (1 - q);
    hose.toward(phase < .176f && !wet ? 1 : 0, 48, t);
  }
  void add(Pair &p, float white, float weight) {
    const float turn = motor.to(speed, parked);
    const float vel = glass.to(.16f * white, rate);
    const float strain = swipe.band(white, edge);
    const float spray = washer.band(white, nozzle);
    const float rubber = turn * (.16f * strain + vel);
    const float drive = screw.tone(78 + 193 * turn) * turn * .011f;
    p.split((rubber + drive) * weight, .493f - .98f * g);
    p.split((stop.tick() + link.tick() + hose.x * .173f * spray) * weight, -.13f);
  }
};

struct Controls {
  Knob shoes, low, slip, palm;
  Random dash;
  Ding latch, pin, click, pump;
  Ring left, right, leather, bushing;
  Mode pad[2], seam, shaft;
  Blade blade;
  float bladeGain;
  float lever, press, angle, rack, weight, brakes, vibration, tick, lastValve, norm;
  bool ready;
  void init() {
    dash.seed = 0x5132ddc3u;
    blade.init();
    seam.tune(1230, 2);
    shaft.tune(383, 3.72f);
    tick = relax(dt / .018f);
    norm = root(hz / 48000);
  }
  void set(const Frame &f, float t) {
    const Vehicle &v = f.car[0];
    if (ready) {
      if ((lever < .096f && f.hand >= .096f) || (lever >= .096f && f.hand < .096f)) {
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
    brakes = pedal * sat(v.speed * .73f) * square(sat(1 - v.speed * .092f)) * (1 - f.staged);
    vibration =
        limit(absVal(f.rightG) * .72f + absVal(f.forwardG) * .33f + absVal(f.verticalG - 1) * .89f, 0, 2);
    blade.set(v.wiper, t, f.wet);
    bladeGain = 1 - .459f * f.wet;
  }
  Pair sample() {
    const float a = dash.noise(), b = dash.noise();
    const float squeak = shoes.to(brakes, tick) * norm;
    const float l = left.band(a, pad[0]), r = right.band(b, pad[1]);
    const float knock = latch.tick() + pin.tick() + click.tick() + pump.tick();
    const float gloves = slip.to(rack, tick) * leather.band(a, seam) * .044f;
    const float stress = low.to(vibration, tick) * bushing.band(b, shaft) * .034f;
    Pair p = {};
    p.split((.186f + .814f * weight) * knock + .759f * weight * (gloves + stress), .19f);
    p.add((l + .52f * r) * squeak * .328f, (r + .52f * l) * squeak * .328f);
    blade.add(p, b, (.088f + .912f * weight) * bladeGain);
    return p;
  }
};
