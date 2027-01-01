#pragma once
#include "arch.h"

// Air across a door mirror and side window. Broad surface noise moves
// towards one side with yaw or crosswind. The low buffet increases in
// a wake while the mean rush recedes slightly.
struct Stream {
  Knob drift, air, silk, glass, high, rumble, door, jet, swirl;
  Ring mast, seal, body;
  Mode mirror, seam, panel;
  Random eddy;
  float gain, buffet, howl, wall, cut, low, top, gust, roller, fall;
  void init(int side) {
    eddy.seed = side < 0 ? 0xa232db32u : 0xb72f24e1u;
    gust = poleHz(9);
    low = poleHz(43);
    cut = poleHz(742);
    top = poleHz(3860);
    roller = poleHz(218);
    fall = poleHz(26);
  }
  void set(float v, float side, float cabin, float cover, float elapsed) {
    const float fast = sat(v / 68);
    const float area = drift.toward(sat(.51f + .425f * side), 16, elapsed);
    const float force = air.toward(fast * (.41f + .59f * fast), 17, elapsed);
    const float cabinFlow = 1 - .31f * cabin;
    gain = force * (.64f + .721f * area) * root(hz / 48000);
    buffet = gain * (.802f + cover * .39f);
    howl = gain * cabinFlow * (1 - cover * .168f);
    mirror.tune(310 + 468 * fast, 1.78f);
    seam.tune(990 + 1420 * fast, 2.35f);
    panel.tune(79 + 23 * area, 1.26f);
    wall = poleHz(1954 - 1273 * cabin);
  }
  float sample() {
    const float a = eddy.noise();
    const float b = eddy.noise();
    const float c = eddy.noise();
    const float pressure = rumble.to(a, roller);
    const float screen = body.band(pressure, panel);
    const float blast = door.hp(pressure, low);
    const float wake = swirl.to(c, gust);
    const float flex = silk.hp(a, fall);
    const float whistle = mast.band(flex, mirror);
    const float rush = high.hp(jet.to(b, top), cut);
    const float trim = seal.band(rush, seam);
    const float hiss = glass.to(.153f * whistle + .095f * rush + .093f * trim, wall);
    return (1 + 9.8f * wake) * (.131f * screen + .219f * blast) * buffet + hiss * howl;
  }
};
struct Wind {
  Stream left, right;
  void init() {
    left.init(-1);
    right.init(1);
  }
  void set(const Frame &f, float elapsed) {
    const float flow = root(square(f.airSpeed) + square(f.cross));
    const float v = flow * sat(f.car[0].speed * .104f);
    const float turn = limit(f.cross * .129f + f.yaw * .19f, -1, 1);
    const float cover = f.car[0].wake;
    left.set(v, -turn, f.cabin, cover, elapsed);
    right.set(v, turn, f.cabin, cover, elapsed);
  }
  Pair sample() {
    const float a = left.sample(), b = right.sample();
    return {a + .39f * b, b + .39f * a};
  }
};
