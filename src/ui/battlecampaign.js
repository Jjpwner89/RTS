// What the campaign knows that a battle screen shows: who leads each side, and, once it is over, who was taken,
// who fell and what was won. Read only; the rules are the world's.
import { FACTIONS } from '../world/world.js';
import { faceOf } from '../world/realm.js';
import { personOf, held } from '../world/people.js';
import { lordName } from '../world/captains.js';
import { ARMOUR_GOOD } from '../economy.js';

const initials = name => String(name).split(' ').filter(w => /^[A-Z]/.test(w)).slice(-2).map(w => w[0]).join('') || '?';

// The face and name at the head of a side: whoever of its riders is a lord, else its first captain, else the house.
function leader(w, battle, side, house, fallback) {
  const R = battle.riders.find(R => R.side === side && R.lord) || battle.riders.find(R => R.side === side && R.captain);
  const p = R && personOf(w, R.person.pid);
  if (p) return { name: p.name === 'You' ? lordName(w, 0) : R.person.name || p.name, face: faceOf(p, w) };
  const H = house === null || house === undefined ? null : FACTIONS[house];
  return { name: fallback || H?.name || 'Them', face: H ? faceOf(H) : initials(fallback || '?') };
}

// The two sides of a fight. `theirs`: the enemy's side number (null for free folk); `names`: what to call each
// if nobody rides with them.
export function banners(w, battle, { theirs, names = [] }) {
  const you = w.houses?.[0] && personOf(w, w.houses[0].lordPid);
  const mine = leader(w, battle, 0, 0, names[0]);
  // (no lord or captain on the field: your own house is still yours)
  if (!battle.riders.some(R => R.side === 0 && (R.lord || R.captain)) && you) mine.face = faceOf(you, w);
  return [mine, leader(w, battle, 1, theirs, names[1])];
}

const stores = w => {
  const out = {};
  for (const p of w.pois) if (p.owner === 0 && p.town) for (const [g, n] of Object.entries(p.town.keep.store)) out[g] = (out[g] || 0) + n;
  return out;
};
// What a field leaves to the winner (world.js loot): armour, shields and arms. Food and building goods move for other
// reasons while the world settles a battle, so they are not counted as won.
const GOOD_ICONS = { shields: 'shields', spears: 'spears', swords: 'swords', bows: 'bows', lances: 'lances',
  [ARMOUR_GOOD.leather]: 'armour-leather', [ARMOUR_GOOD.mail]: 'armour-mail', [ARMOUR_GOOD.plate]: 'armour-plate' };
const GOOD_WORDS = { [ARMOUR_GOOD.leather]: 'leather armour', [ARMOUR_GOOD.mail]: 'mail', [ARMOUR_GOOD.plate]: 'plate' };

// Taken before the world settles the battle: who rode in it, and what you had.
export function before(w, battle) {
  const riders = battle.riders.map(R => ({ pid: R.person.pid, side: R.side })).filter(R => personOf(w, R.pid));
  return { riders, gold: FACTIONS[0].gold, stores: stores(w) };
}

// ... and after: who of them is now held or dead, and what came in.
export function after(w, was, { spoils = true } = {}) {
  const taken = [], fallen = [];
  for (const { pid, side } of was.riders) {
    const p = personOf(w, pid);
    if (!p) continue;
    const face = faceOf(p, w), name = p.name === 'You' ? lordName(w, 0) : p.name;
    if (!p.alive) fallen.push({ face, tip: `${name} fell` });
    else if (held(w, p) !== null) taken.push({ face, tip: side === 0 ? `${name}: a prisoner of ${FACTIONS[held(w, p)]?.name || 'the enemy'}` : `${name}: yours to ransom or hold` });
  }
  if (!spoils) return { taken, fallen, won: null };
  const now = stores(w);
  const goods = Object.entries(now).map(([g, n]) => [g, Math.floor(n - (was.stores[g] || 0))]).filter(([g, n]) => n > 0 && GOOD_ICONS[g])
    .map(([g, n]) => [GOOD_ICONS[g], n, GOOD_WORDS[g] || g]);
  return { taken, fallen, won: { gold: Math.floor(FACTIONS[0].gold - was.gold), goods } };
}
