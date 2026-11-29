// A village's memory of a named regiment stood down (specs/DELIGHT.md 1; the naming itself: names.js).
// The next levy of that kind raised there takes the name up again while at least half the men who stood
// down with it are among it. town.oldNames: [{ key, name, born, men, battles }]; those men carry villager.of.
// No imports: the village (economy.js) uses it.

export function remember(town, r, men) {
  if (!r.called || !r.levy || !men.length) return false;
  town.oldNames = (town.oldNames || []).filter(o => o.name !== r.called);
  town.oldNames.push({ key: r.levy, name: r.called, born: r.born || null, men: men.length, battles: r.battles || 0 });
  for (const v of men) v.of = r.called;
  return true;
}

// Which remembered name a new levy of `key` made of `men` would take up, if any.
export function takesUp(town, key, men) {
  return (town.oldNames || []).filter(o => o.key === key)
    .find(o => men.filter(v => v.of === o.name).length * 2 >= o.men) || null;
}

// Units that lost the battle just counted, or ran from it: it earns them no name (names.js earnNames; QC,
// 2026-11-28: a regiment was named for a lost fight). The next battle they come through can.
export const lostIt = units => { for (const u of units || []) u.lostBattle = u.battles || 0; };
