/* No. 77 and the rest of the grid. A single-seater built from lofted cross-sections. */
(() => {
  'use strict';
  const GP = KimiGP;
  const {
    T,
    V,
    TAU,
    mix,
    brand,
    group,
    finish,
    lit,
    mesh,
    box,
    orb,
    cyl,
    rod,
    curve,
    ring,
    grid,
    texture,
    decal,
    label,
    radial,
    weld,
  } = GP;
  const { sin, cos, PI, sqrt, abs, sign, pow } = Math;
  const { milk, sable, iris, honey, fawn, pink } = brand;
  const liveries = [
    { name: 'Seafoam', body: sable, trim: iris, nose: milk, head: milk },
    { name: 'Sunbeam', body: 0xe48018, trim: 0xffdb89, nose: milk, head: 0xffd687 },
    { name: 'Petal', body: 0xd7476c, trim: 0xffbaca, nose: milk, head: 0xffc6cd },
    { name: 'Pacific', body: 0x174e87, trim: 0x68dbee, nose: 0xf1fdff, head: 0xc8f6ff },
    { name: 'Orchid', body: 0x633691, trim: 0xd1aafe, nose: 0xffe3f3, head: 0xf1cdff },
    { name: 'Matcha', body: 0x127468, trim: 0xb6f697, nose: 0xffffdf, head: 0xc8fada },
    { name: 'Clementine', body: 0xd24519, trim: 0xffb970, nose: milk, head: 0xffb47e },
    { name: 'Lucky 777', body: 0x68401e, trim: 0xffc451, nose: 0xffe295, head: milk },
    { name: 'Snow day', body: 0xf8f1df, trim: 0x49bcac, nose: 0x33271e, head: milk },
    { name: 'Blue hour', body: 0x27204a, trim: 0xff96d0, nose: 0xa0f9ff, head: milk },
    { name: 'Freckles', body: 0x69263e, trim: 0xff95ad, nose: 0xffe8b0, head: milk },
    { name: 'Lighthouse', body: 0xc64529, trim: honey, nose: milk, head: milk },
    { name: 'Nine Lives', body: 0x074941, trim: 0xffc457, nose: milk, head: milk },
    { name: 'Snow leopard', body: 0x24334e, trim: 0x91eeff, nose: 0xf9fbff, head: 0xe3eff5, spots: true },
  ];
  const hex = (c) => '#' + c.toString(16).padStart(6, '0');
  const paintCache = new Map();
  // Reflect the light sky, dark tarmac and a pair of overhead softboxes on the clear coat.
  function enamel(c, map = null) {
    if (!map && paintCache.has(c)) return paintCache.get(c);
    const mat = new T.MeshPhongMaterial({ color: c, map, shininess: 96, specular: 0xb8a99d });
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <envmap_fragment>',
        [
          'vec3 eyeDir=normalize(vViewPosition);',
          'vec3 env=(vec4(reflect(-eyeDir,normal),0.) * viewMatrix).xyz;',
          'float rim=pow(1.-max(0.,dot(normal,eyeDir)),3.0);',
          'float sky=smoothstep(-.12,.05,env.y)*(1.-.72*smoothstep(.05,.9,env.y));',
          'float strip=smoothstep(.923,.955,dot(env,normalize(vec3(-.22,.72,.32))));',
          'strip+=.6*smoothstep(.79,.93,env.y);',
          'outgoingLight+=vec3(.77,.90,1.)*((.066+.39*rim)*sky+.065*strip);',
          'outgoingLight+=rim*.10*vec3(1.,.79,.61);',
        ].join('\n')
      );
    };
    if (!map) paintCache.set(c, mat);
    return mat;
  }
  const dark = 0x171620,
    chrome = finish(0xb5bdc3, 58),
    alloy = finish(0x47444d, 60);
  const tire = finish(0x21202a, 18);
  tire.specular.setHex(0x2d2b32);
  const shadowTex = radial('rgba(26,13,38,0.87)', 'rgba(26,13,38,0)', 0.43);
  const shadows = new T.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  function shadow(parent, x, z, w, d) {
    const s = mesh(parent, new T.PlaneGeometry(w, d), shadows, x, 0.022, z);
    s.rotation.x = -PI / 2;
    s.receiveShadow = s.castShadow = false;
    return s;
  }
  const curvePow = (a, p) => sign(a) * pow(abs(a), p);
  // Section = z, half-width, centre height, half-height, optional horizontal offset.
  function loft(p, m, sections, exponent = 0.66, N = 32) {
    const geo = grid(N, sections.length - 1, (u, v, i, j) => {
      const [z, w, y, h, x = 0] = sections[j];
      const a = TAU * u;
      return V(x + w * curvePow(cos(a), exponent), y + h * curvePow(sin(a), exponent), z);
    });
    // Smooth the duplicated seam on the outboard side.
    const normals = geo.attributes.normal;
    for (let k = 0; k < sections.length; k++) {
      const a = k * (N + 1),
        b = a + N;
      const n = V().fromBufferAttribute(normals, a).add(V().fromBufferAttribute(normals, b)).normalize();
      normals.setXYZ(a, n.x, n.y, n.z);
      normals.setXYZ(b, n.x, n.y, n.z);
    }
    return mesh(p, geo, m);
  }
  function sideMark(p, s, x, y, z, size, mat) {
    const a = [
      [0.51, 0.29],
      [0.26, 0.24],
      [0.16, 0.09],
      [-0.1, 0.16],
      [-0.45, 0.06],
    ];
    const b = [
      [0.51, 0.29],
      [0.4, -0.09],
      [0.15, -0.16],
      [-0.06, -0.13],
      [-0.29, -0.25],
      [-0.48, -0.28],
    ];
    for (const path of [a, b])
      curve(
        p,
        mat,
        path.map(([dz, dy]) => [s * x, y + dy * size, z + dz * size]),
        0.043 * size
      );
  }
  // A snow leopard's broken rosettes edge the prize helmet. Leave the number
  // and the paired cheek marks on the back clear of the print.
  function rosettes(c, w, h) {
    const rand = GP.random(17722);
    c.save();
    for (let y = 23; y < h - 12; y += 36) {
      for (let x = 17; x < w - 12; x += 42) {
        const u = x + rand() * 19,
          v = y + rand() * 16;
        if (v > 170 && v < 336 && Math.abs(u - 512) < 276) continue;
        const a = rand() * TAU,
          r = 6 + 9 * rand();
        c.beginPath();
        c.ellipse(u, v, r, r * 0.71, a, 0, TAU);
        c.fillStyle = 'rgba(72,102,123,.19)';
        c.fill();
        c.beginPath();
        c.ellipse(u, v, r, r * 0.71, a, 0.82, TAU - 0.31);
        c.strokeStyle = 'rgba(23,39,68,.75)';
        c.lineWidth = 5 + rand() * 4;
        c.lineCap = 'round';
        c.stroke();
      }
    }
    c.restore();
  }
  function helmetSkin(spec, number) {
    const tx = texture(1024, 512, (c, w, h) => {
      c.fillStyle = hex(spec.head);
      c.fillRect(0, 0, w, h);
      if (spec.spots) rosettes(c, w, h);
      const line = (color, thick, y, f) => {
        c.lineWidth = thick;
        c.strokeStyle = hex(color);
        c.beginPath();
        for (let i = 0; i <= w; i += 2) c.lineTo(i, y + f((i / w) * TAU));
        c.stroke();
      };
      const wave = (x) => -23 * cos(x * 2) + 8 * cos(4 * x);
      line(spec.body, 18, 366, wave);
      line(spec.trim, 12, 355, wave);
      line(spec.body, 19, 137, wave);
      line(spec.trim, 37, 114, wave);
      line(spec.body, 6, 85, wave);
      c.fillStyle = hex(spec.trim);
      c.fillRect(487, 0, 50, 124);
      c.fillStyle = hex(spec.body);
      c.fillRect(503, 0, 18, 131);
      // Race number stays 77. 777 marks collectible good-luck charms only.
      c.fillStyle = hex(spec.body === milk || spec.body === 0xf8f1df ? sable : spec.body);
      c.translate(512, 253);
      c.transform(1, 0, -0.19, 1, 0, 0);
      c.font = '1000 107px "DM Sans",sans-serif';
      c.textBaseline = 'middle';
      c.textAlign = 'center';
      c.fillText(number, 0, 0, 146);
      c.fillRect(-59, 59, 118, 5);
      c.fillStyle = hex(spec.trim);
      c.fillRect(-62, 65, 118, 7);
      for (const s of [-1, 1]) {
        c.save();
        c.translate(s * 194, 0);
        c.scale(-s * 0.7, 0.86);
        GP.cheek(c, -92, -57, 184, hex(sable));
        c.restore();
      }
    });
    return enamel(0xffffff, tx);
  }
  function ears(p, coat, s, hi) {
    // Swept, softly rounded ears with a recessed pink centre.
    const ear = group(p, s * 0.316, 0.323, -0.028);
    ear.rotation.z = -s * 0.24;
    ear.rotation.x = -0.12;
    const rings = [
      [-0.08, 0.213, 0.15, 0],
      [0.055, 0.197, 0.14, 0],
      [0.22, 0.124, 0.082, 0.018],
      [0.34, 0.063, 0.048, 0.037],
      [0.368, 0.036, 0.03, 0.048],
      [0.38, 0.002, 0.002, 0.05],
    ];
    const shell = grid(
      hi ? 28 : 12,
      rings.length - 1,
      (u, t, i, j) => {
        const [y, w, d, dx] = rings[j];
        return V(w * cos(TAU * u) + s * dx, y, d * sin(TAU * u));
      },
      true
    );
    mesh(ear, shell, enamel(coat));
    const point = (v, u) => {
      const half = 0.127 * (1 - v * 0.84);
      return V(u * half + s * (0.04 * v), 0.041 + v * 0.253, -0.144 + 0.08 * v + 0.025 * u * u);
    };
    mesh(
      ear,
      grid(10, 12, (u, v) => point(v, 2 * u - 1)),
      finish(pink),
      0,
      0,
      -0.004
    ).material.side = T.DoubleSide;
    if (hi) {
      for (const side of [-1, 1]) {
        const pts = [0, 0.2, 0.5, 0.8, 1].map((t) => point(t, side));
        curve(ear, coat, pts, 0.012);
      }
      orb(ear, 0xfbc3b5, 0, 0.089, -0.145, 0.064, 0.035, 0.013, 14);
    }
  }
  function makeDriver(body, spec, number, hi) {
    const head = group(body, 0, 1.235, 0.065);
    const shell = group(head),
      eyes = [];
    const hat = grid(hi ? 64 : 28, hi ? 32 : 14, (u, t) => {
      const a = (u - 0.5) * TAU,
        b = (t - 0.5) * PI;
      return V(0.554 * sin(a) * cos(b), 0.501 * sin(b), 0.525 * cos(a) * cos(b));
    });
    mesh(shell, hat, helmetSkin(spec, number));
    const coat = number === '77' ? milk : spec.head;
    for (const s of [-1, 1]) ears(shell, coat, s, hi);
    // Open visor, muzzle and the two cheek marks of a snow Bengal.
    orb(shell, 0x342521, 0, -0.046, -0.112, 0.533, 0.418, 0.421, hi ? 44 : 20);
    orb(shell, coat, 0, -0.041, -0.18, 0.512, 0.405, 0.422, hi ? 52 : 16);
    const ink = finish(0x301e18, 9);
    ink.specular.setHex(0x1c1414);
    for (const s of [-1, 1]) {
      const eye = group(head, s * 0.217, 0.018, -0.545);
      eye.rotation.y = -s * 0.32;
      eyes.push(eye);
      orb(eye, ink, 0, 0, 0, 0.137, 0.147, 0.072, hi ? 28 : 9);
      orb(eye, number === '77' ? 0x74c4ab : spec.trim, 0, 0.002, -0.016, 0.124, 0.132, 0.07, hi ? 28 : 9);
      orb(eye, ink, 0, 0.015, -0.042, 0.103, 0.106, 0.062, hi ? 28 : 9);
      orb(eye, lit(0xfff9e9), 0.037, 0.061, -0.099, 0.036, 0.036, 0.011, 12);
      orb(eye, lit(0xfffdf9), -0.041, -0.02, -0.101, 0.014, 0.014, 0.007, 10);
      if (hi) {
        orb(shell, 0xfffaef, s * 0.091, -0.155, -0.567, 0.115, 0.086, 0.049);
        for (const [x, y] of [
          [0.116, -0.103],
          [0.164, -0.121],
          [0.132, -0.147],
        ]) {
          orb(shell, sable, s * x, y, -0.614 + (x - 0.116) * 0.183, 0.012, 0.012, 0.009, 10);
        }
        curve(
          shell,
          sable,
          [
            [0, -0.186, -0.624],
            [s * 0.046, -0.209, -0.617],
            [s * 0.079, -0.192, -0.613],
          ],
          0.008,
          8
        );
        for (let w = 0; w < 2; w++) {
          const y = -0.139 - w * 0.053;
          curve(
            shell,
            sable,
            [
              [s * 0.216, y, -0.548],
              [s * 0.337, y + 0.006, -0.496],
              [s * 0.493, y - 0.024 - w * 0.038, -0.467],
            ],
            0.0065,
            8
          );
          curve(
            shell,
            fawn,
            [
              [s * 0.305, y + 0.011, -0.48],
              [s * 0.378, y + 0.022, -0.435],
              [s * 0.427, y + 0.074, -0.386],
            ],
            0.017,
            8
          );
        }
      }
      // Ear protectors and small visor pivot.
      cyl(shell, enamel(spec.body), s * 0.525, -0.077, -0.058, 0.117, 0.088, 0.117, 20).rotation.z = PI / 2;
      cyl(shell, spec.trim, s * 0.573, -0.077, -0.058, 0.074, 0.018, 0.074, 16).rotation.z = PI / 2;
      if (hi) cyl(shell, chrome, s * 0.59, -0.077, -0.058, 0.032, 0.018, 0.032, 12).rotation.z = PI / 2;
    }
    if (hi) {
      const nose = new T.Shape();
      nose.moveTo(0, -0.056);
      nose.bezierCurveTo(-0.022, -0.016, -0.095, 0.011, -0.047, 0.039);
      nose.quadraticCurveTo(-0.028, 0.049, 0, 0.039);
      nose.quadraticCurveTo(0.028, 0.049, 0.047, 0.039);
      nose.bezierCurveTo(0.095, 0.011, 0.022, -0.016, 0, -0.056);
      const g = new T.ExtrudeGeometry(nose, {
        curveSegments: 6,
        depth: 0.014,
        bevelThickness: 0.008,
        bevelSize: 0.004,
        bevelSegments: 3,
      });
      mesh(shell, g, 0xde7d86, 0, -0.139, -0.616).rotation.y = PI;
      curve(
        shell,
        sable,
        [
          [0, -0.178, -0.625],
          [0, -0.19, -0.626],
        ],
        0.008,
        3
      );
      const rim = [];
      for (let i = 0; i <= 30; i++) {
        const t = (i * PI) / 30;
        rim.push(V(0.51 * cos(t), 0.348 * sin(t) - 0.029, -0.252 - 0.137 * sin(t)));
      }
      curve(shell, enamel(spec.body), rim, 0.031, 36);
      curve(
        shell,
        enamel(spec.trim),
        rim.map((q) => q.clone().add(V(0, 0.03, 0))),
        0.012,
        36
      );
    } else orb(shell, 0xf2878b, 0, -0.158, -0.598, 0.06, 0.038, 0.03, 10);
    if (hi) {
      weld(shell);
      for (const eye of eyes) weld(eye);
    }
    return { head, eyes };
  }

  function wheel(body, s, front, spec, hi) {
    const radius = front ? 0.382 : 0.425;
    const width = front ? 0.339 : 0.442;
    const pivot = group(body, s * (front ? 0.882 : 0.893), radius, front ? -1.072 : 1.125);
    const rubber = group(pivot);
    const rim = group(pivot);
    // A round shoulder transitions into a broad slick contact patch.
    const profile = [
      [-0.51, 0.63],
      [-0.53, 0.78],
      [-0.51, 0.91],
      [-0.46, 0.98],
      [-0.38, 0.996],
      [0, 1],
      [0.38, 0.996],
      [0.46, 0.98],
      [0.51, 0.91],
      [0.53, 0.78],
      [0.51, 0.63],
      [0.47, 0.58],
      [-0.47, 0.58],
      [-0.51, 0.63],
    ];
    const geo = grid(hi ? 36 : 14, profile.length - 1, (u, v, i, j) => {
      const [a, r] = profile[j];
      return V(a * width, r * radius * cos(TAU * u), r * radius * sin(TAU * u));
    });
    mesh(rubber, geo, tire);
    for (const side of [-1, 1]) {
      if (!hi && side !== s) continue;
      const x = side * width * 0.527;
      ring(rubber, side === s ? spec.trim : alloy, x, 0, 0, radius * 0.833, 0.008, hi ? 44 : 20).rotation.y =
        PI / 2;
      cyl(
        rubber,
        alloy,
        side * width * 0.39,
        0,
        0,
        radius * 0.624,
        width * 0.16,
        radius * 0.624,
        hi ? 36 : 16
      ).rotation.z = PI / 2;
      if (hi) {
        ring(rubber, chrome, x, 0, 0, radius * 0.614, 0.016, 32).rotation.y = PI / 2;
        ring(rubber, 0x111119, x * 0.975, 0, 0, radius * 0.9, 0.005, 44).rotation.y = PI / 2;
        ring(rubber, 0x111119, side * width * 0.287, 0, 0, radius * 0.998, 0.004, 44).rotation.y = PI / 2;
      }
    }
    if (hi) {
      const x = s * width * 0.51;
      cyl(rubber, chrome, x * 0.79, 0, 0, radius * 0.46, 0.02, radius * 0.46, 32).rotation.z = PI / 2;
      box(rubber, enamel(0xe38137), x * 0.91, 0, radius * 0.41, 0.056, 0.16, 0.063, 0.014);
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8;
        const spoke = box(rim, enamel(0xb9b1a6), x, 0.131 * cos(a), 0.131 * sin(a), 0.038, 0.202, 0.032);
        spoke.rotation.x = a + 0.15;
      }
      for (let i = 0; i < 3; i++) {
        const a = (i * TAU) / 3;
        const stripe = mesh(rim, new T.TorusGeometry(radius * 0.719, 0.0105, 5, 16, 0.58), milk, x * 1.045, 0, 0);
        stripe.rotation.order = 'YXZ';
        stripe.rotation.y = (s * PI) / 2;
        stripe.rotation.z = a;
      }
      cyl(rim, dark, x, 0, 0, 0.087, 0.066, 0.087, 22).rotation.z = PI / 2;
      cyl(rim, spec.trim, x + s * 0.031, 0, 0, 0.059, 0.034, 0.059, 8).rotation.z = PI / 2;
      cyl(rim, alloy, x + s * 0.054, 0, 0, 0.032, 0.014, 0.032, 6).rotation.z = PI / 2;
    } else {
      cyl(rubber, spec.trim, s * width * 0.48, 0, 0, 0.135, 0.05, 0.135, 12).rotation.z = PI / 2;
    }
    if (hi) {
      weld(rim);
      weld(rubber);
    }
    return { pivot, rim, front, radius };
  }

  function coachwork(p, spec, number, hi) {
    const box = hi ? GP.box : (parent, mat, x, y, z, w, h, d) => GP.box(parent, mat, x, y, z, w, h, d);
    const main = enamel(spec.body),
      light = enamel(spec.nose),
      accent = enamel(spec.trim);
    const body = group(p);
    const rearInk = spec.body === 0xf8f1df ? '#32241b' : '#fff6e5';
    // Chassis, crash structure and sculpted shoulders.
    loft(
      body,
      dark,
      [
        [-1.63, 0.14, 0.188, 0.04],
        [-0.76, 0.42, 0.16, 0.1],
        [-0.49, 0.809, 0.151, 0.045],
        [0.722, 0.822, 0.152, 0.058],
        [0.95, 0.5, 0.14, 0.05],
        [1.55, 0.427, 0.209, 0.115],
        [1.62, 0.4, 0.23, 0.044],
      ],
      0.37,
      18
    );
    loft(
      body,
      main,
      [
        [-1.888, 0.003, 0.249, 0.01],
        [-1.85, 0.125, 0.257, 0.068],
        [-1.66, 0.143, 0.302, 0.1],
        [-1.25, 0.175, 0.408, 0.147],
        [-0.94, 0.231, 0.461, 0.212],
        [-0.62, 0.285, 0.476, 0.254],
        [-0.421, 0.35, 0.49, 0.28],
        [-0.323, 0.404, 0.457, 0.302],
        [0.304, 0.446, 0.47, 0.313],
        [0.543, 0.407, 0.53, 0.38],
        [0.784, 0.361, 0.56, 0.366],
        [1.15, 0.269, 0.498, 0.24],
        [1.482, 0.184, 0.41, 0.178],
        [1.615, 0.177, 0.404, 0.153],
        [1.62, 0.001, 0.4, 0.001],
      ],
      0.72,
      hi ? 40 : 18
    );
    // The milk-coloured centre stripe narrows over the nose.
    const profile = [
      [-1.877, 0.017, 0.273],
      [-1.85, 0.098, 0.331],
      [-1.66, 0.118, 0.414],
      [-1.25, 0.126, 0.568],
      [-0.94, 0.136, 0.686],
      [-0.62, 0.156, 0.747],
      [-0.421, 0.115, 0.783],
      [-0.323, 0.068, 0.77],
    ];
    mesh(
      body,
      grid(
        12,
        profile.length - 1,
        (u, t, i, j) => {
          const [z, w, y] = profile[j];
          return V((u * 2 - 1) * w, y - 0.023 * pow(abs(u * 2 - 1), 3), z);
        },
        true
      ),
      light
    );
    for (const s of [-1, 1]) {
      curve(
        body,
        accent,
        profile.map(([z, w, y]) => [s * w, y - 0.015, z]),
        0.016,
        18
      );
      loft(
        body,
        main,
        [
          [-0.647, 0.01, 0.45, 0.026, s * 0.44],
          [-0.59, 0.18, 0.434, 0.175, s * 0.444],
          [-0.51, 0.239, 0.424, 0.233, s * 0.497],
          [-0.37, 0.265, 0.427, 0.231, s * 0.513],
          [0.11, 0.274, 0.416, 0.244, s * 0.526],
          [0.517, 0.207, 0.368, 0.188, s * 0.467],
          [0.78, 0.147, 0.354, 0.13, s * 0.421],
          [1.18, 0.051, 0.35, 0.085, s * 0.265],
          [1.32, 0, 0.349, 0.001, s * 0.217],
        ],
        0.59,
        hi ? 28 : 12
      );
      curve(
        body,
        accent,
        [
          [s * 0.673, 0.625, -0.53],
          [s * 0.775, 0.55, -0.25],
          [s * 0.778, 0.47, 0.134],
          [s * 0.66, 0.38, 0.52],
          [s * 0.49, 0.362, 0.903],
        ],
        0.038,
        15
      );
      curve(
        body,
        light,
        [
          [s * 0.751, 0.311, -0.475],
          [s * 0.795, 0.272, -0.21],
          [s * 0.788, 0.265, 0.11],
          [s * 0.671, 0.263, 0.519],
        ],
        0.012,
        14
      );
      if (hi) {
        const badge = texture(512, 190, (c) => GP.wordmark(c, 256, 95, 480, rearInk));
        const shape = grid(
          20,
          6,
          (u, v) => {
            const z = -0.356 + 0.518 * (s < 0 ? u : 1 - u);
            return V(
              s * (0.816 + 0.015 * z - 0.148 * z * z + 0.012 * Math.sin(v * PI)),
              0.317 + 0.139 * v - 0.057 * z,
              z
            );
          },
          true
        );
        const o = mesh(
          body,
          shape,
          new T.MeshLambertMaterial({ map: badge, transparent: true, depthWrite: false, side: T.DoubleSide })
        );
        o.castShadow = false;
      }
      // Suspension, brake ducts, front-wing endplates and wing strakes.
      for (const z of [-1.072, 1.125]) {
        const x = z < 0 ? 0.23 : 0.29;
        for (const dz of [-0.29, 0.25]) {
          rod(body, alloy, V(s * x, 0.48, z + dz), V(s * 0.81, 0.446, z), 0.028);
          rod(body, dark, V(s * x, 0.22, z + dz), V(s * 0.81, 0.305, z), 0.034);
        }
        rod(body, chrome, V(s * 0.182, 0.537, z), V(s * 0.793, 0.242, z), 0.019);
        cyl(body, dark, s * 0.56, 0.389, z, 0.05, 0.62, 0.05, 10).rotation.z = PI / 2;
      }
      box(body, main, s * 1.012, 0.209, -1.734, 0.056, 0.332, 0.521, 0.027).rotation.x = -0.18;
      box(body, accent, s * 1.014, 0.369, -1.761, 0.06, 0.036, 0.512, 0.015).rotation.x = -0.18;
      box(body, dark, s * 0.556, 0.172, -1.58, 0.058, 0.209, 0.214, 0.019).rotation.z = -s * 0.24;
      // Rear wing, curved endplates and cheek insignia.
      box(body, main, s * 0.841, 0.888, 1.499, 0.075, 0.46, 0.52, 0.036).rotation.x = -0.18;
      box(body, accent, s * 0.841, 1.111, 1.47, 0.078, 0.031, 0.472, 0.013);
      sideMark(body, s, 0.883, 0.884, 1.486, 0.367, spec.nose);
      rod(body, dark, V(s * 0.22, 0.375, 1.408), V(s * 0.494, 0.848, 1.472), 0.057, 0.041);
      orb(body, 0x1a1820, s * 0.457, 0.455, -0.582, 0.143, 0.115, 0.046, 16);
      if (hi) {
        sideMark(body, s, 1.046, 0.207, -1.753, 0.264, spec.nose);
        // Sidepod vents and mirrors.
        for (let i = 0; i < 5; i++) {
          box(
            body,
            dark,
            s * (0.624 - 0.013 * i),
            0.658 - 0.001 * i,
            -0.266 + i * 0.055,
            0.122,
            0.017,
            0.025,
            0.006
          ).rotation.z = -s * 0.21;
        }
        curve(
          body,
          alloy,
          [
            [s * 0.362, 0.625, -0.409],
            [s * 0.55, 0.741, -0.444],
            [s * 0.655, 0.769, -0.407],
          ],
          0.021,
          9
        );
        box(body, accent, s * 0.676, 0.797, -0.436, 0.217, 0.108, 0.126, 0.048);
        box(body, chrome, s * 0.676, 0.802, -0.368, 0.168, 0.07, 0.014, 0.006);
        // pinched diffuser and brake light slits
        box(body, 0x100e16, s * 0.302, 0.273, 1.579, 0.062, 0.166, 0.172, 0.018);
        box(body, lit(0xff6452), s * 0.34, 0.338, 1.669, 0.137, 0.04, 0.02, 0.009);
        box(body, alloy, s * 0.276, 0.756, 1.542, 0.023, 0.148, 0.189);
      }
    }
    for (let j = 0; j < 3; j++) {
      box(
        body,
        j === 1 ? accent : main,
        0,
        0.112 + 0.069 * j,
        -1.859 + 0.133 * j,
        2.042 - 0.043 * j,
        0.065,
        0.242,
        0.031
      ).rotation.x = -0.129;
    }
    // Aerofoil and Kimi wordmark face the chase camera.
    box(body, main, 0, 0.973, 1.53, 1.686, 0.264, 0.235, 0.056).rotation.x = -0.174;
    box(body, accent, 0, 0.806, 1.539, 1.683, 0.064, 0.2, 0.028).rotation.x = -0.21;
    box(body, dark, 0, 0.728, 1.43, 1.172, 0.056, 0.169, 0.022);
    box(body, accent, 0, 1.11, 1.503, 1.706, 0.03, 0.245, 0.013);
    box(body, alloy, 0, 0.486, 1.58, 0.41, 0.196, 0.22, 0.048);
    for (let k = -1; k <= 1; k++) {
      ring(body, chrome, k * 0.118, 0.507, 1.7, 0.052, 0.013, 16);
      cyl(body, dark, k * 0.118, 0.507, 1.688, 0.051, 0.023, 0.051, 16).rotation.x = PI * 0.5;
      box(body, dark, k * 0.105, 0.198, 1.588, 0.024, 0.185, 0.194);
    }
    box(body, lit(0xffaf45), 0, 0.36, 1.706, 0.161, 0.038, 0.022);
    const wing = texture(1024, 160, (c, w, h) => {
      c.fillStyle = rearInk;
      c.textBaseline = 'middle';
      c.textAlign = 'center';
      if (number === '77') GP.wordmark(c, w * 0.5, h * 0.5, 374, rearInk);
      else {
        c.font = '1000 145px "DM Sans",sans-serif';
        c.fillText(number, w * 0.5, h * 0.54, w * 0.55);
      }
      for (const s of [-1, 1]) {
        c.save();
        c.translate(w * 0.5 + s * 356, h * 0.5);
        c.scale(s * 1.4, 1.4);
        GP.cheek(c, -72, -45, 144, hex(spec.trim));
        c.restore();
      }
    });
    decal(body, wing, 0, 0.988, 1.652, 1.446, 0.214).rotation.x = -0.174;
    const num = label(
      number,
      spec.nose === sable || spec.nose === 0x33271e ? '#fff6e5' : '#32241b',
      null,
      256,
      176,
      0.85,
      true
    );
    const noseTag = decal(body, num, 0, 0.548, -1.329, 0.23, 0.323);
    noseTag.rotation.order = 'YXZ';
    noseTag.rotation.y = PI;
    noseTag.rotation.x = -PI / 2 + 0.36;
    if (hi) {
      decal(body, label(number, rearInk, null, 256, 110, 0.87, true), 0, 0.96, 1.403, 0.471, 0.186, PI).rotation.x =
        -0.174;
      // Narrow Airbox, padded seat and cockpit surround.
      orb(body, dark, 0, 0.762, 0.018, 0.44, 0.116, 0.49);
      ring(body, enamel(spec.trim), 0, 0.759, 0, 0.431, 0.033, 46).rotation.x = PI / 2;
      box(body, main, 0, 0.83, 0.66, 0.395, 0.247, 0.438, 0.076).rotation.x = 0.216;
      box(body, accent, 0, 0.921, 0.615, 0.404, 0.057, 0.37, 0.026).rotation.x = 0.216;
      orb(body, dark, 0, 0.94, 0.78, 0.129, 0.067, 0.076);
    }
    if (hi) weld(body);
  }

  // A single low-cost shadow for the open wheels, cockpit and wings. Small hardware
  // stays out of the shadow pass. The full detail model still receives contact light.
  let shadowShell;
  function addCaster(jump) {
    if (!shadowShell) {
      const b = new GP.Batch();
      b.box(0, 0, 0.34, 0.05, 1.455, 0.44, 2.68);
      b.box(0, 0, 0.32, -1.34, 0.46, 0.28, 1.21);
      b.box(0, 0, 0.231, -1.754, 2.05, 0.26, 0.442);
      b.box(0, 0, 0.976, 1.52, 1.79, 0.338, 0.32);
      b.oval(0, 0, 1.19, 0.031, 0.551, 0.567, 0.568, true);
      for (const s of [-1, 1]) {
        for (const z of [-1.079, 1.12]) b.cylinder(0, s * 0.886, 0.402, z, 0.406, 0.396, 0.406, 10, 0, 0, PI / 2);
        b.cylinder(0, s * 0.412, 1.73, 0.076, 0.206, 0.415, 0.051, 6);
      }
      shadowShell = new T.Mesh(b.build(), new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
      shadowShell.castShadow = true;
    }
    jump.traverse((o) => {
      if (o.isMesh) o.castShadow = false;
    });
    jump.add(shadowShell.clone());
  }
  // Kimi takes his left paw off the wheel to wave. Keep the elbow on a
  // two-link chain so that the wrist can move without stretching the sleeve.
  function drivingPaw(body, spec, side) {
    const shoulder = V(0.287 * side, 0.766, -0.091),
      hand = group(body);
    const paw = group(hand);
    orb(paw, milk, 0, 0, 0, 0.106, 0.097, 0.093, 20);
    orb(paw, pink, 0, -0.016, -0.082, 0.052, 0.043, 0.017, 14);
    for (let i = -1; i <= 1; i++) {
      const x = i * 0.057,
        y = 0.067 - 0.019 * abs(i);
      orb(paw, milk, x, y, 0, 0.042, 0.048, 0.076, 14);
      orb(paw, pink, x, y, -0.067, 0.019, 0.025, 0.012, 12);
    }
    // Toe creases and two markings on the back of each white paw are
    // visible over the grips. The pads face outward when Kimi waves.
    for (const sign of [-1, 1]) {
      curve(
        paw,
        0xc7a993,
        [
          [sign * 0.029, 0.098, 0.025],
          [sign * 0.028, 0.087, 0.046],
          [sign * 0.028, 0.077, 0.055],
          [sign * 0.026, 0.066, 0.064],
          [sign * 0.023, 0.055, 0.074],
        ],
        0.0025,
        7,
        6
      );
    }
    for (const [x, y, r] of [
      [0.037, 0.017, 0.018],
      [0.008, -0.011, 0.0125],
      [-0.011, 0.018, 0.009],
    ]) {
      const z = 0.093 * sqrt(1 - (x / 0.106) ** 2 - (y / 0.097) ** 2);
      const patch = orb(paw, 0xb89779, x * side, y, z, r, r * 0.7, 0.0045, 14);
      patch.rotation.set(-y * 10, x * side * 9, 0.54 * side);
    }
    weld(paw);
    const cloth = enamel(spec.body);
    const span = 0.376;
    const upper = cyl(body, cloth, 0, 0, 0, 0.096, span, 0.084, 16);
    const elbow = orb(body, cloth, 0, 0, 0, 0.084, 0.084, 0.084, 14);
    const lower = cyl(body, cloth, 0, 0, 0, 0.084, span, 0.076, 16);
    const cuff = cyl(body, enamel(spec.trim), 0, 0, 0, 0.084, 0.083, 0.083, 16);
    const yAxis = V(0, 1, 0),
      target = V(),
      mid = V(),
      aim = V(),
      pole = V(),
      normal = V();
    function joint(bone, a, b) {
      bone.position.copy(a).lerp(b, 0.5);
      bone.quaternion.setFromUnitVectors(yAxis, normal.copy(b).sub(a).normalize());
    }
    return (wave, sway, wrist, angle) => {
      target.set(
        mix(wrist.x, -0.84 + 0.067 * sway, wave),
        mix(wrist.y, 1.202 + 0.067 * sway, wave),
        mix(wrist.z, -0.101, wave)
      );
      const length = aim.copy(target).sub(shoulder).length();
      aim.normalize();
      pole.set(side, -1, 0.25).addScaledVector(aim, -pole.dot(aim)).normalize();
      const height = sqrt(Math.max(0, span ** 2 - (length * 0.5) ** 2));
      mid.copy(shoulder).lerp(target, 0.5).addScaledVector(pole, height);
      joint(upper, shoulder, mid);
      joint(lower, mid, target);
      elbow.position.copy(mid);
      cuff.quaternion.copy(lower.quaternion);
      cuff.position.copy(mid).lerp(target, 0.722);
      hand.position.copy(target);
      hand.rotation.set(
        mix(-0.49, 0.035, wave),
        mix(0.16 * side, 0.59, wave),
        mix(angle + side * 0.121, 0.187 - 0.411 * sway, wave),
        'ZXY'
      );
      hand.scale.setScalar(0.881 + 0.416 * wave);
    };
  }
  function createCar(specIndex = 0, number = '77', hi = true) {
    const spec = liveries[specIndex];
    const root = group(),
      ground = group(root),
      jump = group(root),
      body = group(jump);
    coachwork(body, spec, number, hi);
    const wheelRig = hi ? GP.steering(body, spec) : null;
    const left = hi ? drivingPaw(body, spec, -1) : null;
    const right = hi ? drivingPaw(body, spec, 1) : null;
    const { head, eyes } = makeDriver(body, spec, number, hi);
    const wheels = [];
    shadow(ground, 0, 0.035, 3.26, 5.24);
    for (const s of [-1, 1]) {
      for (const front of [false, true]) {
        const w = wheel(jump, s, front, spec, hi);
        wheels.push(w);
        shadow(ground, w.pivot.position.x, w.pivot.position.z, 0.924, 1.158);
      }
    }
    weld(ground);
    if (!hi) weld(jump);
    addCaster(jump);
    function pose(
      time,
      spin = 0,
      steer = 0,
      look = 0,
      lift = 0,
      pitch = 0,
      roll = 0,
      blink = 0,
      twist = 0,
      wave = 0
    ) {
      // The twist pivots around the cockpit; the contact patch stays over the lane.
      jump.position.set(0.78 * sin(twist), lift + 0.78 * (1 - cos(twist)), 0);
      jump.rotation.set(pitch, 0, twist);
      ground.scale.setScalar(1 / (1 + lift * 0.07));
      if (!hi) {
        jump.rotation.z += roll;
        return;
      }
      wheelRig.pose(steer, left, right, wave, sin(time * 10.47));
      body.rotation.z = roll;
      body.position.y = 0.004 * sin(time * 16);
      head.rotation.y = look;
      head.rotation.z = steer * 0.099 + sin(time * 2.06) * 0.024;
      head.position.y = 1.235 + 0.012 * sin(time * 2.7);
      head.rotation.x = 0.018 * sin(time * 2.32) - pitch * 0.5;
      for (const eye of eyes) eye.scale.y = 1 - blink * 0.95;
      for (const w of wheels) {
        w.rim.rotation.x = -spin / w.radius;
        w.pivot.rotation.y = w.front ? -steer * 0.291 : 0;
      }
    }
    return { root, body: hi ? body : jump, jump, head, wheels, pose, wheelRig };
  }
  Object.assign(GP, { createCar, liveries, enamel, shadow });
})();
