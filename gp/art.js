/* Shared miniature workshop. All distances in metres. Cars look down local -Z. */
(() => {
  'use strict';
  const T = GP3D;
  const GP = (globalThis.KimiGP = globalThis.KimiGP || {});
  const { PI, min, max } = Math;
  const TAU = PI * 2;
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const clamp = (x, lo = 0, hi = 1) => min(hi, max(lo, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (t) => t * t * (3 - 2 * t);
  const damp = (a, b, s, dt) => mix(a, b, 1 - Math.exp(-s * dt));
  const mod = (a, b) => ((a % b) + b) % b;
  const color = (c) => new T.Color(c);
  const blend = (a, b, t) => color(a).lerp(color(b), t);
  const brand = {
    milk: 0xfff6e5,
    iris: 0xa5cfbd,
    sable: 0x32241b,
    pink: 0xefa2af,
    honey: 0xf0b650,
    chestnut: 0x785337,
    fawn: 0xc59a6f,
  };
  function random(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function group(parent, x = 0, y = 0, z = 0) {
    const g = new T.Group();
    if (parent) parent.add(g);
    g.position.set(x, y, z);
    return g;
  }
  const mats = new Map();
  function finish(c, shine = 0) {
    if (c?.isMaterial) return c;
    const key = c + '-' + shine;
    if (!mats.has(key)) {
      const m = shine
        ? new T.MeshPhongMaterial({ color: c, shininess: shine, specular: 0x696262 })
        : new T.MeshLambertMaterial({ color: c });
      mats.set(key, m);
    }
    return mats.get(key);
  }
  function lit(c) {
    if (!mats.has('lit' + c)) mats.set('lit' + c, new T.MeshBasicMaterial({ color: c }));
    return mats.get('lit' + c);
  }
  function mesh(p, geo, m, x = 0, y = 0, z = 0) {
    const o = new T.Mesh(geo, finish(m));
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    p.add(o);
    return o;
  }
  const cube = new T.BoxGeometry();
  const geometry = new Map();
  const cached = (k, f) => {
    if (!geometry.has(k)) geometry.set(k, f());
    return geometry.get(k);
  };
  function box(p, m, x, y, z, w, h, d, r = 0) {
    if (r)
      return mesh(
        p,
        cached([w, h, d, r].join('_'), () => new T.RoundedBoxGeometry(w, h, d, 2, r)),
        m,
        x,
        y,
        z
      );
    const o = mesh(p, cube, m, x, y, z);
    o.scale.set(w, h, d);
    return o;
  }
  function orb(p, m, x, y, z, w, h = w, d = w, n = 20) {
    const o = mesh(
      p,
      cached('o' + n, () => new T.SphereGeometry(1, n, Math.max(6, (n * 0.66) | 0))),
      m,
      x,
      y,
      z
    );
    o.scale.set(w, h, d);
    return o;
  }
  function cyl(p, m, x, y, z, r, h, top = r, n = 16) {
    const k = top / r;
    const o = mesh(
      p,
      cached('c' + k + 'n' + n, () => new T.CylinderGeometry(k, 1, 1, n)),
      m,
      x,
      y,
      z
    );
    o.scale.set(r, h, r);
    return o;
  }
  const up = V(0, 1, 0);
  function rod(p, m, a, b, r, top = r, n = 8) {
    const v = b.clone().sub(a),
      c = b.clone().lerp(a, 0.5);
    const o = cyl(p, m, c.x, c.y, c.z, r, v.length(), top, n);
    o.quaternion.setFromUnitVectors(up, v.normalize());
    return o;
  }
  function curve(p, m, points, r, n = 12, sides = 6) {
    const path = new T.CatmullRomCurve3(points.map((q) => (Array.isArray(q) ? V(...q) : q)));
    return mesh(p, new T.TubeGeometry(path, n, r, sides, false), m);
  }
  function ring(p, m, x, y, z, r, w, n = 24) {
    return mesh(
      p,
      cached('t' + r + 's' + w + 'n' + n, () => new T.TorusGeometry(r, w, 8, n)),
      m,
      x,
      y,
      z
    );
  }
  // Row-major parametric grid. The caller supplies position, and optionally tint and UV.
  function grid(nx, ny, sample, flip = false) {
    const v = [],
      uv = [],
      ix = [],
      colors = [];
    for (let j = 0; j <= ny; j++) {
      for (let i = 0; i <= nx; i++) {
        const u = i / nx,
          t = j / ny,
          q = sample(u, t, i, j);
        v.push(q.x, q.y, q.z);
        uv.push(q.u ?? u, q.v ?? t);
        if (q.tint) colors.push(q.tint.r, q.tint.g, q.tint.b);
        if (i < nx && j < ny) {
          const a = j * (nx + 1) + i,
            b = a + 1,
            c = a + nx + 1,
            d = c + 1;
          if (flip) ix.push(a, c, b, b, c, d);
          else ix.push(a, b, c, b, d, c);
        }
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(v, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    if (colors.length) geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geo.setIndex(ix);
    geo.computeVertexNormals();
    return geo;
  }
  function texture(w, h, paint, anisotropy = 4) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    paint(canvas.getContext('2d'), w, h);
    const t = new T.CanvasTexture(canvas);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = anisotropy;
    return t;
  }
  function decal(p, map, x, y, z, w, h, angle = 0, bright = false) {
    const mat = new (bright ? T.MeshBasicMaterial : T.MeshLambertMaterial)({
      map,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const o = mesh(p, new T.PlaneGeometry(w, h), mat, x, y, z);
    o.rotation.y = angle;
    o.castShadow = false;
    return o;
  }
  function label(text, fg, bg, width = 512, height = 128, size = 0.72, ital = false) {
    return texture(width, height, (ctx, w, h) => {
      if (bg) {
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.fillStyle = fg;
      ctx.font = (ital ? 'italic ' : '') + '1000 ' + h * size + 'px "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, w * 0.5, h * 0.52, w * 0.93);
    });
  }
  // A small, seamless aggregate layer avoids reading millions of pixels back
  // from each finished road texture. Keep the lane paint brighter than the asphalt.
  function grain(ctx, w, h, rand, spread) {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 256;
    const surface = tile.getContext('2d');
    const pixels = surface.createImageData(256, 256),
      a = pixels.data;
    for (let i = 0; i < a.length; i += 4) {
      const d = (rand() + rand() - 1) * spread;
      if (d > 0) a[i] = a[i + 1] = a[i + 2] = 255;
      a[i + 3] = 255 * (d > 0 ? d / 155 : -d / 100);
    }
    surface.putImageData(pixels, 0, 0);
    ctx.save();
    ctx.fillStyle = ctx.createPattern(tile, 'repeat');
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
  function radial(opaque, clear = 'rgba(0,0,0,0)', power = 0.45) {
    return texture(
      128,
      128,
      (ctx) => {
        const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
        g.addColorStop(0, opaque);
        g.addColorStop(power, opaque);
        g.addColorStop(1, clear);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 128, 128);
      },
      1
    );
  }
  // Letter outlines from the public assets/kimi-primary-color.svg, in its own view box.
  const letters = new Path2D(
    'M431 53C431 42 441 40 460 40H504C517 40 524 44 524 52C524 63 506 61 505 77C504 90 503 107 503 120Q503 127 508 123C521 112 543 88 553 73C564 56 545 66 545 51C545 43 551 40 565 40H607C617 40 622 44 622 52C622 63 607 59 595 71C587 79 562 104 547 118C583 122 577 189 613 198C630 202 628 217 615 224C598 233 571 231 555 218C538 204 531 156 517 153C509 151 503 159 503 167V192C503 209 522 205 522 218Q522 227 506 227H447C434 227 428 224 428 216C428 205 446 208 447 191C449 162 449 103 447 77C446 62 431 65 431 53Z' +
      'M639 115C639 107 647 104 665 98C685 91 698 89 698 104L697 192C697 209 712 204 712 217C712 225 706 227 693 227H654C642 227 636 224 636 217C636 205 649 209 649 192V139C649 124 639 127 639 115Z' +
      'M647.5743 61.39C644.51 44.6386 656.9432 31.0218 674.9309 29.8207C689.8191 27.9927 700.8414 35.7069 701.6769 50.717C703.5049 65.6052 691.9424 78.1075 674.0765 80.3011C659.1884 82.1292 649.2805 75.2856 647.5743 61.39Z' +
      'M726 115C726 107 733 104 749 99C770 92 782 90 782 105V113C792 100 804 92 823 92C840 92 852 100 859 114C871 98 884 92 901 92C930 92 944 111 944 142V190C944 208 958 206 958 216C958 225 951 227 939 227H902C890 227 885 224 885 216C885 206 896 208 896 192V148Q896 122 882 122C872 122 864 133 864 152V192C864 208 875 206 875 217C875 225 867 227 858 227H821Q805 227 805 216C805 205 816 208 816 192V147Q816 122 802 122C791 122 785 134 785 151V192C785 207 796 207 796 217C796 225 789 227 778 227H741Q723 227 723 217C723 206 737 209 737 192V138C737 124 726 127 726 115Z' +
      'M970 115C970 107 978 104 996 98C1016 91 1029 89 1029 104L1028 192C1028 209 1043 204 1043 217C1043 225 1037 227 1024 227H985C973 227 967 224 967 217C967 205 980 209 980 192V139C980 124 970 127 970 115Z' +
      'M977.8754 53.5829C979.5471 36.6358 995.252 26.9736 1012.8739 30.7771C1027.6893 33.1236 1036.1582 43.5772 1032.824 58.236C1030.4775 73.0514 1015.9168 81.8823 998.1384 79.0665C983.3231 76.72 975.6853 67.4105 977.8754 53.5829Z'
  );
  // First pair of paths from the site's assets/kimi-cheek-tile.svg. Undo the tile scale.
  const stripes = new Path2D(
    'M55.67 22.96C63.365 20.125 72.275 26.2 80.78 26.2C86.45 26.2 92.93 22.555 98.6 20.935C105.485 18.91 112.37 16.885 116.825 18.91C121.685 20.935 120.47 27.82 125.735 29.44C129.38 30.655 133.835 29.845 140.315 31.465C147.605 33.085 152.06 34.3 158.54 31.465C167.855 27.415 173.525 19.315 184.865 13.24C186.08 12.43 187.295 12.835 186.08 14.455C180.41 19.72 178.385 27.415 171.5 31.06C164.21 35.11 158.945 39.16 150.44 39.16C144.365 39.16 140.315 37.54 134.24 37.54C124.115 37.54 117.635 36.325 112.775 29.44C109.94 24.985 105.485 25.39 97.79 28.225C90.5 31.06 86.045 33.49 79.16 32.68C71.465 31.87 69.44 26.605 56.48 24.58Q53.24 24.175 55.67 22.96Z' +
      'M54.455 86.545C58.91 88.165 63.77 90.595 69.44 86.14C72.275 84.115 75.11 76.42 80.78 72.775C89.69 66.7 96.575 62.245 103.055 61.435C113.99 60.22 119.66 66.295 128.57 66.295C137.885 66.295 141.125 64.27 146.39 62.65C153.275 61.03 158.945 61.435 162.59 53.74C165.02 48.88 166.235 42.4 166.235 37.945C166.235 34.3 163.805 35.11 160.565 34.705L175.55 25.795C173.525 33.49 174.74 52.525 159.35 66.7C154.895 70.75 145.58 72.37 139.1 73.99C130.595 76.015 123.71 74.8 113.99 72.775C104.27 70.345 99.41 70.75 91.31 75.205C85.64 78.445 80.78 81.685 77.135 86.95C72.68 93.43 65.39 96.67 59.315 93.43C56.885 92.215 53.24 89.38 52.835 87.76Q52.43 85.735 54.455 86.545Z'
  );

  function cheek(ctx, x, y, width, fill) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(width / 344 / 0.405, width / 344 / 0.405);
    ctx.translate(-50, -10);
    ctx.fillStyle = fill;
    ctx.fill(stripes);
    ctx.restore();
  }
  function wordmark(ctx, x, y, width, fill) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(width / 615, width / 615);
    ctx.translate(-735.5, -130);
    ctx.fillStyle = fill;
    ctx.fill(letters);
    ctx.restore();
  }

  // Flatten non-animated meshes by material; preserve the parent as a transform node.
  const coloured = new Map();
  function tintGeometry(g, c) {
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i);
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  }
  function weld(node) {
    const byMat = new Map();
    node.updateWorldMatrix(true, true);
    const inverse = node.matrixWorld.clone().invert();
    node.traverse((o) => {
      if (!o.isMesh) return;
      let key = o.material;
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      if (!key.map && !key.transparent && !key.vertexColors) {
        const tag = [key.type, key.side, key.shininess, key.specular?.getHex(), key.customProgramCacheKey()].join(
          '/'
        );
        if (!coloured.has(tag)) {
          const m = key.clone();
          m.onBeforeCompile = key.onBeforeCompile;
          m.vertexColors = true;
          m.color.setHex(0xffffff);
          coloured.set(tag, m);
        }
        tintGeometry(g, key.color);
        key = coloured.get(tag);
      }
      if (!byMat.has(key)) byMat.set(key, { parts: [], cast: o.castShadow, receive: o.receiveShadow });
      g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, o.matrixWorld));
      byMat.get(key).parts.push(g);
    });
    node.clear();
    for (const [m, { parts, cast, receive }] of byMat) {
      const out = mesh(node, T.mergeGeometries(parts), m);
      out.castShadow = cast;
      out.receiveShadow = receive;
      for (const g of parts) g.dispose();
    }
    return node;
  }

  Object.assign(GP, {
    wordmark,
    cheek,
    grain,
    T,
    V,
    TAU,
    clamp,
    mix,
    ease,
    damp,
    mod,
    random,
    color,
    blend,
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
  });
})();
