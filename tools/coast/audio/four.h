#pragma once
#include "frame.h"

// Four-stroke opposed four. Each half-revolution opens one exhaust valve.
// Fire adjacent cylinders on the left, then on the right (1,3,2,4).
// The longer branch crosses under the block to reach the collector.
// The feed pipes have unequal lengths and a finite propagation time.
// Individual pressure fronts keep their release rate at the time of firing.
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

struct Bank {
  Duct<512> pipe;
  Knob shape;
  float p, release;
  float collect(float pulse, float rise, float roundTrip, float loss, float scatter) {
    p += pulse - p * release;
    const float val = shape.to(p, rise);
    return pipe.bounce(val * (1 + scatter), roundTrip, -.307f, loss);
  }
};
struct Pulse {
  Random rng;
  Port valve[4];
  Bank bank[2];
  Knob crank, load, boost, portHeat, rough, slow, flow, torque, unburnt;
  float speed, slope, spread, rise, release, volume, swell, crankVariation, travel[4], runner[2], damp;
  float phase, periodic, voice, clatter;
  int cylinder;
  unsigned ignition;
  bool fresh;
  void init(int index) {
    rng.seed = 0xe3d5a49bu + 0x9950cf3du * unsigned(index);
    phase = .5f + .436f * rng.noise();
    periodic = 1;
    voice = rng.noise();
    spread = index == 0 ? 1.f : .34f + .78f * (1 + voice);
    cylinder = index % 4;
    fresh = true;
  }
  void set(const Vehicle &v, int n) {
    const float t = itof(n) * dt;
    if (fresh) {
      crank.x = speed = limit(v.rpm, 480, 11300);
      load.x = v.load;
      boost.x = v.boost;
      portHeat.x = .3f;
      fresh = false;
    }
    const float target = crank.toward(limit(v.rpm, 480, 11300), 91, t);
    slope = (target - speed) / itof(n);
    const float at = sat(target * (1.f / 8050));
    const float power = load.toward(sat(v.load), v.cut > 0 ? 283 : 137, t);
    boost.toward(v.boost, 41, t);
    const float heat = portHeat.toward(.41f * at + .59f * power, 2.2f, t);
    const float air = blend(493, 597, heat);
    // Runner lengths in metres, speed of sound in hot gases.
    const float perMetre = hz / air;
    const float shortLeg = .484f + .026f * voice;
    const float longLeg = shortLeg + .353f * spread;
    travel[0] = perMetre * shortLeg;
    travel[1] = perMetre * (shortLeg + .108f);
    travel[2] = perMetre * (longLeg + .089f);
    travel[3] = perMetre * (longLeg - .028f);
    runner[0] = travel[0] + travel[1];
    runner[1] = travel[2] + travel[3];
    damp = poleHz(1680);
    // Blowdown has a short, pressure-dependent attack. Its tail
    // extends for about forty degrees of crank rotation.
    const float interval = 30 / target;
    rise = relax(dt / (.000069f + .000128f * (1 - power) + interval * .0092f));
    release = relax(dt / (.000207f + interval * (.159f + .099f * (1 - power))));
    crankVariation = .009f + .041f * square(sat(1 - target / 2700));
    const float idle = sat((2050 - target) * .00142f);
    const float combustion = power * (.72f + .28f * boost.x);
    torque.toward(combustion, 83, t);
    flow.toward(.4f * at + .6f * power, 31, t);
    const float stop = unburnt.toward(v.pedal * v.cut * boost.x, 63, t);
    clatter = .26f * stop;
    swell = .19f + .196f * (1 - power) + .261f * idle + .54f * stop;
    volume = .237f + .168f * at + .197f * idle + (.75f + .37f * at) * combustion + .126f * stop;
  }

  float sample(float white) {
    speed += slope;
    const float roughness = rough.to(white, dt * 175);
    phase += speed * (dt / 30) * (periodic + roughness * .092f);
    if (phase >= 1) {
      phase -= 1;
      const int c = cylinder;
      periodic = 1 + crankVariation * (rng.noise() + .22f * (c == 0 ? 1 : c == 2 ? -1 : 0));
      const float gain[4] = {1.058f, .935f, .978f, 1.025f};
      const float hot = volume * gain[c] * greater(.09f, 1 + swell * rng.noise());
      const float jitter = .000128f * hz * rng.noise() * (1 + 3 * clatter);
      valve[c].open(travel[c] + jitter - phase * (30 * hz / speed), hot, release);
      cylinder = (c + 1) & 3;
      ignition++;
    }
    const float turbulence = white * .074f + slow.to(white, dt * 3950) * .33f;
    const float a = valve[0].fire(bank[0].release) + valve[1].fire(bank[0].release);
    const float b = valve[2].fire(bank[1].release) + valve[3].fire(bank[1].release);
    const float x = bank[0].collect(a, rise, runner[0], damp, turbulence);
    const float y = bank[1].collect(b, rise, runner[1], damp, turbulence);
    return x + y;
  }
};

struct Exhaust {
  // Reflected waves between the turbine, the rear box and each tip are
  // lossy. The travel time shortens as the pipes come up to temperature.
  Duct<2048> down;
  Duct<1024> shell;
  Duct<512> tip;
  Knob filter, high, low, temperature, shear, gas, jet;
  Ring body, air;
  Mode skin, port;
  float back, box, exit, roll, wall, cutoff, focus, bend, mouth, texture, spill, drive, rush, cut;
  void set(const Pulse &p, int n) {
    const float heat = temperature.toward(.19f + .81f * p.portHeat.x, .91f, itof(n) * dt);
    const float bias = 1 + .077f * p.voice;
    const float twoWay = 2 * hz * bias;
    back = twoWay * 2.234f / (465 + 113 * heat);
    box = twoWay * .914f / (404 + 105 * heat);
    exit = twoWay * .347f / (397 + 93 * heat);
    cutoff = poleHz(1200 + 1180 * p.flow.x);
    roll = poleHz(860 + 900 * p.flow.x);
    wall = poleHz(1575);
    focus = poleHz(46);
    bend = poleHz(796 + 342 * p.torque.x);
    mouth = poleHz(2100);
    texture = .17f + .11f * p.torque.x;
    spill = .047f + .21f * p.torque.x;
    drive = .68f + 1.12f * p.torque.x;
    rush = poleHz(1640);
    cut = poleHz(91);
    skin.tune(193 / bias, 1.45f);
    port.tune(345 / bias, 5.26f);
  }
  float sample(float pressure, float shot, float white) {
    // Turbine and bypass to a straight-through rear muffler.
    const float wet = filter.to(pressure, cutoff);
    const float in = wet + spill * (pressure - wet);
    const float x = down.bounce(in, back, -.426f, roll);
    const float y = shell.bounce(.69f * x + .31f * in + shot, box, -.357f, wall);
    const float z = tip.bounce(y, exit, -.287f, wall);
    // Radiated pressure and turbulent jet have different spectra.
    const float flow = high.hp(z, focus);
    const float airNoise = shear.to(white, mouth) * absVal(flow) * texture;
    const float resonant = .54f * body.band(flow, skin) + .78f * air.band(flow, port);
    // Compression of the peaks leaves the rarefaction less affected.
    const float q = gas.to(flow, rush);
    const float limited = soft(drive * (q + .081f));
    const float bark = jet.hp(limited, cut);
    return .672f * low.to(flow, bend) + .841f * resonant + airNoise + .168f * flow + .348f * bark;
  }
};
