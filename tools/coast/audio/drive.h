#pragma once
#include "air.h"
#include "note.h"
#include "mount.h"

struct Box {
  Phase pinion, mesh, ring;
  Knob shaft, gear, engage, moment, roll;
  Ring case1, case2;
  Mode bell, transfer;
  float chosen, cut, step, reverse;
  void init() {
    // A lightweight case transmits the selected straight-cut pair,
    // plus a lower whine from the two final drives.
    bell.tune(2172, 3);
    transfer.tune(953, 2.34f);
    step = relax(dt / .00985f);
    cut = relax(dt / .026f);
  }
  void set(const Vehicle &v, int n) {
    const float elapsed = dt * itof(n);
    // Teeth on the output gears. Effective ratios in core/power
    // include more precision than the voice needs at engagement.
    const float teeth[] = {50, 43, 43, 39, 41, 34, 30};
    chosen = teeth[int(limit(v.gear, 0, 6))];
    shaft.toward(absVal(v.shaft) / TAU, 64, elapsed);
    reverse = v.gear < 0 ? 2.35f : 1;
    moment.toward(sat(absVal(v.clutch) * .00273f), 47, elapsed);
    engage.toward(v.shifter > .017f ? 0 : 1, 63, elapsed);
  }
  float sample(float white) {
    const float freq = roll.to(shaft.x, step);
    const float count = gear.to(chosen, cut);
    const float tooth = mesh.take(freq * dt);
    const float wobble = sine(tooth) + .17f * white;
    const float a = pinion.tone(freq * (count + .134f * wobble));
    const float b = ring.tone(freq * (14 + .085f * wobble));
    const float g = .8f + .19f * wobble;
    const float pin = g * a + .91f * case1.band(a, bell);
    const float axle = b + .77f * case2.band(b, transfer);
    const float gain = (.41f + .59f * moment.x) * sat(freq * .046f);
    return gain * (.0081f * engage.x * reverse * pin + .0104f * axle);
  }
};

struct Powertrain {
  Pulse cycle;
  Note note;
  Cradle cradle;
  Exhaust exhaust;
  Change shift;
  Turbo turbo;
  Induction intake;
  Box box;
  Random breeze;
  float tail, inlet, mechanics;
  void init(int index) {
    cycle.init(index);
    note.init();
    cradle.init();
    shift.init();
    box.init();
    breeze.seed = 0x7b6c125du + unsigned(index) * 4953u;
  }
  void set(const Vehicle &v, int n) {
    cycle.set(v, n);
    note.set(cycle);
    exhaust.set(cycle, n);
    intake.set(cycle);
    turbo.set(v, cycle, n);
    shift.set(v);
    box.set(v, n);
    cradle.set(v, n);
  }
  void sample() {
    const float wind = breeze.noise();
    const float pressure = cycle.sample(wind);
    const float shot = shift.burn(breeze.noise());
    const float port = exhaust.sample(pressure, shot, breeze.noise());
    const float draw = intake.sample(cycle, breeze.noise());
    const float hiss = turbo.sample(breeze.noise());
    const float gears = box.sample(wind);
    const float lever = shift.dogbox(breeze.noise());
    const float texture = note.sample(cycle, breeze.noise(), port);
    const float frame = cradle.sample(pressure, wind);
    tail = .361f * port + .244f * shift.crack + .947f * shift.force + texture + .459f * frame;
    inlet = .42f * draw + 1.41f * hiss + .19f * texture;
    mechanics = 1.22f * gears + 1.27f * lever + .801f * frame;
  }
};
