// Villagers with names (specs/V2_8_NAMED_VILLAGERS.md). An ordinary villager has a name and a trade when clicked and
// nothing is saved for him: both come from the place and his slot (Town.addVillager). Nothing here draws from the
// world's random stream or a village's: every roll is a hash.
//
// A remembered person is a person of kind 'folk' (people.js), made only at a deed the game saw: he held his village,
// fled to it, or stood with a regiment when it earned its name. His record says where he is: with a named regiment
// (`reg`), marched with an unnamed one and not seen home (`away`), or neither, at home in `home`. At home in a village
// of yours one of its villagers is him (v.pid, rebuilt and never saved). His history is `deeds`, facts only, put into
// words when shown (deedText).
import { addPerson, roll, MEN, WOMEN_NAMES, SURNAMES, VASSAL_SURNAMES } from './people.js';
import { regiments, midName } from './names.js';
import { yearName } from './yearpage.js';
import { compass, HALL } from '../economy.js';

export const FOLK_T = {
  women: 0.5,        // share of ordinary villagers named as women
  perReg: 3,         // remembered men kept in a named regiment
  perPlace: 6,       // remembered people kept per home place
  max: 150,          // remembered records in the whole world
  deeds: 6,          // deeds kept on one record (the first always kept)
  cardDeeds: 4,      // deeds shown on the card
  namesOnLine: 3,    // names on a line before "and N more"
  lostAfter: 60,     // seconds a named regiment is unseen before its men went home with it, or are lost
  awayMax: 1200,     // seconds away with an unnamed regiment: the `marched` deed, and first to be forgotten
  pickRadius: 1.5,   // metres: how near a click must be to a villager
};

// ---- an ordinary villager: a name and a trade, nothing saved ----

const strHash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
// A number in [0, 1) that is this slot's own, in this place, for purpose k (mulberry32 of a hash of the three).
export function slotHash(placeKey, slot, k) {
  let t = (strHash(`${placeKey}|${slot}|${k}`) + 0x6D2B79F5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const LAST = [...SURNAMES, ...VASSAL_SURNAMES];
// A name from three numbers in [0, 1): his sex, his first name, his surname. { name, sex }.
export function nameFrom(a, b, c) {
  const sex = a < FOLK_T.women ? 'f' : 'm', first = sex === 'f' ? WOMEN_NAMES : MEN;
  return { name: `${first[Math.floor(b * first.length)]} ${LAST[Math.floor(c * LAST.length)]}`, sex };
}
// The name of the villager in `slot` of the place `placeKey` (its id in a campaign, 'village' on town.html).
export const folkName = (placeKey, slot) => nameFrom(slotHash(placeKey, slot, 0), slotHash(placeKey, slot, 1), slotHash(placeKey, slot, 2));

// What each workplace makes of the people in it: the word, and where they are if it is worth saying.
export const TRADES = {
  storehouse: { noun: 'storekeeper' }, woodcutter: { noun: 'woodcutter' }, quarry: { noun: 'stonecutter' }, mine: { noun: 'miner' },
  hunter: { noun: 'hunter' }, farm: { noun: 'farmer', at: b => `at the ${compass(b)} field` }, flax: { noun: 'flax grower' },
  carpenter: { noun: 'carpenter' }, ropemaker: { noun: 'ropemaker' }, smelter: { noun: 'smelter' }, bowyer: { noun: 'bowyer' },
  weaponsmith: { noun: 'weaponsmith' }, armourer: { noun: 'armourer' }, tanner: { noun: 'tanner' }, mill: { noun: 'miller', at: () => 'at the mill' },
  bakery: { noun: 'baker' }, stable: { noun: 'stablehand' }, market: { noun: 'trader', at: () => 'at the market' },
};
const aN = word => `${/^[aeiou]/i.test(word) ? 'an' : 'a'} ${word}`;
const lower = s => s.charAt(0).toLowerCase() + s.slice(1);
const regWords = r => (r.called ? r.called.replace(/^The /, 'the ') : `the ${lower(r.name)}`);

// His trade as the card says it, worked out from what he is doing now. Never stored.
export function tradeOf(town, v) {
  const place = town.placeName || 'the village';
  if (v.state === 'soldier') return `under arms, with ${regWords(v.soldier.reg)}`;
  const job = v.job && TRADES[v.job.kind];
  if (v.state === 'shelter' || v.state === 'flee' || v.state === 'rebel' || v.folk) return `${aN(job ? job.noun : 'villager')} of ${place}`;
  if (v.task?.kind === 'haul' || v.state === 'haul') return 'a carter';
  if (v.state === 'build') return v.site ? `a builder, at the ${v.site.B.name.toLowerCase()}` : 'a builder';
  if (v.state === 'work' && v.job) return job ? `${aN(job.noun)}${job.at ? ` ${job.at(v.job)}` : ''}` : `works at the ${v.job.B.name.toLowerCase()}`;
  return 'a labourer, out of work';
}

// ---- a remembered person ----

// What he did, in words, from the deed's own fields. `year` is the year it happened in, "the second year".
const year = d => yearName(d.at).replace(/^The/, 'the');
export const DEEDS = {
  named: d => `Stood with ${midName(d.reg)} when they earned their name at ${d.place}, in ${year(d)}.`,
  fought: d => `Fought at ${d.place} with ${midName(d.reg)}${d.won ? ', and won' : ''}.`,
  fell: d => `Fell at ${d.place}${d.reg ? ` with ${midName(d.reg)}` : ''}, in ${year(d)}.`,
  held: d => `Held ${d.place} against ${d.foe}, in ${year(d)}.`,
  fled: d => `Came here from ${d.from} when it fell${d.foe ? ` to ${d.foe}` : ''}.`,
  home: d => `Came home to ${d.place} when ${midName(d.reg)} stood down.`,
  marched: d => `Marched from ${d.place} with ${d.reg}, in ${year(d)}.`,
  captain: d => `Made captain of ${d.army} at ${d.place}.`,
};
export function deedText(d) {
  if (!DEEDS[d.k]) { console.warn(`[folk] no words for a deed of kind '${d.k}'`); return ''; }
  return DEEDS[d.k](d);
}

// (a world made up for a check may hold no people at all: nobody is remembered there)
export const folkOf = w => (w.people || []).filter(p => p.kind === 'folk');
const living = w => folkOf(w).filter(p => p.alive);
const byPid = (w, pid) => (pid === undefined || pid === null ? null : living(w).find(p => p.pid === pid) || null);
const atHome = m => !m.reg && !m.away;

// A new record. `deed` is how he came to be remembered.
export function rememberFolk(w, { name, sex, side, home, reg = null, deed, xp = 0 }) {
  const m = addPerson(w, { name, sex, side, home, reg, away: null, seen: null, deeds: [], xp }, 'folk');
  addDeed(w, m, deed);
  return m;
}
// A man no villager stands for (he is inside a regiment on the map, or at home in a place held by numbers): his name by
// the same rule, from his own number's roll.
const newFolk = (w, rec) => rememberFolk(w, { ...nameFrom(roll(w, w.personId, 7001), roll(w, w.personId, 7002), roll(w, w.personId, 7003)), ...rec });

// A deed on his record, newest last. When it is full the second oldest goes: the first is how he came to be remembered.
export function addDeed(w, m, deed) {
  m.deeds.push({ at: Math.round(w.time), ...deed });
  if (m.deeds.length > FOLK_T.deeds) m.deeds.splice(1, 1);
  caps(w, m);
}
function die(w, m, deed) {
  Object.assign(m, { alive: false, reg: null, away: null, seen: null });
  addDeed(w, m, deed);
}

// ---- who is forgotten ----

// Takes a record out of the world (his pid is never used again).
export function forget(w, m) {
  const i = w.people.indexOf(m);
  if (i >= 0 && m.kind === 'folk') w.people.splice(i, 1);
  for (const p of w.pois) for (const v of p.town?.villagers || []) if (v.pid === m.pid) delete v.pid;
}
// The order of forgetting, the same for every cap: the dead whose year has been written, oldest death first; those
// long away; the dead not yet written; then the living with the fewest deeds, the one longest without a new one first.
function standing(w, m) {
  const last = m.deeds.at(-1)?.at ?? 0;
  if (!m.alive) return [last < (w.yearStart?.at ?? 0) ? 0 : 2, last, 0];
  if (m.away && w.time - m.away.since > FOLK_T.awayMax) return [1, m.away.since, 0];
  return [3, m.deeds.length, last];
}
const before = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
// Forgets down to `cap` of `list`, never `keep` (whose deed was just written).
function trim(w, list, cap, keep) {
  const spare = list.filter(m => m !== keep).map(m => [standing(w, m), m]).sort((a, b) => before(a[0], b[0]) || a[1].pid - b[1].pid);
  for (let n = list.length - cap; n > 0 && spare.length; n--) forget(w, spare.shift()[1]);
}
export function caps(w, keep) {
  if (keep.alive && keep.reg) trim(w, living(w).filter(m => m.reg === keep.reg), FOLK_T.perReg, keep);
  if (keep.alive) trim(w, living(w).filter(m => m.home === keep.home), FOLK_T.perPlace, keep);
  trim(w, folkOf(w), FOLK_T.max, keep);
}

// ---- at home ----

const lastReg = m => [...m.deeds].reverse().find(d => d.reg && d.k !== 'marched')?.reg || null;
// One of `men` is him from now: first an old man of his last regiment, then the most seasoned, then the lowest slot.
// That villager has at least his experience; his record never takes the villager's (after a reload the body is any
// body, and a refugee must not come back a veteran).
function attachTo(m, men) {
  const was = lastReg(m);
  const v = men.filter(o => !o.pid).sort((a, b) => (b.of === was && !!was) - (a.of === was && !!was) || (b.xp || 0) - (a.xp || 0) || a.slot - b.slot)[0];
  if (!v) return;
  v.pid = m.pid;
  if ((m.xp || 0) > (v.xp || 0)) v.xp = m.xp;
}
// Every remembered person at home in a village of yours has one of its villagers to be (as far as it has them).
export function attachFolk(w, p) {
  const t = p.town;
  if (!t || t.hostile || t.readOnly || p.owner !== 0) return;
  const here = new Map(living(w).filter(m => m.home === p.id && atHome(m)).map(m => [m.pid, m]));
  const held = new Set();
  for (const v of t.villagers) {
    if (!v.pid) continue;
    if (!here.has(v.pid) || held.has(v.pid)) delete v.pid;
    else held.add(v.pid);
  }
  let spare = null;
  for (const m of here.values()) {
    if (held.has(m.pid)) continue;
    spare ||= t.villagers.filter(v => v.state !== 'soldier' && !v.pid);
    attachTo(m, spare);
  }
}

// ---- what a village sees (Town.deed, set by World.makeTown) ----

// What was seen of a man's regiment when last looked at (rule 4).
const looked = (w, battles, men, at) => ({ battles: battles || 0, men, t: Math.floor(w.time), ...(at ? { at } : {}) });
// The record of villager `v`, made now with `deed` if he had none, or the deed added to it.
function remembered(w, p, v, deed) {
  const m = byPid(w, v.pid);
  if (m) { addDeed(w, m, deed); return m; }
  const rec = rememberFolk(w, { ...folkName(p.id, v.slot), side: p.owner, home: p.id, deed, xp: v.xp || 0 });
  v.pid = rec.pid;
  return rec;
}
export function villageDeed(w, p, town, kind, who, info = {}) {
  if (town.hostile || town.readOnly || p.owner !== 0) return null;
  switch (kind) {
    case 'held': {   // one man of those who fought and lived; `who` is all of them
      const men = [...who].sort((a, b) => a.slot - b.slot);
      if (!men.length) return null;
      const v = men[Math.floor(slotHash(town.placeKey, info.n, 3) * men.length)];
      return remembered(w, p, v, { k: 'held', place: p.name, foe: info.foe }).name;
    }
    case 'fled': {   // the first of those who fled a lost place; `who` is the villager he is
      const taker = info.foe ? { foe: info.foe } : {};
      return remembered(w, p, who, { k: 'fled', place: p.name, from: info.from, ...taker }).name;
    }
    case 'fell': {   // (a levy that bears a name: he fell with it)
      const m = byPid(w, who.pid), reg = who.soldier?.reg.called;
      if (m) die(w, m, { k: 'fell', place: p.name, ...(reg ? { reg } : {}) });
      return null;
    }
    case 'left': {   // gone from the village for good: his record is forgotten
      const m = byPid(w, who.pid);
      if (m) forget(w, m);
      return null;
    }
    case 'moved': {   // sent to another village of yours
      const m = byPid(w, who.pid);
      delete who.pid;
      if (m) { m.home = info.to.id; caps(w, m); }
      return null;
    }
    case 'marched': {   // regiment info.reg leaves the village; `who` are its men
      const r = info.reg;
      for (const v of who) {
        const m = byPid(w, v.pid);
        if (!m) continue;
        delete v.pid;
        m.xp = Math.max(m.xp || 0, r.xp || 0);
        if (r.called) { m.reg = r.called; m.seen = looked(w, r.battles, who.length); caps(w, m); }
        else m.away = { with: r.name, since: w.time };
      }
      return null;
    }
    case 'stoodDown': {   // a regiment's men are villagers here again (disbanded, or marched in as a levy: info.marchedIn)
      const r = info.reg;
      for (const m of living(w)) {
        if (!info.marchedIn && r.called && m.reg === r.called) {
          Object.assign(m, { reg: null, away: null, seen: null, home: p.id, side: p.owner, xp: Math.max(m.xp || 0, r.xp || 0) });
          addDeed(w, m, { k: 'home', place: p.name, reg: r.called });
          if (byPid(w, m.pid)) attachTo(m, who);
        } else if (m.away && m.home === p.id && m.away.with === r.name) {
          m.away = null;
          m.xp = Math.max(m.xp || 0, r.xp || 0);
          attachTo(m, who);
        }
      }
      return null;
    }
    default:
      console.warn(`[folk] ${p.name}: a village told of a '${kind}', which nobody listens for`);
      return null;
  }
}

// ---- a place changing hands, and refugees into a house's place ----

const sideWords = (w, side) => (side === w.bandits ? 'the outlaws' : w.houses[side]?.name || null);
// `p` has changed hands from `was` (World.leave): those at home there stay under the new lord, or, where their own
// side had a place to go to (`kin`), some go with those who fled, by the share that fled.
export function folkMoved(w, p, was, kin, stay, fled) {
  for (const m of living(w).filter(m => m.home === p.id && atHome(m) && m.side === was)) {
    if (kin && fled > 0 && roll(w, m.pid, 7100 + m.deeds.length) < fled / Math.max(1, stay + fled)) {
      m.home = kin.id;
      const foe = sideWords(w, p.owner);
      addDeed(w, m, { k: 'fled', place: kin.name, from: p.name, ...(foe ? { foe } : {}) });
    } else if (p.owner !== null) m.side = p.owner;
  }
}
// The first of a group of refugees into a place held by numbers (`fled`: its eco.fled).
export function folkFled(w, p, fled) {
  const H = w.houses[p.owner];
  if (!H || H.bandit || H.invader) return;
  newFolk(w, { side: p.owner, home: p.id, deed: { k: 'fled', place: p.name, from: fled.from, ...(fled.foe ? { foe: fled.foe } : {}) } });
}

// ---- named regiments ----

const placeId = (w, ...names) => {
  for (const n of names) { const q = n && w.pois.find(p => p.name === n); if (q) return q.id; }
  return w.pois.find(p => p.kind !== 'camp')?.id;
};

// Every named regiment standing anywhere, by name: { men, battles, glory, side, born, place, frozen }. Frozen: in a
// fight that is still being fought, so its losses are not yet counted against it.
export function namedRegiments(w) {
  const out = new Map();
  const add = (u, men, side, place, frozen) => {
    if (!u.called || !(men > 0)) return;
    const R = out.get(u.called);
    if (R) { R.men += men; R.battles = Math.max(R.battles, u.battles || 0); R.frozen ||= frozen; return; }
    out.set(u.called, { name: u.called, men, battles: u.battles || 0, glory: u.glory || 0, side, born: u.born, place, frozen });
  };
  for (const x of regiments(w)) {
    if (!x.u.called) continue;
    const town = x.reg && x.at.town;
    add(x.u, x.reg ? x.reg.alive : x.u.count, x.side, x.at.name || w.nearName(x.at), !!town && !!(x.reg.fought || town.underAttack || town.hostile));
  }
  // (its wounded are its men still)
  for (const a of w.armies) if (!a.gone) for (const u of a.wounded || []) if (u.called) add(u, u.count, a.side, a.at?.name || w.nearName(a), false);
  // (those the sweep for names passes over: men running or besieging in a village)
  for (const p of w.pois) for (const r of p.town?.battle.regs || []) {
    if (!r.called || r.gone || (r.side === 0 && !r.routing && r.alive > 0)) continue;
    add(r, r.alive, r.side === 0 ? p.owner : p.town.attackers.find(g => g.regs.includes(r))?.house ?? null, p.name, true);
  }
  return out;
}

// Won: the regiment came away with a victory to bring home since we last looked (homecoming.js).
const wonSince = (R, t) => !!R.glory && R.glory >= t;

// The regiments just named (names.js earnNames): three of each are remembered. Those among them already remembered
// count toward the three.
export function folkNamed(w, fresh) {
  for (const n of fresh) {
    const x = n.x;
    if (!x) continue;
    const u = x.u, men = (x.reg ? x.reg.alive : u.count) || 0, take = Math.min(FOLK_T.perReg, men);
    const home = placeId(w, u.born, n.where, w.nearName(x.at));
    const town = x.reg ? x.at.town : null;
    const villagers = town ? x.reg.soldiers.filter(s => s.alive && !s.gone && s.villager).map(s => s.villager) : [];
    const joined = town ? villagers.map(v => byPid(w, v.pid)).filter(Boolean)
      : living(w).filter(m => !m.reg && m.away?.with === n.plain && m.home === home && m.side === x.side).slice(0, take);
    const deed = { k: 'named', place: n.where, reg: n.name };
    const seen = () => looked(w, u.battles, men);
    let count = 0;
    for (const m of joined) {
      Object.assign(m, { reg: n.name, away: null, seen: seen() });
      addDeed(w, m, deed);
      count++;
    }
    for (const v of villagers) {
      if (v.pid) { delete v.pid; continue; }
      if (count >= take) continue;
      const m = rememberFolk(w, { ...folkName(town.placeKey, v.slot), side: x.side, home, reg: n.name, deed, xp: v.xp || 0 });
      m.seen = seen();
      count++;
    }
    for (; count < take; count++) newFolk(w, { side: x.side, home, reg: n.name, deed, xp: u.xp || 0 }).seen = seen();
    (w.folkRegs ||= new Map()).set(n.name, { battles: u.battles || 0, t: Math.floor(w.time) });
  }
}

// Once a second, and right after a fight of yours: remembered men in named regiments come through its fights or fall,
// come home when it is stood down, or are lost with it; those away too long are written down as marched; and each
// village of yours gives its remembered a villager to be. `where`: the place of the fight just fought, when known.
export function folkSweep(w, where = null) {
  const regs = namedRegiments(w);
  const missing = w.folkMissing ||= new Map();   // (not saved: a reload starts its wait afresh)
  for (const m of living(w)) {
    if (!w.people.includes(m) || !m.alive) continue;   // (forgotten while we went)
    if (m.reg) {
      const R = regs.get(m.reg);
      if (!R) {
        if (!missing.has(m.pid)) missing.set(m.pid, { since: w.time, at: w.lastFight?.[m.side] || null });
        else if (w.time - missing.get(m.pid).since >= FOLK_T.lostAfter) { gone(w, m, missing.get(m.pid).at); missing.delete(m.pid); }
        continue;
      }
      missing.delete(m.pid);
      const seen = m.seen ||= looked(w, R.battles, R.men, R.place);
      if (R.battles > seen.battles) {
        const at = where || R.place, reg = m.reg;
        const lives = R.men >= seen.men || roll(w, m.pid, 100 + R.battles) < R.men / seen.men;
        m.seen = looked(w, R.battles, R.men, at);
        if (lives) addDeed(w, m, { k: 'fought', place: at, reg, ...(wonSince(R, seen.t) ? { won: true } : {}) });
        else die(w, m, { k: 'fell', place: at, reg });
      } else if (!R.frozen) m.seen = looked(w, R.battles, R.men, R.place);
    } else if (m.away) {
      if (!m.away.told && w.time - m.away.since >= FOLK_T.awayMax) {
        m.away.told = true;
        addDeed(w, m, { k: 'marched', at: Math.round(m.away.since), place: w.byId[m.home]?.name, reg: m.away.with });
      }
    } else {
      const p = w.byId[m.home];
      if (p && p.owner !== null && p.owner !== m.side) m.side = p.owner;
    }
  }
  // A named regiment that has come through a fight has its three again.
  const known = w.folkRegs ||= new Map();
  for (const R of regs.values()) {
    const last = known.get(R.name);
    if (last && R.frozen) continue;
    known.set(R.name, { battles: R.battles, t: Math.floor(w.time) });
    const H = R.side === null || R.side === undefined ? null : w.houses[R.side];
    if (!last || R.battles <= last.battles || !H || H.bandit || H.invader) continue;
    let have = living(w).filter(m => m.reg === R.name).length;
    for (; have < Math.min(FOLK_T.perReg, R.men); have++) {
      const at = where || R.place;
      newFolk(w, { side: R.side, home: placeId(w, R.born, at), reg: R.name, deed: { k: 'fought', place: at, reg: R.name, ...(wonSince(R, last.t) ? { won: true } : {}) } })
        .seen = looked(w, R.battles, R.men, at);
    }
  }
  for (const p of w.pois) if (p.town) attachFolk(w, p);
}
// His regiment has not been seen for a while: stood down in a village that remembers its name (or in a place held by
// numbers, holdings.js standDown), or lost.
function gone(w, m, foughtAt) {
  const reg = m.reg;
  const p = w.pois.find(q => q.town?.oldNames?.some(o => o.name === reg)) || w.pois.find(q => q.eco?.stood?.includes(reg));
  if (p) {
    Object.assign(m, { reg: null, seen: null, home: p.id, side: p.owner });
    addDeed(w, m, { k: 'home', place: p.name, reg });
  } else die(w, m, { k: 'fell', place: foughtAt || m.seen?.at || w.byId[m.home]?.name, reg });
}

// ---- the captain rung (rule 6) ----

// The man of `side` who would be raised to command `units`: remembered, with one of its named regiments among them (one
// of at least two men: a regiment never gives up its last), the most deeds first, then the most fights, then the oldest
// record. Null if there is none.
export function risingMan(w, side, units) {
  const regs = new Set(units.filter(u => u?.called && (u.count ?? u.alive) >= 2).map(u => u.called));
  if (!regs.size) return null;
  const fights = m => m.deeds.filter(d => d.k === 'fought').length;
  return living(w).filter(m => m.side === side && regs.has(m.reg)).sort((a, b) => b.deeds.length - a.deeds.length || fights(b) - fights(a) || a.pid - b.pid)[0] || null;
}
// A name for an army inside a sentence.
const theArmy = name => (name.startsWith('The ') ? midName(name) : `the ${name}`);
// `m` leaves the ranks of army `a` to ride as its captain: his regiment is a man the fewer, and it is told once. His
// record has already become the captain's (captains.js makeCaptain).
export function leftRanks(w, a, m) {
  const u = a.units.find(u => u.called === m.reg && u.count >= 2);
  if (u) u.count -= 1;
  else console.warn(`[folk] ${m.name} was made captain of ${a.name}, but no regiment of ${m.reg} is in it`);
  if (m.side !== 0) return;
  const line = `${m.name} of ${midName(m.reg)} is made captain of ${theArmy(a.name)}.`;
  w.log(line);
  w.chron(line);
}
// The deed written on him as he is raised.
export function captainDeed(w, m, a) {
  m.deeds.push({ at: Math.round(w.time), k: 'captain', place: a.at?.name || w.nearName(a), army: theArmy(a.name) });
  if (m.deeds.length > FOLK_T.deeds) m.deeds.splice(1, 1);
}

// ---- what the game says of them ----

// His rung, as the card says it.
function rungOf(m) {
  const reg = lastReg(m);
  return reg ? `veteran of ${midName(reg)}` : (m.xp || 0) >= HALL.veteran ? 'veteran' : 'remembered';
}
// A remembered villager's card: his name (it never changes), his rung and his first and newest deeds in order.
export function folkCard(w, v) {
  const m = byPid(w, v.pid);
  if (!m) return null;
  const deeds = m.deeds.length > FOLK_T.cardDeeds ? [m.deeds[0], ...m.deeds.slice(1 - FOLK_T.cardDeeds)] : m.deeds;
  return { pid: m.pid, name: m.name, rung: rungOf(m), lines: deeds.map(deedText).filter(Boolean) };
}
const namesLine = names => (names.length > FOLK_T.namesOnLine ? `${names.slice(0, FOLK_T.namesOnLine).join(', ')} and ${names.length - FOLK_T.namesOnLine} more` : names.join(', '));
// "Remembered among them: Hob Fletcher, Ada Brand, Wat Pike", of a named regiment of yours; or ''.
export function amongThem(w, reg) {
  if (!reg) return '';
  const names = living(w).filter(m => m.reg === reg && m.side === 0).map(m => m.name);
  return names.length ? `Remembered among them: ${namesLine(names)}` : '';
}
// The village's veterans hover: the remembered among them.
export function amongVeterans(w, p) {
  const names = living(w).filter(m => m.home === p.id && atHome(m) && ((m.xp || 0) >= HALL.veteran || lastReg(m)))
    .map(m => (lastReg(m) ? `${m.name} (${midName(lastReg(m))})` : m.name));
  return names.length ? `Among them: ${namesLine(names)}` : '';
}
// The homecoming: one remembered man of a regiment coming home to his own village, or ''.
export function backHome(w, p, units) {
  const m = living(w).find(m => m.home === p.id && m.reg && units.some(u => u.called === m.reg));
  if (!m) return '';
  const from = [...m.deeds].reverse().find(d => d.reg === m.reg && d.k !== 'home')?.place;
  return `${m.name} of ${midName(m.reg)} is back${from && from !== p.name ? ` from ${from}` : ''}.`;
}
// Your remembered who fell since `since`, for the winter page (two at most).
export function fallenSince(w, since) {
  return folkOf(w).filter(m => !m.alive && m.side === 0).map(m => ({ m, d: m.deeds.at(-1) }))
    .filter(x => x.d?.k === 'fell' && x.d.at >= since).sort((a, b) => b.m.deeds.length - a.m.deeds.length).slice(0, 2)
    .map(({ m, d }) => ({ who: `${m.name}${d.reg ? ` of ${midName(d.reg)}` : ''}`, place: d.place }));
}
