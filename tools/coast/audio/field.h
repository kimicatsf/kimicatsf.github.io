#pragma once
#include "travel.h"
#include "drive.h"
#include "impact.h"

// Same crank, shift schedule and pipe model as the driver. More distant
// cars share an aggregate tread voice and omit cabin-only noises.
struct Rival {
  Travel direct;
  Pulse cycle;
  Exhaust exhaust;
  Change shift;
  Induction intake;
  Impact impact;
  Mode pitch;
  Ring tyre, spray;
  Mode droplets;
  float sprayLevel;
  Knob track, loose, rough, speed;
  Random air;
  float spine, grit, road, flow, motor, level, dark, age;
  void init(int index) {
    direct.air.init(index);
    cycle.init(index);
    shift.init();
    shift.gas.seed += 5457u * unsigned(index);
    impact.init(unsigned(index));
    air.seed = unsigned(index) * 0xfe9b871u + 0x25478459u;
    dark = poleHz(1416);
    droplets.tune(3920, .864f);
  }
  void set(const Frame &f, const Vehicle &v, int n, float depth) {
    const float t = dt * itof(n);
    cycle.set(v, n);
    exhaust.set(cycle, n);
    shift.set(v);
    intake.set(cycle);
    impact.set(v, t);
    const float slip = track.toward(v.sliding, 27, t);
    const float dust = loose.toward(v.stones, 21, t);
    flow = speed.toward(sat(v.speed / 64), 25, t);
    const float scale = root(hz / 48000);
    pitch.tune(795 + 308 * slip + 74 * cycle.voice, 3.91f + 14 * slip);
    const float damp = depth / (.41f + depth);
    spine = scale * slip * 1.28f * (1 - .31f * damp);
    sprayLevel = scale * flow * .685f * damp;
    grit = scale * flow * (.101f + .436f * dust);
    road = scale * flow * (.155f + .18f * dust);
    level = f.effects;
    motor = f.engines;
    direct.set(f, v, n);
  }
  void sample(Pair &out) {
    const float a = air.noise();
    const float b = air.noise();
    const float path = road * rough.to(a, dark);
    const float tire = tyre.band(b, pitch) * spine;
    const float water = sprayLevel > 0 ? sprayLevel * spray.band(b, droplets) : 0;
    const float wheel = path + grit * b * .17f + tire + water;
    const float signal = cycle.sample(a);
    const float fire = shift.burn(air.noise());
    const float shell = exhaust.sample(signal, fire, air.noise());
    const float mouth = intake.sample(cycle, b);
    const float noise = (wheel + impact.sample() * .621f) * level;
    const float tip = .371f * shell + .26f * shift.crack + shift.force;
    direct.write(tip * motor + noise * .53f, .41f * mouth * motor + noise * .469f);
    direct.add(out);
  }
};
struct Neighbours {
  Rival rivals[CARS - 1];
  void init() {
    for (int i = 1; i < CARS; i++)
      rivals[i - 1].init(i);
  }
  void play(const Frame &f, Pair *sum, int n) {
    for (int i = 1; i < int(f.count) && i < CARS; i++) {
      const Vehicle &v = f.car[i];
      Rival &r = rivals[i - 1];
      r.age = v.gain > 0 ? 0 : r.age + dt * itof(n);
      // Keep advancing for the maximum propagation time before
      // parking. Gate stale samples on return to earshot.
      if (r.age > .77f) {
        r.direct.live = false;
        continue;
      }
      if (!r.direct.live)
        r.direct.filled = 0;
      r.set(f, v, n, f.water[i]);
      for (int j = 0; j < n; j++)
        r.sample(sum[j]);
    }
  }
};
