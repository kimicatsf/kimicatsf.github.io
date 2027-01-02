import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Circuit } from '../../coast/core/ground.mjs';
import { decodeTerrain } from '../../coast/world/height.mjs';
import { Town } from './scene/kit.mjs';
import { pack } from './scene/pack.mjs';
import { bakeVisibility } from './scene/ambient.mjs';
import { eastSlope } from './scene/heights.mjs';
import { stalls } from './scene/produce.mjs';
import { merchants } from './scene/merchants.mjs';
import { pier } from './scene/pier.mjs';
import { slopeContacts } from './scene/neighbors.mjs';
import { aquaticPark } from './scene/bathers.mjs';
import { quayShade } from './scene/gathering.mjs';
import { promenade } from './scene/promenade.mjs';
import { starWheel } from './scene/observation.mjs';
import { hall } from './scene/ferry.mjs';
import { drawBay } from './scene/bay.mjs';
import { traffic } from './scene/commuters.mjs';
import { drawGate } from './scene/gate.mjs';
import { drawPortal } from './scene/portal.mjs';
import { drawFort } from './scene/fort.mjs';

import { drawSteiner } from './scene/steiner.mjs';
import { terraces } from './scene/veranda.mjs';
import { flats, murals } from './scene/edwardian.mjs';
import { transit } from './scene/california.mjs';
import { skyline } from './scene/upland.mjs';
import { gardens } from './scene/streetGarden.mjs';
import { oneShelf } from './scene/shelf.mjs';
import { drawGrid } from './scene/grid.mjs';
import { paddock } from './scene/paddock.mjs';
import { timingTower } from './scene/scoring.mjs';
import { grandstands } from './scene/stands.mjs';
import { crowd } from './scene/attendance.mjs';
import { logistics } from './scene/transport.mjs';
import { response } from './scene/service.mjs';
import { facilities } from './scene/amenities.mjs';
import { presidio } from './scene/presidio.mjs';
import { beacon } from './scene/lighthouse.mjs';
import { rally, transponders } from './scene/rally.mjs';
import { markers } from './scene/signals.mjs';
import { finishBoards } from './scene/finish.mjs';
import { trackOfficials } from './scene/posts.mjs';
import { launch } from './scene/catamaran.mjs';
import { floatplane } from './scene/floatplane.mjs';
import { regatta } from './scene/sloop.mjs';
const folder = new URL('../../coast/media/', import.meta.url);
const terrain = decodeTerrain(gunzipSync(readFileSync(new URL('headlands.bin', folder))));
const road = new Circuit();
const jobs = {
  gate: [drawGate, drawFort, traffic],
  portal: [drawPortal],
  bay: [drawBay],
  ferry: [hall],
  midway: [starWheel],
  promenade: [promenade, quayShade, aquaticPark],
  pier: [pier],
  fans: [crowd],
  shipping: [launch, regatta, floatplane],
  posts: [trackOfficials],
  signals: [markers, rally, transponders],
  stages: [finishBoards],
  lantern: [beacon],
  presidio: [presidio],
  transport: [logistics, response, facilities],
  stands: [grandstands],
  scoring: [timingTower],
  paddock: [paddock],
  grid: [drawGrid],
  square: [oneShelf, gardens],
  uptown: [skyline],
  california: [transit, slopeContacts],
  steiner: [drawSteiner, flats, murals, terraces],
  market: [merchants, stalls, eastSlope],
};
const selected = process.argv.slice(2);
for (const [name, builders] of Object.entries(jobs)) {
  if (selected.length && !selected.includes(name)) continue;
  const town = new Town(road, terrain);
  for (const builder of builders) builder(town);
  console.log(name);
  const samples = Number(process.env.VIS ?? 96);
  if (samples) bakeVisibility(town.batches, samples);
  await pack(town, new URL(name + '.bin', folder));
}
