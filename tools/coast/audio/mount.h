#pragma once
#include "four.h"

// Reaction torque rocks the engine on its supports. A resisting
// driveline excites both mounts and the harder crossmember at pickup.
// This is structure-borne sound. It does not feed back into handling.
struct Cradle {
  Ring cross, rail, housing, top;
  Mode bush, floor, cover, bracket;
  Knob load, opening, strain, grip, low, hot;
  float drop, gain, warm, body, base, amount;
  void init() {
    bush.tune(68, 1.671f);
    floor.tune(107, 2.33f);
    cover.tune(887, 2.31f);
    bracket.tune(451, 4.14f);
    drop = poleHz(52);
    warm = poleHz(1515);
    body = poleHz(310);
  }
  void set(const Vehicle &v, int n) {
    const float t = itof(n) * dt;
    const float couple = load.toward(limit(v.clutch / 413, -1, 1), 106, t);
    const float pull = grip.toward(sat(absVal(couple)), 17, t);
    const float feed = opening.toward(v.load, 48, t);
    gain = .05f + .79f * pull + .16f * feed;
    amount = feed * sat(v.rpm * .000163f);
    base = root(hz / 48000);
  }
  float sample(float pulse, float noise) {
    const float drive = strain.hp(load.x, drop);
    const float vibration = noise * gain * base;
    const float motion = low.to(pulse, body);
    const float air = hot.to(vibration, warm);
    const float flex = cross.band(motion + 1.493f * vibration, bush);
    const float toe = rail.band(motion + 1.022f * vibration, floor);
    const float skin = housing.band(pulse + .531f * air, cover);
    const float caseSound = top.band(pulse + .354f * air, bracket);
    return .399f * flex + .239f * toe + (.031f + .047f * amount) * skin + .057f * caseSound + .341f * drive;
  }
};
