#pragma once
#include "frame.h"

// Four-stroke inline four. Index the runners in firing order, 1–3–4–2.
// Outer cylinders 1 and 4 feed one scroll. Inner cylinders 3 and 2 feed
// the other. Each sees one opening per revolution, 180 degrees apart
// at the common turbine. Model the hot gas travel to each inlet before
// summing them. Each pressure front keeps its release rate when the
// throttle moves between valve opening and arrival at the collector.
struct Port {
  float wait, amplitude, decay;
  void open(float delay, float value, float release) {
    wait = delay + 1;
    amplitude = value;
    decay = release;
  }
  float fire(float &envelope) {
    if (wait <= 0)
      return 0;
    wait -= 1;
    if (wait >= 1)
      return 0;
    if (wait >= 0) {
      envelope = decay;
      return (1 - wait) * amplitude;
    }
    return (1 + wait) * amplitude;
  }
};

struct Scroll {
  Duct<512> pipe;
  Knob shape;
  float p, release;
  float collect(float pulse, float rise, float roundTrip, float loss, float scatter) {
    p += pulse - p * release;
    const float val = shape.to(p, rise);
    return pipe.bounce(val * (1 + scatter), roundTrip, -.328f, loss);
  }
};
struct Pulse {
  Random rng;
  Port valve[4];
  Scroll scroll[2];
  Knob crank, load, boost, portHeat, rough, slow, flow, torque, unburnt;
  float speed, slope, rise, release, volume, swell, crankVariation, travel[4], runner[2], damp;
  float phase, periodic, voice, clatter, cuts, remainder;
  int cylinder;
  unsigned ignition;
  bool fresh;
  void init(int index) {
    rng.seed = 0xe3d5a49bu + 0x9950cf3du * unsigned(index);
    phase = .5f + .436f * rng.noise();
    remainder = phase;
    periodic = 1;
    voice = rng.noise();
    cylinder = index % 4;
    fresh = true;
  }
  void set(const Vehicle &v, int n) {
    const float t = itof(n) * dt;
    if (fresh) {
      crank.x = speed = limit(v.rpm, 480, 11300);
      load.x = v.load;
      boost.x = v.boost;
      portHeat.x = .18f + .33f * load.x;
      fresh = false;
    }
    const float target = crank.toward(limit(v.rpm, 480, 11300), 91, t);
    slope = (target - speed) / itof(n);
    const float at = sat(target * (1.f / 7700));
    const float power = load.toward(sat(v.load), v.cut > 0 ? 283 : 137, t);
    boost.toward(v.boost, 41, t);
    const float heat = portHeat.toward(.41f * at + .59f * power, 2.2f, t);
    const float air = blend(471, 616, heat);
    const float perMetre = hz / air;
    // Effective primary lengths include the port and the scroll inlet.
    // The returning wave sees the other runner of that pair.
    const float common = .016f * voice;
    travel[0] = perMetre * (.447f + common);
    travel[1] = perMetre * (.364f - common);
    travel[2] = perMetre * (.414f + common);
    travel[3] = perMetre * (.381f - common);
    runner[0] = travel[0] + travel[2];
    runner[1] = travel[1] + travel[3];
    damp = poleHz(2630);
    // A charged cylinder has a steep blowdown front and a short tail.
    const float interval = 30 / target;
    rise = relax(dt / (.000046f + .000167f * (1 - power) + interval * .0054f));
    release = relax(dt / (.000134f + interval * (.108f + .164f * (1 - power))));
    crankVariation = .0093f + .045f * square(sat(1 - target / 2750));
    const float idle = sat((2050 - target) * .00142f);
    const float combustion = power * (.72f + .28f * boost.x);
    torque.toward(combustion, 83, t);
    flow.toward(.4f * at + .6f * power, 31, t);
    const float stop = unburnt.toward(v.pedal * v.cut * boost.x, 63, t);
    clatter = .43f * stop;
    cuts = sat(v.cut * v.pedal);
    swell = .181f + .294f * (1 - power) + .32f * idle + .41f * stop;
    volume = .262f + .214f * at + .073f * idle + (.904f + .461f * at) * combustion + .22f * stop;
  }

  float sample(float white) {
    speed += slope;
    const float roughness = rough.to(white, dt * 175);
    phase += speed * (dt / 30) * (periodic + roughness * .092f);
    if (phase >= 1) {
      phase -= 1;
      const int c = cylinder;
      periodic = 1 + crankVariation * (rng.noise() + .22f * (c == 0 ? 1 : c == 2 ? -1 : 0));
      const float gain[4] = {1.057f, .963f, .987f, 1.018f};
      // A display packet can span several limiter ticks. Drop whole
      // combustion impulses according to its measured cut duty, while
      // still allowing the cylinder to pump air.
      remainder += cuts;
      const bool missing = remainder >= 1;
      if (missing)
        remainder -= 1;
      const float hot =
          (missing ? .152f : volume) * gain[c] * greater(.106f, 1 + swell * rng.noise());
      const float jitter = .000116f * hz * rng.noise() * (1 + 3 * clatter);
      valve[c].open(travel[c] + jitter - phase * (30 * hz / speed), hot, release);
      cylinder = (c + 1) & 3;
      ignition++;
    }
    const float turbulence = white * .071f + slow.to(white, dt * 2580) * .43f;
    const float a = valve[0].fire(scroll[0].release) + valve[2].fire(scroll[0].release);
    const float b = valve[1].fire(scroll[1].release) + valve[3].fire(scroll[1].release);
    const float x = scroll[0].collect(a, rise, runner[0], damp, turbulence);
    const float y = scroll[1].collect(b, rise, runner[1], damp, turbulence);
    return x + y;
  }
};

struct Exhaust {
  // A short downpipe over the transaxle, a cone and the single flared
  // outlet on the model. The cone and flare together span the 530 mm
  // Inconel part in studio/spine.py. Turnaround times move with gas
  // temperature. The driver hears the outlet after one forward transit.
  Duct<512> down;
  Duct<256> cone;
  Duct<128> tip;
  Line<512> path;
  Knob filter, high, low, temperature, shear, gas, jet, front;
  Ring body, air, pipe;
  Mode skin, port, lip;
  float back, box, exit, delay, roll, wall, cutoff, focus, bend, mouth, texture, spill, drive, rush,
      cut, attack, edge, bypass;
  void set(const Pulse &p, int n) {
    const float heat = temperature.toward(.21f + .79f * p.portHeat.x, 1.16f, itof(n) * dt);
    const float bias = 1 + .036f * p.voice;
    const float twoWay = 2 * hz * bias;
    back = twoWay * .683f / (463 + 130 * heat);
    box = twoWay * .348f / (433 + 121 * heat);
    exit = twoWay * .182f / (409 + 117 * heat);
    delay = .5f * (back + box + exit);
    const float load = p.torque.x;
    bypass = sat((p.boost.x - .51f) * 2.14f) * load;
    cutoff = poleHz(1420 + 980 * p.flow.x);
    roll = poleHz(1340 + 1120 * p.flow.x);
    wall = poleHz(2680);
    focus = poleHz(53);
    bend = poleHz(863 + 520 * load);
    mouth = poleHz(3260);
    texture = .14f + .19f * load;
    spill = .062f + .21f * load + .24f * bypass;
    drive = .67f + 1.46f * load;
    rush = poleHz(2430);
    cut = poleHz(104);
    attack = poleHz(782 + 218 * p.flow.x);
    edge = .096f + .21f * load + .46f * bypass;
    skin.tune(215 / bias, 1.76f);
    port.tune(471 / bias, 3.27f);
    lip.tune(1014 / bias, 2.62f);
  }
  float sample(float pressure, float shot, float white) {
    // A small part of the pressure goes around the turbine with the
    // wastegate open. Those fronts retain more detail.
    const float wet = filter.to(pressure, cutoff);
    const float in = wet + spill * (pressure - wet);
    const float x = down.bounce(in, back, -.406f, roll);
    const float y = cone.bounce(.89f * x + .11f * in + shot, box, -.298f, wall);
    const float z = tip.bounce(y, exit, -.263f, wall);
    path.put(z);
    const float flow = high.hp(path.at(delay), focus);
    const float noise = shear.to(white, mouth) * absVal(flow) * texture;
    const float resonant =
        .56f * body.band(flow, skin) + .69f * air.band(flow, port) + .42f * pipe.band(flow, lip);
    const float q = gas.to(flow, rush);
    const float limited = soft(drive * (q + .073f));
    const float bark = jet.hp(limited, cut);
    const float snap = front.hp(q, attack);
    return .63f * low.to(flow, bend) + .756f * resonant + noise + .144f * flow + .36f * bark +
           edge * snap;
  }
};
