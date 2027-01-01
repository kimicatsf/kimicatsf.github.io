#pragma once
#include "frame.h"

// Delay, in samples, is the acoustic path to each ear. Changing that
// length produces Doppler directly. geometry.mjs supplies the retarded
// distance and its derivative. Predict between display updates and close
// residual error gently to avoid audible stair steps on a 30 Hz screen.
constexpr float C = 343;
struct Slip {
  Random eddies;
  Knob level, wind, pressure, high, low;
  float stream, wall, grain, leak;
  void init(int index) {
    eddies.seed = 0xb34b04e9u + unsigned(index) * 0x68e9443fu;
    wall = poleHz(126);
    grain = poleHz(903);
    leak = poleHz(48);
  }
  void set(const Vehicle &v, const Frame &f, float seconds) {
    // Displaced air washes over a nearby microphone slightly later
    // than the front of a passing car. In a close fight also let
    // the wake on the exposed side of the cockpit be heard.
    // The sidepod mic is already in the slipstream. Save the sharp gust
    // for a car crossing the mic, including a roadside fly-by.
    const float passing = sat((v.speed - 7) * .0174f) * sat(v.relative / greater(9, v.speed));
    const float near = square(sat(1 - v.distance / 16));
    const float angle = 1 - .68f * v.front;
    const float exposed = (1 - .61f * f.cabin) * (1 - .94f * v.blocked);
    const float drive = near * passing * angle * exposed * f.effects;
    level.toward(drive, drive > level.x ? 24 : 6.21f, seconds);
    stream = level.x * root(hz / 48000);
  }
  float sample() {
    if (stream < .000024f)
      return 0;
    const float a = eddies.noise(), b = eddies.noise();
    const float plume = low.hp(pressure.to(a, wall), leak);
    const float passing = high.hp(wind.to(b, grain), wall);
    return stream * (3.914f * plume + .81f * passing);
  }
};

struct Travel {
  Line<65536> tail, nose;
  Slip air;
  Knob cover, side, level, balance, left, right;
  float age, stamp, serial, rate, increment, last, transition;
  float gainL, gainR, cutL, cutR, interaural, tailLevel, noseLevel, stride;
  double delay;
  float filled;
  bool live;
  void set(const Frame &f, const Vehicle &v, int n) {
    const float seconds = itof(n) * dt;
    air.set(v, f, seconds);
    const float size = hz / C;
    const float now = limit(v.distance, .16f, 227) * size;
    const float derivative = limit(v.radial / C, -.412f, .412f);
    const bool cut = !live || f.changed != serial || absVal(now - float(delay)) > 21 * size;
    if (f.time != stamp || cut)
      age = 0;
    stamp = f.time;
    if (cut) {
      last = float(delay);
      transition = live ? 1 : 0;
      delay = now;
      rate = derivative;
      serial = f.changed;
      live = true;
    }
    const float predicted = now + lesser(.065f, age) * derivative * hz;
    age += seconds;
    const float scale = sat((.095f - age) / .033f);
    rate = blend(rate, derivative * scale, relax(seconds * 106));
    const float correction = limit((predicted - float(delay)) * dt * 9.6f, -.058f, .058f);
    increment = rate + correction;
    stride = dt / .014f;
    const float height = side.toward(v.pan, 89, seconds);
    const float front = balance.toward(v.front, 76, seconds);
    const float shade = cover.toward(v.blocked, 29, seconds);
    const float gain =
        level.toward(v.gain, 48, seconds) * (1 - .823f * shade) * (1 - .34f * f.cabin);
    gainL = gain * root(1 - .672f * height);
    gainR = gain * root(1 + .672f * height);
    const float range = limit(v.distance, 0, 232);
    const float sky = 14900 / (1 + range * .0174f);
    const float open = blend(sky, 759, shade) * (1 - .56f * f.cabin);
    cutL = poleHz(open / (1 + 2.15f * greater(0, height)));
    cutR = poleHz(open / (1 + 2.15f * greater(0, -height)));
    interaural = .000303f * hz * height;
    tailLevel = 1.08f - .604f * front;
    noseLevel = .32f + 1.011f * front;
  }
  float read(float path) const {
    const float d = limit(path, 0, 65533);
    float gain = sat((filled - d) * dt * 87);
    return gain * (tail.at(d) * tailLevel + nose.at(d) * noseLevel);
  }
  void write(float a, float b) {
    tail.put(a);
    nose.put(b);
    filled = lesser(68000, filled + 1);
  }
  void add(Pair &out) {
    float a = read(float(delay) + interaural);
    float b = read(float(delay) - interaural);
    if (transition > 0) {
      const float old = read(last);
      a = blend(a, old, transition);
      b = blend(b, old, transition);
      transition -= stride;
    }
    delay += increment;
    if (delay < 0)
      delay = 0;
    if (delay > 65533)
      delay = 65533;
    const float wind = air.sample();
    out.add(gainL * left.to(a + wind, cutL), gainR * right.to(b + wind, cutR));
  }
};
