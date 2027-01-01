#pragma once
#include "drive.h"

// The cabin is short, hard and asymmetric. Early returns follow the
// effective width, ceiling and firewall rather than a large room preset.
struct Interior {
  Line<2048> left, right;
  Knob glassL, glassR, front, footwell;
  Mode cavity, frame;
  Ring body, bulkhead;
  int l, r, roof, dash, pillar;
  float dark, silk, open;
  void init() {
    const float m = hz / 343;
    l = int(m * 1.318f);
    r = int(m * 1.699f);
    roof = int(m * 1.943f);
    dash = int(m * 2.934f);
    pillar = int(m * 3.840f);
    cavity.tune(132, 2.66f);
    frame.tune(286, 3.67f);
    dark = poleHz(1030);
    silk = poleHz(1580);
    open = poleHz(3062);
  }
  Pair sample(float exhaust, float intake, float box, float look) {
    const float trans = footwell.to(.74f * exhaust + .46f * intake, dark);
    const float hum = body.band(trans, cavity);
    const float nose = front.to(intake, silk);
    const float live = bulkhead.band(nose, frame);
    const float fired = .76f * trans + .316f * nose + .159f * intake;
    const float mounts = .531f * hum + .38f * live;
    const float center = fired + mounts + .87f * box + .21f * (exhaust - trans);
    const float a = .54f * left.tap(l) + .19f * right.tap(roof) - .21f * left.tap(dash);
    const float b = .53f * right.tap(r) + .209f * left.tap(pillar) - .26f * right.tap(roof);
    left.put(.74f * center + glassL.to(.46f * a + .27f * b, open));
    right.put(.74f * center + glassR.to(.46f * b - .27f * a, open));
    const float turn = .115f * look * (intake + .85f * box - exhaust);
    const float leftMic = 1.03f * center + .436f * a - .089f * box + turn;
    const float rightMic = .951f * center + .392f * b + .089f * box - turn;
    return {leftMic, rightMic};
  }
};

struct Pickup {
  Line<2048> engine, tailpipe;
  Knob earthL, earthR, boot, nose, cabin, position, look;
  Interior interior;
  int nearL, nearR, deck, inlet, distant, cross;
  float wall, tarmac, change;
  bool fresh;
  void init() {
    interior.init();
    const float m = hz / 343;
    nearL = int(m * .184f);
    nearR = int(m * .314f);
    deck = int(m * 1.319f);
    inlet = int(m * 2.52f);
    distant = int(m * 3.176f);
    cross = int(m * .449f);
    wall = poleHz(855);
    tarmac = poleHz(1629);
    change = relax(dt / .021f);
    fresh = true;
  }
  Pair sample(const Frame &f, const Powertrain &e) {
    if (fresh) {
      cabin.x = f.cabin;
      position.x = f.lead;
      look.x = f.across;
      fresh = false;
    }
    const float forward = position.to(f.lead, change);
    const float inside = cabin.to(f.cabin, change);
    const float across = look.to(f.across, change);
    engine.put(e.inlet);
    tailpipe.put(e.tail);
    // The undertray and the ground return some of the exhaust at
    // different delays to either side. Keep the dry attack centred.
    const float x = earthL.to(tailpipe.tap(nearL), tarmac);
    const float y = earthR.to(tailpipe.tap(nearR), tarmac);
    const float through = boot.to(tailpipe.tap(distant), wall);
    const float rear = .89f * e.tail + .339f * engine.tap(inlet) + .427f * e.mechanics;
    const float front =
        1.18f * e.inlet + .515f * through + .719f * e.mechanics + .186f * tailpipe.tap(inlet);
    const float grille = nose.to(engine.tap(cross), tarmac);
    const float spill = across * .149f * (e.inlet - e.tail);
    const float l = blend(rear + .29f * x, front + .358f * grille, forward);
    const float r = blend(rear + .324f * y, front + .246f * engine.tap(deck), forward);
    const Pair cab = interior.sample(tailpipe.tap(deck), e.inlet, e.mechanics, across);
    return {blend(l + spill, cab.l, inside), blend(r - spill, cab.r, inside)};
  }
};
