// Mages as people (specs/V3_2_THE_MAGE.md). A mage is a person (people.js) with a magic block, p.magic: the block, not the
// kind, is what makes one (a mage raised to lord keeps it). makeMage is the one way a mage comes into the world (the
// Academy, wyrd.js, and the test worlds). He rides with hosts as any rider does (captains.js), fights as a regiment of
// one (magic.js addRiderMage), and waits in a place when he rides with nothing. He draws no pay and never goes back to
// the fields: nothing here, or anywhere, turns one back into a villager.
//
// magic = { level, xp, spells: ['bolt', ...keys of spells.js], school: 'mage', made: { at, place }, from, casts: {} }
import { addPerson, personOf, roll, MEN, WOMEN_NAMES, held, hurtLeft, armyOf, hostOfRider, fightOf } from './people.js';
import { SPELLS, MAGE, SCHOOLS } from '../spells.js';
import { captainLevel } from '../battle.js';
import { mageWorth } from '../economy.js';

// Every number of a mage as a person (the battle's are spells.js MAGE and SPELLS; the Academy's are wyrdmap.js WYRD_T).
export const MAGE_T = {
  hpLevel: 3,        // health a level above 1
  manaLevel: 8,      // mana a level above 1
  killXp: 2,         // xp a man he killed (bolt and spells)
  winXp: 20,         // xp for a battle his side held the field in
  healXp: 20,        // and one for this much healing done
  studyXp: 4,        // xp a minute while waiting at the Academy (level 2 in about 10 minutes, 3 in about 40)
  studyTop: 3,       // the highest level waiting can reach
};
export const BASICS = ['bolt', 'mend', 'firebolt', 'wither'];
// The xp at which a level begins (the captains' rule, battle.js captainLevel).
export const xpFor = level => 40 * (level - 1) ** 2;

export const isMage = p => !!p?.magic;
export const mageLevel = p => p?.magic?.level || 1;
export const mageHp = p => MAGE.hp + MAGE_T.hpLevel * (mageLevel(p) - 1);
export const mageMana = p => MAGE.mana + MAGE_T.manaLevel * (mageLevel(p) - 1);
// "the bolt, Mend, Firebolt, Wither"
export const spellWords = p => (p.magic?.spells || []).map(k => (k === 'bolt' ? 'the bolt' : SPELLS[k]?.name || k)).join(', ');
// (the north's have robes of their own, and its shamans are men)
export const lookOf = p => (p.magic?.north ? (p.magic.school === 'cleric' ? 'mage_shaman' : `mage_frost${p.sex === 'f' ? '_f' : ''}`)
  : `${SCHOOLS[p.magic?.school || 'mage']?.look || 'mage_wizard'}${p.sex === 'f' ? '_f' : ''}`);
// "a frost wizard", "a shaman", "a mage": what kind of caster, in words.
export const mageWord = p => (p.magic?.north ? (p.magic.school === 'cleric' ? 'shaman' : 'frost wizard') : p.magic?.school && p.magic.school !== 'mage' ? p.magic.school : 'mage');

// The villager who goes, as a levy would take him: idle first, then gatherers, then craftsmen, the nearest the Academy
// first. A man with a name (folk.js) is taken like any: his record becomes the mage.
function takeVillager(town) {
  const near = town.buildings.find(b => b.kind === 'academy') || town.keep;
  const rank = v => (v.state === 'idle' ? 0 : v.job && v.job.B.gather ? 1 : 2) * 1000 + Math.hypot(v.x - near.x, v.z - near.z);
  const v = town.villagers.filter(o => o.state !== 'soldier' && o.state !== 'rebel').sort((a, b) => rank(a) - rank(b))[0];
  if (!v) return null;
  town.release(v);
  town.villagers = town.villagers.filter(o => o !== v);
  return v;
}

// A first name nobody living goes by in "… of <home>", by the new person's own dice (never the world's).
function nameFor(w, pid, sex, home) {
  const list = sex === 'f' ? WOMEN_NAMES : MEN, used = new Set(w.people.filter(p => p.alive).map(p => p.name));
  let name = null;
  for (let k = 0; k < 24 && (!name || used.has(name)); k++) name = `${list[Math.floor(roll(w, pid, 9102 + k) * list.length)]} of ${home}`;
  return name;
}

// One mage for `side`, from the people of `place` (its Academy's town): one fewer of them, and one more person with
// magic, waiting there. null if nobody could be spared.
export function makeMage(w, place, side) {
  let rec = null;
  if (place.town && !place.town.hostile) {
    const v = takeVillager(place.town);
    if (!v) { console.warn(`[mages] ${place.name} has no villager to spare`); return null; }
    rec = v.pid ? personOf(w, v.pid) : null;
  } else {
    const e = place.town ? place.town.hostile.eco : place.eco;
    if (!e || e.pop < 1) { console.warn(`[mages] ${place.name} has nobody to spare`); return null; }
    e.pop -= 1;
  }
  const home = (rec && w.byId[rec.home]?.name) || place.name;
  const magic = { level: 1, xp: 0, spells: [...BASICS], school: 'mage', made: { at: Math.round(w.time), place: place.id }, from: rec?.home || place.id, casts: {} };
  let m;
  if (rec && rec.alive && rec.kind === 'folk') {
    // (V2-8's ladder: the man the game already knows keeps his name and his story)
    m = Object.assign(rec, { kind: 'mage', side, magic, reg: null, away: null, seen: null });
  } else {
    const pid = w.personId, sex = roll(w, pid, 9101) < 0.5 ? 'f' : 'm';
    m = addPerson(w, { name: nameFor(w, pid, sex, home), sex, side, magic }, 'mage');
  }
  (m.memory ||= []).push({ at: Math.round(w.time), text: home === place.name ? `Left the fields of ${home} for its Academy.` : `Left ${home} for the Academy at ${place.name}.` });
  (place.riders ||= []).push(m.pid);
  if (side === 0) {
    w.log(`${m.name} is a mage of your house.`);
    w.chron?.(`${m.name}, a villager of ${home}, became a mage at ${place.name}.`);
  } else if (w.knows?.(side)) w.log(`${m.name} is a mage of ${w.houses[side]?.name}.`, 2);
  return m;
}

// ---- xp ----

export function gainXp(w, m, n, { quiet = false, why = '' } = {}) {
  const M = m.magic;
  if (!M || M.north || !(n > 0)) return false;   // (the north's learn nothing: specs/V3_6 rule 18)
  M.xp += n;
  const was = M.level;
  M.level = captainLevel(M.xp);
  if (M.level <= was) return false;
  (m.memory ||= []).push({ at: Math.round(w.time), text: `Came to level ${M.level} as a mage${why ? `, ${why}` : ''}.` });
  if (m.memory.length > 20) m.memory.shift();
  if (m.side === 0 && !quiet) levelled(w, m, why);
  return true;
}
// A level is always told with where it came from (the creator, 2026-11-30: "I have no idea why"): in the log, and
// as a line on screen wherever you are.
function levelled(w, m, why) {
  const text = `${m.name} is now a ${mageWord(m)} of level ${m.magic.level}${why ? `, ${why}` : ''}.`;
  w.log(text);
  w.hooks?.levelUp?.(text);
}
// After a battle he fought in and lived through (battle.js riderReport's mage fields): xp for what he did, his casts
// kept, and for yours a line that says it.
export function battleXp(w, m, rep, where) {
  if (!isMage(m) || rep.died) return;
  for (const [k, n] of Object.entries(rep.casts || {})) (m.magic.casts ||= {})[k] = (m.magic.casts[k] || 0) + n;
  const xp = Math.round(MAGE_T.killXp * rep.kills + (rep.won ? MAGE_T.winXp : 0) + rep.healed / MAGE_T.healXp);
  const rose = gainXp(w, m, xp, { quiet: true, why: `from the fighting${where ? ` at ${where}` : ''}` });
  if (m.kind === 'mage') {
    (m.memory ||= []).push({ at: Math.round(w.time), text: `${rep.won ? 'Won' : 'Lost'}${where ? ` at ${where}` : ''}.` });
    if (m.memory.length > 20) m.memory.shift();
  }
  if (m.side !== 0) return;
  w.log(`${m.name} killed ${rep.kills}${rep.healed ? ` and healed ${rep.healed}` : ''}.`);
  if (rose) levelled(w, m, `from the fighting${where ? ` at ${where}` : ''}`);
}

// What the mages among these (pids) are worth to a side when a fight is settled by numbers (economy.js mageWorth, as
// spearmen). Only those fit to fight.
export const marchingMages = (w, pids) => (pids || []).map(pid => personOf(w, pid)).filter(m => m && isMage(m) && m.alive && !m.hold && !hurtLeft(w, m) && !m.walking);
export const magePower = (w, pids) => marchingMages(w, pids).reduce((n, m) => n + mageWorth(mageLevel(m)), 0);
export const mageCount = (w, pids) => marchingMages(w, pids).length;
// " with 3 mages", for a sum that counts them, or ''.
export const withMages = n => (n ? ` with ${n === 1 ? 'a mage' : `${n} mages`}` : '');

// The mages of `side` waiting at a place (drawn in its town and counted on the map).
export const magesIn = (w, p, side = 0) => (p.riders || []).map(pid => personOf(w, pid)).filter(m => m && isMage(m) && m.alive && m.kind === 'mage' && m.side === side && !m.walking && !m.hold);
// Where a side's mages are, in one line: "Mages: 11 (Ashford 6, Stowe 5)", or ''.
export function magesWhere(w, side) {
  const list = w.people.filter(m => m.alive && isMage(m) && m.kind === 'mage' && m.side === side);
  if (!list.length) return '';
  const at = new Map();
  for (const m of list) {
    const word = held(w, m) !== null ? 'held' : hurtLeft(w, m) ? 'mending' : m.walking ? 'on the road' : waitingAt(w, m)?.name || armyOf(w, m.pid)?.name?.replace(/^(The|Your) /, '') || hostOfRider(w, m.pid)?.name?.replace(/^The /, 'the ') || 'in the field';
    at.set(word, (at.get(word) || 0) + 1);
  }
  return `Mages: ${list.length} (${[...at].map(([k, n]) => `${k} ${n}`).join(', ')})`;
}
// A mage is made for good (rule 16a): said on his card and at the Academy, in the same words.
export const MADE_FOR_GOOD = 'A mage is made for good: they draw no pay and never go back to the fields.';

// ---- where they are ----

const schoolOf = m => m.magic.school || 'mage';
export const waitingAt = (w, m) => w.pois.find(q => q.riders?.includes(m.pid)) || null;
// Nowhere on any list: not riding, not held, not walking to a muster, not in a fight.
const adrift = (w, m) => m.alive && !m.gone && m.kind === 'mage' && m.side !== null && held(w, m) === null && !hurtLeft(w, m) && !m.walking && !armyOf(w, m.pid) && !hostOfRider(w, m.pid) && !fightOf(w, m.pid) && !waitingAt(w, m);
// Where one of `side` goes with nowhere to be: the place `school` says teaches, else the seat, else any place of theirs.
function homeFor(w, m, school) {
  const post = m.post !== undefined ? w.byId[m.post] : null;
  if (post?.owner === m.side) return post;   // (a northern place's own goes back to it)
  const own = w.pois.filter(q => q.owner === m.side && q.kind !== 'camp');
  const seat = m.side === 0 ? w.home : w.houses[m.side]?.seat;
  return own.find(school) || (seat?.owner === m.side ? seat : own[0]) || null;
}

// The world's five-second tick (from wyrd.js tickAcademies): nobody with magic is ever left nowhere, and those who wait
// at their school study a little. `school(p)`: whether place p makes mages now; `studies(m, p)`: whether p teaches m
// (schools.js studiesAt; without it, only a plain mage, where mages are made).
export function tickMages(w, dt, school, studies = (m, q) => q.owner === m.side && schoolOf(m) === 'mage' && school(q)) {
  const up = [];   // (yours who grew a level by study this tick: one line for all of them, thirty may grow together)
  for (const m of w.people) {
    if (!isMage(m) || !m.alive) continue;
    if (adrift(w, m)) {
      // (the Duke's warband's shaman, with no warband left, is gone back over the wall)
      if (m.magic.north && m.side !== w.invader) { m.gone = true; continue; }
      const at = homeFor(w, m, q => studies(m, q));
      if (at) (at.riders ||= []).push(m.pid);
    }
    if (m.kind !== 'mage' || m.magic.north || m.magic.training || hurtLeft(w, m) || held(w, m) !== null) continue;
    const q = waitingAt(w, m), top = xpFor(MAGE_T.studyTop);
    if (q && studies(m, q) && m.magic.xp < top && gainXp(w, m, Math.min(top - m.magic.xp, MAGE_T.studyXp * dt / 60), { quiet: true, why: `by study at ${q.name}` }) && m.side === 0) up.push([m, q]);
  }
  if (up.length === 1) levelled(w, up[0][0], `by study at ${up[0][1].name}`);
  else if (up.length) { const text = `${up.length} of your mages have grown a level by study, waiting at their schools.`; w.log(text); w.hooks?.levelUp?.(text); }
}
