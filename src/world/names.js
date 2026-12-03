// Regiments that earn a name (specs/DELIGHT.md 1). A regiment of yours, or of a house's, that comes through
// its third battle is named for where it was raised and what it is: "The Rookdale Spears". The name takes
// the place of "Levy spearmen" everywhere, because it is the regiment's `name`; the mark `called` (economy.js
// MARKS) keeps it apart from other men and travels with it through villages, garrisons, armies, hosts, the
// ban's roster and saves. `plain` is what it was called before, and `born` where it was raised: both travel
// with it too, but neither keeps units apart. No two regiments ever bear one name (w.namesGiven). Militia of
// the village's own people, hired companies, outlaws, engines and the north earn none.
// One sweep (earnNames) does the naming, whatever kind of fight it was: the world runs it every second and
// right after a fight of yours (for the battle's report). The world remembers three of each newly named (folk.js). A village's memory of one stood down: names-kept.js.
import { TYPES } from '../battle.js';
import { FACTIONS } from './world.js';
import { lostIt } from './names-kept.js';
export { lostIt };

export const EARN = 3;   // battles come through before a regiment is named
// The nouns of each kind, tried in turn; a kind not in the table earns no name.
export const NOUNS = {
  spear: ['Spears', 'Pikes'], serjeant: ['Serjeants', 'Shields'], sword: ['Swords', 'Blades'], maa: ['Men-at-Arms', 'Hammers'],
  archer: ['Bows', 'Arrows'], yeoman: ['Longbows', 'Yeomen'], crossbow: ['Crossbows', 'Bolts'], cav: ['Horse', 'Riders'],
  lightcav: ['Outriders', 'Scouts'], knight: ['Knights', 'Lances'], militia: ['Billmen', 'Staves'], household: ['Guard', 'Household'],
};

// A place as it goes into a name: "Rookdale Castle" and "Market Rookdale" are both Rookdale.
export const placeWord = name => (name || 'Marcher').replace(/^The Gate of |^Market | (Castle|Abbey|Hold|Market|War Camp|Camp)$/g, '');

const AGAIN = ['', 'Old ', 'Second ', 'Third ', 'Fourth ', 'Fifth ', 'Sixth '];
// The first name for a regiment of `key` raised at `born` that nobody has ever borne.
export function nameFor(taken, born, key) {
  const where = placeWord(born), nouns = NOUNS[key];
  if (!nouns) return null;
  for (let n = 0; ; n++) {
    const more = AGAIN[n] ?? `${n}th `;
    for (const noun of nouns) {
      const name = `The ${more}${where} ${noun}`;
      if (!taken.has(name)) return name;
    }
  }
}

// A name inside a sentence: "Enemy Rookdale Spears", "the Rookdale Spears".
export const midName = name => name.replace(/^The /, 'the ');

const housed = side => side === 0 || (side !== null && side !== undefined && !!FACTIONS[side] && !FACTIONS[side].bandit && !FACTIONS[side].invader);

// Every regiment of the world that can bear a name, as { u, key, side, at, army, reg }: armies' units, garrisons, and the
// regiments standing in your villages (a village's attackers are named once they are on the road again).
export function regiments(w) {
  const out = [];
  for (const a of w.armies) if (!a.gone && !a.wagon) for (const u of a.units) out.push({ u, key: u.key, side: a.side, at: a.at && !a.path.length ? a.at : { x: a.x, z: a.z }, army: a });
  for (const p of w.pois) {
    for (const u of p.garrison || []) out.push({ u, key: u.key, side: p.owner, at: p });
    for (const r of p.town?.battle.regs || []) if (r.side === 0 && !r.gone && !r.routing && r.alive > 0 && !r.T.person) out.push({ u: r, key: r.T.key, side: p.town.hostile ? 0 : p.owner, at: p, reg: r });
  }
  return out;
}

const countOf = x => (x.reg ? x.reg.alive : x.u.count) || 0;

// Takes the name back off a unit (the smaller part of a regiment that was split).
export function unname(u) {
  if (u.plain) u.name = u.plain;
  delete u.called;
  delete u.plain;
}
// A regiment split in two (a garrison sliced, an army at its cap, the ban part-called): the name goes
// with the larger part, and `leave` loses it unless it is the larger.
export function splitName(stay, leave) {
  if (!stay.called || stay.count <= 0) return;
  if (leave.count > stay.count) unname(stay); else unname(leave);
}

// Names every regiment that has earned one. `where` is the place of the fight just fought, when it is known;
// else the nearest place to the men. Returns what was newly named: [{ name, side, where, plain }].
export function earnNames(w, where = null) {
  const list = regiments(w);
  const taken = new Set(w.namesGiven ||= []);
  const named = new Map(), fresh = [];
  for (const x of list) {
    const u = x.u;
    if (TYPES[u.key]?.giant) continue;   // (a giant is no company of the realm's: he earns no name)
    if (u.called) {
      taken.add(u.called);
      const first = named.get(u.called);
      // (every split says who keeps the name: two bearing one is a fault, said aloud and put right)
      if (first) {
        const [keep, lose] = countOf(first) >= countOf(x) ? [first, x] : [x, first];
        console.warn(`[names] two regiments called ${u.called}: the smaller (${countOf(lose)} men) loses it`);
        named.set(u.called, keep);
        unname(lose.u);
      } else named.set(u.called, x);
      continue;
    }
    if (!NOUNS[x.key] || !housed(x.side) || TYPES[x.key]?.militia) continue;
    u.born ||= x.at.name || w.nearName(x.at);
  }
  for (const x of list) {
    const u = x.u;
    if (u.called || !NOUNS[x.key] || !housed(x.side) || (u.battles || 0) < EARN || countOf(x) < 1) continue;
    if ((u.lostBattle ?? -1) >= u.battles) continue;   // (the last battle was lost or fled)
    const name = nameFor(taken, u.born, x.key), plain = u.name, at = where || x.at.name || w.nearName(x.at);
    // (men of it lying wounded follow the same army: they are the same regiment, and take the name too)
    for (const hurt of x.army?.wounded || []) if (hurt.key === u.key && hurt.name === plain && !hurt.called) Object.assign(hurt, { name, called: name, plain, born: u.born });
    Object.assign(u, { name, called: name, plain });
    taken.add(name);
    w.namesGiven.push(name);
    fresh.push({ name, side: x.side, where: at, plain, x });   // (x: the regiment, for folk.js)
    if (x.side === 0) {
      w.chron(`${name} earned their name at ${at}.`, { named: name });
    } else if (x.army ? x.army.visible : x.at.visible) {
      w.log(`The ${FACTIONS[x.side].short} men who fought at ${at} are called ${midName(name)} now.`, 2);
    }
  }
  // The news says it once for each place: one line for one regiment, one for several together.
  const mine = fresh.filter(n => n.side === 0);
  for (const at of new Set(mine.map(n => n.where))) {
    const here = mine.filter(n => n.where === at);
    w.log(here.length === 1 ? `${here[0].name} earned their name at ${at}.` : `${COUNTS[here.length] || here.length} regiments earned their names at ${at}.`);
  }
  return fresh;
}
const COUNTS = [, , 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
