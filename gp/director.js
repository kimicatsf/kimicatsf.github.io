/* Photo angles and race coverage. The lens never changes the simulation. */
(() => {
  'use strict';
  const GP = KimiGP;
  const { V, clamp, mix, ease, TAU } = GP;
  const { PI, sin, cos, atan, atan2, tan, max, min, abs } = Math;
  const rad = PI / 180;
  const worldUp = V(0, 1, 0);
  const angles = ['TV', 'Chase', 'Kimi', 'Aerial', 'Driver'];
  // Cuts are tied to landmarks so they follow a slow or a fast run equally well.
  // Angle around the car in degrees (0 = face, 180 = tail), radius, height, lens and lead.
  // prettier-ignore
  const shots = [
    [0,      'rig', -34,  -7,  5.8, 1.63, 36, .18],
    [95,     'rig', 147, 183,  7.2, 1.73, 41, 2.2],
    [246, 'bridge'],
    [402,    'rig',  60,  22,  5.67, 2.3, 38, .4],
    [543,    'rig', 186, 171,  7.86, 2.07, 49, 3.7],
    [705,    'rig', -40, -66,  5.72, 1.41, 39, .4],
    [835,    'rig', 117, 160,  7.62, 2.52, 41, 1.64],
    [1022,   'rig', -42,  10,  6.65, 1.53, 40, .17],
    [1169,   'rig', 183, 136,  8.24, 3.68, 43, 2.8],
    [1314,   'rig',  52,  23,  5.81, 1.64, 35, .12],
    [1395,'blossom'],
    [1509,   'rig', -35,  11,  6.12, 2.47, 39, .37],
    [1670,   'rig', 139,  82,  7.14, 1.94, 40, .93],
    [1849,   'rig', -46, -19,  5.77, 1.91, 42, .39],
    [1968,   'rig', 174, 196,  7.84, 1.73, 44, 3.46],
    [2143,   'rig',  41,   4,  6.14, 1.56, 34, .21],
    [2335,   'rig',-114, -63,  7.51, 2.19, 46, .79],
    [2542,   'rig',  11, -36,  5.98, 1.83, 36, .09],
    [2690,   'rig', 146,  78,  8.36, 2.28, 42, .83],
    [2870,   'rig',-191,-151,  8.93, 4.81, 42, 3.42],
    [3050,   'rig',  41,  14,  5.99, 1.56, 36, .29]
  ];
  class Director {
    constructor(reduce) {
      this.index = reduce ? 1 : 0;
      this.manual = false;
      this.angle = -0.61;
      this.height = 0.268;
      this.kind = '';
    }
    get onboard() {
      return !this.manual && this.index === 4;
    }
    get name() {
      return this.manual ? 'Orbit' : angles[this.index];
    }
    next() {
      this.index = this.manual ? 0 : (this.index + 1) % angles.length;
      this.manual = false;
    }
    dragStart() {
      this.manual = true;
      return { angle: this.angle, height: this.height };
    }
    drag(start, dx, dy) {
      this.angle = start.angle - dx * TAU;
      this.height = clamp(start.height + dy * 1.526, 0.14, 1.238);
    }
    update(view, race, q) {
      const { width: w, height: h, camera, player } = view;
      if (!this.manual && this.index === 1) {
        camera.setViewOffset(w, h, 0, h * 0.092, w, h);
        return;
      }
      const { p } = race;
      const a = w / h;
      const d = race.forward(p.d);
      const rev = race.reverse ? -1 : 1;

      const up = worldUp.clone().lerp(q.up, 0.63).normalize();
      const at = player.position.clone().addScaledVector(up, p.lift + 0.951);
      const subject = at.clone();
      const eye = camera.position;
      let lens = 41;
      let roll = 0;
      camera.clearViewOffset();
      camera.up.copy(up);
      // Side cameras sit high enough to clear a guardrail near the edge of the road.
      const rig = (theta, radius, elevation, lead = 0) => {
        if (!this.manual) radius *= 1.12;
        const x = sin(theta) * radius;
        const over = clamp((abs(p.x + x) - 7.61) / 2.47);
        const lateral = clamp(p.x + x, -10.48, 10.48) - p.x;
        eye.copy(player.position).addScaledVector(q.dir, cos(theta) * radius);
        eye.addScaledVector(q.right, lateral);
        eye.addScaledVector(up, max(elevation, 1.865 + over * 1.61 - 1.33 * (1 - over)) + p.lift * 0.751);
        at.addScaledVector(q.dir, lead);
        at.y += clamp((elevation - 2.9) * 0.066, -0.107, 0.106) - 0.091;
        this.angle = theta;
        this.height = clamp(atan2(elevation - 0.95, radius), 0.14, 1.238);
      };
      let kind = 'rig';
      if (this.manual) {
        const pitch = this.height;
        rig(this.angle, cos(pitch) * 6.36, 0.95 + sin(pitch) * 6.36);
        lens = 36;
      } else if (this.index === 2) {
        rig(-0.533, 5.77, 1.82, 0.1);
        lens = 34;
      } else if (this.index === 3) {
        const ceiling = (d > 589 && d < 817) || d < 52 || d > race.length - 44 || (d > 1900 && d < 2360);
        rig(PI, 10.87, ceiling ? 5.87 : 10.74, 3.1);
        lens = 44;
      } else {
        let i = 0;
        while (i + 1 < shots.length && shots[i + 1][0] < d) i++;
        const [start, style, theta0, theta1, radius, elevation, fov, lead] = shots[i];
        const end = i + 1 < shots.length ? shots[i + 1][0] : race.length;
        const u = ease(clamp((d - start) / (end - start)));
        kind = style;
        if (style === 'rig') {
          const angle = mix(theta0, theta1, u) * rad * rev;
          rig(angle, radius * (1 + 0.068 * cos(PI * u)), elevation + 0.36 * sin(PI * u), lead);
          lens = fov;
          roll = 0.022 * cos(angle) * rev;
        } else if (style === 'bridge') {
          const side = mix(-5.37, 4.41, u);
          eye.copy(q.pos).addScaledVector(q.right, side * rev);
          eye.addScaledVector(q.dir, -15.28).y += 9.23 - 3.77 * u;
          at.addScaledVector(q.dir, 4.84);
          lens = 37;
        } else {
          // A nearly stationary overhead sweep holds both sides of the hairpin in view.
          const center = race.track.point(1451, 14.9, 3.52);
          eye.copy(center).lerp(subject, 0.46);
          eye.y += 34.8 + 4.117 * cos(PI * u);
          eye.x -= 1.83;
          eye.z += 10.1;
          at.lerp(center, 0.125);
          camera.up.set(0.377, 0, -1).normalize();
          lens = 41;
        }
      }
      this.kind = kind;
      // Preserve the same horizontal space around the car on a phone.
      camera.fov = (2 * atan(tan((lens * rad) / 2) / min(1, a / (kind === 'rig' ? 1.46 : 1.27)))) / rad;
      camera.lookAt(at);
      if (!view.reduced) camera.rotateZ(roll);
      camera.setViewOffset(w, h, 0, h * (a > 1 ? 0.049 : 0.028), w, h);
      // Remove a close car only when the camera is inside it or looking through it.
      // A regular chase view uses the unmodified field.
      const sight = subject.clone().sub(eye);
      const length = sight.length();
      sight.normalize();
      for (let i = 0; i < race.rivals.length; i++) {
        const rival = view.rivals[i].root;
        if (!rival.visible) continue;
        const center = rival.position.clone().sub(eye);
        center.y += 0.758 + race.rivals[i].lift;
        const z = center.dot(sight);
        if (z < -1.33 || z > length - 0.25) continue;
        const gap = center.addScaledVector(sight, -z).length();
        if (gap < 1.43) rival.visible = false;
      }
    }
  }
  GP.Director = Director;
})();
