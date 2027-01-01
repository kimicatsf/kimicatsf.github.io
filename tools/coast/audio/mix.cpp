#include "perspective.h"
#include "tread.h"
#include "wind.h"
#include "chassis.h"
#include "impact.h"

struct Bus {
  Powertrain engine;
  Pickup mic;
  Contact rubber;
  Wind gale;
  Controls cabin;
  Impact crunch;
  void init() {
    engine.init(0);
    mic.init();
    rubber.init();
    gale.init();
    cabin.init();
    crunch.init(0);
  }
  void play(const Frame &f, float *l, float *r, int n) {
    engine.set(f.car[0], n);
    rubber.set(f, n);
    gale.set(f, dt * itof(n));
    cabin.set(f, dt * itof(n));
    crunch.set(f.car[0], dt * itof(n));
    for (int i = 0; i < n; i++) {
      engine.sample();
      Pair dry = mic.sample(f, engine);
      Pair road = rubber.sample();
      crunch.add(road);
      Pair air = gale.sample();
      Pair hands = cabin.sample();
      road.add(air.l + hands.l, air.r + hands.r);
      dry.l = dry.l * f.car[0].gain + road.l * f.effects;
      dry.r = dry.r * f.car[0].gain + road.r * f.effects;
      l[i] = f.game * .95f * soft(dry.l);
      r[i] = f.game * .95f * soft(dry.r);
    }
  }
};

Frame frame;
Bus bus;
float stereo[2][QUANTUM];

#define EXPOSE(field) extern "C" __attribute__((export_name(#field)))
EXPOSE(inputs) Frame *inputs() {
  return &frame;
}
EXPOSE(outputs) float *outputs() {
  return stereo[0];
}
EXPOSE(size) int size() {
  return int(sizeof(Frame) / sizeof(float));
}
EXPOSE(stride) int stride() {
  return QUANTUM;
}
EXPOSE(reset) void reset(float sampleRate) {
  hz = limit(sampleRate, 16000, 96000);
  dt = 1 / hz;
  __builtin_memset(&bus, 0, sizeof(bus));
  bus.init();
}
EXPOSE(render) void render(int n) {
  if (n <= 0 || n > QUANTUM)
    return;
  bus.play(frame, stereo[0], stereo[1], n);
}
