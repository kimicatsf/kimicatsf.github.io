import { placards } from './supporters.mjs';
import { neighborhood } from './neighbors.mjs';
import { parkCode } from './bathers.mjs';
import { promenadeGuests } from './gathering.mjs';
import { positions } from './posts.mjs';
import { fieldTeam } from './serviceSite.mjs';
import { terraces, seatSites } from './stands.mjs';

import { teamsAtWork, bayPlace } from './trackTeam.mjs';
import { spectator, paddockCat, headwear } from './fan.mjs';
import { randomStream } from '../../../coast/core/math.mjs';

function seated(road) {
  const rng = randomStream(7077707);
  const areas = [];
  for (const { blocks } of terraces(road)) {
    for (const block of blocks) {
      const seats = [];
      const busy = 0.827 + 0.143 * rng();
      let group = 0,
        remaining = 0;
      seatSites(block, (f, k, j) => {
        if (k === 0 || !remaining) {
          group = rng() < busy ? 1 : 0;
          remaining = 1 + Math.floor(rng() * 3);
        }
        remaining--;
        if (!group || rng() < 0.026 + j * 0.0029) return;
        const [x, y, z] = f.o;
        seats.push([x, y, z, Math.atan2(f.F[2], f.F[0])].map((n) => Math.round(10000 * n) / 10000));
      });
      areas.push(seats);
    }
  }
  return areas;
}
function flagstaffs({ road, land }) {
  const row = [];
  const rng = randomStream(201907);
  function put([x, y, z], design, pole, w, h, d) {
    row.push({ x, y, z, design, pole, w, h, d, phase: rng() * 6.283 });
  }
  function shore(s, out, design, pole = 6.72, w = 3.3) {
    const q = road.at(s, out);
    put([q.px, land.at(q.px, q.pz) - 0.12, q.pz], design, pole, w, w * 0.604, 0.056);
  }
  for (let i = 0; i < 7; i++)
    put(bayPlace(road, i).pos(2.71, 9.236, 0), [15, 16, 7, 1, 7, 16, 15][i], 5.89, 3.6, 2.08, 0.048);
  for (let i = 0; i < 4; i++) shore(733 + i * 7.9, -17.3, [15, 16, 7, 15][i], 7.71);
  for (let i = 0; i < 3; i++) shore(913.4 + i * 14.31, -13.16, [7, 15, 16][i], 6.54, 3.04);
  for (let i = 0; i < 4; i++) shore(970 + i * 5.61, 19.48, [15, 16, 7, 15][i], 7.2);
  parkCode(road, put);
  return row;
}
export function crowd(town) {
  const seats = seated(town.road);
  const crews = teamsAtWork(town);
  fieldTeam(town.road, (group) => {
    crews.push(
      group.map(([p, job, id]) =>
        [...p.o, Math.atan2(p.F[2], p.F[0]), job, id].map((v) => Math.round(v * 1e4) / 1e4),
      ),
    );
  });
  for (const { crew } of positions(town.road)) crews.push(crew);
  for (let i = 0; i < 5; i++) {
    const origin = [0, -30 - 5 * i, 0];
    const flags = {
      rig: 'seat',
      level: i,
      origin,
      seats: i === 0 ? seats : undefined,
      crews: i === 0 ? crews : undefined,
      poles: i === 0 ? flagstaffs(town) : undefined,
      quay: i === 0 ? [...promenadeGuests(town.road).sections, ...neighborhood(town.road).groups] : undefined,
      ambient: 0.686,
      smooth: true,
    };
    const p = town.batch('Spectators ' + i, flags).pivot(...origin);
    spectator(p, i);
  }
  for (let i = 0; i < 5; i++) {
    const origin = [0, -61 - i * 5, 0];
    const q = town.batch('Pit crew ' + i, { rig: 'crew', origin, level: i, ambient: 0.719, smooth: true });
    paddockCat(q.pivot(...origin), i);
  }
  for (let level = 0; level < 3; level++) {
    const origin = [0, -84 - 4 * level, 0];
    headwear(
      town
        .batch('Headwear ' + level, { rig: 'headwear', level, origin, ambient: 0.707, smooth: true })
        .pivot(...origin),
      level + 1,
    );
  }
  // Only the skull meshes read artist UVs. The other fabrics use
  // a bind-space weave. Discard face-projected unused coordinates so
  // the packer can share their smooth edges and stitch adjacent faces.
  for (const { flags, ink, uv } of town.batches) {
    if (flags.rig !== 'seat' && flags.rig !== 'crew' && flags.rig !== 'headwear') continue;
    for (let i = 0; i < ink.length / 9; i++) {
      const joint = ink[i * 9 + 4],
        slot = ink[i * 9 + 5];
      if (joint !== 2 || ![1, 5, 11, 14].includes(slot)) uv[2 * i] = uv[2 * i + 1] = 0;
    }
  }
  placards(town);
}
