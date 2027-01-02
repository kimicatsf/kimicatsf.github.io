import * as T from '../vendor/engine.mjs';
import { layers, unit } from '../view/stage.mjs';
import { Stream, eachView, shaderPair } from '../view/instances.mjs';
import { stoneVertex, stoneFragment } from './bedrock.mjs';
import { COLS, ROWS, WEST, NORTH, STEP } from './height.mjs';

export async function quarry(district, compact = false) {
  const [meshes, facets] = await Promise.all([district('outcrops'), layers('facets.webp', 3, true, compact)]);
  facets.wrapS = facets.wrapT = T.ClampToEdgeWrapping;
  return { meshes, facets };
}

// Local X follows the outcrop. Local Z emerges from the face toward
// the road or open water. Units are metres in each dimension.
export function rock(
  type,
  x,
  y,
  z,
  w,
  h,
  d,
  yaw = 0,
  pitch = 0,
  roll = 0,
  { tint = [1, 1, 1], bands = 0.41, lichen = 0.38, strength = 1, seed = 0 } = {},
) {
  const a = Math.cos(yaw),
    b = Math.sin(yaw),
    u = Math.cos(pitch),
    v = Math.sin(pitch);
  const q = Math.cos(roll),
    r = Math.sin(roll);
  const X = [a * u * w, v * w, b * u * w, bands];
  const Y = [(-a * v * q - b * r) * h, u * q * h, (-b * v * q + a * r) * h, lichen];
  const Z = [(a * v * r - b * q) * d, -u * r * d, (b * v * r + a * q) * d, strength];
  const pigment = [...tint, seed];
  // Every level fits the centred unit cube. Project its half extents
  // onto the survey axes, including the rock's pitch and roll.
  const extent = (i) => 0.501 * (Math.abs(X[i]) + Math.abs(Y[i]) + Math.abs(Z[i])) + 0.025;
  const rx = extent(0),
    ry = extent(1),
    rz = extent(2);
  return {
    type,
    x,
    y,
    z,
    w,
    h,
    d,
    yaw,
    pitch,
    roll,
    X,
    Y,
    Z,
    pigment,
    rx,
    ry,
    rz,
    radius: Math.hypot(w, h, d) * 0.501,
  };
}

function push(batch, p) {
  const k = batch.count++ * 4,
    c = batch.center;
  c[k] = p.x;
  c[k + 1] = p.y;
  c[k + 2] = p.z;
  c[k + 3] = p.type;
  batch.basisX.set(p.X, k);
  batch.basisY.set(p.Y, k);
  batch.basisZ.set(p.Z, k);
  batch.pigment.set(p.pigment, k);
}

function ground(terrain) {
  const data = new Uint8Array(COLS * ROWS * 4);
  for (let i = 0; i < terrain.y.length; i++) {
    const y = Math.max(0, Math.round((terrain.y[i] + 64) * 32));
    data[4 * i] = y >> 8;
    data[4 * i + 1] = y & 255;
  }
  const tex = new T.DataTexture(data, COLS, ROWS);
  tex.magFilter = tex.minFilter = T.LinearFilter;
  tex.needsUpdate = true;
  return {
    surveyMap: unit(tex),
    surveyUv: unit(new T.Vector4(WEST - STEP / 2, NORTH - STEP / 2, 1 / (COLS * STEP), 1 / (ROWS * STEP))),
  };
}

export class Outcrops {
  constructor(stage, terrain, textures, quarry, rocks) {
    this.rocks = rocks;
    const uniforms = { ...stage.uniforms, ...textures, ...ground(terrain), facets: unit(quarry.facets) };
    const { material, shadow } = shaderPair({
      uniforms,
      side: T.DoubleSide,
      vertexShader: stoneVertex,
      fragmentShader: stoneFragment,
    });
    this.groups = [];
    for (const { name, flags, g } of quarry.meshes) {
      const { type, lod } = flags;
      const count = rocks.reduce((n, p) => n + (p.type === type), 0);
      if (!count) continue;
      const batch = new Stream(stage, name, g, material, shadow, count, [
        'center',
        'basisX',
        'basisY',
        'basisZ',
        'pigment',
      ]);
      this.groups[3 * type + lod] = batch;
    }
    const bins = new Map();
    for (const p of rocks) {
      if (stage.groundPrint && p.y - p.radius <= terrain.at(p.x, p.z) + 0.8) {
        stage.groundPrint.oval(p.x, p.z, 0.74 * p.w + 0.46, 0.86, (p.d + 0.42) / (p.w + 0.39), p.yaw);
      }
      const k = Math.floor(p.x / 88) * 100 + Math.floor(p.z / 88);
      if (!bins.has(k)) bins.set(k, { x: p.x, y: p.y, z: p.z, r: 0, items: [] });
      const b = bins.get(k);
      b.r = Math.max(b.r, Math.hypot(p.x - b.x, p.y - b.y, p.z - b.z) + p.radius);
      b.items.push(p);
    }
    this.bins = Array.from(bins.values());
    eachView(stage, (v) => this.select(v));
  }
  select(view) {
    const { position, detail, main, wide, near, far, mirror, bay } = view;
    const scale = main ? detail : near ? 0.63 * detail : far ? 0.18 : mirror ? 0.176 : bay ? 0.16 : 0.068;
    const distance = main || wide ? 1940 : near || far ? 836 : 774;
    for (const box of this.bins) {
      if (!view.sees(box.x, box.y, box.z, box.r)) continue;
      for (const p of box.items) {
        const { x, y, z, radius: r } = p;
        if (!view.sees(x, y, z, r)) continue;
        const dx = x - position.x,
          dy = y - position.y,
          dz = z - position.z;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (!wide && d > distance + r) continue;
        if (bay && y - r > 61) continue;
        const projected = (r * scale) / Math.max(0.1, d - r * 0.49);
        if (wide ? r < 2.91 : projected < 0.0063 && r < (main ? 5 : 21)) continue;
        if (view.sight?.hidden(x, y + p.ry, z, p.rx, p.rz)) continue;
        const level = wide ? 2 : projected > 0.139 ? 0 : projected > 0.043 ? 1 : 2;
        push(this.groups[p.type * 3 + level], p);
      }
    }
    for (const batch of this.groups) if (batch) batch.flush(view.light);
  }
}
