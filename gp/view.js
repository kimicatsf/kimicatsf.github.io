/* Camera, scene and render budget. No game logic depends on frame rate. */
(() => {
  'use strict';
  const GP = KimiGP;
  const { T, V, clamp, mix, damp, ease, group, Batch } = GP;
  const { PI, sin, cos, sqrt, max, min, abs, atan } = Math;
  const rad = PI / 180;
  const up = V(0, 1, 0);
  // A simpler, single-draw car for distant racers and the transparent ghost.
  function distant(specIndex, ghost = false) {
    const spec = GP.liveries[specIndex],
      b = new Batch();
    b.box(spec.body, 0, 0.383, 0.042, 1.386, 0.485, 2.618);
    b.box(spec.nose, 0, 0.247, -1.521, 0.447, 0.262, 0.686);
    b.box(spec.trim, 0, 0.213, -1.731, 1.887, 0.159, 0.258);
    b.box(0x282231, 0, 0.24, 1.49, 0.955, 0.334, 0.34);
    for (const s of [-1, 1]) {
      for (const z of [-1.034, 1.122])
        b.cylinder(0x26232a, s * 0.898, 0.409, z, 0.422, 0.431, 0.422, 10, 0, 0, PI / 2);
      b.cylinder(spec.head, s * 0.411, 1.746, 0.05, 0.229, 0.491, 0.054, 5, 0, 0, -s * 0.315);
      b.box(spec.body, s * 0.613, 0.722, 1.485, 0.12, 0.467, 0.15);
    }
    b.oval(spec.head, 0, 1.195, 0.052, 0.564, 0.528, 0.521, true);
    b.box(spec.body, 0, 0.966, 1.512, 1.831, 0.299, 0.311);
    b.box(spec.trim, 0, 1.114, 1.512, 1.814, 0.063, 0.306);
    b.box(spec.trim, 0, 0.946, 1.673, 0.749, 0.113, 0.03);
    const low = b.send(
      group(),
      ghost
        ? new T.MeshBasicMaterial({ color: 0x7dfcf1, transparent: true, opacity: 0.37, depthWrite: false })
        : GP.cityMat,
      false
    );
    if (ghost) low.renderOrder = 30;
    return low;
  }

  // The race is final at the timing line. Animate a separate cool-down so
  // replay, timing and the player's personal best always use the same snapshot.
  function parkField(race) {
    const entrants = race.rivals.map((r) => ({ ...r }));
    const chasing = entrants.filter((r) => r.d <= race.length).sort((a, b) => b.d - a.d);
    for (let i = 0; i < chasing.length; i += 2) {
      const row = chasing.slice(i, i + 2).sort((a, b) => a.x - b.x);
      for (const [lane, car] of row.entries()) {
        car.slot = 8.4 + i * 3.16 + lane * 0.63;
        car.lane = (lane ? 1 : -1) * (2.5 + i * 0.68);
      }
    }
    return entrants;
  }
  function rollOut(race, field, after, coast) {
    const time = (after * after) / (after + 0.53);
    const settle = 1 - Math.exp(-time * 1.12);
    for (let i = 0; i < field.length; i++) {
      const car = field[i],
        r = race.rivals[i];
      const advance = car.slot ? coast + settle * (race.length - r.d - car.slot) : after * max(39, r.v);
      car.d = r.d + advance;
      car.spin = r.spin + advance;
      car.x = mix(r.x, car.lane || r.x, settle);
      car.lift = r.lift * clamp(1 - after * 3.4);
      car.yaw = r.yaw * (1 - settle);
      car.steer = r.steer * (1 - settle);
      car.roll = r.roll * (1 - settle);
      car.pitch = r.pitch * (1 - settle);
      car.boost = 0;
      car.v = r.v;
      car.vx = 0;
    }
    // A tightly bunched field may have to fan out before it has formed rows.
    for (let i = 0; i < field.length; i++) {
      for (let j = i + 1; j < field.length; j++) race.separate(field[i], field[j]);
    }
  }
  class View {
    constructor(canvas, track, compact) {
      this.track = track;
      this.canvas = canvas;
      this.compact = compact;
      this.reduced = false;
      this.factor = 1;
      this.scene = new T.Scene();
      const renderer = (this.renderer = new T.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      }));
      renderer.shadowMap.type = T.PCFShadowMap;
      renderer.shadowMap.enabled = true;
      this.camera = new T.PerspectiveCamera(53, 1, 0.119, 2200);
    }
    // Build one neighborhood at a time so a phone can paint the loading screen
    // and accept input between expensive mesh and texture operations.
    async build(progress) {
      const { track, compact } = this;
      this.env = GP.atmosphere(this.scene, !compact);
      const city = group(this.scene);
      this.updates = [];
      this.cells = [];
      const landscape = [
        ['hills', 1000],
        ['markers', 200],
        ['bridge', 690],
        ['terrain', 390],
        ['foliage', 220],
        ['garden', 264],
        ['tunnel', 375],
        ['homes', 282],
        ['cable', 241],
        ['downtown', 662],
        ['china', 325],
        ['harbor', 343],
        ['circus', 535],
        ['boats', 492],
        ['rock', 529],
        ['crowds', 161],
        ['birds', 543],
      ];
      this.buildings = {};
      const count = landscape.length + 5;
      let complete = 1;
      await progress(complete / count);
      for (const [name, depth] of landscape) {
        const part = group(city);
        const tick = GP[name](part, track);
        this.buildings[name] = part;
        if (tick) this.updates.push(tick);
        this.limitVisibility(part, depth, name);
        await progress(++complete / count);
      }
      const circuit = group(city);
      this.road = GP.road(circuit, track);
      this.limitVisibility(circuit, 440, 'road');
      await progress(++complete / count);
      this.vista = GP.paddock(this.scene);
      this.player = group(this.scene);
      this.skin = -1;
      this.garage = new Map();
      this.setSkin(0);
      await progress(++complete / count);
      this.entrants = group(this.scene);
      this.rivals = [];
      this.ghost = distant(0, true);
      this.entrants.add(this.ghost);
      this.items = GP.makeItemsView(this.entrants, track);
      this.fx = GP.makeEffects(this.entrants);
      this.poseTime = 0;
      this.mood = 0;
      this.twitch = 0;
      this.jumpKick = 0;
      this.yawOffset = 0;
      this.spin = 0;
      this.resize();
      await progress(++complete / count);
    }
    limitVisibility(root, distance, name) {
      root.updateWorldMatrix(true, true);
      root.traverse((o) => {
        if (!o.isMesh || !o.frustumCulled || o.moving) return;
        const geo = o.isInstancedMesh ? o : o.geometry;
        if (!geo.boundingSphere) geo.computeBoundingSphere();
        const s = geo.boundingSphere.clone().applyMatrix4(o.matrixWorld);
        this.cells.push({ o, center: s.center, r: s.radius, distance, name, casts: o.castShadow });
      });
    }
    setSkin(index) {
      if (this.skin === index) return;
      if (this.driver) {
        this.driver.root.removeFromParent();
        this.driver.light?.root.removeFromParent();
      }
      this.skin = index;
      if (!this.garage.has(index)) {
        const car = GP.createCar(index, '77');
        car.jets = GP.jets(car.body);
        this.garage.set(index, car);
      }
      this.driver = this.garage.get(index);
      this.player.add(this.driver.root);
    }
    setDusk(value) {
      if (this.mood === value) return;
      this.mood = value;
      this.env.setDusk(value);
      GP.night.value = value === 2 ? 1 : 0;
      if (value === 2 && !this.night) this.night = GP.makeNight(this.scene, this.track, this.buildings);
      this.night?.(value === 2);
    }
    resize() {
      const w = max(1, this.canvas.clientWidth),
        h = max(1, this.canvas.clientHeight);
      const maxPixels = this.compact ? 1330000 : 2550000;
      const density = min(devicePixelRatio || 1, this.compact ? 1.7 : 2, sqrt(maxPixels / (w * h))) * this.factor;
      this.width = w;
      this.height = h;
      this.camera.aspect = w / h;
      this.renderer.setSize(Math.round(w * density), Math.round(h * density), false);
      this.camera.updateProjectionMatrix();
    }
    setQuality(factor) {
      if (this.factor === factor) return;
      this.factor = factor;
      this.resize();
      this.renderer.shadowMap.enabled = factor > 0.65;
    }
    reset(race) {
      this.setDusk(race.event.hunt ? 2 : race.reverse ? 1 : 0);
      this.fx.reset();
      this.items.reset(race);
      if (!this.rivals.length && race.rivals.length) {
        for (const other of race.rivals) {
          const car = GP.createCar(other.paint, other.number, false);
          car.jets = GP.jets(car.body);
          car.low = distant(other.paint);
          this.rivals.push(car);
          this.entrants.add(car.root, car.low);
        }
      }
      this.twitch = this.jumpKick = this.yawOffset = this.spin = 0;
      this.level = this.arrival = 0;
      this.parked = null;
    }
    draw(clock, pos, dir, hero) {
      const camera = this.camera;
      const low = this.factor < 0.79;
      this.env.update(clock, camera, pos, dir, hero);
      this.scene.fog.near = hero ? 150 : 31;
      this.scene.fog.far = hero ? 695 : low ? 348 : this.mood === 2 ? 468 : 535;
      for (const update of this.updates) update(clock, camera);
      for (const { o, center, r, distance, casts } of this.cells) {
        const maxD = hero ? distance : low && distance < 610 ? distance * 0.74 : distance;
        const delta = center.distanceToSquared(camera.position);
        o.visible = delta < (maxD + r) * (maxD + r);
        if (!o.visible) continue;
        if (casts) o.castShadow = delta < (r + 86) * (r + 86);
        if (o.detail) {
          const cutoff = o.detail.at * (low ? 0.58 : 1) + r * 0.68;
          o.geometry = delta < cutoff * cutoff ? o.detail.near : o.detail.far;
        }
      }
      camera.updateProjectionMatrix();
      this.renderer.render(this.scene, camera);
    }
    menu(clock, angle = 0, pet = 0, garage = false) {
      const t = this.reduced ? 0 : clock;
      const camera = this.camera,
        a = camera.aspect,
        root = this.vista;
      const narrow = a < 0.99;
      this.entrants.visible = false;
      this.vista.visible = true;
      root.position.set(68, 14, 364);
      root.rotation.y = -0.242 + 0.018 * sin(t * 0.273);
      root.updateWorldMatrix(true, false);
      if (this.player.parent !== root) root.add(this.player);
      this.player.position.set(0, 0, 0);
      this.player.rotation.set(0, 2.26 + sin(t * 0.27) * 0.063 + angle, 0);
      this.driver.root.visible = true;
      this.driver.head.visible = true;
      if (this.driver.light) this.driver.light.root.visible = false;
      this.driver.root.rotation.set(0, 0, 0);
      const blink = max(0, 1 - abs(((t + 0.4) % 4.36) - 2.19) * 13);
      const greeting = ease(clamp((t - 0.36) * 2.5)) * ease(clamp((2.382 - t) * 2.67));
      const wave = max(greeting, ease(clamp(pet * 5.41)));
      this.driver.pose(
        t,
        0.19,
        0.148 + sin(t * 0.72) * 0.14,
        0.492 + 0.127 * sin(t * 0.729),
        pet * 0.125,
        0,
        0.014 * sin(t * 0.43),
        max(blink, pet),
        0,
        wave
      );
      this.driver.head.rotation.z -= pet * 0.26;
      this.driver.jets(0, 0);
      GP.runningLights(this.driver, this.mood === 2);
      // Keep the car's entire silhouette in view beside the controls, or above them on a phone.
      const span = 8.06;
      const width = narrow ? max(5.17, 8.1 * a) : max(span, 4.45 * a);
      const distance = narrow ? 6.364 : 5.847;
      const off = narrow ? 0 : width * 0.194;
      const eye = narrow ? 2.16 : 1.877;
      const focalY = narrow ? 1.04 : 1.021;
      camera.fov = (2 * atan(width / (2 * a * distance))) / rad;
      camera.position.copy(root.localToWorld(V(-off, eye, distance)));
      const target = root.localToWorld(V(-off, focalY, 0));
      camera.up.copy(up);
      camera.lookAt(target);
      camera.clearViewOffset();
      if (narrow) {
        camera.setViewOffset(
          this.width,
          this.height,
          0,
          this.height * (0.177 + clamp((a - 0.48) * 4) * 0.04 + (garage ? 0.01 : 0)),
          this.width,
          this.height
        );
      }
      this.draw(t, root.position, V(0, 0, -1), true);
    }
    renderRace(race, clock, dt, lights, after, tokens, lookBack = false, director = null) {
      const { player, track, camera } = this;
      const inside = director ? director.onboard : this.onboard && !lookBack && !race.done;
      this.driver.head.visible = !inside;
      const light = this.factor < 0.79 && !race.done && !inside;
      if (light && !this.driver.light) {
        const chassis = (this.driver.light = GP.createCar(this.skin, '77', false));
        chassis.jets = GP.jets(chassis.jump);
      }
      this.driver.root.visible = !light;
      if (this.driver.light) {
        if (light && this.driver.light.root.parent !== player) player.add(this.driver.light.root);
        this.driver.light.root.visible = light;
      }
      const driver = light ? this.driver.light : this.driver;
      GP.runningLights(driver, this.mood === 2);
      const p = race.p,
        rev = race.reverse,
        t = this.reduced ? 0 : clock;
      if (player.parent !== this.scene) this.scene.add(player);
      this.entrants.visible = true;
      this.vista.visible = false;
      this.road.lamps(rev, lights);
      this.road.headlamps(p.d, p.x);
      camera.clearViewOffset();
      const finishStep = clamp(after / 1.58);
      const coast = race.done ? 27 * (1 - Math.exp(-after * 1.645)) : 0;
      const d = p.d + coast;
      const q = track.place(player, d, p.x * (1 - finishStep * 0.59), 0.026, rev);
      for (const e of tokens) {
        if (e.type === 'land') this.jumpKick = 0.143;
        if (e.type === 'rail' || e.type === 'tap') this.twitch = 0.096 * e.value;
        if (e.type === 'yarn') this.twitch = 0.143;
      }
      this.twitch = damp(this.twitch, 0, 10, dt);
      this.jumpKick = damp(this.jumpKick, 0, 9, dt);
      this.level = damp(this.level, !race.done && p.boost > 0 ? 1 : 0, 10, dt);
      const k = this.reduced ? 0 : this.level;
      const turn = p.steer * (1 - finishStep);
      const lift = p.lift * clamp(1 - after * 3.4);
      const yaw = p.yaw * (1 - finishStep);
      driver.root.rotation.y = inside ? yaw * 0.5 : yaw;
      const twist = this.reduced || inside ? 0 : p.twist || 0;
      const blink = race.done && after > 2 && !this.reduced ? max(0, 1 - abs(((after - 2) % 3.36) - 1.88) * 14) : 0;
      const wave =
        race.done && !this.reduced ? ease(clamp((after - 1.59) * 2.54)) * ease(clamp((4.287 - after) * 2.7)) : 0;
      driver.pose(
        t,
        p.spin + coast,
        turn,
        -turn * 0.245 + finishStep * 0.364,
        lift,
        p.pitch * (1 - finishStep) * (inside ? 0.28 : 1),
        p.roll * (1 - finishStep) * (inside ? 0.55 : 1),
        blink,
        twist,
        wave
      );
      driver.jets(clock, race.done ? 0 : this.level);
      if (race.done) {
        this.parked ??= parkField(race);
        rollOut(race, this.parked, after, coast);
      }
      const field = race.done ? this.parked : race.rivals;
      for (let i = 0; i < this.rivals.length; i++) {
        const r = field[i],
          other = this.rivals[i];
        other.root.visible = other.low.visible = false;
        if (!r) continue;
        const gap = r.d - d;
        if (gap > 234 || gap < -64 || r.d > track.length + 116) continue;
        if (!race.done && !lookBack && !director && gap < -2.25 && r.lift - p.lift > 1.1 && abs(p.x - r.x) < 2.04)
          continue;
        const close = Math.abs(gap) < (this.factor < 0.79 ? 34 : 61);
        const o = close ? other.root : other.low;
        o.visible = true;
        track.place(o, r.d, r.x, 0.023 + (close ? 0 : r.lift), rev);
        o.rotateY(r.yaw);
        if (close) {
          GP.runningLights(other, this.mood === 2);
          other.pose(t + i, r.spin, r.steer, -r.steer * 0.16, r.lift, r.pitch, r.roll);
          other.jets(clock, r.boost > 0 ? 0.699 : 0);
        }
      }
      const ghost = GP.sampleGhost(race.ghost, race.time);
      this.ghost.visible = !!ghost && !race.done && abs(ghost.d - p.d) < 174;
      if (this.ghost.visible) {
        track.place(this.ghost, ghost.d, ghost.x, 0.032 + ghost.lift, rev);
        this.ghost.rotateY(ghost.yaw);
        this.ghost.rotateX(ghost.pitch);
        this.ghost.material.opacity = 0.348 * clamp((Math.hypot(ghost.d - p.d, ghost.x - p.x) - 1.251) * 0.32);
      }
      const aspect = camera.aspect,
        portrait = aspect < 1;
      if (lights >= 0) this.arrival += dt;
      const intro = lights >= 0 ? 1 : 1 - ease(clamp(race.time / 0.994));
      const push = this.reduced ? 0 : 1 - ease(clamp(this.arrival / 3.29));
      const speed = clamp(p.v / 54);
      const standard = portrait ? min(83, 58 + (1 - aspect) * 32) : max(47, 54 - (aspect - 1.785) * 6);
      const fov = standard + (this.reduced ? 3 : 4.03 * speed + 4.187 * k);
      const rear = lookBack ? -1 : 1;
      const range = (portrait ? 8.341 : 6.928) + intro * (portrait ? 4.29 + 1.5 * push : 5.19 + 2.37 * push);
      const follow = portrait ? 0.978 : 0.922;
      const turnView = track.frame(d + 6 * rear, rev).dir;
      const dir = q.dir.clone().lerp(turnView, 0.385).normalize();
      const side = V(-dir.z, 0, dir.x).normalize();
      const eyeHeight = (portrait ? 4.77 : 3.621) + intro * (1.014 + push * 0.713) + lift * 0.548;
      const focus = lensTarget(aspect);
      const look = player.position
        .clone()
        .addScaledVector(dir, 7.76 * rear)
        .addScaledVector(side, -p.x * (1 - follow));
      look.y += focus + intro * (1.514 + push * 0.64) + lift * 0.739;
      camera.position.copy(player.position).addScaledVector(dir, -range * rear);
      camera.position.y += eyeHeight;
      camera.position.addScaledVector(side, -p.x * (1 - follow) * 0.761);
      if (!this.reduced) {
        camera.position.addScaledVector(side, this.twitch + turn * -0.22);
        camera.position.y -= this.jumpKick;
      }
      if (race.done && (!this.reduced || after > 1.67)) {
        const swing = this.reduced ? 1 : ease(clamp((after - 0.44) / 1.41));
        const theta = swing * 2.65;
        camera.position.copy(player.position).addScaledVector(dir, -mix(range, 5.82, swing) * cos(theta));
        camera.position.addScaledVector(side, -sin(theta) * min(4.99, 7.872 - abs(p.x * (1 - finishStep * 0.59))));
        camera.position.y += mix(eyeHeight, 2.17, swing);
        look.lerp(player.position.clone().add(V(0, 0.93, 0)), swing);
      }
      camera.up.copy(up).lerp(q.up, this.reduced ? 0 : 0.223);
      camera.lookAt(look);
      if (!this.reduced) camera.rotateZ(0.012 * turn + 0.01 * k * turn);
      const reveal = this.reduced ? Number(after > 1.67) : ease(clamp((after - 1.36) / 0.64));
      if (reveal > 0)
        camera.setViewOffset(
          this.width,
          this.height,
          portrait ? 0 : -this.width * 0.185 * reveal,
          portrait ? this.height * 0.214 * reveal : 0,
          this.width,
          this.height
        );
      const finishFov = portrait
        ? (2 * atan(max(5.38, 8.64 * aspect) / (2 * aspect * 5.6))) / rad
        : max(36, 48 - (aspect - 1.5) * 13);
      camera.fov = mix(fov, finishFov, this.reduced ? reveal : ease(finishStep));
      if (inside) {
        // The helmet camera follows the tub, with a level horizon through a
        // trick. Keep both the racing line and the steering display in frame.
        driver.wheelRig.paint(race, lights, this.mph);
        const a = portrait ? 85 : Math.max(61, 68 - (aspect - 1.78) * 8);
        camera.fov = a + (this.reduced ? 0 : 2 * speed + 3 * k);
        const down = portrait ? 0.078 : 0.171;
        const eye = driver.body.localToWorld(V(0, 1.238, 0.064));
        const target = driver.body.localToWorld(V(0, 1.238 - 12 * down, -12));
        camera.position.copy(eye);
        camera.up.copy(up).lerp(q.up, this.reduced ? 0.33 : 0.86);
        camera.lookAt(target);
      }
      if (director && !inside) director.update(this, race, q);
      this.items.update(race, t, dt, director || inside ? camera : null);
      this.fx.update(race, camera, clock, dt, tokens, this.reduced);
      this.draw(t, player.position, q.dir, false);
    }
  }
  function lensTarget(a) {
    return a < 1 ? 0.981 : 1.046;
  }
  GP.View = View;
})();
