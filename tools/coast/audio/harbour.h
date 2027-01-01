#pragma once
#include "frame.h"

// Natural calls and applause. Source rate is independent of the
// hardware. Uploaded once to the worklet, retained when a run resets.
constexpr int FANS = 120000, BIRDS = 104000;
constexpr float SOURCE = 20000;
float sounds[FANS + BIRDS];
template <int N> inline float cubic(const float *data, double pos) {
  const int i = int(pos);
  const float t = float(pos - i);
  const float a = data[i ? i - 1 : N - 1], b = data[i], c = data[i + 1 < N ? i + 1 : 0],
              e = data[i + 2 < N ? i + 2 : i + 2 - N];
  const float left = .5f * (c - a), right = .5f * (e - b);
  return b + t * (left + t * (3 * (c - b) - 2 * left - right + t * (2 * (b - c) + left + right)));
}

struct Bleachers {
  double first, second;
  Knob amount, azimuth;
  float advance, level, pan;
  void init() {
    second = 47203.561;
    advance = SOURCE * dt;
  }
  void set(const Frame &f, float t) {
    level = .287f * amount.toward(f.crowd, 25, t);
    pan = .517f * azimuth.toward(f.crowdPan, 22, t);
  }
  void add(Pair &a) {
    if (level > .00001f) {
      const float l = cubic<FANS>(sounds, first) * level;
      const float r = cubic<FANS>(sounds, second) * level;
      a.add((.85f * l + .61f * r) * (1 - pan), (.57f * l + .92f * r) * (1 + pan));
    }
    first += advance;
    second += advance * .964352;
    if (first >= FANS)
      first -= FANS;
    if (second >= FANS)
      second -= FANS;
  }
};

struct Flock {
  double position;
  bool active;
  float advance, level, pan;
  Knob rate, gain, bearing;
  void set(const Frame &f, float t, bool jump) {
    if (f.callAge >= 0 && f.gull > 0) {
      if (!active || jump || absVal(float(position / SOURCE) - f.callAge) > .52f) {
        position = f.callAge * SOURCE;
        rate.x = f.callPitch;
      }
      advance = dt * SOURCE * rate.toward(f.callPitch, 69, t);
      pan = .737f * bearing.toward(f.gullPan, 55, t);
      active = true;
    } else
      active = false;
    level = .309f * gain.toward(active ? f.gull : 0, 48, t);
  }
  void add(Pair &a) {
    if (level < .000001f || position >= BIRDS || position < 0)
      return;
    const float y = cubic<BIRDS>(sounds + FANS, position);
    position += advance;
    a.split(y * level, pan);
  }
};

struct Swell {
  Random noise;
  Phase tide, seas;
  Knob air, foam, heavy, bottom;
  float spray, weight, sub, top, trim, crest, surf;
  void init(unsigned seed) {
    noise.seed = seed;
    top = poleHz(6247);
    spray = poleHz(1482);
    weight = poleHz(229);
    sub = poleHz(53);
    trim = root(hz / 48000);
    seas.t = wrap(itof(int(seed)) * .000013f);
  }
  void set(float t) {
    // Slightly independent breakers under a shared, slower swell.
    float y = .47f + .31f * sine(tide.take(t * .1387f)) + .217f * sine(seas.take(t * .2183f));
    crest = y * y;
    surf = y;
  }
  float sample() {
    const float y = noise.noise();
    const float white = air.to(y, top);
    const float shush = foam.to(white, spray);
    const float body = heavy.to(shush, weight);
    const float rush = bottom.hp(body, sub);
    return trim * (rush * (.349f + .345f * surf) + shush * (.037f + .057f * crest) +
                   (white - shush) * (.004f + .037f * crest));
  }
};
struct Surf {
  Swell west, east;
  Knob bearing, height;
  float level, pan;
  void init() {
    west.init(366773u);
    east.init(1218521u);
  }
  void set(const Frame &f, float t) {
    west.set(t);
    east.set(t);
    pan = .501f * bearing.toward(f.surfPan, 14, t);
    level = .673f * height.toward(f.surf, 10, t);
  }
  void add(Pair &p) {
    if (level < .00007f)
      return;
    const float a = west.sample() * level, b = east.sample() * level;
    p.add((a + .32f * b) * (1 - pan), (b + .32f * a) * (1 + pan));
  }
};

// Compressed-air warning horns. The low pair sound in unison.
// The two sides at midspan have distinct fundamentals. Pitch,
// breath and radiation lobes are estimates, not bridge recordings.
struct Trumpet {
  Phase base, shift;
  Knob valve, throat, bearing, distance;
  float velocity, pan, level, key, damping;
  void set(float x, float side, float speed, float fundamental, float t) {
    pan = .319f * bearing.toward(side, 32, t);
    const float press = valve.toward(x * speed, x > valve.x ? 26 : 7, t);
    level = press;
    key = fundamental;
    const float ratio = speed > 0 ? speed : 1;
    if (!distance.x)
      distance.x = ratio;
    velocity = distance.toward(ratio, 26, t) * (1 - .023f * square(1 - sat(press)));
    damping = poleHz(1225);
  }
  void add(Pair &p) {
    if (level < .00001f)
      return;
    const float rate = dt * velocity * key;
    const float a = base.take(rate);
    const float b = shift.take(rate * 1.0027f);
    // Clipped diaphragm oscillation plus a small fractional detune.
    const float fog = sine(a) + .444f * sine(wrap(2 * a + .045f)) +
                      .293f * sine(wrap(3 * a + .673f)) + .177f * sine(wrap(5 * a + .29f)) +
                      .079f * sine(wrap(7 * b));
    const float y = throat.to(fog + .25f * sine(b), damping);
    p.split(level * y, pan);
  }
};

struct Clapper {
  Phase mode[7];
  float damping[7], amp[7], frequency[7];
  float gate, hammer, rate;
  Random air;
  void init() {
    // Inharmonic partials of a struck brass bell, including beating
    // modes either side of the prominent second resonance.
    const float f[] = {432.7f, 792.1f, 798.36f, 1223.5f, 1781.1f, 2614.9f, 3767.5f};
    const float t[] = {3.137f, 2.44f, 2.37f, 1.591f, 1.119f, .925f, .405f};
    for (int i = 0; i < 7; i++) {
      frequency[i] = f[i];
      damping[i] = 1 - relax(dt * 6.90775f / t[i]);
    }
    air.seed = 76107;
    gate = 1 - relax(dt * 394);
  }
  void strike(float force) {
    const float weights[] = {.241f, .72f, .38f, .723f, .451f, .479f, .33f};
    for (int i = 0; i < 7; i++)
      amp[i] += weights[i] * force;
    hammer = force;
  }
  float sample() {
    hammer *= gate;
    float x = 1.313f * air.noise() * hammer;
    for (int i = 0; i < 7; i++) {
      amp[i] *= damping[i];
      x += amp[i] * mode[i].tone(rate * frequency[i]);
    }
    return x;
  }
};
struct Grip {
  Clapper bell;
  Knob amount, bearing, rate, attack;
  float last, pan, level, decay;
  void init() {
    bell.init();
    last = -1;
    decay = poleHz(3370);
  }
  void set(const Frame &f, float t) {
    const float age = f.bellAge;
    if (f.bell > 0 && age >= 0) {
      if (last < 0 || last > age + .25f) {
        if (age < .177f)
          bell.strike(1);
        rate.x = f.bellPitch;
        amount.x = f.bell;
        bearing.x = f.bellPan;
      }
      if (last < .348f && age >= .348f && age < .468f)
        bell.strike(.87f);
      last = age;
    } else
      last = -1;
    bell.rate = rate.toward(f.bellPitch, 43, t);
    pan = .631f * bearing.toward(f.bellPan, 39, t);
    level = .126f * amount.toward(f.bell, 36, t);
  }
  void add(Pair &p) {
    if (level < .00001f)
      return;
    p.split(level * attack.to(bell.sample(), decay), pan);
  }
};

// Audible sequence follows the lamps, including the variable hold.
// A cut into a running replay must never fabricate a start signal.
struct Tree {
  Phase oscillator;
  float age, frequency, level, span, last, serial;
  void init() {
    last = -1;
    age = 4;
  }
  void set(const Frame &f) {
    const bool out = last > 0 && f.sequence == 0;
    if (f.onboard && last >= 0 && f.sequence != last && serial == f.changed) {
      age = 0;
      span = out ? .291f : .084f;
      oscillator.t = 0;
      frequency = out ? 1197 : 768;
      level = out ? .122f : .087f;
    }
    last = f.sequence;
    serial = f.changed;
  }
  void add(Pair &p, float mix) {
    if (age > span + .008f)
      return;
    const float t = oscillator.take(dt * frequency);
    const float env = sat(age / .0026f) * sat((span - age) * 87) * (.64f + .36f / (1 + age * 51));
    const float wave =
        env * level * mix * (sine(t) + .22f * sine(wrap(t * 3)) + .085f * sine(wrap(t * 2)));
    age += dt;
    p.add(wave, wave);
  }
};

// A direct-drive four-stroke radial fires nine times in two turns.
// The blade passage rate is twice shaft speed. Vary the balance
// with position so the exhaust builds as the tail turns toward us.
struct Airshow {
  Phase cycle, governor;
  Random noise;
  Knob revolutions, bearing, strength, aft, fluctuation, roughness, treble;
  float level, pan, prop, motor, drift, medium, high, freq, scale;
  void init() {
    noise.seed = 0x1b6b62d;
    drift = poleHz(9);
    medium = poleHz(652);
    high = poleHz(2327);
    scale = root(hz / 48000);
  }
  void set(const Frame &f, float t, bool cut) {
    if (cut || (level < .000002f && f.plane > 0)) {
      revolutions.x = f.planeHz;
      bearing.x = f.planePan;
      aft.x = f.planeAxis;
    }
    const float direction = aft.toward(f.planeAxis, 41, t);
    if (f.planeHz > 0)
      revolutions.toward(f.planeHz, 87, t);
    freq = .5f * dt * revolutions.x;
    motor = .9f + .23f * direction;
    prop = 1 - .54f * square(direction);
    pan = .757f * bearing.toward(f.planePan, 44, t);
    const float gain = strength.toward(f.plane, 29, t);
    level = (.073f + .046f * sat(gain)) * gain;
  }
  void add(Pair &p) {
    if (level < .000001f || freq == 0)
      return;
    const float random = noise.noise() * scale;
    const float hunt = .0021f * governor.tone(.823f) + .078f * fluctuation.to(random, drift);
    const float turn = cycle.take(freq * (1 + hunt));
    const float blade = wrap(4 * turn), bang = wrap(9 * turn + .157f);
    const float hum = sine(turn);
    const float pop = sine(bang) + .57f * sine(wrap(2 * bang + .137f)) +
                      .319f * sine(wrap(3 * bang + .038f)) + .143f * sine(wrap(5 * bang));
    const float rasp = roughness.to(random, medium);
    const float air = treble.to(random, high) - rasp;
    const float beat = sine(blade);
    const float low = .585f * beat + .349f * sine(wrap(2 * blade + .23f)) +
                      .172f * sine(wrap(3 * blade)) + .071f * sine(wrap(6 * blade));
    const float wash = (.483f + .244f * beat) * air + .691f * rasp;
    const float sample = prop * (low + wash) + motor * ((.477f + .116f * hum) * pop + .21f * rasp);
    p.split(level * sample, pan);
  }
};

struct Bay {
  Airshow ship;
  Bleachers fans;
  Flock birds;
  Grip brass;
  Surf breakers;
  Trumpet south, west, east;
  Tree line;
  Knob gain, cab, lpL, lpR;
  float pass, level, mix, serial;
  void init() {
    ship.init();
    fans.init();
    brass.init();
    line.init();
    breakers.init();
    pass = poleHz(1231);
    serial = -1;
  }
  void set(const Frame &f, int n) {
    const float t = dt * itof(n);
    line.set(f);
    mix = cab.toward(f.cabin, 28, t);
    level = gain.toward(f.ambience * (1 - .571f * mix) * (1 - .953f * f.tunnel), 24, t);
    ship.set(f, t, serial != f.changed);
    fans.set(f, t);
    birds.set(f, t, serial != f.changed);
    brass.set(f, t);
    breakers.set(f, t);
    south.set(f.south * .159f, f.southPan, f.southPitch, 109.65f, t);
    east.set(f.mid * .113f, f.midPan, f.midPitch, 207.31f, t);
    west.set(f.mid * .056f, f.midPan, f.midPitch, 149.2f, t);
    serial = f.changed;
  }
  void add(Pair &p) {
    Pair scene = {};
    if (level > .00001f) {
      ship.add(scene);
      fans.add(scene);
      breakers.add(scene);
      birds.add(scene);
      brass.add(scene);
      south.add(scene);
      west.add(scene);
      east.add(scene);
    }
    p.add(level * blend(scene.l, lpL.to(scene.l, pass), mix),
          level * blend(scene.r, lpR.to(scene.r, pass), mix));
  }
};
