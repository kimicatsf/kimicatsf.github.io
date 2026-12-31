/* Bounded particle pools, skid ribbons and exhaust flames. */
(() => {
  'use strict';
  const GP = KimiGP;
  const { T, V, TAU, clamp, damp, random, group, mesh, grid, texture, glow, glowMap } = GP;
  const { PI, sin, cos, min } = Math;
  const mint = 0x60ffef,
    white = 0xffefd0;
  const palettes = {
    reward: [0xffce44, 0xfff5a3, 0xfffada, 0xe78d23],
    pounce: [0x95ffff, 0xffffff, 0x83efcf, 0x43cccf],
    drift: [0xffbe48, 0xff9530, 0xffec79, 0xfffaf3],
    yarn: [0xf13763, 0xf58aa2, 0xff89b6, 0xfe4461],
    smoke: [0xd8cfba, 0xffeadc, 0xf1ebea],
    finish: [0x32c6bf, 0x77dadd, 0xffce5d, 0xff8ca5, 0xf16c24, 0xfff2d5],
  };

  function jets(parent) {
    const node = group(parent, 0, 0.507, 1.672);
    const flares = [];
    for (let n = -1; n <= 1; n++) {
      const o = glow(node, mint, 0.781, 0.625, 0.58);
      o.position.set(n * 0.121, 0, 0.186);
      flares.push(o);
    }
    const mat = new T.ShaderMaterial({
      uniforms: { time: { value: 0 }, amount: { value: 1 } },
      vertexShader: [
        'varying vec2 tex;uniform float time; uniform float amount;',
        'void main(){tex=uv;vec3 p=position;p.z*=.93+.07*sin(time*82.+p.x*25.);',
        'p.y+=sin(time*36.+p.z*9.)*.009*p.z;',
        'gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
      ].join('\n'),
      fragmentShader: [
        'varying vec2 tex;uniform float time; uniform float amount;',
        'void main(){float z=tex.y;',
        'float v=(1.-z)*(.84+.18*cos(z*15.-time*44.));',
        'vec3 rgb=mix(vec3(.014,.827,1.),vec3(.98,1.,.78),v*1.39);',
        'gl_FragColor=vec4(rgb,amount*v);',
        '#include <colorspace_fragment>',
        '}',
      ].join('\n'),
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
    });
    const stream = grid(12, 14, (u, v) => {
      const r = (0.047 + sin(PI * v) * 0.026) * (1 - v * v);
      return V(r * cos(TAU * u), r * sin(TAU * u), v * 1.71);
    });
    for (let n = -1; n <= 1; n++) {
      const m = mesh(node, stream, mat, n * 0.121, 0, 0.032);
      m.castShadow = m.receiveShadow = false;
      m.rotation.y = n * 0.054;
    }
    return (clock, k) => {
      node.visible = k > 0.01;
      if (!node.visible) return;
      node.scale.z = 0.71 + 0.52 * k;
      mat.uniforms.time.value = clock;
      mat.uniforms.amount.value = k;
      for (let j = 0; j < 3; j++) flares[j].material.opacity = (0.62 + 0.12 * sin(clock * 103 + j)) * k;
    };
  }
  function sparks(parent, capacity, tile, transparent = true) {
    const geo = new T.PlaneGeometry();
    const material = new T.MeshBasicMaterial({
      map: tile,
      transparent,
      depthWrite: false,
      side: T.DoubleSide,
      blending: transparent ? T.AdditiveBlending : T.NormalBlending,
    });
    const pool = new T.InstancedMesh(geo, material, capacity);
    pool.frustumCulled = false;
    pool.instanceMatrix.setUsage(T.DynamicDrawUsage);
    parent.add(pool);
    const helper = new T.Object3D();
    const data = Array.from({ length: capacity }, () => ({ pos: V(), velocity: V(), life: 0 }));
    let tail = 0;
    function spawn(origin, velocity, size, c, life, gravity = 3, spin = 0, stretch = 1) {
      const a = data[tail];
      tail = (tail + 1) % capacity;
      a.pos.copy(origin);
      a.velocity.copy(velocity);
      a.size = size;
      a.color = c;
      a.life = a.total = life;
      a.gravity = gravity;
      a.spin = spin;
      a.stretch = stretch;
    }
    function update(camera, dt) {
      let n = 0;
      for (const a of data) {
        if (a.life <= 0) continue;
        a.life -= dt;
        if (a.life <= 0) continue;
        a.pos.addScaledVector(a.velocity, dt);
        a.velocity.y -= dt * a.gravity;
        const r =
          a.size *
          min(1, (2.85 * a.life) / a.total, clamp((camera.position.distanceToSquared(a.pos) - 0.86) * 0.213));
        helper.position.copy(a.pos);
        helper.quaternion.copy(camera.quaternion);
        if (a.spin) {
          helper.rotateZ(a.spin * a.life);
          if (!transparent) helper.rotateY(a.spin * a.life * 0.72);
        }
        helper.scale.set(r, r * a.stretch, 1);
        helper.updateMatrix();
        pool.setMatrixAt(n, helper.matrix);
        pool.setColorAt(n, GP.color(a.color));
        n++;
      }
      pool.count = n;
      pool.visible = n > 0;
      if (n) {
        pool.instanceMatrix.needsUpdate = true;
        pool.instanceColor.needsUpdate = true;
      }
    }
    return {
      spawn,
      update,
      clear: () => {
        data.forEach((a) => (a.life = 0));
        pool.count = 0;
      },
    };
  }
  function ribbons(parent, bright) {
    const length = bright ? 14 : 65,
      source = [];
    const geo = grid(1, length - 1, () => V());
    const positions = geo.attributes.position;
    positions.setUsage(T.DynamicDrawUsage);
    const mat = new T.MeshBasicMaterial({
      transparent: true,
      opacity: bright ? 0.71 : 0.35,
      color: bright ? 0x53fff4 : 0x261e27,
      depthWrite: false,
      side: T.DoubleSide,
      blending: bright ? T.AdditiveBlending : T.NormalBlending,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const strip = mesh(parent, geo, mat);
    strip.castShadow = strip.receiveShadow = strip.frustumCulled = false;
    return {
      reset() {
        source.length = 0;
        strip.visible = false;
      },
      update(p, dir, width, clock) {
        if (width > 0 || source.length) {
          source.unshift({ p, dir, width, clock });
          while (
            source.length > length ||
            (source.length && source[source.length - 1].clock < clock - (bright ? 0.176 : 1.54))
          )
            source.pop();
        }
        strip.visible = source.length > 1;
        if (strip.visible) {
          let j = 0;
          for (const q of source) {
            const age = clock - q.clock;
            const w = q.width * (bright ? clamp(1 - age / 0.174) : clamp(2 - age * 1.7));
            positions.setXYZ(j++, q.p.x - q.dir.x * w, q.p.y - q.dir.y * w, q.p.z - q.dir.z * w);
            positions.setXYZ(j++, q.p.x + q.dir.x * w, q.p.y + q.dir.y * w, q.p.z + q.dir.z * w);
          }
          positions.needsUpdate = true;
          geo.setDrawRange(0, (source.length - 1) * 6);
        }
      },
    };
  }
  function makeEffects(parent) {
    const sparksTex = texture(64, 64, (c) => {
      c.fillStyle = '#fff';
      c.beginPath();
      c.moveTo(32, 1);
      for (const [x, y, ex, ey] of [
        [33, 30, 62, 32],
        [33, 34, 32, 63],
        [30, 34, 1, 32],
        [30, 30, 32, 1],
      ])
        c.quadraticCurveTo(x, y, ex, ey);
      c.fill();
    });
    const star = sparks(parent, 180, sparksTex),
      flash = sparks(parent, 96, glowMap);
    const paper = sparks(parent, 340, null, false);
    const skids = [ribbons(parent, false), ribbons(parent, false)];
    const trails = [ribbons(parent, true), ribbons(parent, true)];
    const seed = random(7601);
    let confetti = 0,
      lastBurst = 0,
      level = 0;
    let spray = 0;
    function fan(q, kind, count, height = 1) {
      const colors = palettes[kind];
      const isWin = kind === 'finish';
      for (let i = 0; i < count; i++) {
        const v = V((seed() - 0.5) * 10, 3 + seed() * 6, (seed() - 0.5) * 10);
        const from = q.pos
          .clone()
          .addScaledVector(q.up, height + seed())
          .addScaledVector(q.right, (seed() - 0.5) * 3.267);
        const c = colors[(seed() * colors.length) | 0];
        if (isWin) {
          from.addScaledVector(q.dir, seed() * 8).addScaledVector(q.right, (seed() - 0.5) * 18);
          paper.spawn(from, v, 0.089 + seed() * 0.142, c, 1.31 + seed(), 10, seed() * 22 - 11, 0.42 + seed() * 1.6);
        } else {
          v.addScaledVector(q.dir, 24 + seed() * 24);
          star.spawn(from, v, 0.23 + seed() * 0.38, c, 0.24 + seed() * 0.24, 7, seed() * 13 - 6);
          if (i % 3 === 0) flash.spawn(from, v, 0.674, c, 0.204, 7);
        }
      }
    }
    function update(race, camera, clock, dt, tokens, reduce) {
      const p = race.p,
        q = race.frame(p.d);
      q.pos.addScaledVector(q.right, p.x);
      level = damp(level, p.boost > 0 ? 1 : 0, 10, dt);
      if (!reduce) {
        for (const evt of tokens) {
          if (evt.type === 'fish') fan(q, 'reward', 11, 1.032 + p.lift);
          if (evt.type === 'seven' || evt.type === 'midnight') fan(q, 'reward', 42, 1.523 + p.lift);
          if (evt.type === 'yarn' || evt.type === 'swat') fan(q, 'yarn', 33, 0.26);
          if (['pad', 'ramp', 'pounce', 'pass', 'tow', 'launch', 'twist', 'fourpaw'].includes(evt.type))
            fan(q, 'pounce', 18, 0.42);
          if (evt.type === 'land') fan(q, 'reward', 17, 0.056);
          if (evt.type === 'finish') {
            confetti = 1.9;
            lastBurst = 0;
          }
        }
        spray += dt * 68;
        for (let i = 0; i < 2; i++) {
          const s = i === 0 ? -1 : 1;
          const wheel = q.pos
            .clone()
            .addScaledVector(q.right, s * 0.895)
            .addScaledVector(q.dir, -1.24);
          wheel.addScaledVector(q.up, 0.056);
          const hot = race.slideLevel >= 2;
          const skid = (race.sliding || p.wall > 0.58) && !p.air && !race.done;
          skids[i].update(wheel, q.right, skid ? 0.182 : 0, clock);
          const wake = q.pos
            .clone()
            .addScaledVector(q.right, s * 0.68)
            .addScaledVector(q.up, 0.639 + p.lift - p.pitch * 1.49)
            .addScaledVector(q.dir, -1.339);
          trails[i].update(wake, q.up, level * 0.065, clock);
          if (spray >= 1 && !race.done) {
            if (skid) {
              for (let n = 0; n < 3; n++) {
                const speed = V(seed() * 3 - 1.6, 1.77 + seed() * 3.31, seed() * 3.11).addScaledVector(
                  q.right,
                  s * seed() * 5
                );
                star.spawn(
                  wheel,
                  speed,
                  0.149 + seed() * 0.153,
                  n % 2 ? 0xffffab : hot ? mint : 0xff8e23,
                  0.18 + seed() * 0.23,
                  12,
                  4,
                  1.51
                );
                flash.spawn(wheel, speed, hot ? 0.414 : 0.352, hot ? mint : 0xff990e, 0.122, 7);
              }
            }
            if (level > 0.3 || race.draft > 0.25) {
              const v = q.dir.clone().multiplyScalar(14 + seed() * 13);
              v.addScaledVector(q.right, s * 0.96 * seed());
              v.y += seed() * 2.65;
              star.spawn(
                wake,
                v,
                0.148 + seed() * 0.174,
                seed() > 0.4 ? mint : white,
                0.161 + seed() * 0.119,
                2.35,
                seed() * 6.63,
                1.19
              );
            }
          }
        }
        spray %= 1;
        if (confetti > 0) {
          if (lastBurst <= 0) {
            fan(q, 'finish', 46, 3.175);
            lastBurst = 0.21;
          }
          lastBurst -= dt;
          confetti -= dt;
        }
      }
      star.update(camera, dt);
      flash.update(camera, dt);
      paper.update(camera, dt);
      return level;
    }
    function reset() {
      confetti = level = lastBurst = spray = 0;
      star.clear();
      flash.clear();
      paper.clear();
      for (const r of [...trails, ...skids]) r.reset();
    }
    return { update, reset };
  }
  Object.assign(GP, { makeEffects, jets });
})();
