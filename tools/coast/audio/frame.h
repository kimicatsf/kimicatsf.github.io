#pragma once
#include "signal.h"

// Fixed memory interface shared with coast/sound/snapshot.mjs.
// Metric units, except rpm and unitless blend factors.
struct Wheel {
  float spin, slip, demand, load;
  float gravel, shoulder, kerb, shock;
  float wear, phase, pressure, texture;
};
struct Vehicle {
  float rpm, load, boost, pedal;
  float gear, shifts, direction, charge;
  float cut, clutch, shaft, brake;
  float speed, wake, abs, sliding;
  float gain, pan, distance, front;
  float blocked, thump, scrape, stones;
  float wall, plate, shifter, wiper;
};
struct Frame {
  float game, ambience, effects, cabin;
  float time, sequence, victory, count;
  float lead, across, onboard, changed;
  float left, right, tunnel, street;
  float crowd, crowdPan, surf, surfPan;
  float south, southPan, mid, midPan;
  float gull, gullPan, bell, bellPan;
  float powered, scenery, delayLeft, delayRight;
  Vehicle car[CARS];
  Wheel wheel[4];
};
static_assert(sizeof(Frame) == (32 + 28 * CARS + 12 * 4) * 4);
