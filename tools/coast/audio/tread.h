#pragma once
#include "arch.h"

// Near the edge of adhesion tread blocks alternately grip and let go.
// White noise supplies irregular excitation. Positive feedback narrows
// the main resonance into a squeal as dissipation rises. No tone on
// unloaded rubber, the loose part of the road or a stationary footprint.
struct Sing {
  Mode tread, upper;
  Ring call, scuff;
  Knob drift, pitch, bend, level, rub;
  float previous, gain, crown, regeneration, rate, variation;
  void init(int i) {
    const float nominal[] = {.956f, 1.029f, 1.046f, .982f};
    variation = nominal[i];
    rate = poleHz(34);
  }
  void set(const Wheel &w, float elapsed) {
    const float contact = sat(w.load / 1370);
    const float hard = 1 - sat(w.gravel + w.shoulder);
    const float mass = root(limit(w.load / 3100, 0, 1.65f));
    const float lateral = sat(w.lateral / greater(.01f, w.slip));
    const float shear = sat((w.demand - .57f) * 2.385f);
    const float depth = sat((w.slip - 1.075f) * .479f);
    const float power = sat(w.energy / 12800);
    const float loaded = hard * contact * mass;
    // At large slip the force from the brush falls back to sliding
    // friction. Recover the saturated case from dissipated power.
    const float locked = sat((w.slip - 4.7f) * .157f) * sat(w.energy / 9100);
    const float slide = greater(square(shear) * depth, .92f * locked);
    const float grip = slide * (.40f + .60f * power);
    const float drive = loaded * grip * (.63f + .37f * lateral + .161f * locked);
    const float energy = level.toward(drive, drive > level.x ? 22 : 15, elapsed);
    rub.toward(loaded * shear * sat(w.slip * .59f), 23, elapsed);
    // Tread becomes thinner as material wears off. Keep the change
    // small because the carcass and backing still have thickness.
    const float elastic = 1 + .191f * w.wear + .036f * (w.pressure - 2.06f) -
                          .00051f * limit(w.temperature - 61, -40, 132);
    const float bite = bend.toward(grip, 21, elapsed);
    const float hook = (844 + 264 * bite + 29 * lateral - 53 * (mass - 1) - 89 * locked);
    const float f = pitch.toward(hook * variation * elastic, 37, elapsed);
    const float centre = greater(546, f * (1 + 1.24f * drift.x));
    tread.tune(centre, 4.18f + 7.38f * bite);
    upper.tune(centre * (1.746f + .089f * lateral), 3.41f + bite * 2);
    regeneration = .851f * bite;
    const float trim = root(hz / 48000);
    gain = trim * (.706f * energy + .143f * rub.x);
    crown = trim * (.062f * energy + .056f * rub.x);
  }
  float sample(float air, float scrape) {
    const float a = limit(drift.to(scrape, rate), -.227f, .227f);
    const float pressure = air * (1 + 4 * a);
    const float s = call.band(pressure + previous, tread);
    previous = regeneration * .247f * soft(s * 4.05f);
    const float rasp = scuff.band(scrape + .475f * pressure, upper);
    return s * gain + rasp * crown;
  }
};

// Rubber cavity, air expelled between blocks and aperiodic tread noise.
// The cavity is nearly fixed in pitch, the tread band moves with spin.
struct Roll {
  Ring cavity, tone, grit;
  Mode chamber, pattern, texture;
  Knob tread, mud, load, rumble;
  float volume, rattle, roar, fine, travel, radius;
  void init(int i) {
    radius = nominalRadius(i);
    travel = i < 2 ? 59 : 63;
    chamber.tune(i < 2 ? 214 : 207, 3.81f);
  }
  void set(const Wheel &w, float elapsed) {
    const float speed = lesser(81, greater(absVal(w.advance), absVal(w.spin) * radius));
    const float contact = sat(w.load / 1300) * root(sat(w.load / 6581));
    const float dirt = sat(w.gravel * (1 - .49f * w.swept) + .46f * w.shoulder);
    const float speedGain = sat(speed * .0156f);
    const float movement = sat(speed * .18f) * speedGain;
    const float run = load.toward(contact * movement, 38, elapsed);
    const float chip = mud.toward(dirt, 26, elapsed);
    const float energy = sat(w.energy / 16600);
    const float rate = root(hz / 48000);
    volume = run * rate * (.391f + .331f * chip + .158f * energy);
    rattle = run * rate * (.059f + .062f * chip + contact * .046f);
    fine = run * rate * (.017f + .057f * chip + .052f * energy);
    const float h = tread.toward(absVal(w.spin) / TAU, 19, elapsed);
    pattern.tune(greater(270, travel * h), 2.04f);
    texture.tune(832 + 1076 * speedGain, 1.07f);
    roar = poleHz(280 + 288 * speedGain);
  }
  float sample(float low, float high) {
    const float road = cavity.band(low, chamber) + .79f * rumble.to(low, roar);
    const float pad = tone.band(high, pattern);
    const float gritNoise = grit.band(high, texture);
    return volume * road + rattle * pad + fine * gritNoise;
  }
};

struct Rubber {
  Sing sing;
  Roll roll;
  Random tread;
  Shock hub;
  Scatter stones;
  Knob shield;
  float felt, inside;
  void init(int i) {
    sing.init(i);
    roll.init(i);
    hub.init(i);
    stones.init(i);
    felt = poleHz(2030);
    tread.seed = 0x465e01d1u + 0xa426a301u * unsigned(i);
  }
  void set(const Wheel &w, float elapsed, float cab) {
    inside = cab;
    hub.set(w, elapsed);
    stones.set(w, elapsed);
    sing.set(w, elapsed);
    roll.set(w, elapsed);
  }
  float sample() {
    const float a = tread.noise();
    const float b = tread.noise();
    const float c = tread.noise();
    const float d = tread.noise();
    const float gravel = stones.sample(tread.noise());
    const float suspension = hub.sample(tread.noise());
    const float air = roll.sample(a, b) + sing.sample(c, d) + gravel * .72f;
    const float cab = shield.to(air, felt);
    return blend(air, cab, inside * .59f) + suspension * (1.06f + .66f * inside);
  }
};

struct Contact {
  Rubber corner[4];
  Knob inside, forwardMix;
  float frontPan, rearPan, frontLevel, rearLevel;
  void init() {
    for (int i = 0; i < 4; i++)
      corner[i].init(i);
  }
  void set(const Frame &f, int n) {
    const float elapsed = dt * itof(n);
    const float cab = inside.toward(f.cabin, 43, elapsed);
    const float forward = forwardMix.toward(f.lead, 37, elapsed);
    frontPan = .225f + .17f * forward;
    rearPan = .367f - .176f * forward;
    frontLevel = (.77f + .19f * forward) * (1 - .28f * cab);
    rearLevel = (.96f - .239f * forward) * (1 - .27f * cab);
    for (int i = 0; i < 4; i++)
      corner[i].set(f.wheel[i], elapsed, cab);
  }
  Pair sample() {
    Pair p = {};
    p.split(corner[0].sample() * frontLevel, -frontPan);
    p.split(corner[1].sample() * frontLevel, frontPan);
    p.split(corner[2].sample() * rearLevel, -rearPan);
    p.split(corner[3].sample() * rearLevel, rearPan);
    return p;
  }
};
