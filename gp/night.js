/* Stage lighting for Midnight Zoomies. No per-bulb lights or post-processing passes. */
(() => {
  'use strict';
  const GP = KimiGP;
  const { T, V, TAU, texture, color, random, mesh, grid, group } = GP;
  const { sin, cos, PI } = Math;
  const foam = 0x65f9e4,
    amber = 0xffad48,
    rose = 0xff5e88;

  // Thousands of lights share a billboard mesh. Offscreen bulbs are rejected in clip space.
  function lamps(root) {
    const positions = [],
      sizes = [],
      colors = [],
      indices = [],
      corners = [];
    function add(point, radius, tint, energy = 0.84) {
      const start = positions.length / 3;
      const c = color(tint);
      for (const [x, y] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        positions.push(point.x, point.y, point.z);
        colors.push(c.r * energy, c.g * energy, c.b * energy);
        sizes.push(radius);
        corners.push(x, y);
      }
      indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
    }
    function send() {
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
      geo.setAttribute('hue', new T.Float32BufferAttribute(colors, 3));
      geo.setAttribute('size', new T.Float32BufferAttribute(sizes, 1));
      geo.setAttribute('corner', new T.Float32BufferAttribute(corners, 2));
      geo.setIndex(indices);
      const mat = new T.ShaderMaterial({
        vertexShader: [
          'attribute vec2 corner;attribute float size;attribute vec3 hue;',
          'varying vec2 uv2d; varying vec3 rgb;',
          'void main(){',
          '  vec4 eye=modelViewMatrix*vec4(position,1.);',
          '  uv2d=corner;',
          '  float k=1.-smoothstep(156.,495.,-eye.z);',
          '  rgb=hue*k;',
          '  eye.xy+=corner*(size+min(1.51,-eye.z*.0055));',
          '  eye.z+=min(.74,size*.231);',
          '  gl_Position=projectionMatrix*eye;',
          '}',
        ].join('\n'),
        fragmentShader: [
          'varying vec2 uv2d;varying vec3 rgb;',
          'void main(){',
          '  float r=dot(uv2d,uv2d);',
          '  float a=2.4*exp(-r*220.)+.58*exp(-r*23.)+.25*exp(-r*5.7);',
          '  gl_FragColor=vec4(rgb,a);',
          '  #include <colorspace_fragment>',
          '}',
        ].join('\n'),
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      });
      const object = mesh(root, geo, mat);
      object.castShadow = object.receiveShadow = false;
      object.frustumCulled = false;
    }
    return { add, send };
  }
  // Headlight pool in the actual UVs of the road. The pool follows banking and climbs.
  function headlamps(material) {
    const center = { value: new T.Vector2() };
    material.onBeforeCompile = (shader) => {
      shader.uniforms.night = GP.night;
      shader.uniforms.car = center;
      shader.fragmentShader =
        'uniform float night; uniform vec2 car;\n' +
        shader.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          [
            '#include <emissivemap_fragment>',
            'if(night>.5){',
            ' vec2 road=vec2((vMapUv.x-.5)*17.56,vMapUv.y*35.12);',
            ' float side=abs(road.x); float meter=road.y;',
            ' float x=road.x-car.x; float z=meter-car.y;',
            ' float f=1.-smoothstep(12.,44.,z);',
            ' float falloff=smoothstep(.42,4.27,z)*f;',
            ' float footprint=1.-smoothstep(.27,1.,abs(abs(x)-.84)/(1.67+max(z,0.)*.34));',
            ' float beam=footprint*falloff;',
            ' float grain=diffuseColor.g*8.1;',
            ' float dash=smoothstep(.819,.997,cos(meter*.365));',
            ' vec3 rim=road.x<0.?vec3(.825,.074,.247):vec3(.033,.685,.619);',
            ' float edge=exp(-max(0.,8.64-side)*.91);',
            ' totalEmissiveRadiance+=rim*(.093+dash*.192)*edge;',
            ' totalEmissiveRadiance+=vec3(.105,.144,.159)*(beam*(grain*.69+.31));',
            ' totalEmissiveRadiance+=vec3(.039,.018,.065)*(dash*.41+.31)*grain;',
            '}',
          ].join('\n')
        );
    };
    return (d, x) => center.value.set(x, d);
  }
  function makeNight(scene, track, buildings) {
    const root = group(scene),
      lamp = lamps(root);
    const bulb = (d, x, h, r, c, energy) => lamp.add(track.point(d, x, h), r, c, energy);
    for (const [p, r, tint] of buildings.bridge.userData.lights) lamp.add(p, r, tint);
    for (const s of [-1, 1]) {
      const edge = s === 1 ? foam : rose;
      for (let d = -32; d < track.length + 34; d += 8.6) bulb(d, 8.795 * s, 1.12, 0.91, edge, 0.8);
      for (let d = 547; d < track.length + 42; d += 35.5) {
        if ((d > 607 && d < 772) || (d > 1190 && d < 1630) || (d > 1980 && d < 2310)) continue;
        bulb(d, 9.02 * s, 6.01, 3.16, 0xffda94, 1.15);
      }
      for (let d = 620; d < 770; d += 7.56) bulb(d, 3.18 * s, 8.81, 2.15, 0xa2edff, 0.52);
      for (let d = 2390; d < track.length + 40; d += 18.1) bulb(d, s * 10.61, 1.74, 1.41, amber, 0.83);
    }
    for (const [s, from, to] of [
      [-1, 1372, 1545],
      [1, 1221, 1415],
      [1, 1490, 1575],
    ]) {
      for (let d = from; d < to; d += 13.17) bulb(d, s * 11.55, 2.55, 2.34, 0xff9d4a, 1.11);
    }
    for (let d = 1977; d < 2316; d += 22.1) {
      for (let i = 1; i < 12; i++) {
        const u = i / 12;
        bulb(d, -10.73 + 21.46 * u, 10.166 - 2.57 * sin(PI * u), 2.31, 0xff4f18, 0.88);
      }
    }
    for (let i = 0; i < 64; i++) {
      const a = (TAU * i) / 64;
      lamp.add(V(393 + 11.83 * sin(a), 32 + 23.98 * cos(a), 585 + 20.68 * sin(a)), 2.56, i % 2 ? rose : amber);
    }
    lamp.send();
    const neon = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
    const bank = new T.MeshBasicMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.63,
      blending: T.AdditiveBlending,
      depthWrite: false,
    });
    for (let start = -37; start < track.length + 62; start += 128) {
      for (const s of [-1, 1]) {
        const rail = grid(1, 64, (u, v) => {
          const p = track.point(start + v * 128, s * 8.717, 0.796 + u * 0.084);
          p.tint = color(s > 0 ? foam : rose);
          return p;
        });
        const o = mesh(root, rail, neon);
        o.castShadow = o.receiveShadow = false;
        if (start > 560 && start < 800) continue;
        const aura = grid(2, 32, (u, v) => {
          const p = track.point(start + v * 128, s * 8.686, 0.847 + (u - 0.5) * 1.12);
          p.tint = color(s > 0 ? foam : rose).multiplyScalar(u === 0.5 ? 0.39 : 0);
          return p;
        });
        const halo = mesh(root, aura, bank);
        halo.castShadow = halo.receiveShadow = false;
      }
    }
    const rand = random(1321);
    const windows = texture(512, 1024, (c, w, h) => {
      c.fillStyle = '#090d28';
      c.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 32) {
        const tint = rand() > 0.73 ? '#9aeaff' : '#ffcf85';
        for (let x = 0; x < w; x += 42.667) {
          const t = rand();
          c.fillStyle = t < 0.64 ? '#273253' : t < 0.83 ? '#67507f' : tint;
          c.fillRect(x + 2, y + 9, 37, 20);
        }
      }
    });
    const face = buildings.downtown.userData.skyline;
    face.emissiveMap = windows;
    face.needsUpdate = true;
    const signMaterials = [];
    for (const name of ['china', 'harbor', 'cable']) {
      buildings[name].traverse((o) => {
        if (o.material?.map && o.material.emissive) {
          const m = o.material;
          m.emissiveMap = m.map;
          m.needsUpdate = true;
          signMaterials.push(m);
        }
      });
    }
    return (value) => {
      root.visible = value;
      face.emissive.setHex(value ? 0xb7b0b2 : 0);
      for (const m of signMaterials) m.emissive.setHex(value ? 0xeeb9a0 : 0);
    };
  }
  // Slim running lights live on the aerofoils, moving with suspension and tricks.
  function runningLights(car, enabled) {
    if (!enabled && !car.lights) return;
    if (!car.lights) {
      const root = (car.lights = group(car.body));
      const trim = new GP.Batch();
      for (const side of [-1, 1]) {
        trim.box(0xbffffc, 0.712 * side, 0.281, -1.736, 0.416, 0.035, 0.064);
        trim.box(0xfe594a, 0.52 * side, 0.745, 1.615, 0.49, 0.042, 0.065);
        trim.box(0xff6557, 0.317 * side, 0.316, 1.692, 0.177, 0.042, 0.057);
        trim.box(0x86f6e9, 0.834 * side, 0.185, 0.066, 0.048, 0.043, 0.965);
        GP.glow(root, 0x7ffff6, 0.831, 0.649, 0.44).position.set(0.716 * side, 0.284, -1.79);
        GP.glow(root, 0xff3626, 0.876, 0.467, 0.5).position.set(0.475 * side, 0.731, 1.71);
      }
      trim.send(root, GP.simpleMat, false, false);
      const ground = GP.mesh(
        root,
        new T.PlaneGeometry(3.43, 5.26),
        new T.MeshBasicMaterial({
          map: GP.glowMap,
          color: foam,
          transparent: true,
          blending: T.AdditiveBlending,
          opacity: 0.53,
          depthWrite: false,
        }),
        0,
        0.036,
        0
      );
      ground.rotation.x = -PI * 0.5;
      ground.castShadow = ground.receiveShadow = false;
    }
    car.lights.visible = enabled;
  }
  Object.assign(GP, { makeNight, headlamps, runningLights });
})();
