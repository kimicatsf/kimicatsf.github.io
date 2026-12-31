/* San Francisco skies, the bay and the far shore. */
(() => {
  'use strict';
  const GP = KimiGP;
  const { T, V, TAU, clamp, mix, random, blend, mesh, grid, texture } = GP;
  const { sin, cos, PI, min, abs } = Math;

  // Paint a seamless cylindrical sky panorama. Each cloud has a shaded belly
  // and sunlit edge. Static paint keeps the sky down to a single texture read.
  function cloudLayer() {
    const rand = random(70177);
    return texture(
      4096,
      1024,
      (c, w, h) => {
        function cloud(x, y, width, height, alpha) {
          const puffs = [];
          for (let i = 0; i < 32; i++) {
            const dx = rand() - 0.5,
              b = 1 - abs(dx * 2) ** 1.3;
            const r = (0.18 + rand() * 0.23) * height * (0.43 + b * 0.64);
            puffs.push([dx * width, -b * height * (rand() * 0.45 + 0.28), r]);
          }
          puffs.sort((a, b) => a[0] - b[0]);
          for (const offset of [-w, 0, w]) {
            if (x + offset + width < 0 || x + offset - width > w) continue;
            c.save();
            c.globalAlpha = alpha;
            c.translate(x + offset, y);
            const fill = c.createLinearGradient(0, -height, 0, height * 0.14);
            fill.addColorStop(0, '#fffef3');
            fill.addColorStop(0.43, '#fffaf2');
            fill.addColorStop(0.83, '#e0ecef');
            fill.addColorStop(1, '#d5e5ed');
            c.fillStyle = fill;
            c.beginPath();
            c.ellipse(0, -height * 0.125, width * 0.52, height * 0.21, 0, 0, TAU);
            for (const [px, py, r] of puffs) {
              const ry = min(r, -py + height * 0.031);
              c.moveTo(px + r * 1.1, py);
              c.ellipse(px, py, r * 1.1, ry, 0, 0, TAU);
            }
            c.fill();
            c.globalAlpha = alpha * 0.42;
            c.fillStyle = '#fff9ed';
            c.beginPath();
            for (const [px, py, r] of puffs) {
              if (py > -0.34 * height) continue;
              c.moveTo(px + 1.13 * r, py - 0.264 * r);
              c.ellipse(px + 0.135 * r, py - 0.264 * r, r, Math.min(r * 0.8, -py * 0.76), 0, 0, TAU);
            }
            c.fill();
            c.restore();
          }
        }
        for (let i = 0; i < 66; i++) {
          const hgt = 28 + rand() * 103;
          cloud(rand() * w, h - 20 - rand() * 40, 110 + rand() * 300, hgt, 0.62 + rand() * 0.32);
        }
        for (let i = 0; i < 18; i++) {
          const base = 150 + rand() * 360;
          cloud((i / 18) * w, h - 106 - rand() * 83, base, base * (0.29 + rand() * 0.26), 0.78 + rand() * 0.2);
        }
        for (let i = 0; i < 19; i++) {
          cloud(rand() * w, h - 268 - rand() * 370, 152 + rand() * 371, 14 + rand() * 56, 0.23 + rand() * 0.49);
        }
      },
      1
    );
  }
  const skyVert = [
    'varying vec3 ray;',
    'void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  ].join('\n');
  const skyFrag = [
    'varying vec3 ray;',
    'uniform float dusk; uniform float night; uniform float t; uniform sampler2D clouds; uniform vec3 sun;',
    'void main(){',
    'vec3 d=normalize(ray);',
    'float v=max(d.y,0.);',
    'vec3 zenith=mix(vec3(.055,.44,.83),vec3(.153,.13,.37),dusk);',
    'vec3 middle=mix(vec3(.28,.77,.96),vec3(.89,.36,.38),dusk);',
    'vec3 horizon=mix(vec3(.98,.90,.75),vec3(1.,.61,.24),dusk);',
    'vec3 rgb=mix(horizon,middle,smoothstep(-.034,.235,v));',
    'rgb=mix(rgb,zenith,smoothstep(.12,.72,v));',
    'float a=atan(d.z,d.x)*.15915494+.5;',
    'vec4 cloud=textureLod(clouds,vec2(fract(a+t*.0006),clamp(v*1.26+.022,0.,.999)),0.);',
    'vec3 tint=mix(vec3(1.13,1.09,1.1),vec3(1.23,.66,.49),dusk);',
    'rgb=mix(rgb,tint*cloud.rgb,cloud.a*smoothstep(.005,.085,v));',
    'float dist=length(d-sun);',
    'vec3 glow=vec3(1.,.77,.43);',
    'rgb+=glow*(.44*exp(-dist*4.)+1.5*exp(-dist*17.));',
    'rgb=mix(rgb,vec3(2.,1.58,1.),1.-smoothstep(.041,.044,dist));',
    'if(night>.5){',
    '  vec3 base=mix(vec3(.25,.12,.313),vec3(.038,.072,.238),smoothstep(.00,.29,v));',
    '  base=mix(base,vec3(.005,.012,.067),smoothstep(.16,.78,v));',
    '  vec2 uv=vec2(a*612.,v*93.); vec2 c=floor(uv);',
    '  float sid=fract(sin(dot(c,vec2(137.21,53.121)))*23821.241);',
    '  vec2 offset=fract(uv)-.5;float star=length(offset);',
    '  float light=(1.-smoothstep(.0,.122,star))*step(.938,sid)*smoothstep(.075,.28,v);',
    '  base+=vec3(.77,.95,1.)*light*(.8+.2*sin(t*1.61+sid*124.));',
    '  rgb=mix(base,cloud.rgb*vec3(.204,.142,.31),.6*cloud.a*smoothstep(.0,.14,v));',
    '  rgb+=vec3(.196,.397,.584)*(.37*exp(-dist*5.)+1.32*exp(-dist*15.));',
    '  rgb=mix(rgb,vec3(1.12,1.04,.737),1.-smoothstep(.046,.0475,dist));',
    '}',
    'gl_FragColor=vec4(rgb,1.);',
    '#include <colorspace_fragment>',
    '}',
  ].join('\n');
  const seaVert = [
    'varying vec3 world;',
    'void main(){vec4 w=modelMatrix*vec4(position,1.);world=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  ].join('\n');
  const seaFrag = [
    'varying vec3 world; uniform float t; uniform float dusk; uniform float night; uniform vec3 sun;',
    'uniform sampler2D noise;',
    'void main(){',
    'vec3 rd=normalize(world-cameraPosition);float dist=length(world-cameraPosition);',
    'vec2 uv=world.xz;',
    'float broad=texture2D(noise,uv*.0013+vec2(t*.00084,0.)).r;',
    'float n=texture2D(noise,uv*vec2(.006,.019)+vec2(t*.002,t*.006)).r;',
    'float n2=texture2D(noise,uv*vec2(.004,.014)+vec2(-t*.004,t*.005)).r;',
    'float f=clamp(.23+broad*.37+.4*n,.0,1.);',
    'vec3 nearColor=mix(vec3(.003,.235,.354),vec3(.018,.71,.65),f);',
    'nearColor=mix(nearColor,vec3(.18,.15,.34)+.24*f,dusk*.73);',
    'vec3 farColor=mix(vec3(.20,.64,.81),vec3(.79,.37,.39),dusk);',
    'vec3 rgb=mix(nearColor,farColor,smoothstep(18.,440.,dist));',
    'float s=pow(max(dot(normalize(rd.xz),normalize(sun.xz)),0.),36.);',
    'float ripples=smoothstep(.69-.115*s,.75-.115*s,n*.54+n2*.46);',
    'rgb+=vec3(1.,.87,.59)*s*(.15+.68*dusk);',
    'rgb+=vec3(1.,.99,.87)*(.55+1.47*s)*ripples;',
    'rgb=mix(rgb,mix(vec3(.8,.87,.84),vec3(.92,.57,.36),dusk),smoothstep(390.,1900.,dist));',
    'if(night>.5){',
    '  rgb=mix(vec3(.007,.034,.083),vec3(.03,.17,.235),clamp(n*.73+n2*.18,0.,1.));',
    '  rgb+=s*vec3(.09,.18,.35)+ripples*(s+.113)*vec3(.43,.764,1.);',
    '  rgb=mix(rgb,vec3(.174,.095,.278),smoothstep(90.,1220.,dist));',
    '}',
    'gl_FragColor=vec4(rgb,1.);',
    '#include <colorspace_fragment>',
    '}',
  ].join('\n');
  function seaNoise() {
    const seed = random(7744);
    const tex = texture(
      256,
      256,
      (ctx, w, h) => {
        const img = ctx.createImageData(w, h);
        const values = new Float32Array(w * h);
        for (let i = 0; i < values.length; i++) values[i] = seed();
        const value = (x, y) => values[((x + 256) % 256) + ((y + 256) % 256) * 256];
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            const k = (x + y * w) * 4;
            const v = clamp(value(x, y) * 0.59 + value(x + 1, y) * 0.2 + value(x - 1, y) * 0.21);
            img.data[k] = v * 255;
            img.data[k + 3] = 255;
          }
        ctx.putImageData(img, 0, 0);
      },
      1
    );
    tex.colorSpace = T.LinearSRGBColorSpace;
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    return tex;
  }
  function atmosphere(scene, quality = true) {
    const cloud = cloudLayer();
    cloud.wrapS = T.RepeatWrapping;
    const dusk = { value: 0 },
      night = { value: 0 },
      t = { value: 0 },
      sun = { value: V(0.23, 0.402, -0.91).normalize() };
    const sky = mesh(
      scene,
      new T.SphereGeometry(1860, 48, 28),
      new T.ShaderMaterial({
        vertexShader: skyVert,
        fragmentShader: skyFrag,
        side: T.BackSide,
        depthWrite: false,
        uniforms: { t, dusk, night, sun, clouds: { value: cloud } },
      })
    );
    sky.castShadow = sky.receiveShadow = false;
    sky.renderOrder = 100;
    const sea = mesh(
      scene,
      new T.PlaneGeometry(5100, 5100),
      new T.ShaderMaterial({
        vertexShader: seaVert,
        fragmentShader: seaFrag,
        uniforms: { t, dusk, night, sun, noise: { value: seaNoise() } },
      }),
      620,
      -1,
      300
    );
    sea.rotation.x = -PI * 0.5;
    sea.castShadow = sea.receiveShadow = false;
    scene.fog = new T.Fog(0xcce3e7, 42, 548);
    const key = new T.DirectionalLight(0xfff0d7, 2.07);
    const ambient = new T.HemisphereLight(0xfffaff, 0xf5c5ab, 1.65);
    const edge = new T.DirectionalLight(0xcdeffd, 0.5);
    scene.add(key, ambient, edge, key.target);
    key.castShadow = true;
    key.shadow.mapSize.setScalar(quality ? 2048 : 1024);
    key.shadow.bias = -0.00027;
    key.shadow.normalBias = 0.034;
    key.shadow.radius = 2.25;
    key.shadow.intensity = 0.78;
    const map = key.shadow.camera;
    map.near = 0.5;
    map.far = 245;
    function setDusk(mood) {
      night.value = mood === 2 ? 1 : 0;
      dusk.value = mood === 1 ? 1 : 0;
      if (night.value) {
        scene.fog.color.setHex(0x514c89);
        ambient.color.setHex(0xabc4ff);
        ambient.groundColor.setHex(0xb476c7);
        ambient.intensity = 1.045;
        key.color.setHex(0xb6ecff);
        key.intensity = 1.49;
        edge.color.setHex(0xff8aab);
        edge.intensity = 0.59;
        sun.value.set(0.92, 0.247, 0.301).normalize();
        return;
      }
      scene.fog.color.copy(blend(0xc6dfea, 0xffc5a4, mood));
      ambient.color.copy(blend(0xfffaff, 0xd5ccff, mood));
      ambient.groundColor.copy(blend(0xf1c3af, 0xf4a785, mood));
      ambient.intensity = mix(1.55, 1.348, mood);
      key.color.copy(blend(0xffeed2, 0xffb674, mood));
      key.intensity = mix(2.08, 2.48, mood);
      edge.color.copy(blend(0xb8e4ff, 0xcbb2ff, mood));
      edge.intensity = 0.54;
      sun.value.set(mix(0.35, -0.97, mood), mix(0.43, 0.109, mood), mix(-0.85, 0.17, mood)).normalize();
    }
    const keyAim = V(),
      focus = V();
    function update(clock, camera, pos, dir, hero = false) {
      t.value = clock;
      sky.position.copy(camera.position);
      const size = hero ? 12 : 39;
      if (map.right !== size) {
        map.left = map.bottom = -size;
        map.right = map.top = size;
        map.updateProjectionMatrix();
      }
      const phase = dusk.value;
      keyAim
        .set(
          hero ? -0.39 : mix(0.56, -0.85, phase),
          hero ? 0.97 : mix(0.95, 0.56, phase),
          hero ? 0.78 : mix(-0.69, 0.39, phase)
        )
        .normalize();
      focus.copy(pos).addScaledVector(dir, hero ? 0 : 17);
      const step = (2 * size) / key.shadow.mapSize.x;
      // Snap the light-space origin so stationary roadside details stay sharp.
      const right = V()
        .crossVectors(V(0, 1, 0), keyAim)
        .normalize();
      const up = V().crossVectors(keyAim, right);
      for (const axis of [right, up]) {
        const q = axis.dot(focus);
        focus.addScaledVector(axis, Math.round(q / step) * step - q);
      }
      key.target.position.copy(focus);
      key.position.copy(focus).addScaledVector(keyAim, 128);
      edge.position.set(-keyAim.x, hero ? 0.9 : 0.35, -keyAim.z);
    }
    setDusk(0);
    return { update, setDusk, key, ambient, edge };
  }

  // Separate layers of distant ridgeline avoid a blank horizon over open water.
  function hills(parent) {
    const rand = random(2180);
    const mat = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide });
    const ridges = [
      [-300, -166, 1670, -222, 46, 112, 0x66979b],
      [-315, -351, 1670, -384, 89, 187, 0x8299a2],
      [1621, -338, 1679, 956, 52, 147, 0x79a397],
      [-221, -460, -319, 1096, 66, 159, 0x7a98a0],
      [-344, 966, 1667, 948, 40, 101, 0x6e9c9c],
      [508, 202, 1024, 280, 22, 57, 0x639988],
    ];
    for (const [x0, z0, x1, z1, low, high, col] of ridges) {
      const dx = x1 - x0,
        dz = z1 - z0,
        len = Math.hypot(dx, dz);
      const strips = Math.floor(len / 12);
      // Broad, undulating ridgelines with smaller folds cascading down to the bay.
      const phase = rand() * TAU;
      const heights = Array.from({ length: strips + 1 }, (_, i) =>
        mix(
          low,
          high,
          0.422 + 0.256 * sin(i * 0.223 + phase) + 0.169 * cos(i * 0.109) + 0.112 * cos(i * 0.37) + rand() * 0.059
        )
      );
      const geometry = grid(
        strips,
        8,
        (u, v, i) => {
          const out = (v - 0.5) * 203 + rand() * 7 + 18 * sin(phase + i * 0.38);
          const h = sin(v * PI) ** 1.34 * heights[i] + sin(v * TAU) * 7 * cos(i * 0.39) - 6;
          const q = V(x0 + u * dx - (dz / len) * out, h, z0 + u * dz + (dx / len) * out);
          q.tint = blend(col, 0xb5c882, rand() * 0.074 + 0.15 * sin(v * PI) ** 2);
          return q;
        },
        true
      );
      const ridge = mesh(parent, geometry, mat);
      ridge.castShadow = ridge.receiveShadow = false;
    }
  }
  Object.assign(GP, { atmosphere, hills });
})();
