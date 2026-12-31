/* Three re-playable Time Trial runs, encoded the same way as a visitor's GP77 code.
   A physics change must be checked against these recordings. The import tests verify
   both the finish and the displayed millisecond for each run. */
(() => {
  'use strict';
  const GP = KimiGP;
  const family = [
    {
      id: 'sunny',
      name: 'Sunny',
      note: 'Dad',
      number: 17,
      time: 62506,
      code: 'GP77-AU0dK_QAAOIksAXhCeAEkgWhBbAFgg-QBaEFoArCBdAF0QTABfodEuAEqBQQsgWoChChCrIKgAXRBNAFsV2wBYEasAWyBeAE8Qr4BBDiBKAF0QSyBZoFEuAJ4QSwBZIK0ArYCRDYKRDBBdAEwjTQBZEFsAXyBNAFugUS0AqxCsAFkgWwBYJRoAWRBYAF0SmgCsIFoAWRD8AF-C0Q4gnQBNEE4gTgCcIVsAXRBA',
    },
    {
      id: 'kiki',
      name: 'Kiki Dee',
      note: 'Mom',
      number: 22,
      time: 58412,
      code: 'GP77-AWIbLOQAAJgEEKIE0ATYBBDxA7IJoAmRFuAEgSPgBMIZ4ASBBKAEognoCBCYBBCxCLAEsgjYCBDBBIkEEbAI6AwQuBAQuAgQoQSYBBD6AxKwBOgMEMEEwASIFhDxDIAIggTxCNAEyB0QohGgCMIJ6AQQmAQQyBYQ0RWQCYIN0ASYCRDyEbAEsgyQBNIU0ATRFeII8AyxCPAI4gTwCJEJkgSgBLEI0ATCBLAEsQ2wBLIEgATBBLII8QjACNIM0ATxCOAEmA0QiB8QghHACLgWEJII4AQ',
    },
    {
      id: 'oscar',
      name: 'Oscar',
      note: 'The original 77',
      number: 77,
      time: 54829,
      code: 'GP77-AbQZLdYACBDyGMAC6gIS0QKwBZEI0gKhBaAFogiRBeAF0gKAA9EFwgLZBRHACtICwQWiDoAD0gLQBcEC0ALiAuoCEvEH4gXgB_IC6gIS0ALhApAI0gLgAoEDoAjxAtIF4QKIAxDyD4ADwgWxBfIFgAOBCPIC2QIRwAWBA8ACoQXgBfIC0ALBAvAC8QXgAsII4QLiAsEFogWxBcAF8gKBA_gCELEFwgWKExKQBeECwgXwArEK-QIR8AKhCPACsQWiBfEF8ALxAuIC0ALxAoID0AXyArEF8gKQBeEC0gLhAtkCEfICkAjiBfAC6A0QsgLAAvECkgXgAtEC6AIQ8g_AAoED4gLwBYED4gLgBagFENIC0AXyB8ECwAWCA9AC4QLSAtAC0QLwAvEC8AKRCMAC6gISwQWSBdAFsQjgCuIC4AKBA-IC0AKoCBDhAuIC8QeyBckCEbAF8gKhBdIC8ALCBcACggPQArIFgAPCC8ACgQPgAuEK0AI',
    },
  ];
  const readFamily = (ids) => family.map((e) => e.id).filter((id) => Array.isArray(ids) && ids.includes(id));
  const revealed = (wins, entry) => entry.id !== 'oscar' || (wins.includes('sunny') && wins.includes('kiki'));
  function raceFamily(track, wins, entry) {
    if (!revealed(wins, entry)) return null;
    const guest = GP.unpackGhost(track, entry.code);
    if (!guest || GP.milliseconds(guest.time) !== entry.time) return null;
    return { ...guest, family: entry };
  }
  function markFamily(wins, race) {
    const entry = race.family;
    if (!entry || !race.done || !race.event.trial || !revealed(wins, entry) || wins.includes(entry.id))
      return false;
    if (GP.milliseconds(race.time) >= entry.time) return false;
    wins.push(entry.id);
    return true;
  }
  function familyGrid(wins, onRace) {
    const grid = document.getElementById('family-grid');
    grid.replaceChildren();
    for (const entry of family) {
      const button = document.createElement('button');
      const done = wins.includes(entry.id),
        hidden = !revealed(wins, entry);
      button.className = 'family-car ' + entry.id + (done ? ' won' : '');
      button.disabled = hidden;
      const action = hidden ? 'lock' : done ? 'check' : 'arrow';
      const icon = (id) =>
        '<svg class="glyph" aria-hidden="true" viewBox="0 0 24 24"><use href="#i-' + id + '"/></svg>';
      const face = '<span class="race-patch">' + (hidden ? '?' : entry.number) + '</span>';
      const identity = hidden ? 'Mystery cat' : entry.name;
      const hint = hidden ? 'Beat both parents' : entry.note;
      const clock = hidden ? '' : GP.timeText(entry.time / 1000);
      button.innerHTML =
        face +
        '<span class="family-name">' +
        identity +
        '<small>' +
        hint +
        '</small></span>' +
        '<span class="family-time">' +
        clock +
        '</span>' +
        icon(action);
      button.setAttribute(
        'aria-label',
        hidden
          ? identity + '. ' + hint
          : 'Race ' + entry.name + ', ' + hint + ', ' + clock + (done ? '. Already beaten' : '')
      );
      button.addEventListener('click', () => onRace(entry));
      grid.append(button);
    }
    document.getElementById('family-note').textContent = !revealed(wins, family[2])
      ? 'Race Kimi’s parents to meet a mystery cat.'
      : wins.includes('oscar')
        ? 'You beat the whole family! Snow leopard is in your garage.'
        : 'Before I was Kimi, I was Oscar. Beat me to win the Snow leopard paint.';
  }
  Object.assign(GP, { family, readFamily, raceFamily, markFamily, familyGrid });
})();
