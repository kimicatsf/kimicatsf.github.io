import { LOCK } from '../../../coast/core/step.mjs';
import { clamp } from '../../../coast/core/math.mjs';
import { Competitor, character } from '../../../coast/core/traffic.mjs';

// This is a test driver, never imported by the playable site. It can
// move an axis, squeeze a trigger or press a button. It cannot change
// a vehicle, a time, a lap count or a rendered pose.
const translate = (x, dead, max) =>
  x === 0 ? 0 : Math.sign(x) * (dead + (max - dead) * Math.min(1, Math.abs(x)));
export class TestPad {
  constructor() {
    this.pad = {
      index: 0,
      mapping: 'standard',
      connected: true,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    };
  }
  connect() {
    Object.defineProperty(navigator, 'getGamepads', { value: () => [this.pad], configurable: true });
  }
  move({
    keys = false,
    steer = 0,
    throttle = 0,
    brake = 0,
    hand = 0,
    reverse = false,
    back = false,
    look = 0,
    shift = 0,
  }) {
    const { axes, buttons } = this.pad;
    axes[0] = keys ? 0 : translate(steer, 0.093, 0.985);
    buttons[14].pressed = keys && steer < 0;
    buttons[15].pressed = keys && steer > 0;
    axes[2] = translate(look, 0.153, 0.963);
    buttons[7].value = translate(throttle, 0.025, 1);
    buttons[6].value = translate(brake, 0.025, 1);
    buttons[7].pressed = throttle > 0.5;
    buttons[6].pressed = brake > 0.5;
    buttons[0].pressed = !!hand;
    buttons[1].pressed = back;
    buttons[3].pressed = reverse;
    buttons[4].pressed = shift < 0;
    buttons[5].pressed = shift > 0;
  }
}
export class Wheel {
  constructor(race, { skill = 1, number = 0, wait = 0, modifiers = {} } = {}) {
    this.driver = new Competitor(race.traffic, { ...character(number, skill, race.seed), ...modifiers });
    this.driver.grid = race.player.frame.d;
    this.wait = wait;
    this.race = race;
    this.command = {};
  }
  read() {
    const r = this.race;
    if (r.finished) return {};
    if (!r.live) return { throttle: r.ticks + r.duration >= this.wait ? 1 : 0 };
    const cmd = this.driver.run(r.player, r.pack);
    this.command.steer = clamp(cmd.rack / LOCK, -1, 1);
    this.command.throttle = cmd.throttle;
    this.command.brake = cmd.brake;
    this.command.reverse = !!cmd.reverse;
    return this.command;
  }
}
