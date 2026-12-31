/* Track pickups. A small pool follows the visible portion of the race. */
(() => {
  'use strict';
  const GP = KimiGP;
  const {
    T,
    V,
    TAU,
    clamp,
    group,
    mesh,
    grid,
    texture,
    lit,
    orb,
    ring,
    curve,
    cyl,
    box,
    enamel,
    decal,
    weld,
    shadow,
  } = GP;
  const { PI, sin, cos } = Math;

  const glowMap = GP.radial('rgba(255,255,255,.81)', 'rgba(255,255,255,0)', 0.055);
  function glow(parent, c, w, h = w, opacity = 0.55) {
    const mat = new T.SpriteMaterial({
      map: glowMap,
      color: c,
      blending: T.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity,
    });
    const s = new T.Sprite(mat);
    s.scale.set(w, h, 1);
    parent.add(s);
    return s;
  }
  function treat() {
    const p = group(),
      body = group(p),
      gold = enamel(0xffb216);
    gold.emissive.setHex(0xaf4804);
    const fish = new T.Shape();
    fish.moveTo(-0.35, 0);
    fish.bezierCurveTo(-0.01, 0.487, 0.59, 0.34, 0.781, 0.035);
    fish.quadraticCurveTo(0.818, 0, 0.781, -0.042);
    fish.bezierCurveTo(0.587, -0.398, -0.002, -0.417, -0.351, -0.096);
    fish.lineTo(-0.653, -0.33);
    fish.quadraticCurveTo(-0.79, -0.38, -0.779, -0.241);
    fish.lineTo(-0.734, -0.031);
    fish.lineTo(-0.779, 0.252);
    fish.quadraticCurveTo(-0.794, 0.359, -0.672, 0.321);
    fish.lineTo(-0.35, 0.056);
    fish.closePath();
    const g = new T.ExtrudeGeometry(fish, {
      curveSegments: 9,
      depth: 0.091,
      bevelThickness: 0.061,
      bevelSize: 0.048,
      bevelSegments: 3,
    });
    g.translate(0, 0, -0.046);
    mesh(body, g, gold);
    for (const s of [-1, 1]) {
      orb(body, 0x63301b, 0.494, 0.046, 0.109 * s, 0.071, 0.071, 0.024, 10);
      orb(body, lit(0xfff7c6), 0.508, 0.069, 0.136 * s, 0.021, 0.021, 0.008, 8);
      curve(
        body,
        lit(0xffeb7e),
        [
          [0.283, 0.241, s * 0.113],
          [0.178, 0.022, s * 0.113],
          [0.247, -0.239, s * 0.113],
        ],
        0.022,
        9
      );
      curve(
        body,
        lit(0xfffdc4),
        [
          [-0.184, 0.213, s * 0.115],
          [-0.011, 0.287, s * 0.116],
          [0.097, 0.292, s * 0.116],
        ],
        0.029,
        8
      );
    }
    weld(body);
    glow(p, 0xffae21, 3.15, 2.45, 0.52);
    return p;
  }
  function seven() {
    const p = group(),
      body = group(p);
    const sides = new T.Shape();
    for (let i = 0; i <= 12; i++) {
      const t = (i * TAU) / 12,
        r = i % 2 ? 0.905 : 1.241;
      const x = sin(t) * r,
        y = cos(t) * r;
      if (i === 0) sides.moveTo(x, y);
      else sides.lineTo(x, y);
    }
    const g = new T.ExtrudeGeometry(sides, {
      depth: 0.16,
      bevelThickness: 0.07,
      bevelSize: 0.105,
      bevelSegments: 4,
    });
    g.translate(0, 0, -0.08);
    mesh(body, g, enamel(0xffcc39));
    const stamp = GP.label('7', '#fffbe0', null, 192, 200, 0.996, true);
    for (const s of [-1, 1]) {
      cyl(body, enamel(0xe07718), 0, 0, s * 0.153, 0.803, 0.102, 0.803, 36).rotation.x = PI * 0.5;
      ring(body, lit(0xffed96), 0, 0, s * 0.224, 0.811, 0.051, 32);
      decal(body, stamp, 0, 0, s * 0.224, 1.244, 1.292, s > 0 ? 0 : PI, true);
    }
    weld(body);
    glow(p, 0xffc450, 5.61, 5.61, 0.49);
    return p;
  }
  function ball() {
    const p = group(),
      yarn = group(p);
    orb(yarn, 0xb5225e, 0, 0, 0, 0.833, 0.833, 0.833, 28);
    for (let i = 0; i < 5; i++) {
      const base = i * PI * 0.46;
      for (let j = -3; j <= 3; j++) {
        const t = j * 0.144;
        const points = [];
        for (let k = 0; k <= 24; k++) {
          const a = (k / 24) * TAU,
            r = 0.832 + i * 0.005 + 0.009 * sin(9 * a);
          const q = V(r * cos(a) * cos(t), r * sin(t), r * sin(a) * cos(t));
          q.applyAxisAngle(V(1, 0, 0), base);
          q.applyAxisAngle(V(0, 0, 1), i * 0.54);
          points.push(q);
        }
        curve(yarn, [0xf57099, 0xe44a80, 0xff92a8, 0xd5305b, 0xf35a80][i], points, 0.074, 27, 5);
      }
    }
    weld(yarn);
    return p;
  }
  function boostPad(jump) {
    const p = group(),
      lift = jump ? 0.976 : 0.026,
      w = 4.651,
      d = jump ? 6.902 : 6.435;
    const tex = texture(512, 768, (c, w, h) => {
      c.fillStyle = jump ? '#853e42' : '#087878';
      c.fillRect(0, 0, w, h);
      const grad = c.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, jump ? '#f3912d' : '#64e6bc');
      grad.addColorStop(1, jump ? '#eb5733' : '#039692');
      c.fillStyle = grad;
      c.fillRect(19, 0, w - 38, h);
      c.fillStyle = jump ? '#ffefad' : '#e1ffde';
      c.fillRect(30, 0, 7, h);
      c.fillRect(w - 37, 0, 7, h);
      for (let i = 0; i < 3; i++) {
        c.save();
        c.translate(0, i * 231 + 46);
        c.beginPath();
        c.moveTo(w * 0.5, 0);
        c.lineTo(w - 66, 103);
        c.lineTo(w - 66, 206);
        c.lineTo(w * 0.5, 107);
        c.lineTo(66, 206);
        c.lineTo(66, 103);
        c.closePath();
        c.fill();
        c.restore();
      }
    });
    const surface = grid(1, 6, (u, v) => V((u - 0.5) * w, 0.069 + lift * v, (0.5 - v) * d));
    const o = mesh(p, surface, new T.MeshBasicMaterial({ map: tex }));
    o.castShadow = false;
    if (jump) {
      const ramp = new T.Shape();
      ramp.moveTo(-d / 2, 0);
      ramp.lineTo(d / 2, 0);
      ramp.lineTo(d / 2, lift + 0.061);
      ramp.closePath();
      const g = new T.ExtrudeGeometry(ramp, { depth: w, bevelEnabled: false });
      g.translate(0, 0, -w * 0.5);
      g.rotateY(PI / 2);
      mesh(p, g, 0x65313b);
      for (const s of [-1, 1]) {
        box(p, 0xffcd3e, s * w * 0.49, 0.564, 0, 0.139, 0.157, d * 1.023).rotation.x = 0.144;
      }
    }
    return p;
  }
  // Share both GPU resources and animation work. Only the nearby set is submitted.
  function makeItemsView(parent, track) {
    const pool = {
      fish: treat(),
      seven: seven(),
      yarn: ball(),
      pad: boostPad(false),
      ramp: boostPad(true),
    };
    const slots = {};
    for (const [type, template] of Object.entries(pool)) {
      const n = type === 'fish' ? 12 : type === 'yarn' ? 4 : type === 'seven' ? 2 : 3;
      slots[type] = Array.from({ length: n }, () => {
        const anchor = group(parent);
        const body = template.clone();
        anchor.add(body);
        if (type === 'fish' || type === 'yarn' || type === 'seven') {
          const size = type === 'fish' ? 1.88 : 2.399;
          shadow(anchor, 0, 0, size, size * 0.644);
        }
        return { anchor, body };
      });
    }
    const counter = {};
    function update(race, clock, dt, photoCamera) {
      for (const key in slots) counter[key] = 0;
      for (const o of race.items) {
        const range = o.d - race.p.d;
        if (range < (photoCamera ? -24 : -9) || (o.taken && o.type !== 'pad' && o.type !== 'ramp')) continue;
        if (range > 215) break;
        const { d, type } = o,
          row = slots[type];
        if (counter[type] >= row.length) continue;
        const { anchor, body } = row[counter[type]++];
        anchor.visible = true;
        const x = GP.itemX(o, race.time);
        track.place(anchor, d, x, 0.025, race.reverse);
        let scale = clamp((215 - range) / 39, 0.001, 1);
        if (photoCamera && type !== 'pad' && type !== 'ramp') {
          const eye = photoCamera.position;
          const dx = eye.x - anchor.position.x,
            dy = eye.y - anchor.position.y - 1.26,
            dz = eye.z - anchor.position.z;
          scale *= clamp((Math.sqrt(dx * dx + dy * dy + dz * dz) - 2.51) * 0.67);
        }
        anchor.visible = scale > 0.012;
        anchor.scale.setScalar(scale);
        const phase = clock * 3.7 + d * 0.062;
        if (type === 'fish') {
          body.position.y = 1.222 + 0.133 * sin(phase);
          body.rotation.y = 0.48 * sin(phase * 0.77);
          body.rotation.z = 0.118 * cos(phase);
        } else if (type === 'seven') {
          body.position.y = 1.724 + 0.193 * sin(phase);
          body.rotation.y = 0.49 * cos(phase);
          body.rotation.z = 0.093 * sin(phase);
        } else if (type === 'yarn') {
          body.position.y = 0.901;
          body.rotation.z = -x * 1.121;
          body.rotation.x = 0.57;
        }
      }
      for (const [key, all] of Object.entries(slots)) {
        for (let i = counter[key]; i < all.length; i++) all[i].anchor.visible = false;
      }
    }
    return { reset: (race) => update(race, 0, 0), update };
  }
  Object.assign(GP, { makeItemsView, glow, glowMap });
})();
