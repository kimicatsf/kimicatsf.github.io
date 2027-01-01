#pragma once
#include "air.h"
#include "mount.h"
#include "note.h"

// Rotation of the gearbox output shaft, in turns. Every gear stays in
// mesh even while its dog ring is disengaged. Crossfade the energy in
// the old and new tooth trains rather than sweeping a fictitious gear.
struct Box {
  Phase mesh;
  Knob shaft, engage, moment, roll, fade, coast;
  Ring case1, case2, bell;
  Mode casing, transfer, shaftMode;
  float chosen, previous, step, reverse, change;
  void init() {
    casing.tune(2689, 2.6f);
    transfer.tune(1252, 2.34f);
    shaftMode.tune(3690, 3.76f);
    step = relax(dt / .0046f);
    change = relax(dt / .0092f);
  }
  void set(const Vehicle &v, int n) {
    const float elapsed = dt * itof(n);
    const float teeth[] = {OUTPUT_TEETH};
    static_assert(sizeof(teeth) / sizeof(float) == 7);
    const float next = teeth[int(limit(v.gear, 0, 6))];
    if (chosen != next) {
      previous = chosen ? chosen : next;
      chosen = next;
      fade.x = 0;
    }
    shaft.toward(absVal(v.shaft) / TAU, 93, elapsed);
    reverse = v.gear < 0 ? 1.95f : 1;
    moment.toward(sat(absVal(v.clutch) / 346), 72, elapsed);
    coast.toward(sat(-v.clutch * .023f), 36, elapsed);
    engage.toward(v.shifter > .026f ? .068f : 1, 81, elapsed);
  }
  float tooth(float rotation, float count, float speed) const {
    // Ease the last few kHz out before the device's Nyquist limit.
    const float energy = sat((.45f - speed * count * dt) * 8.33f);
    return energy * sine(wrap(count * rotation));
  }
  float sample(float white) {
    const float freq = roll.to(shaft.x, step);
    const float rev = mesh.take(freq * dt);
    const float wobble = sine(rev);
    const float scatter = rev + .00116f * wobble + .00071f * white;
    const float amount = fade.to(1, change);
    const float a = blend(tooth(scatter, previous, freq), tooth(scatter, chosen, freq), amount);
    const float b = tooth(scatter, FINAL_PINION, freq);
    const float pin =
        (.82f + .14f * wobble) * a + .94f * case1.band(a, casing) + .33f * bell.band(a, shaftMode);
    const float axle = b + .83f * case2.band(b, transfer);
    const float pull = .231f + .769f * moment.x + .252f * coast.x;
    const float drive = pull * sat(freq * .032f);
    const float power = engage.x * reverse;
    return drive * (.0122f * power * pin + .0101f * axle);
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
