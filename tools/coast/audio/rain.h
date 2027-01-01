#pragma once
#include "arch.h"

// A contact entering deeper water makes a short burst of displaced
// liquid, then the sustained spray is mainly upper-midband noise.
// Each corner listens to its own tread. A lifted wheel falls silent.
struct WaterJet {
  Random dust;
  Mode sheet, comb, arch;
  Ring fan, sparkle, panel;
  Knob sustain, burst, jacket, grains, tone;
  float level, rush, cabin, lpf, rough, last, high, grit;
  void init(int i) {
    dust.seed = 0x2a57ab8u + unsigned(i) * 0x100319u;
    sheet.tune(1554 + itof(i) * 43, .81f);
    comb.tune(4260 + itof(i) * 106, 1.129f);
    arch.tune(407 + itof(i) * 21, 1.28f);
    lpf = poleHz(1476);
    rough = poleHz(41);
    high = poleHz(6240);
  }
  void set(const Wheel &w, float mm, float inside, float elapsed) {
    const float speed = greater(absVal(w.advance), .25f * absVal(w.spin));
    const float slip = sat(w.slip * .146f);
    const float roll = sat(speed * .021f) * sat(speed * .209f);
    const float jet = roll * root(mm / (.51f + mm)) * (.99f + .37f * slip);
    const float bump = greater(0, mm - last) * roll;
    last = mm;
    const float target = jet * (1 + .384f * sat(mm - 1));
    const float k = sustain.toward(target, jet > sustain.x ? 49 : 24, elapsed);
    const float plume = greater(burst.x, lesser(1.21f, bump));
    burst.x = plume * (1 - relax(elapsed * 12.7f));
    const float scale = root(hz / 48000);
    level = .173f * scale * k;
    rush = (.594f * plume + .14f * k) * scale;
    grit = sat(w.gravel + w.shoulder);
    cabin = inside;
  }
  float sample() {
    if (level < .00001f && rush < .00001f)
      return 0;
    const float a = dust.noise(), b = dust.noise();
    const float texture = limit(1 + 6.1f * grains.to(a, rough), .36f, 1.873f);
    const float valve = panel.band(b, arch);
    const float edge = sparkle.band(a, comb);
    const float shush = fan.band(a, sheet);
    const float s =
        (.723f * edge + .464f * shush) * level * (1 - .363f * grit) + rush * (.717f * valve + .249f * shush);
    const float open = tone.to(s, high) * texture;
    return blend(open, jacket.to(open, lpf), .84f * cabin);
  }
};

// The listener's rain bed and the impulses on the car are separate.
// A trackside camera lacks the roof modes. A tunnel stops deposition
// at the local listener while water at the wheels may linger briefly.
struct Raindrops {
  Random source;
  Knob bed, low, glass, pressure;
  Ring screen, fizz, shell, high, frame, plate;
  Mode front, pavement, skin, tin, brace, tap;
  Knob splash, thud, tapNoise, pulse, wave;
  float soft, amount, contact, rate, direct, hollow, drive, corner, pin, tail, gain, hard;
  void init(int side) {
    source.seed = 0x571b4u + unsigned(side) * 0x4f8b045u;
    front.tune(2041 + 144 * itof(side), 1.32f);
    pavement.tune(5077 - 315 * itof(side), .718f);
    soft = poleHz(797);
    skin.tune(384 + itof(side) * 19, 3.97f);
    brace.tune(875 - itof(side) * 65, 3.24f);
    tin.tune(2250 + itof(side) * 191, 2.95f);
    tap.tune(3693 - itof(side) * 231, 2.01f);
    pin = relax(dt / .00104f);
    tail = relax(dt / .00581f);
    hard = poleHz(6715);
    gain = root(hz / 48000);
  }
  void set(const Frame &f, float elapsed) {
    const float near = glass.toward(f.cabin, 34, elapsed);
    const float wind = pressure.toward(f.onboard, 47, elapsed);
    const float open = bed.toward(f.rainfall, 16, elapsed);
    const float speed = f.onboard * sat(f.car[0].speed / 37.f);
    const float spray = f.mist * f.onboard;
    direct = near;
    drive = wind;
    const float scale = root(hz / 48000);
    amount = scale * ((.058f + speed * .017f) * open + .055f * spray);
    contact = wind * (.278f + .915f * near);
    hollow = .121f + .879f * near;
    corner = scale * (speed * .084f + spray * .217f) * open;
    rate = dt * (open * (192 + speed * 267) + spray * 315);
  }
  float sample() {
    const float a = source.noise(), b = source.noise();
    if (b > 1 - 2 * rate) {
      const float size = .5f + .5f * source.noise();
      const float pressure = .035f + .408f * square(square(size));
      const float seat = .5f + .5f * source.noise();
      // Two brief decaying bursts excite a fixed set of panel modes.
      // The underside receives more low energy than the face of the glass.
      splash.x += pressure * (.571f + seat * .846f);
      thud.x += pressure * (.138f + .417f * (1 - seat));
    }
    const float wash = screen.band(a, front);
    const float hiss = fizz.band(b, pavement);
    const float s = low.to(a, soft);
    const float rain = amount * (.625f * wash + .516f * hiss + .799f * s);
    const float outside = rain * (1 - .61f * direct) + corner * (.332f * wash + .129f * hiss);
    const float brief = gain * tapNoise.to(pulse.to(splash.to(0, pin), pin * 3.7f) * a, hard);
    const float broad = gain * wave.to(thud.to(0, tail), tail * 5) * b;
    const float body = 1.548f * shell.band(broad, skin) + 1.173f * frame.band(broad, brace);
    const float beads = .629f * high.band(brief, tin) + .338f * plate.band(brief, tap) + .139f * broad;
    const float drops = body * hollow + beads * (.641f + .316f * drive);
    return outside + contact * drops;
  }
};

struct Shower {
  WaterJet contact[4];
  Raindrops drops[2];
  float ambient;
  Knob position;
  bool live;
  void init() {
    for (int i = 0; i < 4; i++)
      contact[i].init(i);
    drops[0].init(0);
    drops[1].init(1);
  }
  void set(const Frame &f, int n) {
    live = f.wet > 0;
    if (!live)
      return;
    ambient = f.ambience;
    const float elapsed = dt * itof(n);
    const float inside = position.toward(f.cabin, 39, elapsed);
    for (int i = 0; i < 4; i++)
      contact[i].set(f.wheel[i], f.film[i], inside, elapsed);
    for (auto &d : drops)
      d.set(f, elapsed);
  }
  void wheels(Pair &out) {
    if (!live)
      return;
    for (int i = 0; i < 4; i++)
      out.split(contact[i].sample(), i & 1 ? .46f : -.46f);
  }
  void sky(Pair &out) {
    if (!live || !ambient)
      return;
    const float a = ambient * drops[0].sample(), b = ambient * drops[1].sample();
    out.add(a + .183f * b, b + .183f * a);
  }
};
