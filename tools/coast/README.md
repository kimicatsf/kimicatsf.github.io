# Coast Circuit studio

The game uses static files. Use a loopback HTTP server from the repository root. Development tools are only needed to change the art, rebuild the library bundle or run tests.

## Vehicle

The body shop is a parametric Blender scene. Values are in metres. X points toward the right door, Y toward the nose and Z up. The origin is on the ground under the sprung centre of gravity at rest. Export maps this to right, up, back. Four separate wheel assemblies receive the hub coordinates, steer angles and rotation of the four physical tires. One dynamic garment mesh solves the elbows and joins the cuffs while driving.

Install the locked development dependencies in this directory with `npm ci`. The tools have been tested with Node 25, Blender 5.2 and FFmpeg 9 with libwebp. Run the following from the repository root. Set `BLENDER` and `FFMPEG` if those executables are outside your path.

```sh
npm --prefix tools/coast run vendor
node tools/coast/graphics.mjs
RAYS=256 node tools/coast/garage.mjs
node --test tests/*.test.*
```

Run `node tools/coast/garage.mjs --check` to rebuild all three cars and compare the packed meshes and paint table byte for byte without overwriting game data. The comparison expects the same build tools and 256 rays.

Set `BLEND_FILE` to a temporary .blend path to inspect the panels in Blender. The Blender materials are swatches. The custom paint, transparent lettering, lights, glass and pose are finished in the game. `RAYS=0` is a fast shape preview that omits the occlusion bake. The final asset tests require the full bake.

The hero, grid and distant meshes share one finish table. Keep `-vtf` in the packer options. The second glTF UV channel stores a material ID and ambient visibility. Quantising that channel together with the graphics UVs can lose an entire finish. Changes to simplification can also delete small brake lights. Tests decode all three meshes with the actual game loader.

## Surfaces

The converted files are under `coast/media`. To rebuild, use a temporary source cache outside the repository. The manifest pins the original files and their checksums. Artists and licences are listed in [credits](../../coast/CREDITS.md).

```sh
cache="$(mktemp -d)"
node tools/coast/sources.mjs "$cache"
node tools/coast/textures.mjs "$cache"
node tools/coast/imprint.mjs
node tools/coast/elevate.mjs
```

The hills are built around the road. `elevate.mjs` samples the surface every two metres, calculates shared triangle splits and checks clearance against the road from barrier to barrier. Set `ART` to an existing temporary directory to also write a survey map. The compressed file stores elevation differences at 1/32 m and a split mask. Grounded objects use the final rendered triangles. The ocean uses the same survey for depth, distance to shore and the direction of breaking waves.

## Dynamics

Run `node tools/coast/measure.mjs` for a standing launch, stopping distance and lap test. Use `node tools/coast/impacts.mjs 10000` for the longer impact test. These are numerical checks of a fictional vehicle. The reference driver uses throttle, brake and rack commands through the same vehicle integrator. The racing line is an offline optimization in `optimize.mjs`.

## Architecture

`node tools/coast/city.mjs` builds all districts. Pass a name such as `gate` to rebuild one. Rebuild the survey first if a footprint changes. The studio kit uses local forward, up and right axes in metres, as in the suspension code. Named batches control the visibility of close detail and its participation in sunlight, car reflections and water reflections.

The script compiles a small C++20 sky visibility baker in a temporary directory, using `CXX` or `c++`. The baker builds a binary hierarchy of triangle bounds and samples the cosine-weighted hemisphere of each face corner. It writes one visibility byte per sample. The default is 96 rays. `VIS=0` is for temporary geometry checks only. No native code, build tool or external service is required to play.

`scene/pack.mjs` snaps positions and texture coordinates to a power-of-two grid, encodes the geometry and per-corner materials with meshoptimizer, then compresses the package. `coast/world/parcels.mjs` decodes the same bytes over HTTP or in the offline file. The bridge suspender cables are separate strips. A fragment shader integrates their width across a pixel to avoid gaps in distant views.
