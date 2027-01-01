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
  float radius, level, rush, cabin, lpf, rough, last, high, grit;
  void init(int i) {
    radius = nominalRadius(i);
    dust.seed = 0x2a57ab8u + unsigned(i) * 0x100319u;
    sheet.tune(1554 + itof(i) * 43, .81f);
    comb.tune(4260 + itof(i) * 106, 1.129f);
    arch.tune(407 + itof(i) * 21, 1.28f);
    lpf = poleHz(2140);
    rough = poleHz(41);
    high = poleHz(6240);
  }
  void set(const Wheel &w, float mm, float inside, float elapsed) {
    const float speed = greater(absVal(w.advance), radius * absVal(w.spin));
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
    const float s = (.723f * edge + .464f * shush) * level * (1 - .363f * grit) +
                    rush * (.717f * valve + .249f * shush);
    const float open = tone.to(s, high) * texture;
    return blend(open, jacket.to(open, lpf), .63f * cabin);
  }
};

// Each ear hears one side of the shell plus a quieter path across it.
// The poles are art directed. The number of impacts follows the storm,
// the area exposed above the halo and the air moving past that ear.
struct Raindrops {
  struct Band {
    float density, diameter, fall;
  };
  static constexpr Band bands[] = {RAIN_BANDS};
  Random source;
  Knob bed, low, helmet, pressure, tapNoise;
  Ring screen, fizz, shell, high;
  Mode front, pavement, skin, bead;
  Ding crown, shield, pin;
  float side, muffle, amount, contact, rate, direct, corner, gain, hard, flow;
  float limitAt[sizeof(bands) / sizeof(Band)];
  float strike, thump, fast, tail, level;
  void init(int ear) {
    side = ear ? 1 : -1;
    source.seed = 0x571b4u + unsigned(ear) * 0x4f8b045u;
    front.tune(2041 + 144 * itof(ear), 1.32f);
    pavement.tune(5077 - 315 * itof(ear), .718f);
    muffle = poleHz(797);
    skin.tune(702 + 63 * side, 1.21f);
    bead.tune(2746 - 121 * side, 1.319f);
    fast = relax(dt / .00074f);
    tail = relax(dt / .00313f);
    hard = poleHz(5430);
    gain = root(hz / 48000);
  }
  void set(const Frame &f, float elapsed) {
    const float near = helmet.toward(f.cabin, 34, elapsed);
    const float wind = pressure.toward(f.onboard, 47, elapsed);
    const float open = bed.toward(f.rainfall, 16, elapsed);
    const float speed = f.onboard * sat(f.car[0].speed / 37.f);
    const float spray = f.mist * f.onboard;
    direct = near;
    amount = gain * ((.073f + speed * .015f) * open + .067f * spray);
    contact = wind * (.244f + .93f * near);
    corner = gain * (speed * .036f + spray * .154f) * open;
    // Projected area per ear in m². Some of the incoming drops are
    // carried over the visor by the deflected flow above the bodywork.
    flow = lesser(90, absVal(f.airSpeed) + 1.27f * greater(0, side * f.cross));
    rate = 0;
    for (unsigned i = 0; i < sizeof(bands) / sizeof(Band); i++) {
      const Band b = bands[i];
      rate += b.density * (.031f * b.fall + .0073f * flow);
      limitAt[i] = rate;
    }
    level = dt * rate * open * f.onboard;
  }
  void impact() {
    unsigned j = 0;
    const float select = .5f * (1 + source.noise()) * rate;
    while (j + 1 < sizeof(bands) / sizeof(Band) && select >= limitAt[j])
      j++;
    const Band b = bands[j];
    const float d = b.diameter + .167f * source.noise();
    const float face = .0073f * flow;
    const bool frontal = .5f * (1 + source.noise()) * (.031f * b.fall + face) < face;
    const float normal = (frontal ? root(.295f * square(flow) + square(.61f * b.fall)) : b.fall) *
                         (.797f + .179f * source.noise());
    // Compress the impulse of the few very large drops. Vary contact
    // point, pitch and decay. Small drops excite more of the upper modes.
    const float mass = d * d * d;
    const float kick = .0787f * soft(mass * normal * .028f);
    const float scale = 1.185f - .116f * d;
    const float bright = scale * (frontal ? 1.23f : .87f);
    strike += kick * bright * 4.31f;
    thump += kick * (frontal ? 2.56f : 3.19f);
    const float pulse = source.noise() < 0 ? -kick : kick;
    crown.strike(622 + 71 * source.noise() + 26 * side, .00262f + .00086f * source.noise(),
                 pulse * (frontal ? .274f : .567f));
    shield.strike((1803 + 197 * source.noise()) * (.724f + .276f * scale),
                  .00159f + .00056f * source.noise(), pulse * bright * .68f);
    pin.strike((3394 + 382 * source.noise()) * (.53f + .47f * scale),
               .000924f + .00031f * source.noise(), pulse * bright * .61f);
  }
  float sample() {
    const float a = source.noise(), b = source.noise();
    if (source.noise() > 1 - 2 * level)
      impact();
    const float wash = screen.band(a, front);
    const float hiss = fizz.band(b, pavement);
    const float s = low.to(a, muffle);
    const float rain = amount * (.625f * wash + .516f * hiss + .799f * s);
    const float outside = rain * (1 - .48f * direct) + corner * (.332f * wash + .129f * hiss);
    strike -= fast * strike;
    thump -= tail * thump;
    const float brief = high.band(tapNoise.to(a * strike, hard), bead);
    const float broad = shell.band(b * thump, skin);
    const float drops = crown.tick() + shield.tick() + pin.tick() + gain * (brief + broad);
    return outside + contact * .18f * soft(drops / .18f);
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
