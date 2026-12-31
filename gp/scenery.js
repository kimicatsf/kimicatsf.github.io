/* Batch the city as vertex-coloured chunks. Repeated objects share one set of vertices. */
(() => {
  'use strict';
  const GP = KimiGP;
  const { T, V, TAU, color, clamp, mix, mesh } = GP;

  const geo = {
    block: new T.BoxGeometry(),
    ball: new T.IcosahedronGeometry(1, 0),
    round: new T.IcosahedronGeometry(1, 1),
    plane: new T.PlaneGeometry(),
    cone: new T.ConeGeometry(1, 1, 8),
    pole: new T.CylinderGeometry(1, 1, 1, 8),
  };
  const straightUp = V(0, 1, 0);
  const cityMat = new T.MeshLambertMaterial({ vertexColors: true });
  const simpleMat = new T.MeshBasicMaterial({ vertexColors: true });
  // Only batches with painted lamps need a fourth per-vertex attribute. They share
  // one shader so a hundred lit windows cost the same draw count as an unlit street.
  const night = (GP.night = { value: 0 });
  GP.lamp = (day, night) => ({ day, night });
  const lampMat = cityMat.clone();
  lampMat.onBeforeCompile = (shader) => {
    shader.uniforms.night = night;
    shader.vertexShader =
      'attribute vec3 emission; varying vec3 litColor;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        [
          '#include <begin_vertex>',
          'litColor=emission;',
          '#ifdef USE_INSTANCING',
          ' float home=fract(instanceMatrix[3].x*.0637+instanceMatrix[3].z*.181);',
          ' if(position.y>2.)litColor*=.28+smoothstep(.17,.38,home)*.73;',
          '#endif',
        ].join('\n')
      );
    shader.fragmentShader =
      'uniform float night; varying vec3 litColor;\n' +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n totalEmissiveRadiance+=litColor*night;'
      );
  };
  const batchMaterial = (g, m) => (m === cityMat && g.hasAttribute('emission') ? lampMat : m);
  const shapeCache = new Map(),
    colors = new Map();
  function tint(c) {
    if (c.isColor) return c;
    if (!colors.has(c)) colors.set(c, color(c));
    return colors.get(c);
  }
  function tube(top, n) {
    const k = top + ':' + n;
    if (!shapeCache.has(k)) shapeCache.set(k, new T.CylinderGeometry(top, 1, 1, n));
    return shapeCache.get(k);
  }
  function getRing(n, s, w) {
    const k = [n, s, w].join('/');
    if (!shapeCache.has(k)) shapeCache.set(k, new T.TorusGeometry(1, w, s, n));
    return shapeCache.get(k);
  }

  // Geometry builder. Each part can be positioned in its own local coordinate frame.
  class Batch {
    constructor() {
      this.positions = [];
      this.normals = [];
      this.rgb = [];
      this.uv = [];
      this.indices = [];
      this.base = new T.Matrix4();
      this.local = new T.Matrix4();
      this.norm = new T.Matrix3();
      this.q = new T.Quaternion();
      this.euler = new T.Object3D().rotation;
      this.v = V();
      this.s = V();
    }
    at(x = 0, y = 0, z = 0, angle = 0, scale = 1) {
      this.base.makeRotationY(angle).scale(this.s.setScalar(scale)).setPosition(x, y, z);
      return this;
    }
    on(track, d, x = 0, h = 0, yaw = 0, scale = 1, bank = true) {
      const f = track.frame(d);
      const pos = f.pos.addScaledVector(f.right, x).addScaledVector(f.up, h);
      if (!bank) return this.at(pos.x, pos.y, pos.z, Math.atan2(-f.dir.x, -f.dir.z) + yaw, scale);
      this.base.makeBasis(f.right, f.up, f.dir.negate()).setPosition(pos);
      if (yaw) this.base.multiply(this.local.makeRotationY(yaw));
      this.base.scale(this.s.setScalar(scale));
      return this;
    }
    add(g, c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, shade = 0.84, quat = null, uvrect = null) {
      const m = this.local.compose(
        this.v.set(x, y, z),
        quat || this.q.setFromEuler(this.euler.set(rx, ry, rz, 'YXZ')),
        this.s.set(w, h, d)
      );
      m.premultiply(this.base);
      this.norm.getNormalMatrix(m);
      const pos = g.attributes.position,
        normal = g.attributes.normal,
        uv = g.attributes.uv,
        ix = g.index;
      const begin = this.positions.length / 3,
        n = pos.count;
      if (c && c.night !== undefined) {
        this.emissions ??= [];
        this.emissions.push([begin, n, tint(c.night)]);
        c = c.day;
      }
      const col = tint(c);
      const a = this.v;
      for (let k = 0; k < n; k++) {
        a.fromBufferAttribute(pos, k).applyMatrix4(m);
        this.positions.push(a.x, a.y, a.z);
        a.fromBufferAttribute(normal, k).applyNormalMatrix(this.norm);
        this.normals.push(a.x, a.y, a.z);
        const ao = mix(shade, 1, clamp(pos.getY(k) + 0.5));
        this.rgb.push(col.r * ao, col.g * ao, col.b * ao);
        if (uvrect) {
          this.uv.push(uvrect[0] + uv.getX(k) * uvrect[2], uvrect[1] + uv.getY(k) * uvrect[3]);
        }
      }
      if (w * h * d < 0) {
        for (let k = 0; k < (ix ? ix.count : n); k += 3) {
          this.indices.push(
            begin + (ix ? ix.getX(k) : k),
            begin + (ix ? ix.getX(k + 2) : k + 2),
            begin + (ix ? ix.getX(k + 1) : k + 1)
          );
        }
      } else if (ix) for (let k = 0; k < ix.count; k++) this.indices.push(begin + ix.getX(k));
      else for (let k = 0; k < n; k++) this.indices.push(begin + k);
      return this;
    }
    box(c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, shade = 0.82) {
      return this.add(geo.block, c, x, y, z, w, h, d, rx, ry, rz, shade);
    }
    oval(c, x, y, z, w, h = w, d = w, smooth = false, shade = 0.66) {
      return this.add(smooth ? geo.round : geo.ball, c, x, y, z, w, h, d, 0, 0, 0, shade);
    }
    cylinder(c, x, y, z, r, h, rt = r, n = 10, rx = 0, ry = 0, rz = 0, shade = 0.84) {
      return this.add(tube(rt / r, n), c, x, y, z, r, h, r, rx, ry, rz, shade);
    }
    beam(c, x1, y1, z1, x2, y2, z2, w, d = w, round = false, top = 1) {
      const axis = this.s.set(x2 - x1, y2 - y1, z2 - z1);
      const h = axis.length();
      if (h < 0.0001) return this;
      this.q.setFromUnitVectors(straightUp, axis.normalize());
      return this.add(
        round ? tube(top, 7) : geo.block,
        c,
        (x1 + x2) * 0.5,
        (y1 + y2) * 0.5,
        (z1 + z2) * 0.5,
        w,
        h,
        d,
        0,
        0,
        0,
        0.91,
        this.q
      );
    }
    ring(c, x, y, z, r, w, n = 24, rx = 0, ry = 0, rz = 0) {
      return this.add(getRing(n, 5, w / r), c, x, y, z, r, r, r, rx, ry, rz);
    }
    card(x, y, z, w, h, rx = 0, ry = 0, rz = 0, uv = [0, 0, 1, 1], c = 0xffffff) {
      return this.add(geo.plane, c, x, y, z, w, h, 1, rx, ry, rz, 1, null, uv);
    }
    empty() {
      return !this.indices.length;
    }
    build() {
      const g = new T.BufferGeometry();
      const attr = (key, vs, n) => g.setAttribute(key, new T.Float32BufferAttribute(vs, n));
      attr('position', this.positions, 3);
      attr('normal', this.normals, 3);
      attr('color', this.rgb, 3);
      if (this.uv.length) attr('uv', this.uv, 2);
      if (this.emissions) {
        const values = new Float32Array(this.rgb.length);
        for (const [begin, n, tint] of this.emissions) {
          for (let i = begin; i < begin + n; i++) tint.toArray(values, i * 3);
        }
        attr('emission', values, 3);
      }
      g.setIndex(this.indices);
      g.computeBoundingSphere();
      return g;
    }
    send(p, mat = cityMat, casts = true, receives = true) {
      if (this.empty()) return;
      const g = this.build();
      const o = mesh(p, g, batchMaterial(g, mat));
      o.castShadow = casts;
      o.receiveShadow = receives;
      return o;
    }
  }
  // An instance is one transform and an optional colour, irrespective of mesh complexity.
  class Scatter {
    constructor(parent, build, material = cityMat, shadow = true, receive = true, cell = 155) {
      this.parent = parent;
      this.shadow = shadow;
      this.receive = receive;
      this.cell = cell;
      const b = new Batch();
      if (typeof build === 'function') build(b);
      this.geo = build.isBufferGeometry ? build : b.build();
      this.material = batchMaterial(this.geo, material);
      this.piles = new Map();
      this.frame = new Batch();
    }
    // A smaller mesh can reuse the same color and transform buffers at a distance.
    simplify(at, build) {
      const b = new Batch();
      build(b);
      this.lod = { at, near: this.geo, far: b.build() };
      return this;
    }
    add(matrix, c = 0xffffff) {
      const x = matrix.elements[12],
        z = matrix.elements[14];
      const key = Math.floor(x / this.cell) * 1000 + Math.floor(z / this.cell);
      if (!this.piles.has(key)) this.piles.set(key, []);
      this.piles.get(key).push([matrix.clone(), c]);
    }
    at(x, y, z, angle = 0, scale = 1, c = 0xffffff) {
      this.add(this.frame.at(x, y, z, angle, scale).base, c);
    }
    on(track, d, x, h = 0, yaw = 0, scale = 1, bank = true, c = 0xffffff) {
      this.add(this.frame.on(track, d, x, h, yaw, scale, bank).base, c);
    }
    send() {
      for (const entries of this.piles.values()) {
        const inst = new T.InstancedMesh(this.geo, this.material, entries.length);
        entries.forEach(([m, c], i) => {
          inst.setMatrixAt(i, m);
          inst.setColorAt(i, tint(c));
        });
        inst.castShadow = this.shadow;
        inst.receiveShadow = this.receive;
        inst.computeBoundingSphere();
        if (this.lod) inst.detail = this.lod;
        this.parent.add(inst);
      }
      this.piles.clear();
    }
  }
  function paw(ctx, x, y, r, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(x, y + 0.29 * r, 0.65 * r, 0.47 * r, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x, y + 0.068 * r, 0.431 * r, 0.36 * r, 0, 0, TAU);
    ctx.fill();
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(x + s * 0.71 * r, y - 0.174 * r, 0.18 * r, 0.248 * r, s * 0.55, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x + s * 0.275 * r, y - 0.555 * r, 0.208 * r, 0.268 * r, s * 0.2, 0, TAU);
      ctx.fill();
    }
  }
  function fish(ctx, x, y, r, fill) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(r, r);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(-1, -0.55);
    ctx.lineTo(-0.97, 0.55);
    ctx.quadraticCurveTo(-0.85, 0.56, -0.49, 0.135);
    ctx.bezierCurveTo(0.1, 0.72, 0.86, 0.297, 1, 0);
    ctx.bezierCurveTo(0.86, -0.297, 0.1, -0.72, -0.49, -0.135);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  function check(ctx, x, y, w, h, n, fg, bg) {
    const size = h / n;
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = fg;
    for (let i = 0; i < w / size; i++)
      for (let j = 0; j < n; j++) {
        if ((i + j) % 2 === 0) ctx.fillRect(x + i * size, y + j * size, size + 0.5, size + 0.5);
      }
  }
  Object.assign(GP, { Batch, Scatter, cityMat, simpleMat, paw, fish, check });
})();
