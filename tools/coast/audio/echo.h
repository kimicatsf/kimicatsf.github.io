#pragma once
#include "travel.h"

struct Early {
  double distance;
  float step, level;
  Knob wall, amount;
  void set(float path, float material, int n, bool cut) {
    const float target = limit(path * (hz / C), 3, 16375);
    const float elapsed = itof(n) * dt;
    if (cut) {
      distance = target;
      amount.x = 0;
    }
    const float move = (target - float(distance)) * relax(elapsed * 23);
    step = limit(move / itof(n), -.125f, .125f);
    level = amount.toward(material, 31, elapsed);
  }
  float sample(const Line<16384> &dry, float loss) {
    distance += step;
    const float x = dry.at(float(distance));
    return level * wall.to(x, loss);
  }
};

template <int N> struct Scatterer {
  // Schroeder all-pass section. Disperse the arrivals without
  // favouring a harmonic of the motor.
  Line<N> line;
  int lag;
  float gain;
  void init(float seconds, float reflection) {
    lag = int(seconds * hz);
    gain = reflection;
  }
  float spread(float x) {
    const float delayed = line.tap(lag);
    const float y = delayed - x * gain;
    line.put(x + gain * y);
    return y;
  }
};

struct Cell {
  Line<8192> line;
  Knob loss, bottom;
  int lag;
  float period, gain, send;
  void init(float seconds) {
    // Incommensurate odd lengths at the actual device rate.
    lag = int(seconds * hz) | 1;
    period = itof(lag) * dt;
  }
  void set(float rt) {
    // -60 dB in rt seconds before filtering. No pole exceeds
    // unity. Equalize injected energy as the decay time changes.
    gain = 1 - relax((6.907755f * period) / rt);
    send = root(1 - gain * gain);
  }
  float sample(float air, float bass) {
    const float x = loss.to(line.tap(lag), air);
    return x - .26f * bottom.to(x, bass);
  }
  void feed(float x, float feedback) { line.put(x * send + feedback * gain); }
};

struct Diffuse {
  Cell row[8];
  Scatterer<2048> preL, preR;
  Scatterer<1024> endL, endR;
  float air, rumble;
  void init() {
    // In the tunnel each path corresponds to a span of roughly
    // 7 to 21 metres, the order of the bore's dimensions.
    const float lengths[] = {.01991f, .02381f, .02933f, .03359f, .03919f, .04443f, .05353f, .06113f};
    for (int i = 0; i < 8; i++)
      row[i].init(lengths[i]);
    preL.init(.01139f, .647f);
    preR.init(.01373f, -.568f);
    endL.init(.00613f, .491f);
    endR.init(.00559f, -.552f);
    rumble = poleHz(80);
  }
  void set(float pass, float city) {
    const float rt = .398f + .594f * city + 2.268f * pass;
    for (auto &unit : row)
      unit.set(rt);
    air = poleHz(3015 + 1893 * pass);
  }
  Pair sample(float left, float right) {
    float a[8];
    for (int i = 0; i < 8; i++)
      a[i] = row[i].sample(air, rumble);
    const float x = preL.spread(left);
    const float y = preR.spread(right);
    const float sumL = a[0] - a[1] + a[4] + a[6];
    const float sumR = a[2] + a[3] + a[5] - a[7];
    const Pair out = {endL.spread(sumL) * .5f, endR.spread(sumR) * .5f};
    // Eight-channel normalized Hadamard scattering matrix. A
    // signed permutation of the rows breaks repeated paths.
    for (int width = 1; width < 8; width *= 2)
      for (int start = 0; start < 8; start += 2 * width) {
        for (int j = start; j < start + width; j++) {
          float p = a[j], q = a[j + width];
          a[j] = p + q;
          a[j + width] = p - q;
        }
      }
    constexpr float k = .353553391f;
    row[0].feed(x, k * a[3]);
    row[1].feed(y, k * a[5]);
    row[2].feed(-x, -k * a[4]);
    row[3].feed(y, k * a[0]);
    row[4].feed(-y, k * a[6]);
    row[5].feed(x, -k * a[7]);
    row[6].feed(y, -k * a[1]);
    row[7].feed(x, k * a[2]);
    return out;
  }
};

struct Room {
  Line<16384> direct;
  Early left, right, lid;
  Diffuse late;
  Knob doorway, canyon, inside, send, lowL, lowR;
  float wall, loss, roof, vault, reach, height, serial, tail;
  void init() {
    late.init();
    loss = poleHz(125);
    serial = -1;
  }
  void set(const Frame &f, int n) {
    const float t = itof(n) * dt;
    const bool cut = serial != f.changed;
    serial = f.changed;
    const float city = canyon.toward(f.street, 8, t);
    const float cab = inside.toward(f.cabin, 39, t);
    const float pass = doorway.toward(f.tunnel, 14, t);
    tail = greater(pass, tail * (1 - relax(t * 4.25f)));
    const float mix = f.ambience * (1 - .51f * cab);
    late.set(tail, city);
    left.set(f.delayLeft, f.left, n, cut);
    right.set(f.delayRight, f.right, n, cut);
    lid.set(f.roof, pass * .223f, n, cut);
    wall = poleHz(2940 + 1281 * pass);
    roof = poleHz(4820);
    reach = .862f * mix;
    vault = (.124f + .273f * city + .611f * tail) * mix;
    height = send.toward(.59f + .41f * pass, 16, t);
  }
  void add(Pair &p) {
    const float a = lowL.hp(p.l, loss);
    const float b = lowR.hp(p.r, loss);
    direct.put(.5f * (a + b));
    const float l = left.sample(direct, wall);
    const float r = right.sample(direct, wall);
    const float ceiling = lid.sample(direct, roof);
    const Pair wash = late.sample((a + .42f * r) * height, (b + .42f * l) * height);
    p.add(reach * (l + .246f * r + ceiling) + vault * wash.l,
          reach * (r + .246f * l + ceiling) + vault * wash.r);
  }
};
