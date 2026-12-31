/* A real wheel, mounted in the tub. Its display, grip positions and rotation
   use the same steering, gear and boost data as the car and its engine. */
(() => {
  'use strict';
  const GP = KimiGP;
  const { T, V, group, curve, box, orb, weld, texture, brand } = GP;
  const { sin, cos } = Math;
  const gearIndex = (v) => Math.floor(Math.max(v - 5, 0) / 12);
  const speedText = (v, mph) => Math.round(v * (mph ? 3600 / 1609.344 : 3.6));
  const carbon = 0x211f28,
    grip = 0x302e38;
  const plate = 0x494654;
  const angle = -0.407;
  function steering(body, spec) {
    const stem = group(body, 0, 0.864, -0.574);
    stem.rotation.x = angle;
    const rim = group(stem);
    const wheel = group(rim);
    // The lower rim flattens beneath the thumbs to clear the tub.
    box(wheel, carbon, 0, 0, 0, 0.34, 0.192, 0.049, 0.023);
    box(wheel, plate, 0, 0, 0.012, 0.322, 0.178, 0.047, 0.021);
    box(wheel, carbon, 0, 0, 0.024, 0.29, 0.164, 0.042, 0.019);
    for (const side of [-1, 1]) {
      curve(
        wheel,
        grip,
        [
          [0.126 * side, -0.071, 0],
          [0.211 * side, -0.085, 0],
          [0.237 * side, -0.018, 0.012],
          [0.236 * side, 0.047, 0.013],
          [0.206 * side, 0.091, 0],
          [0.121 * side, 0.082, 0],
        ],
        0.026,
        19,
        12
      );
      box(wheel, spec.trim, side * 0.17, 0.09, 0.006, 0.031, 0.016, 0.039, 0.005);
      for (let k = -1; k <= 1; k++) {
        const x = side * 0.131;
        const y = k * 0.045;
        orb(wheel, carbon, x, y, 0.05, 0.02, 0.02, 0.008, 12);
        const colors = side < 0 ? [brand.pink, brand.honey, brand.iris] : [brand.honey, brand.iris, 0xf5755a];
        orb(wheel, colors[k + 1], x, y, 0.056, 0.013, 0.013, 0.006, 12);
      }
    }
    weld(wheel);
    let screen,
      display,
      previous = '';
    function paint(race, lights, mph) {
      if (!screen) {
        display = texture(320, 192, () => {}, 2);
        display.generateMipmaps = false;
        display.minFilter = display.magFilter;
        screen = GP.mesh(
          rim,
          new T.PlaneGeometry(0.199, 0.121),
          new T.MeshBasicMaterial({ map: display }),
          0,
          0.004,
          0.046
        );
        screen.receiveShadow = screen.castShadow = false;
      }
      const p = race.p,
        gear = gearIndex(p.v),
        speed = speedText(p.v, mph);
      const rev = Math.round(GP.clamp((p.v - 5 - 12 * gear) / 12) * 12);
      const bars = Math.round(16 * race.charges);
      const key = [lights, speed, mph, rev, gear, bars, p.boost > 0].join('.');
      if (previous === key) return;
      previous = key;
      const c = display.image.getContext('2d');
      c.fillStyle = '#0e131e';
      c.fillRect(0, 0, 320, 192);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = '#213940';
      c.beginPath();
      c.roundRect(8, 44, 84, 104, 10);
      c.fill();
      c.fillStyle = '#98efdb';
      c.font = '1000 87px "DM Sans"';
      c.fillText(lights >= 0 ? 'N' : String(gear + 1), 50, 101);
      c.fillStyle = p.boost > 0 ? '#90fff6' : '#FFF6E5';
      c.font = '1000 96px "DM Sans"';
      c.fillText(String(speed), 207, 84, 198);
      c.fillStyle = '#c2d8d6';
      c.font = '920 25px "DM Sans"';
      c.fillText(mph ? 'M P H' : 'K M / H', 207, 139);
      const n = lights >= 0 ? 5 : 12;
      for (let i = 0; i < n; i++) {
        c.fillStyle =
          lights >= 0
            ? i < lights
              ? '#ff492e'
              : '#572d34'
            : i >= rev
              ? '#302c31'
              : i < 5
                ? '#69f6b2'
                : i < 9
                  ? '#ffb54f'
                  : '#fe4a52';
        c.fillRect(5 + (i * 310) / n, 5, 310 / n - 4, 22);
      }
      for (let i = 0; i < 32; i++) {
        c.fillStyle = i < bars ? (bars >= 16 ? '#88ffeb' : '#F0B650') : '#3c3a40';
        c.fillRect(5 + i * 9.7, 165, i === 15 ? 3 : 8, 20);
      }
      display.needsUpdate = true;
    }
    const wrist = V();
    function pose(steer, left, right, wave, sway) {
      const steerAngle = -steer * 0.6;
      rim.rotation.z = steerAngle;
      for (const side of [-1, 1]) {
        const y = 0.213 * sin(steerAngle) * side;
        wrist.set(0.213 * cos(steerAngle) * side, 0.864 + y * cos(angle), -0.534 + y * sin(angle));
        if (side < 0) left(wave, sway, wrist, steerAngle);
        else right(0, 0, wrist, steerAngle);
      }
    }
    return { pose, paint };
  }
  Object.assign(GP, { steering, gearIndex, speedText });
})();
