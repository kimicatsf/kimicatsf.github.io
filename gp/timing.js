/* Timing sheets are assembled once per finish, outside the render path. */
(() => {
  'use strict';
  const GP = KimiGP;
  const el = (id) => document.getElementById(id);
  const ms = GP.milliseconds;
  // Difference of displayed cumulative times keeps the printed sectors additive.
  const sectors = (race) => race.splits.map((t, i) => ms(t) - ms(race.splits[i - 1] || 0));
  function readSectors(data) {
    return GP.events.map((event, i) =>
      [0, 1, 2].map((j) => {
        const n = data?.[i]?.[j];
        return Number.isInteger(n) && n > 0 && n < 300000 ? n : 0;
      })
    );
  }
  function recordSectors(profile, race) {
    const best = profile.sectors[race.mode];
    for (const [i, time] of sectors(race).entries()) if (!best[i] || best[i] > time) best[i] = time;
  }
  function cell(tr, content, title = false) {
    const td = document.createElement(title ? 'th' : 'td');
    if (title) td.scope = 'row';
    td.textContent = content;
    tr.appendChild(td);
    return td;
  }
  function row(body) {
    const tr = document.createElement('tr');
    body.appendChild(tr);
    return tr;
  }
  function showTimes(profile, race) {
    const trial = race.event.trial;
    el('race-summary').classList.toggle('solo', !!trial);
    el('positions').hidden = !!trial;
    el('timing-event').textContent = race.event.title + '  /  ' + GP.timeText(race.time);
    if (!trial) {
      const body = el('classification');
      body.replaceChildren();
      const places = race.standings();
      for (const [i, driver] of places.entries()) {
        const tr = row(body);
        const hero = driver.number === '77';
        if (hero) tr.className = 'driver';
        cell(tr, i + 1);
        const td = cell(tr, driver.name, true);
        const tag = document.createElement('span');
        const paint = GP.liveries[hero ? profile.skin : driver.paint];
        tag.style.backgroundColor = '#' + paint.trim.toString(16).padStart(6, '0');
        tag.textContent = driver.number;
        td.prepend(tag);
        const gap = ms(driver.time) - ms(places[0].time);
        cell(tr, !Number.isFinite(gap) ? '—' : i ? '+' + (gap / 1000).toFixed(3) : GP.timeText(driver.time));
      }
    }
    const times = el('sectors');
    times.replaceChildren();
    const zones = ['Golden Gate', 'The Tip', 'Waterfront'];
    if (race.reverse) zones.reverse();
    for (const [i, value] of sectors(race).entries()) {
      const tr = row(times),
        best = profile.sectors[race.mode][i];
      cell(tr, zones[i], true);
      if (value === best) tr.className = 'fastest';
      cell(tr, (value / 1000).toFixed(3));
      cell(tr, (best / 1000).toFixed(3));
    }
    const stats = el('stats');
    stats.replaceChildren();
    for (const [name, value] of [
      ['Top speed', GP.speedText(race.topSpeed, profile.mph) + (profile.mph ? ' mph' : ' km/h')],
      ['Air time', race.airtime.toFixed(2) + ' s'],
      ['Cat twists', race.flips],
      ['Drift boosts', race.drifts],
      ['Best combo', race.bestStreak + ' fish'],
    ]) {
      const div = document.createElement('div');
      const dt = document.createElement('dt'),
        dd = document.createElement('dd');
      dt.textContent = name;
      dd.textContent = value;
      div.append(dt, dd);
      stats.appendChild(div);
    }
  }
  Object.assign(GP, { sectors, readSectors, recordSectors, showTimes });
})();
