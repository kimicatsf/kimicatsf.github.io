// Photo rally. Stations are metres around the closed course, not
// coordinates in the hand-drawn route on the front of the programme.
import { delta, wrap } from './math.mjs';
export const sights = [
  {
    id: 'pit',
    name: 'A reserved space',
    place: 'Pit lane',
    s: 880,
    before: 40,
    after: 36,
    clue: 'Look right on the grid. Find my number and my name above the garage doors.',
    line: 'I left the door open. I might want to go back out.',
    caption: 'Garage 77',
  },
  {
    id: 'gate',
    name: 'Two red ears',
    place: 'Golden Gate',
    s: 1090,
    before: 132,
    after: 95,
    clue: 'Before the bridge, look up to your left. Fit the two tips of the nearest red tower in one picture.',
    line: 'I’ll take the left one. You can scratch the right.',
    caption: 'Golden Gate Bridge',
  },
  {
    id: 'eyes',
    name: 'Night shift',
    place: 'The skyline',
    s: 1843,
    before: 77,
    after: 71,
    clue: 'In Blue hour, look across the bay. Zoom way in on the face at the top of the tallest building.',
    line: 'That light in the window at 3 a.m.? Me, every single time.',
    caption: 'Blue hour',
  },
  {
    id: 'flags',
    name: 'Four little letters',
    place: 'Aquatic Park',
    s: 1964,
    before: 42,
    after: 30,
    clue: 'Look above the white bathhouse on your left. Fit all four flags on the same mast in the frame.',
    line: 'Kilo. India. Mike. India. The sailors know my name.',
    caption: 'Aquatic Park',
  },
  {
    id: 'clock',
    name: 'Dinner time',
    place: 'Ferry Building',
    s: 2243,
    before: 81,
    after: 51,
    clue: 'Find the clock face high above Market Street on the right. My birthday tells you the time.',
    line: 'Seven past seven. I was born on July 7. I ate again at 7:08.',
    caption: 'Ferry Building',
  },
  {
    id: 'keeper',
    name: 'Caught looking',
    place: 'Point Bonita',
    s: 3460,
    before: 46,
    after: 51,
    clue: 'On the gravel, find the yellow raincoat on the lighthouse stairs to the left. Who’s watching whom?',
    line: 'We both saw a bird. We’ve been here for three hours.',
    caption: 'Point Bonita',
  },
  {
    id: 'shelf',
    name: 'Room for two',
    place: 'Nob Hill',
    s: 210,
    before: 19,
    after: 25,
    clue: 'Back on asphalt, check the little park on the left. Two friends have claimed the same stack of books.',
    line: 'Teddy said we couldn’t both fit on one shelf. I sat on his head.',
    caption: 'One Shelf',
  },
];

export function directions(road, s, i) {
  const site = sights[i],
    away = delta(s, site.s, road.length);
  const here = away <= site.before && away >= -site.after;
  const missed = away < -site.after && away >= -site.after - 67;
  return { site, here, missed, metres: here ? 0 : missed ? -away : wrap(site.s - s, road.length) };
}
// Follow course order, skipping captured scenes. Keep the current
// subject when it is the only missing photograph.
export function nextStop(photos, after = -1) {
  for (let n = 1; n <= sights.length; n++) {
    const index = (after + n) % sights.length;
    if (!photos[index]) return index;
  }
  return -1;
}

// A slot holds only a local 3:2 print. Picture data uses its own keys so
// that writes to best times cannot stall while serializing the album.
const prefix = 'kimi.coast.photo.2.';
export const maxBytes = 327680;
export function printable(image) {
  return (
    typeof image === 'string' &&
    image.length >= 144 &&
    image.length <= maxBytes &&
    image.startsWith('data:image/jpeg;base64,/9j/') &&
    !/[^A-Za-z0-9+/=]/.test(image.slice(23))
  );
}
export class Album {
  constructor(area) {
    this.area = area;
    this.local = !!area;
    this.photos = sights.map(({ id }) => {
      try {
        const src = area?.getItem(prefix + id);
        return printable(src) ? src : null;
      } catch {
        this.local = false;
        return null;
      }
    });
    this.pin = -1;
    this.selected = Math.max(0, nextStop(this.photos));
  }
  get count() {
    return this.photos.filter(Boolean).length;
  }
  get full() {
    return this.count === sights.length;
  }
  get active() {
    return this.pin >= 0;
  }
  get site() {
    return sights[this.selected];
  }
  commit(index, image) {
    if (!Number.isInteger(index) || !sights[index] || !printable(image)) return false;
    this.photos[index] = image;
    if (this.area)
      try {
        this.area.setItem(prefix + sights[index].id, image);
      } catch {
        this.local = false;
      }
    return true;
  }
  follow(index) {
    this.pin = index;
    if (this.active) this.selected = index;
  }
}
