// Convert the named CC0 source scans to compact, cross-channel GPU maps.
// node tools/coast/textures.mjs <source cache directory>. See coast/CREDITS.md.
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { highClouds } from './sunbreaks.mjs';
import { FloatType } from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

const base = resolve(process.argv[2]);
const target = fileURLToPath(new URL('../../coast/media/', import.meta.url));
const ffmpeg = process.env.FFMPEG || 'ffmpeg';
const toByte = (x) => Math.round(Math.min(255, Math.max(0, x)));
const pixel = (p, i) => p[i] * 0.299 + p[i + 1] * 0.587 + p[i + 2] * 0.114;
function load(name) {
  return execFileSync(
    ffmpeg,
    [
      '-loglevel',
      'error',
      '-i',
      join(base, name + '_1k.jpg'),
      '-vf',
      'scale=1024:1024:flags=lanczos',
      '-frames:v',
      '1',
      '-pix_fmt',
      'rgb24',
      '-f',
      'rawvideo',
      'pipe:1',
    ],
    { maxBuffer: 4 * 1024 * 1024 },
  );
}
function save(name, p, w = 1024, h = 1024, q = 88) {
  execFileSync(
    ffmpeg,
    [
      '-y',
      '-loglevel',
      'error',
      '-f',
      'rawvideo',
      '-s',
      w + 'x' + h,
      '-pix_fmt',
      'rgb24',
      '-i',
      'pipe:0',
      '-c:v',
      'libwebp',
      '-compression_level',
      '6',
      '-quality',
      String(q),
      '-frames:v',
      '1',
      join(target, name + '.webp'),
    ],
    { input: p },
  );
}
function packSurface(name, label, normalize = false) {
  const diffuse = load(name + '_diff'),
    n = load(name + '_nor_gl'),
    rough = load(name + '_rough');
  const out = Buffer.alloc(diffuse.length);
  let mean = 0,
    r = 0;
  for (let i = 0; i < diffuse.length; i += 3) {
    mean += pixel(diffuse, i);
    r += rough[i];
  }
  mean *= 3 / diffuse.length;
  r *= 3 / diffuse.length;
  let adaptive = 1;
  if (normalize) {
    let squares = 0;
    for (let i = 0; i < out.length; i += 3) squares += (pixel(diffuse, i) - mean) ** 2;
    adaptive = Math.max(0.58, Math.min(2.94, 23 / Math.sqrt((squares * 3) / out.length)));
  }
  for (let i = 0; i < out.length; i += 3) {
    const amount = (pixel(diffuse, i) - mean) * 1.46 * adaptive - (rough[i] - r) * 0.12;
    const l = 128 + amount;
    const nx = (n[i] - 127.5) * 1.06,
      ny = (n[i + 1] - 127.5) * 1.06;
    // Make dominant luminance independent of the two tangent components,
    // minimizing chroma subsampling damage to high-frequency albedo.
    out[i] = toByte(l + nx);
    out[i + 1] = toByte(l - 0.5094 * nx - 0.1942 * ny);
    out[i + 2] = toByte(l + ny);
  }
  if (label) save(label, out, 1024, 1024, 85);
  return out;
}
function packWear() {
  const a = load('aerial_asphalt_01_diff'),
    b = load('dirt_aerial_03_diff');
  const c = Buffer.alloc(a.length);
  for (let i = 0; i < c.length; i += 3) {
    const tar = toByte(128 + (pixel(a, i) - 76) * 2.6);
    const dust = toByte(128 + (pixel(b, i) - 89) * 2.5);
    c[i] = tar;
    c[i + 1] = dust;
    c[i + 2] = (tar + dust) >> 1;
  }
  save('wear', c);
}
function sky(key, day = false) {
  const data = readFileSync(join(base, key + '_puresky_4k.hdr'));
  const {
    data: rgb,
    width,
    height,
  } = new HDRLoader()
    .setDataType(FloatType)
    .parse(data.buffer.slice(data.byteOffset, data.byteOffset + data.length));
  if (day) return highClouds(rgb, width, height, save);
  const p = Buffer.alloc((width * height * 3) / 2);
  // Only the upper hemisphere is useful. Pack radiance logarithmically.
  // The 0.53 degree solar disc is reconstructed in the shader.
  for (let i = 0; i < (width * height) / 2; i++) {
    for (let j = 0; j < 3; j++) p[i * 3 + j] = toByte((Math.log2(1 + rgb[i * 4 + j] * 8) * 255) / 7);
  }
  save('pacific', p, width, height / 2, 96);
}
sky('table_mountain_1');
sky('kloofendal_48d_partly_cloudy', true);
if (!process.env.SKY_ONLY) packSurface('asphalt_04', 'asphalt');
if (!process.env.SKY_ONLY) packSurface('gravel_road', 'gravel');
if (!process.env.SKY_ONLY) packSurface('stony_dirt_path', 'scree');
if (!process.env.SKY_ONLY) packWear();

function packMeadow() {
  const dry = load('withered_grass_diff'),
    low = load('aerial_grass_rock_diff'),
    cover = load('grass_ground_diff'),
    wide = load('dirt_aerial_02_diff');
  const out = Buffer.alloc(dry.length);
  for (let i = 0; i < out.length; i += 3) {
    // Dry fibre detail stays in luma. Colour differences carry broader
    // variations in ground cover and an independent weathering pattern.
    const fibre = (pixel(dry, i) - 152) * 1.32;
    const patches = (cover[i + 1] - cover[i] + 14) * 6.6 + (pixel(cover, i) - 96) * 0.69;
    const exposed = (low[i + 2] - 37) * 0.91 + (pixel(wide, i) - 100) * 1.2;
    out[i] = toByte(128 + fibre + patches);
    out[i + 1] = toByte(128 + fibre - 0.5094 * patches - 0.1942 * exposed);
    out[i + 2] = toByte(128 + fibre + exposed);
  }
  save('meadow', out, 1024, 1024, 83);
}
if (!process.env.SKY_ONLY) {
  packSurface('rock_face_03', 'strata');
  packMeadow();
}

// One image carries several tileable layers, each with its own mip chain on the GPU.
function mosaic(file, layers) {
  const names = layers.split(' ');
  const tile = 512,
    raw = Buffer.alloc(tile * tile * names.length * 3);
  for (const [k, name] of names.entries()) {
    const image = packSurface(name, null, true);
    const originX = (k % 4) * tile,
      originY = Math.floor(k / 4) * tile;
    for (let y = 0; y < tile; y++)
      for (let x = 0; x < tile; x++) {
        const a = 3 * (y * 2048 + 2 * x),
          b = 3 * ((y + originY) * 2048 + x + originX);
        for (let j = 0; j < 3; j++) {
          raw[b + j] = (image[a + j] + image[a + j + 3] + image[a + j + 3072] + image[a + j + 3075] + 2) >> 2;
        }
      }
  }
  save(file, raw, 2048, 512 * (names.length / 4), 88);
}
if (!process.env.SKY_ONLY) {
  mosaic(
    'buildings',
    'concrete_layers_02 metal_plate_02 red_bricks_04 weathered_plank_siding worn_corrugated_iron roof_slates_02 white_stucco rusty_painted_metal',
  );
  mosaic('bark', 'bark_brown_02 bark_bluegum palm_tree_bark pine_bark');
}
