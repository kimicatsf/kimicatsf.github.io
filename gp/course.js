/* Course coordinates are metres along the racing surface plus lateral offset.
   A single distance table drives the mesh, racing physics, camera and minimap. */
(() => {
  'use strict';
  const GP = KimiGP;
  const { T, V, clamp, mix } = GP;
  const { atan2 } = Math;
  // (horizontal, vertical) samples along the two stripes in Kimi's cheek artwork,
  // in the unscaled 344 × 220 drawing coordinates. Elevation is independent.
  // The left ends stay open. The sharp shared tip becomes a banked hairpin.
  // prettier-ignore
  const drawing = [
    [13,34,16],[26,33.8,16],[43,39,16],[60,45.5,16],[76,48,16],
    [94,45,16],[113,38.4,16],[134,31,16],[148,29.4,17],[158,32.5,19],
    [167,44.5,23],[177,53.8,27],[191,57.6,31],[213,59.2,37],
    [237,62.9,42],[252,63.1,44],[266,59.1,45],[281,50.6,46],
    [295,39,47],[308,26.7,47],[316.4,19.7,47],[319.2,18.7,47],[322,19.55,47],
    [323.6,22,47],[323.1,24.94,47],[317.5,32.7,47],[307,44.4,46],[300,55.8,44],[296,72,41],
    [294.2,93,35],[286.4,112,29],[273.9,128.5,22],[256,137.5,18],
    [229,144.5,14],[205,149.1,12],[184,148.7,11],[162,143.4,10],
    [140,138.7,10],[122,140,10],[101,149.2,10],[81.5,162,11],
    [67,176.6,13],[54,191.7,14],[39.6,198.4,15],[26,198.5,16],[8.6,190.8,16]
  ];
  const scale = 4.25;
  const waypoints = drawing.map(([x, z, y]) => [(x - 13) * scale, y, (z - 34) * scale]);
  function makeCourse() {
    const curve = new T.CatmullRomCurve3(
      waypoints.map((a) => V(...a)),
      false
    );
    curve.arcLengthDivisions = 8192;
    const length = curve.getLength(),
      count = Math.ceil(length / 1.25),
      gap = length / count;
    const pts = curve.getSpacedPoints(count);
    const tangent = (i) =>
      pts[clamp(i + 1, 1, count)]
        .clone()
        .sub(pts[clamp(i - 1, 0, count - 1)])
        .normalize();
    const frames = [];
    for (let i = 0; i <= count; i++) {
      const pos = pts[i],
        dir = tangent(i);
      const a = tangent(i - 5),
        b = tangent(i + 5);
      const bend = atan2(a.x * b.z - a.z * b.x, a.x * b.x + a.z * b.z) / (10 * gap);
      const bank = clamp(-bend * 5.8, -0.205, 0.205);
      const right = V(-dir.z, 0, dir.x).normalize().applyAxisAngle(dir, -bank);
      const up = right.clone().cross(dir).normalize();
      frames.push({ pos, dir, right, up, bend, bank });
    }
    // Frame vectors include slope and banking. Reverse flips travel and lateral axes.
    function frame(d, reverse = false) {
      const distance = reverse ? length - d : d;
      const k = clamp(distance / gap, 0, count),
        i = Math.min(count - 1, Math.floor(k));
      const t = k - i,
        a = frames[i],
        b = frames[i + 1],
        s = reverse ? -1 : 1;
      const pos = a.pos.clone().lerp(b.pos, t);
      if (distance < 0) pos.addScaledVector(frames[0].dir, distance);
      if (distance > length) pos.addScaledVector(frames[count].dir, distance - length);
      const dir = a.dir.clone().lerp(b.dir, t).multiplyScalar(s).normalize();
      const right = a.right.clone().lerp(b.right, t).multiplyScalar(s).normalize();
      const up = right.clone().cross(dir).normalize();
      return { pos, dir, right, up, bend: mix(a.bend, b.bend, t) * s, bank: mix(a.bank, b.bank, t) * s };
    }
    function point(d, x = 0, h = 0, reverse = false) {
      const q = frame(d, reverse);
      return q.pos.addScaledVector(q.right, x).addScaledVector(q.up, h);
    }
    function nearest(x, z) {
      let i = 0,
        dist = Infinity;
      for (let j = 0; j < count; j++) {
        const p = pts[j],
          d = (p.x - x) ** 2 + (p.z - z) ** 2;
        if (d < dist) {
          i = j;
          dist = d;
        }
      }
      return { d: i * gap, dist: Math.sqrt(dist), pos: pts[i] };
    }
    function place(o, d, x = 0, h = 0, reverse = false) {
      const q = frame(d, reverse);
      o.position.copy(q.pos).addScaledVector(q.right, x).addScaledVector(q.up, h);
      o.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(q.right, q.up, q.dir.clone().negate()));
      return q;
    }
    return { length, gap, frames, frame, point, place, nearest, waypoints, drawing, scale };
  }
  GP.makeCourse = makeCourse;
})();
