#pragma once
#include "four.h"

// A shift is a mechanical event even at zero throttle. The second
// disturbance belongs to the exhaust only if a rich, compressed charge
// remains. This shares both timing and amplitude with power.afterfire.
struct Change {
  int previous;
  float delay, charge, seat, age, pulse1, pulse2, dust, thump, crack, arm, wave, force;
  Knob tone, blast, shards, crackle;
  Phase bow;
  Ring lock, skin, drum;
  Mode dog, shell, boom;
  Random gas;
  Knob fuel;
  float chargeLoss, hot, spit, previousPower;
  bool cut;
  float shortTail, longTail, snap, ringing, jet, padding, hiss, linkage;
  bool ready;
  void init() {
    gas.seed = 0xc7f15951;
    dog.tune(1771, 9.6f);
    shell.tune(545, 5.41f);
    boom.tune(110, 1.25f);
    shortTail = relax(dt / .00153f);
    longTail = relax(dt / .00275f);
    snap = relax(dt / .0131f);
    ringing = relax(dt / .0233f);
    jet = poleHz(3650);
    padding = poleHz(905);
    hiss = poleHz(6090);
    linkage = relax(dt / .0289f);
  }
  void set(const Vehicle &v) {
    int count = int(v.shifts);
    if (ready && previous != count && v.shifter > 0) {
      const float advance = greater(0, (v.direction < 0 ? .121f : .106f) - v.shifter - .0075f);
      const float heat = .782f + .202f * sine(wrap(v.shifts * (5.76f / TAU) + 1.38f / TAU + .25f));
      charge = heat * v.charge;
      // Shot duration and the relative level of the two flashes vary
      // with load and temperature at the moment of cut.
      shortTail = relax(dt / (.00114f + .00077f * charge + .00031f * gas.noise()));
      longTail = relax(dt / (.00275f + .00114f * gas.noise()));
      snap = relax(dt / (.0093f + .00475f * charge + .0034f * gas.noise()));
      ringing = relax(dt / (.022f + .0093f * gas.noise()));
      delay = greater(dt, .028f - advance);
      seat = greater(dt, (v.direction < 0 ? .084f : .071f) - advance);
      thump = 1;
      arm = .72f;
    }
    // Brief turbulent sputter after the limiter interrupts a firing
    // cycle, weaker and more irregular than ignition during a shift.
    if (!cut && v.cut > .01f && v.pedal > .48f)
      chargeLoss = v.boost * (.53f + .39f * gas.noise()) * sat(v.cut * 4);
    cut = v.cut > .01f;
    if (v.pedal < .11f && previousPower > .11f && v.shifter <= 0)
      chargeLoss = greater(chargeLoss, square(v.boost) * .477f);
    previousPower = v.pedal;
    previous = count;
    ready = true;
  }
  // Abrupt pressure step with two different decay constants. A second,
  // smaller ignition can occur in the opposite tailpipe.
  float burn(float noise) {
    if (delay > 0 && (delay -= dt) <= 0) {
      pulse1 = 2.19f * charge;
      dust = .731f * charge;
      wave = charge;
      bow.t = 0;
      age = .0408f;
    }
    if (age > 0 && (age -= dt) <= 0) {
      pulse2 = (1.21f + .493f * gas.noise()) * charge;
      dust = (.381f + .197f * gas.noise()) * charge;
      wave += .177f * charge;
    }
    const float shot = pulse1 + pulse2;
    pulse1 -= pulse1 * shortTail;
    pulse2 -= pulse2 * longTail;
    dust -= dust * snap;
    wave -= wave * ringing;
    const float resonance = bow.tone(81 + 62 * wave);
    force = wave * (.271f * resonance + .733f * crackle.to(noise, padding));
    crack = shards.to(noise, hiss) * dust;
    if (chargeLoss > .029f) {
      chargeLoss -= chargeLoss * .33f * ringing;
      if (gas.noise() > 1 - 61 * dt)
        spit = chargeLoss;
    }
    hot = spit * (.683f + .631f * noise);
    spit -= spit * longTail;
    return blast.to(shot, jet) + 1.41f * crack + fuel.to(hot, hiss);
  }
  float dogbox(float noise) {
    if (seat > 0 && (seat -= dt) <= 0) {
      thump = .69f;
      arm = 1.18f;
    }
    const float hit = noise * thump;
    const float mass = noise * arm;
    thump -= thump * snap;
    arm -= arm * linkage;
    const float x = tone.to(mass, padding);
    return .79f * drum.band(x, boom) + .36f * skin.band(mass, shell) + .348f * lock.band(hit, dog) +
           .073f * hit;
  }
};

struct Turbo {
  // Shaft speed here is acoustic. Pressure and power delivery always
  // come from the game. Ignition cut with the pedal down leaves the
  // inlet valve closed to atmosphere, unlike a true lift under boost.
  Knob wheel, vent, valve, gate, rotor, load, filter, top;
  Mode port, pipe, hose;
  Ring rush, reed, shell;
  Phase spool, wobble;
  float flow, open, closed, base, airLoss;
  void set(const Vehicle &v, const Pulse &p, int n) {
    const float t = itof(n) * dt;
    const float speed = sat(p.speed / 8050);
    const float spin = sat(.056f + .242f * speed + .694f * root(v.boost));
    wheel.toward(spin, spin > wheel.x ? 13 : 5.62f, t);
    load.toward(v.pedal, 103, t);
    const float trapped = sat((p.boost.x - load.x - .082f) * 1.44f);
    const float bleed = trapped * sat((wheel.x - .475f) * 3.1f);
    valve.toward(bleed, valve.x > bleed ? 18 : 60, t);
    flow = .071f * p.flow.x + .064f * wheel.x * p.boost.x;
    open = poleHz(3210 + 900 * p.boost.x);
    closed = poleHz(431);
    base = 436 + 2041 * wheel.x * wheel.x;
    port.tune(base, 9);
    hose.tune(825 + 1406 * wheel.x, 5.4f);
    pipe.tune(3401 + 1989 * wheel.x, 2.6f);
    airLoss = relax(dt / .009f);
    if (bleed < .014f && valve.x < .01f)
      wobble.t = .21f;
  }
  float sample(float white) {
    const float release = vent.to(valve.x, airLoss);
    const float shutter = .775f + .225f * wobble.tone(7 + 16 * release);
    const float surge = shutter * release;
    const float air = filter.to(white, open);
    const float hiss = top.hp(air, closed);
    const float splash = reed.band(hiss, hose);
    const float whistle = rush.band(hiss, port);
    const float rushAir = shell.band(air, pipe);
    const float pitch = rotor.to(base * (1 - .079f * surge), airLoss);
    const float winding = spool.tone(pitch);
    const float pass = .197f * gate.to(winding, open) * wheel.x;
    return flow * (.213f * hiss + .39f * whistle + .247f * pass) +
           surge * (.126f * hiss + .327f * splash + .14f * rushAir + .19f * whistle);
  }
};

struct Induction {
  Duct<512> trunk;
  Ring surge, block, cover;
  Mode chamber, mount, tappet, rail;
  Ring strut;
  Knob lap, drawing, suction, mechanical, vacuum, duct;
  float bounce, load, rush, gas, low, fast, air, bleed, rate, impact, fill;
  unsigned event;
  void set(const Pulse &p) {
    const float tune = 1 + p.voice * .037f;
    chamber.tune(328 * tune, 3.1f);
    mount.tune(555 * tune, 2.36f);
    tappet.tune(2280 * tune, 2.56f);
    rail.tune(427 * tune, 4.98f);
    load = .19f + .81f * p.torque.x;
    bounce = 2 * hz * .426f * tune / 355;
    rush = poleHz(850);
    gas = poleHz(1340);
    low = poleHz(68);
    fast = poleHz(3440);
    air = poleHz(1470);
    bleed = relax(dt / .00095f);
    rate = relax(dt / (.00029f + 30.f / p.speed * .183f));
    fill = sat((p.speed - 673) / 7180);
  }
  float sample(const Pulse &p, float noise) {
    if (event != p.ignition) {
      impact = 1 + .296f * noise;
      event = p.ignition;
    }
    // Volumetric draw peaks out of phase with the exhaust front.
    // Valve train impacts put much less energy into the flexible lid.
    const float q = sat(1 - absVal(p.phase - .51f) * 2.32f);
    const float gulp = square(q) * (3 - 2 * q);
    const float aperture = gulp * (.73f + .27f * gulp);
    const float throat = suction.to(aperture * (1 + .32f * noise), gas);
    const float vibration = lap.hp(throat, low);
    const float resonance = trunk.bounce(vibration, bounce, -.415f, rush);
    const float inlet = surge.band(resonance, chamber);
    const float pulse = mechanical.to(impact, fast);
    const float clack = (pulse + noise * impact * .57f);
    impact -= impact * bleed;
    const float hum = block.band(clack, mount);
    const float tick = cover.band(clack, tappet);
    const float draw = drawing.to(vibration + .85f * inlet, air);
    const float breath = vacuum.to(noise * gulp, rate);
    const float transfer = strut.band(vibration, rail);
    const float valves = duct.to(tick, gas);
    return load * (.337f * draw + .253f * resonance + .57f * breath + .233f * transfer) +
           (.55f + .32f * fill) * (.271f * hum + .093f * tick + .13f * valves);
  }
};
