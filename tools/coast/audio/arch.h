#pragma once
#include "frame.h"

// Damped normal mode after a local impact. Rotate the quadrature pair
// together. Keeping the excitation separate from the next random event
// lets a few large stones ring out among the much smaller loose grains.
struct Ding {
  float x, y, s, c;
  void strike(float f, float duration, float gain) {
    const float decay = 1 - relax(dt / duration);
    const float phase = lesser(.403f, f * dt);
    s = decay * sine(phase);
    c = decay * sine(phase + .25f);
    y += gain;
  }
  float tick() {
    if (absVal(x) + absVal(y) < .0000007f)
      return 0;
    const float a = x * c + y * s;
    y = y * c - x * s;
    return x = a;
  }
};

// Separate strikes on the exposed floor at each corner. A grain leaves the surface with a
// tangential velocity related to wheel speed. The rate and energy distribution fall on the swept
// line. An unloaded corner cannot keep firing stones.
struct Scatter {
  Random toss;
  Knob activity, bed, chips, liner, stone, high, bottom;
  Ding tick, plate, bolt;
  float radius, sharp, tail, knock, cavity, energy, busy, dense, cut, bump, floor;
  void init(int i) {
    radius = nominalRadius(i);
    toss.seed = 0x008c0ae5u + unsigned(i) * 0x592f2831u;
    sharp = relax(dt / .00085f);
    tail = relax(dt / .0049f);
    bump = relax(dt / .018f);
    cavity = poleHz(615);
    cut = poleHz(4940);
    floor = poleHz(1454);
  }
  void set(const Wheel &w, float elapsed) {
    const float grit = sat(w.gravel * (1 - .82f * w.swept) + w.shoulder * .481f);
    const float speed = absVal(w.spin) * radius;
    const float spin = sat(speed * .022f);
    const float load = root(sat(w.load / 3840));
    const float slip = sat(w.slip * .124f);
    const float drive = spin * grit * load;
    const float pebbles =
        activity.toward(drive * (.69f + .58f * slip), drive > activity.x ? 26 : 12, elapsed);
    const float drift = sat(absVal(w.advance) / 38);
    bed.toward(grit * load * (.61f * drift + .87f * slip), 37, elapsed);
    busy = dt * 48 * pebbles;
    dense = dt * 557 * bed.x;
    energy = sat(spin * .742f + .61f * slip + .09f * drift);
  }
  float sample(float air) {
    const float test = toss.noise();
    if (test > 1 - 2 * busy) {
      const float a = .5f + .5f * toss.noise();
      const float b = toss.noise();
      const float impulse = energy * (.021f + .123f * a * a * a);
      const float f = 2880 - 1840 * a;
      tick.strike(2 * f + 424 * b, .0024f + .0014f * b, impulse * .716f);
      plate.strike(f + 93 * b, .0039f + .0032f * a, impulse);
      if (a > .72f)
        bolt.strike(509 + 178 * b, .0135f + .0031f * b, 1.039f * impulse);
      chips.x += 2.35f * impulse;
      stone.x += 1.07f * impulse;
    }
    if (test < -1 + 2 * dense) {
      const float b = toss.noise();
      const float impulse = (.0078f + .041f * b * b) * (.51f + .49f * energy);
      chips.x += impulse;
      stone.x += impulse;
      knock += .99f * impulse;
    }
    const float small = chips.to(0, sharp);
    const float cluster = stone.to(0, tail);
    knock -= bump * knock;
    const float bits = liner.to(air, cut) * small;
    return tick.tick() + plate.tick() + bolt.tick() + bits + high.to(air, floor) * cluster +
           bottom.to(air, cavity) * knock;
  }
};

struct Shock {
  Random grit;
  Ding piston, dome, knuckle, pump;
  Phase joint, oval;
  Knob rail, rate, pad, weight, arm, track, mark, tick, spin, pressure;
  Ring strut, upper;
  Mode shell, spring;
  float last, height, valve, run, shove, drag, crush, tap, lock, axis, motion, grain, step;
  void init(int i) {
    grit.seed = 0x36a528d5u + unsigned(i) * 0x21a5365u;
    shell.tune(i < 2 ? 144 : 131, 2.35f);
    spring.tune(i < 2 ? 62 : 71, 1.67f);
    drag = relax(dt / .0047f);
    crush = relax(dt / .039f);
    tap = relax(dt / .012f);
    lock = relax(dt / .015f);
    grain = poleHz(547);
    step = poleHz(951);
  }
  void set(const Wheel &w, float elapsed) {
    const float contact = sat(w.load / 2400);
    const float speed = absVal(w.advance);
    const float loose = sat(w.gravel + w.shoulder);
    const float change = absVal(w.velocity - last);
    const float shock = sat((greater(w.shock * .917f, change * .67f) - .183f) * 1.76f);
    const float impact = shock - height;
    if (impact > .09f) {
      const float a = grit.noise();
      const float intensity = .19f * (impact - .07f) * (.59f + .41f * contact);
      piston.strike(84 + 19 * a, .038f, .98f * intensity);
      dome.strike(383 + 124 * a, .0117f + .0049f * a, .58f * intensity);
      knuckle.strike(1958 + 650 * a, .0038f, .221f * intensity);
    }
    height = greater(height * (1 - relax(elapsed * 16)), shock);
    last = w.velocity;
    // ABS solenoid movement is measured at each valve, not inferred
    // by playing a fixed pulse whenever the brake is touched.
    const float move = absVal(valve - w.valve);
    if (move > .02f)
      pump.strike(276 + 89 * grit.noise(), .019f, limit(move, 0, .6f) * .125f);
    valve = w.valve;
    const float momentum = root(sat(w.load / 4543));
    const float driving = sat(speed * .087f);
    weight.toward((.116f + .073f * loose + .082f * w.kerb) * driving * momentum +
                      sat(w.shock - .021f) * .929f,
                  38, elapsed);
    shove = limit(w.velocity, -1.1f, 1.1f);
    run = w.advance / .87f; // matches ground.surface
    if (w.kerb > 0 && rail.x < .002f) {
      joint.t = wrap(w.station / .87f);
      rate.x = run;
    }
    rail.toward(w.kerb * driving * momentum, 41, elapsed);
    if (w.flat > .000072f && mark.x < .0005f) {
      oval.t = wrap(w.phase / TAU);
      spin.x = w.spin / TAU;
    }
    mark.toward(sat((w.flat - .000072f) * 889) * driving * contact, 67, elapsed);
    motion = w.spin / TAU;
    axis = root(hz / 48000);
  }
  float sample(float noise) {
    const float movement = arm.to(shove, drag);
    const float force = pad.hp(movement, crush);
    const float load = track.to(weight.x, tap);
    const float roughness = load * noise * axis;
    const float beat = strut.band(roughness, shell);
    const float thud = upper.band(roughness, spring);
    float hit = 0;
    if (rail.x > .0001f) {
      const float bump = joint.tone(rate.to(run, lock));
      const float block = .48f * bump + .62f * sine(wrap(2 * joint.t)) +
                          .412f * sine(wrap(3 * joint.t)) + .284f * sine(wrap(5 * joint.t)) +
                          .159f * sine(wrap(7 * joint.t));
      const float chatter = pressure.to(noise, grain) * square(bump);
      hit += rail.x * (.148f * block + .316f * chatter);
    }
    if (mark.x > .0001f) {
      const float centre = oval.take(spin.to(motion, lock) * dt);
      const float bend = square(sat(1 - absVal(wrap(centre + .5f) - .5f) * 11));
      hit += mark.x * bend * (tick.to(noise, step) * .57f + .13f);
    }
    return piston.tick() + dome.tick() + knuckle.tick() + pump.tick() + hit + .046f * force +
           .426f * beat + .946f * thud;
  }
};
