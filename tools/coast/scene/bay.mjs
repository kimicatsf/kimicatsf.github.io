import { market, skyline, works } from './financial.mjs';

import { crossing } from './crossing.mjs';
import { peninsula } from './peninsula.mjs';
export function drawBay(town) {
  market(skyline(town, 'Financial District').pivot(0, 0, 239));
  works(town);
  peninsula(town);
  crossing(town);
}
