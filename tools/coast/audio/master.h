#pragma once
#include "signal.h"

// Keep the weight of a gear engagement. Remove sensor and body motion
// below the useful audio band before they take away headroom. The two
// ears share a very short compressor for collisions and close groups.
struct Speaker {
  Mode sub;
  float a, b;
  Knob high, glue;
  float edge, warm;
  void init() {
    sub.tune(23.5f, .707107f);
    warm = poleHz(3420);
    edge = poleHz(7320);
  }
  float sample(float x) {
    const float v = sub.a * (a + sub.g * (x - b));
    const float q = sub.g * v;
    const float h = x - v * sub.loss - (b + q);
    a = 2 * v - a;
    b += 2 * q;
    const float s = .696f * h + .304f * high.to(h, warm);
    return .715f * s + .285f * glue.to(s, edge);
  }
};
struct Master {
  Speaker left, right;
  Knob hit, power;
  float attack, release, close, open;
  void init() {
    left.init();
    right.init();
    attack = relax(dt / .0031f);
    release = relax(dt / .067f);
    close = relax(dt / .023f);
    open = relax(dt / .327f);
  }
  void sum(Pair &p) {
    const float a = left.sample(p.l), b = right.sample(p.r);
    const float peak = greater(absVal(a), absVal(b));
    const float fast = hit.to(peak, peak > hit.x ? attack : release);
    const float energy = .5f * (a * a + b * b);
    const float slow = power.to(energy, energy > power.x ? close : open);
    const float k = 1.107f / (1 + .493f * greater(0, fast - .47f) + 2.99f * greater(0, slow - .0484f));
    p.l = .943f * soft(a * k);
    p.r = .943f * soft(b * k);
  }
};
