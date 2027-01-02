#pragma once
#include "arch.h"

// The shell and the contacted object behave differently. Keep the
// moving contact's rough scrape separate from the transient load that
// compressed the bumper. A grazing hit can produce a long, quiet tail.
struct Surface {
  float centre, decay, ring, crackle, drag;
};
constexpr Surface contacts[] = {
    {361, .104f, .53f, .53f, .62f}, // another car
    {126, .032f, .22f, .23f, .74f}, // tire stack
    {226, .052f, .48f, .67f, .61f}, // timber
    {506, .142f, 1, 1, .98f},       // steel rail
    {177, .061f, .43f, .84f, .81f}, // stone or concrete
    {291, .063f, .71f, .89f, .62f}, // undertray
};
struct Impact {
  Random bits;
  Ding sill, crossbar, rail, hinge, buckled, lens, clamp, flex, loose, fastener;
  Mode panel, fold, flange, groove, howl;
  Ring shell, metal, brace, rasp, vibration;
  Knob load, rub, thunder, depth, burst, blade, position;
  float pan, light, traction, last, tail, stroke, bright, recoil, casing, folding, grind, shock, speed,
      tinkle;
  int surface;
  float slow, fast, dull, damp, trim, hf, metallic, shut;
  void init(unsigned id) {
    bits.seed = 0xd698d23u + 0x79a3894bu * id;
    panel.tune(136, 1.82f);
    fold.tune(587, 3.23f);
    flange.tune(1619, 4.19f);
    slow = relax(dt / .118f);
    fast = relax(dt / .037f);
    dull = relax(dt / .0089f);
    damp = relax(dt / .211f);
    trim = root(hz / 48000);
    hf = poleHz(4981);
    metallic = poleHz(1441);
    shut = poleHz(313);
  }
  void strike(float rate, float side, int kind) {
    const Surface &m = contacts[kind];
    const float gain = sat((rate - .19f) / (6.87f + .594f * rate));
    const float energy = .86f * gain + .14f * gain * gain;
    const float squish = .962f + .14f * bits.noise();
    const float force = energy * (1 + .2f * bits.noise());
    pan = side;
    surface = kind;
    sill.strike(76 * squish, .071f, force * .499f);
    crossbar.strike(151 * squish, .056f, -force * .319f);
    rail.strike(m.centre * squish, m.decay, force * (.12f + .188f * m.ring));
    hinge.strike(2.327f * m.centre * squish, .63f * m.decay, -force * .261f * m.ring);
    shock = energy;
    folding = energy;
    stroke = 1.229f * energy;
    bright = .694f * m.crackle * energy;
    tail = energy * (.091f + .913f * m.crackle);
    light = greater(light, sat((rate - 2.37f) * .11f) * (.173f + .659f * m.ring));
    recoil = .034f + .017f * bits.noise() + .018f * gain;
    casing = greater(casing, gain);
  }
  void set(const Vehicle &v, float t) {
    const int kind = int(limit(v.plate, 0, 5));
    // An incoming block can remain current for several audio callbacks.
    // Trigger on an increasing envelope. Continuous contact is driven by rub.
    if (v.thump > .259f && v.thump > last + .111f && v.thump > 4 * casing)
      strike(v.thump, v.wall, kind);
    last = v.thump;
    if (v.scrape > .07f) {
      if (v.wall != 0)
        pan = v.wall;
      surface = kind;
    }
    const Surface &m = contacts[surface];
    const float input = sat((v.scrape - .09f) * .063f) * m.drag;
    traction = load.toward(input, input > load.x ? 58 : 15, t);
    speed = rub.toward(v.scrape, 21, t);
    grind = position.toward(pan, 63, t);
    groove.tune(m.centre * (1 + .01f * speed), 3.81f);
    howl.tune(534 + 3.6f * speed + 1.19f * m.centre, 4.9f + 4 * m.ring);
  }
  float sample() {
    if (traction < .0001f && casing < .0001f)
      return 0;
    const Surface &m = contacts[surface];
    const float a = bits.noise(), b = bits.noise();
    if (recoil > 0 && (recoil -= dt) <= 0) {
      buckled.strike(281 + 156 * b, .048f, .296f * casing);
      stroke += .39f * casing;
      bright += .316f * casing * m.crackle;
    }
    const float chatter = traction * sat(speed * .065f);
    if (a > 1 - dt * (136 * tail + 77 * chatter)) {
      const float bite = .59f + .41f * b;
      const float volume = bite * (tail + .37f * chatter);
      clamp.strike(732 + b * 411, .013f + .006f * b, .237f * volume);
      burst.x += .74f * volume;
    }
    if (b < -1 + dt * 212 * light) {
      const float mass = .5f + .5f * a;
      lens.strike(3717 + 2150 * a, .0115f + .0061f * a, .139f * light);
      if (a > .51f) {
        fastener.strike(1780 + 511 * a, .0248f, .161f * light * mass);
        tinkle += .154f * light;
      }
    }
    if (a < -1 + dt * 149 * folding) {
      const float crackle = folding * (.37f + .61f * absVal(b));
      flex.strike(251 + 142 * b, .042f, .243f * crackle);
      loose.strike(816 - 422 * b, .031f, .224f * crackle * m.ring);
      burst.x += .772f * crackle;
    }
    const float rough = blade.to(a, hf);
    const float open = burst.to(0, dull);
    const float flash = depth.to(rough, metallic);
    const float mass = thunder.to(b, shut);
    const float tearing = .211f * rough + .583f * flash + .713f * brace.band(b, flange);
    const float crease = metal.band(b, fold);
    const float jolt = shell.band(a, panel);
    const float impact = (.421f * rough + 2.06f * crease + 2.71f * flash) * bright +
                         (1.82f * mass + 2.6f * jolt) * stroke + shock * (.405f * crease + .76f * mass) +
                         (.61f * rough + 2.4f * crease) * open;
    const float slide = rasp.band(a, groove) + vibration.band(b, howl) * m.ring;
    const float friction = traction * (.641f * mass + .523f * slide + tearing * .397f * m.crackle);
    const float modes = sill.tick() + crossbar.tick() + rail.tick() + hinge.tick() + buckled.tick();
    const float debris =
        clamp.tick() + lens.tick() + flex.tick() + loose.tick() + fastener.tick() + tinkle * rough;
    shock -= shock * slow;
    stroke -= stroke * fast;
    bright -= bright * fast;
    tail -= tail * slow;
    tinkle -= tinkle * dull;
    folding -= folding * slow;
    light -= light * damp;
    casing -= casing * damp;
    return modes + debris + trim * (.827f * impact + 1.166f * friction);
  }
  void add(Pair &p) {
    const float signal = sample();
    p.split(signal * .804f, grind * .318f);
  }
};
