#pragma once
#include "drive.h"

// Velocity and wake modulate the sound reaching an open microphone.
// Use a slow flutter and a faster turbulent component. Sample the field
// just once for both ears so it never wanders across the stereo image.
struct Buffeting {
  Random eddy;
  Knob intensity, slow, rapid, bleed;
  float fast, strain, volume, envelope, gust, crown;
  void init() {
    eddy.seed = 0x693ab15c;
    envelope = poleHz(3.4f);
    crown = root(hz / 48000);
  }
  void set(const Frame &f, int n) {
    // Fluctuating flow in the helmet/headrest gap and the separated
    // stream behind the car ahead. This shapes timbre, never crank speed.
    const float speed = sat(root(square(f.airSpeed) + square(f.cross)) / 53);
    const float flow = speed * sat(f.car[0].speed / 9);
    const float load = intensity.toward(flow, 15, dt * itof(n));
    const float wake = sat(f.car[0].wake);
    gust = poleHz(8 + 19 * load);
    fast = poleHz(17 + 391 * load);
    strain = load * (.406f + .154f * wake + .049f * absVal(f.across));
    volume = load * (.16f + .073f * wake);
  }

  float sample() {
    const float wave = eddy.noise() * crown;
    const float flutter = soft(29 * bleed.hp(rapid.to(wave, gust), envelope));
    const float ripple = soft(6 * slow.to(wave, fast));
    return strain * flutter + volume * ripple;
  }
};

// An open single-seater. A short path leads from the dorsal intake to
// the helmet, with one return from the side of the tub. The tailpipe is
// behind the engine. Mount vibrations reach the seat through the frame.
// Distances are effective acoustic lengths in metres for this car.
struct Cockpit {
  Knob fairing, shell, leftPad, rightPad, head;
  Ring chest, bulkhead, skirt;
  Mode tub, frame, lining;
  float reach, forward, left, right, dark, silk, screen, opening, bias;
  float fade, collar;
  Knob earpieceL, earpieceR;
  void init() {
    const float m = hz / 343;
    reach = m * 2.081f;
    forward = m * .296f;
    left = m * .729f;
    right = m * .808f;
    bias = m * .086f;
    tub.tune(127, 1.68f);
    frame.tune(438, 2.96f);
    lining.tune(717, 2.13f);
    dark = poleHz(1110);
    silk = poleHz(1732);
    screen = poleHz(1320);
    opening = poleHz(3150);
    fade = relax(dt / .016f);
    collar = poleHz(289);
  }
  Pair sample(const Line<2048> &tail, const Line<2048> &inlet, float box, float look,
              float exposure) {
    const float turn = head.to(look, fade);
    const float shift = bias * sine(wrap(turn * (1.063f / TAU)));
    const float weight = 1 + 1.309f * exposure;
    const float intake = inlet.at(forward);
    const float exhaust = tail.at(reach);
    const float muted = fairing.to(exhaust, dark);
    const float cover = shell.to(intake, silk);
    const float low = chest.band(muted + .58f * box, tub);
    const float rest = bulkhead.band(cover, frame);
    const float neck = skirt.band(intake, lining);
    const float direct = (.418f * muted + .153f * exhaust + .279f * cover + .323f * low +
                          .245f * rest + .148f * neck) *
                         weight;
    const float mass = .921f * box;
    const float a = .39f * inlet.at(forward + shift) + .191f * tail.at(reach + shift) +
                    .191f * inlet.at(left + shift);
    const float b = .39f * inlet.at(forward - shift) + .191f * tail.at(reach - shift) +
                    .191f * inlet.at(right - shift);
    const float l = leftPad.to(a, blend(opening, screen, sat(turn)));
    const float r = rightPad.to(b, blend(opening, screen, sat(-turn)));
    const Pair phones = {direct + .932f * mass + (l * (1 - .179f * turn) + .147f * a) * weight,
                         direct + 1.068f * mass + (r * (1 + .179f * turn) + .147f * b) * weight};
    // Ear padding attenuates the buzz while retaining the mechanical attack.
    return {.718f * phones.l + .421f * earpieceL.to(phones.l, collar),
            .718f * phones.r + .421f * earpieceR.to(phones.r, collar)};
  }
};

// Fixed paths from the exhaust, airbox and transmission to each
// camera. Crossfade microphones rather than sweeping delays on a cut.
struct Camera {
  struct Path {
    float lead, tip, scoop, dogs, ground, near, far;
  };
  struct Gains {
    float exhaust, intake, structure, bounce, edge, tone;
  };
  static constexpr Path paths[] = {PICKUPS};
  static constexpr Gains levels[] = {
      {.826f, .366f, .37f, .267f, .16f, 7400},    // chase
      {.967f, .31f, .391f, .169f, .181f, 8620},   // close
      {.661f, 1.132f, .783f, .189f, .263f, 2470}, // T-cam
      {.434f, .792f, .676f, .164f, .215f, 1290}   // nose
  };
  static constexpr unsigned count = sizeof(paths) / sizeof(Path);
  static_assert(sizeof(levels) / sizeof(Gains) == count);
  Knob volume, body, ground;
  Path path;
  Gains amp;
  float road, step, target;
  void init(unsigned i) {
    const float m = hz / 343;
    path = paths[i];
    path.tip *= m;
    path.scoop *= m;
    path.dogs *= m;
    path.ground *= m;
    path.near *= m;
    path.far *= m;
    amp = levels[i];
    amp.tone = poleHz(amp.tone);
    road = poleHz(1960);
    step = relax(dt / .016f);
  }
  void sample(Pair &out, const Line<2048> &tail, const Line<2048> &inlet, const Line<2048> &gear,
              float across) {
    const float k = volume.to(target, step);
    if (k < .00001f)
      return;
    const float pipe = body.to(tail.at(path.tip), amp.tone);
    const float draw = inlet.at(path.scoop);
    const float motor = gear.at(path.dogs);
    const float floor = ground.to(tail.at(path.ground), road);
    const float main = amp.exhaust * pipe + amp.intake * draw + amp.structure * motor;
    const float spill = across * .129f * (draw - pipe);
    const float left = 1.191f * amp.bounce * floor + .864f * amp.edge * inlet.at(path.near);
    const float right = .809f * amp.bounce * floor + 1.136f * amp.edge * inlet.at(path.far);
    out.add(k * (main + left + spill), k * (main + right - spill));
  }
};

struct Pickup {
  Line<2048> engine, tailpipe, box;
  Knob cabin, look;
  Cockpit cockpit;
  Buffeting wind;
  Camera rig[Camera::count];
  float change;
  bool fresh;
  void init() {
    cockpit.init();
    wind.init();
    for (unsigned i = 0; i < Camera::count; i++)
      rig[i].init(i);
    change = relax(dt / .016f);
    fresh = true;
  }
  void set(const Frame &f, int n) {
    wind.set(f, n);
    unsigned chosen = 0;
    for (unsigned i = 1; i < Camera::count; i++)
      if (absVal(f.lead - rig[i].path.lead) < absVal(f.lead - rig[chosen].path.lead))
        chosen = i;
    for (unsigned i = 0; i < Camera::count; i++) {
      Camera &r = rig[i];
      r.target = i == chosen ? 1 - f.cabin : 0;
      if (fresh)
        r.volume.x = r.target;
    }
    if (fresh) {
      cabin.x = f.cabin;
      look.x = f.across;
      fresh = false;
    }
  }
  Pair sample(const Frame &f, const Powertrain &e) {
    engine.put(e.inlet);
    tailpipe.put(e.tail);
    box.put(e.mechanics);
    const float inside = cabin.to(f.cabin, change);
    const float across = look.to(f.across, change);
    const float exposure = wind.sample();
    const Pair cab = cockpit.sample(tailpipe, engine, e.mechanics, across, exposure);
    Pair out = {inside * cab.l, inside * cab.r};
    Pair body = {};
    for (auto &r : rig)
      r.sample(body, tailpipe, engine, box, across);
    const float wash = 1 + 1.036f * exposure;
    out.add(body.l * wash, body.r * wash);
    return out;
  }
};
