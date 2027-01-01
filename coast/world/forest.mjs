import * as T from '../vendor/engine.mjs';
import { connectSprays } from './growth.mjs';
import { smooth } from '../core/math.mjs';
import { layers, texture } from '../view/stage.mjs';
import { Stream, eachView, fixedBounds } from '../view/instances.mjs';
import { decodePlants } from './planting.mjs';
import { binary } from './parcels.mjs';
import { forestMaterials } from './leaves.mjs';

export async function nursery(district, compact = false) {
  const [specimens, sprays, bark, canopy, groves] = await Promise.all([
    district('garden'),
    layers('leaves.webp', 4, true, compact),
    layers('bark.webp', 4, true, compact),
    texture('canopy.webp', false, 1, compact),
    binary('planting.bin'),
  ]);
  connectSprays(specimens);
  sprays.wrapS = sprays.wrapT = T.ClampToEdgeWrapping;
  sprays.anisotropy = 2;
  canopy.wrapS = T.ClampToEdgeWrapping;
  canopy.flipY = false;
  return { specimens, sprays, bark, canopy, plants: decodePlants(groves) };
}

export function tree(
  species,
  x,
  y,
  z,
  width = 1,
  yaw = 0,
  height = width,
  warm = 1,
  light = 1,
  reverse = false,
) {
  return { species, x, y, z, width, yaw, height, warm, light, reverse };
}

function place(batch, plant, q, far, weight = 0) {
  const k = batch.count++ * 4;
  const p = batch.place,
    r = batch.turns,
    t = batch.tuning;
  p[k] = far ? plant.cx : plant.x;
  p[k + 1] = far ? plant.cy : plant.y;
  p[k + 2] = far ? plant.cz : plant.z;
  p[k + 3] = plant.light;
  r[k] = plant.u;
  r[k + 1] = plant.v;
  r[k + 2] = plant.height;
  r[k + 3] = plant.reverse ? -plant.warm : plant.warm;
  t[k] = q;
  t[k + 1] = far ? plant.w : plant.sx || 0;
  t[k + 2] = far ? plant.h : plant.sz || 0;
  t[k + 3] = far ? plant.species : weight;
}

export class Forest {
  constructor(stage, sources, plants = sources.plants) {
    const { specimen, grove } = forestMaterials(stage, sources);
    this.stage = stage;
    this.batches = [];
    this.near = [];
    this.mid = [];
    this.far = new Stream(
      stage,
      'Distant forest',
      new T.PlaneGeometry(1, 1),
      grove.material,
      grove.shadow,
      plants.length,
    );
    this.batches.push(this.far);
    const frames = (this.frames = []);
    for (const { name, flags, g } of sources.specimens) {
      const { species, frame, lod } = flags;
      frames[species] = frame;
      const count = plants.reduce((s, p) => s + (p.species === species), 0);
      if (!count) continue;
      const stream = new Stream(stage, name, g, specimen.material, specimen.shadow, count);
      this.batches.push(stream);
      (lod ? this.mid : this.near)[species] = stream;
    }
    const grid = new Map();
    this.plants = plants;
    for (const p of plants) {
      const [x, y, z, w, h] = frames[p.species],
        d = p.reverse ? -1 : 1;
      const { width, height, yaw } = p;
      stage.groundPrint?.tree(p);
      p.u = width * Math.cos(yaw);
      p.v = width * Math.sin(yaw);
      p.cx = p.x + x * p.u - z * p.v * d;
      p.cy = p.y + y * height;
      p.cz = p.z + x * p.v + z * p.u * d;
      p.w = w * width;
      p.h = h * height;
      p.r = Math.hypot(p.w, p.h) * 0.537;
      p.scale = Math.max(0.58, Math.min(1.49, 0.059 * (p.w * 0.48 + p.h * 0.52) + 0.16));
      const key = Math.floor(p.cx / 104) * 100 + Math.floor(p.cz / 104);
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(p);
    }
    this.plots = [];
    for (const list of grid.values()) {
      const p = list[0];
      let r = 0;
      for (const q of list) r = Math.max(r, q.r + Math.hypot(q.cx - p.cx, q.cy - p.cy, q.cz - p.cz));
      this.plots.push({ x: p.cx, y: p.cy, z: p.cz, r, list });
    }
    eachView(stage, (view) => this.prepare(view));
  }
  // These trees are always across the water. Use the same eight-view
  // crowns as distant trackside plants but upload each stand only once.
  parks(districts) {
    for (const { name, trees } of districts) {
      const belt = new Stream(
        this.stage,
        name + ' groves',
        new T.PlaneGeometry(),
        this.far.material,
        null,
        trees.length,
      );
      const box = new T.Box3();
      const point = new T.Vector3();
      for (const [x, y, z, h, id, bits] of trees) {
        const species = Math.abs(id) - 1;
        const [, , , w, H] = this.frames[species];
        const wide = 0.872 + (bits & 7) * 0.057;
        const p = {
          species,
          cx: x * 0.25,
          cy: y * 0.25 + h * 0.125,
          cz: z * 0.25,
          w: h * 0.25 * (w / H) * wide,
          h: h * 0.25,
          light: 0.68 + 0.068 * ((bits >> 2) & 7),
          warm: 0.872 + 0.054 * (bits >> 5),
          reverse: id < 0,
          u: Math.cos(bits * 2.4),
          v: Math.sin(bits * 2.4),
          height: 1,
        };
        place(belt, p, 1, true);
        for (const d of [-0.5, 0.5])
          box.expandByPoint(point.set(p.cx + p.w * d, p.cy + p.h * d, p.cz + p.w * d));
      }
      belt.flush(false);
      belt.geometry.boundingBox = box;
      belt.mesh.layers.set(7);
      belt.mesh.layers.enable(5);
      fixedBounds(this.stage, belt.mesh);
    }
  }
  prepare(view) {
    const { main, near, far, detail, position } = view;
    let high = 0,
      medium = 0;
    if (main) {
      high = detail * 55;
      medium = detail * 158;
    } else if (near) {
      // A 72 mm sun texel spans several twigs. Keep the close crown,
      // wind and trunk, but submit the coupled branch mesh for the map.
      const small = view.stage.quality === 'lite';
      high = small ? 0 : detail * 55;
      medium = detail * (small ? 107 : 148);
    } else if (far) {
      medium = detail * 77;
    } else if (view.mirror) {
      medium = detail * 53;
    } else if (view.probe) {
      medium = detail * 23;
    } else if (view.bay) {
      medium = detail * 33;
    }
    const distance = view.wide || main ? 1e5 : 1040;
    const { x, y, z } = position;
    for (const plot of this.plots) {
      if (!view.sees(plot.x, plot.y, plot.z, plot.r)) continue;
      for (const p of plot.list) {
        if (!view.sees(p.cx, p.cy, p.cz, p.r)) continue;
        const dx = p.cx - x,
          dy = p.cy - y,
          dz = p.cz - z;
        const range2 = dx * dx + dy * dy + dz * dz;
        if (range2 > distance * distance) continue;
        const factor = Math.sqrt(range2) / p.scale;
        const id = p.species;
        if (factor > medium * 1.136) place(this.far, p, 1, true);
        else if (factor > medium * 0.938 && main) {
          const t = (factor / medium - 0.938) / 0.198;
          place(this.far, p, t, true);
          place(this.mid[id], p, t - 1, false);
        } else if (factor >= high * 1.116) place(this.mid[id], p, 1, false);
        else place(this.near[id], p, 1, false, smooth(0.63 * high, 1.116 * high, factor));
      }
    }
    for (const b of this.batches) b.flush(view.light);
  }
}
