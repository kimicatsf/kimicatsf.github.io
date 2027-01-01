#include "perspective.h"

struct Bus {
  Powertrain engine;
  Pickup mic;
  void init() {
    engine.init(0);
    mic.init();
  }
  void play(const Frame &f, float *l, float *r, int n) {
    engine.set(f.car[0], n);
    for (int i = 0; i < n; i++) {
      engine.sample();
      Pair dry = mic.sample(f, engine);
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
