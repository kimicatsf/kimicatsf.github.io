#pragma once
#include "four.h"
#include "purr.h"

// Crank-locked texture. The high part of the cat's recorded voice follows
// valve openings at idle. At speed the much quieter reinforcement is tied
// to the crank and cam instead. It cannot drift out of tune with the motor.
inline float fur(float turns) {
  float pos = 128 * turns;
  int i = int(pos);
  return blend(float(purr[i & 2047]), float(purr[(i + 1) & 2047]), pos - itof(i)) * (1.f / 32);
}
struct Note {
  Knob heart, beat, breath, skin, pressure;
  Ring chest, burn;
  Mode note, flame;
  float warm, low, dry, cut, fill, volume;
  void init() {
    note.tune(289, 1.87f);
    flame.tune(979, 1.21f);
    warm = relax(dt / .039f);
    low = poleHz(54);
    dry = poleHz(954);
    cut = poleHz(2610);
  }
  void set(const Pulse &p) {
    fill = sat((p.speed - 1300) / 1470);
    volume = (1 - .64f * fill) * (.029f + .022f * p.torque.x);
  }
  float sample(const Pulse &p, float noise, float outgoing) {
    const float t = itof(p.ignition & 63) + p.phase;
    const float lowOrder = fur(t * .50f);
    const float voice = blend(fur(t), lowOrder * .84f + fur(t * .25f) * .32f, fill);
    const float breathing = heart.to(volume, warm);
    const float pulse = beat.hp(voice, low) * breathing;
    const float grrr = chest.band(pulse, note);
    // Uneven gas slugs passing the turbine blades and the flared tip.
    const float amp = pressure.to(absVal(outgoing), dry);
    const float gas = breath.to(noise, cut) * (amp * 1.311f + .104f) * (.17f + .59f * p.flow.x);
    const float edge = burn.band(gas, flame);
    const float rumble = skin.to(gas, dry);
    const float roar = edge * .174f + rumble * .293f + gas * .039f;
    return .91f * pulse + .37f * grrr + roar;
  }
};
