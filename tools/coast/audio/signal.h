#pragma once
// State for one streaming sampler. The host only writes Frame at quantum
// boundaries. No imports, allocations, locks or sample files on the audio thread.
constexpr float PI = 3.14159265359f;
constexpr float TAU = 2.0f * PI;
constexpr int QUANTUM = 128;
constexpr int CARS = 7;
float hz, dt;
inline float absVal(float a) {
  return __builtin_fabsf(a);
}
inline float root(float a) {
  return __builtin_sqrtf(a);
}
inline float itof(int a) {
  return static_cast<float>(a);
}
inline float lesser(float a, float b) {
  return a < b ? a : b;
}
inline float greater(float a, float b) {
  return a > b ? a : b;
}
inline float limit(float a, float lo, float hi) {
  return lesser(hi, greater(a, lo));
}
inline float sat(float a) {
  return limit(a, 0, 1);
}
inline float blend(float a, float b, float t) {
  return a + (b - a) * t;
}
inline float square(float x) {
  return x * x;
}
// 1 - exp(-x), x >= 0, rational form with no cancellation at long time constants.
inline float relax(float x) {
  const float y = x * (1 + x * (0.5f + x * (1.f / 6 + x * (1.f / 24))));
  return y / (1 + y);
}
inline float poleHz(float f) {
  return relax(dt * TAU * f);
}
inline float sine(float cycle) {
  // Cycle in [0,1], reduce the polynomial to +/- pi/2.
  float x = (cycle <= .25f ? cycle : cycle >= .75f ? cycle - 1 : .5f - cycle) * TAU;
  float q = x * x;
  return x * (1.f + q * (-.166666664f + q * (.008333315f + q * (-.00019838f + q * .000002717f))));
}
inline float wrap(float x) {
  return x - __builtin_floorf(x);
}
inline float soft(float x) {
  // Smooth onset of saturation, unity slope through zero.
  return x / root(1 + square(x));
}
struct Random {
  unsigned seed;
  float noise() {
    unsigned n = seed;
    n ^= n << 13;
    n ^= n >> 17;
    n ^= n << 5;
    seed = n;
    return itof(int(n)) * (1.f / 2147483648.f);
  }
};
struct Knob {
  float x;
  float to(float target, float amount) { return x += amount * (target - x); }
  float hp(float target, float amount) { return target - to(target, amount); }
  // Control frequency in Hz, sampled once per quantum.
  float toward(float target, float response, float elapsed) {
    return to(target, relax(response * elapsed));
  }
};
struct Phase {
  float t;
  float take(float inc) {
    t = wrap(t + inc);
    return t;
  }
  float tone(float freq) { return sine(take(freq * dt)); }
};
// Trapezoidal state-variable filter. Stable under pitch modulation.
// The band response has unit peak gain. 'loss' is inverse Q.
struct Mode {
  float g, loss, a;
  void tune(float frequency, float q) {
    const float x = lesser(1.32f, PI * dt * frequency);
    const float xx = x * x;
    g = x * (105 - 10 * xx) / (105 + xx * (xx - 45));
    loss = 1 / q;
    a = 1 / (1 + g * (g + loss));
  }
};
struct Ring {
  float s, j;
  float band(float x, const Mode &m) {
    const float p = m.a * (s + m.g * (x - j));
    const float q = m.g * p;
    s = 2 * p - s;
    j += 2 * q;
    return p * m.loss;
  }
};
template <int N> struct Line {
  static_assert((N & (N - 1)) == 0);
  unsigned head;
  float data[N];
  void put(float x) { data[(++head) & (N - 1)] = x; }
  float tap(int ago) const { return data[(head - unsigned(ago)) & (N - 1)]; }
  float at(float ago) const {
    const int i = int(ago);
    return blend(tap(i), tap(i + 1), ago - itof(i));
  }
};
// A partially reflecting end with frequency dependent loss.
// A sign inversion gives odd quarter-wave modes.
template <int N> struct Duct {
  Line<N> pressure;
  Knob wall;
  float bounce(float x, float path, float reflection, float loss) {
    float y = x + reflection * wall.to(pressure.at(path - 1), loss);
    pressure.put(y);
    return y;
  }
};
struct Pair {
  float l, r;
  void add(float a, float b) {
    l += a;
    r += b;
  }
  void split(float m, float p) { add(m * (1 - p), m * (1 + p)); }
  float mono() const { return .5f * (l + r); }
};
