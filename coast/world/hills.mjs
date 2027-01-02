import * as T from '../vendor/engine.mjs';
import { eachView, fixedBounds } from '../view/instances.mjs';
import { boundary, occlusion } from './kerbside.mjs';
import { ContactPrint } from './shade.mjs';
import { bridgeLand } from './ridge.mjs';
import { noise } from './noise.mjs';
import { Sight } from './sight.mjs';
import { STEP, COLS, ROWS, WEST, NORTH, HeightField } from './height.mjs';
import { sat, smooth } from '../core/math.mjs';
import { unit, texture } from '../view/stage.mjs';
import { earthVertex, earthFragment } from './earth.mjs';

import { reflected } from './horizon.mjs';
import { TILE as tileSize, faces, profile } from './relief.mjs';
const byte = (v) => Math.round(sat(v) * 255);

export function biome(x, z) {
  return sat(
    0.61 + 0.29 * noise(x / 241, z / 171) + 0.27 * noise(x / 73, z / 57) + 0.175 * noise(x / 24, z / 20),
  );
}

function coverage(x, z) {
  return sat(0.34 + 0.23 * noise(z / 56, x / 48) + 0.32 * noise(x * 0.082, z * 0.064));
}

function sheets(g, exact, coarse) {
  const ix = new Uint16Array(exact.length + coarse.length);
  ix.set(exact);
  ix.set(coarse, exact.length);
  g.setIndex(new T.BufferAttribute(ix, 1));
  g.setDrawRange(0, exact.length);
  g.computeBoundingSphere();
  return g;
}

function patch(terrain, col, row, reduced) {
  const field = terrain.y;
  const { vertices, triangles, coarse } = faces(terrain.split, col, row, reduced);
  if (!vertices.some((t) => field[t] >= -1.3)) return null;
  const position = new Float32Array(vertices.length * 3),
    normal = new Uint8Array(position.length);
  const channels = new Uint8Array(vertices.length * 4);
  for (let k = 0; k < vertices.length; k++) {
    const t = vertices[k];
    const x = WEST + (t % COLS) * STEP,
      y = field[t],
      z = NORTH + ((t / COLS) | 0) * STEP;
    position[3 * k] = x;
    position[3 * k + 1] = y;
    position[3 * k + 2] = z;
    const nx = (field[t - 1] - field[t + 1]) / (2 * STEP),
      nz = (field[t - COLS] - field[t + COLS]) / (2 * STEP);
    const inv = 0.5 / Math.sqrt(1 + nx * nx + nz * nz);
    normal[3 * k] = byte(0.5 + inv * nx);
    normal[3 * k + 1] = byte(0.5 + inv);
    normal[3 * k + 2] = byte(0.5 + inv * nz);
    const f = COLS * 4;
    const ridge = field[t + 4] + field[t - 4] + field[t + f] + field[t - f] - 4 * y;
    const bowl = field[t + 12] + field[t - 12] + field[t + 3 * f] + field[t - 3 * f] - 4 * y;
    const occlusion = 0.93 - 0.38 * sat(ridge * 0.055) - 0.23 * sat(bowl * 0.014);
    channels[4 * k] = byte(occlusion);
    channels[4 * k + 1] = byte(biome(x, z));
    channels[4 * k + 2] = byte(coverage(x, z));
    channels[4 * k + 3] = 0;
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(position, 3));
  g.setAttribute('normal', new T.BufferAttribute(normal, 3, true));
  g.setAttribute('hillside', new T.BufferAttribute(channels, 4, true));
  return sheets(g, triangles, coarse);
}

// Match the camber and roughness of each side at the physical edge,
// then carry past the barriers and join the independent height field.
function apron(terrain, road, a, b) {
  const n = Math.ceil((b - a) / 0.78),
    pos = [],
    uv = [],
    shading = [],
    ix = [],
    coarse = [];
  function join(list, side, a, b, c, d) {
    if (side === 1) list.push(a, b, c, b, d, c);
    else list.push(a, c, b, b, c, d);
  }
  const offsets = [-0.12, 0.28, 0.66, 1.04, 1.67, 2.43, 3.71];
  for (const side of [-1, 1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= n; i++) {
      const s = a + ((b - a) * i) / n,
        f = road.frame(s),
        d = side < 0 ? -f.left : f.right;
      const p = road.at(s, d),
        wall = occlusion(boundary(f.s, side));
      for (let j = 0; j < offsets.length; j++) {
        const k = pos.length / 3;
        const offset = offsets[j];
        const x = p.px - offset * f.fz * side,
          z = p.pz + offset * f.fx * side;
        const floor = terrain.at(x, z);
        const t = smooth(0.38, 3.55, offset);
        const y = (1 - t) * (p.h - 0.022 + offset * side * f.bank) + t * (floor - 0.12);
        pos.push(x, y, z);
        uv.push(byte(0.5 - 0.5 * f.dy * f.fx), 255, byte(0.5 - 0.5 * f.dy * f.fz));
        shading.push(
          byte(0.89 - wall * 0.808 * (1 - smooth(0.3, 1.77, offset))),
          byte(biome(x, z)),
          byte(coverage(x, z)),
          byte(1 - t),
        );
        if (i && j) {
          const l = k - offsets.length;
          join(ix, side, l - 1, l, k - 1, k);
        }
      }
    }
    // Retain the road lip, the blend onto the bank and both ends.
    for (let i = 0; i < n; i += 3) {
      const a = base + i * offsets.length;
      const b = base + Math.min(n, i + 3) * offsets.length;
      join(coarse, side, a, a + 3, b, b + 3);
      join(coarse, side, a + 3, a + 5, b + 3, b + 5);
      join(coarse, side, a + 5, a + 6, b + 5, b + 6);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.Uint8BufferAttribute(uv, 3, true));
  g.setAttribute('hillside', new T.Uint8BufferAttribute(shading, 4, true));
  return sheets(g, ix, coarse);
}

export async function groundTextures(stage) {
  const [rocks, grass] = await Promise.all([
    texture('strata.webp', true, 4, stage.compact),
    texture('meadow.webp', true, 4, stage.compact),
  ]);
  stage.groundPrint = new ContactPrint();
  return {
    groundPrint: unit(stage.groundPrint.texture),
    strataMap: unit(rocks),
    grassMap: unit(grass),
    pebbles: unit(stage.maps.scree),
  };
}

export function hills(stage, road, terrain, textures) {
  const material = new T.ShaderMaterial({
    uniforms: { ...stage.uniforms, ...textures },
    vertexShader: earthVertex,
    fragmentShader: earthFragment,
  });
  const root = new T.Group();
  root.name = 'Headlands';
  const reduced = profile(terrain);
  stage.sight = new Sight(terrain, new HeightField(terrain.y, reduced));
  for (let j = 0; j < ROWS - 1; j += tileSize)
    for (let i = 0; i < COLS - 1; i += tileSize) {
      const g = patch(terrain, i, j, reduced);
      if (g) {
        const mesh = new T.Mesh(g, material);
        mesh.matrixAutoUpdate = false;
        mesh.layers.enable(5);
        root.add(mesh);
      }
    }
  const n = Math.ceil(road.length / 115);
  for (let i = 0; i < n; i++) {
    const g = apron(terrain, road, (i * road.length) / n, ((i + 1) * road.length) / n);
    const mesh = new T.Mesh(g, material);
    mesh.layers.set(1);
    mesh.matrixAutoUpdate = false;
    root.add(mesh);
  }
  const records = root.children.map((mesh) => {
    fixedBounds(stage, mesh);
    const g = mesh.geometry;
    return { g, full: g.drawRange.count };
  });
  let small = false;
  eachView(stage, (view) => {
    if (reflected(view) === small) return;
    small = reflected(view);
    for (const { g, full } of records) g.setDrawRange(small ? full : 0, small ? g.index.count - full : full);
  });
  root.add(bridgeLand(stage, road, terrain, material, biome));
  stage.scene.add(root);
  return root;
}
