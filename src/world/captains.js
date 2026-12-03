// Named captains, and everyone else who rides with an army (specs/V2_5_CHARACTERS_IN_ARMIES.md). Every army of twenty
// men or more marches under a captain: an idle one of its house if there is one, else a new man. Captains gain levels and
// traits in battle (battle.js riderReport) and keep a short memory; they can fall.
//
// Who rides with an army is one list, a.riders (the pids of people): captains and vassals in person command, lords and
// kin are blood. a.captain (the commander's captain number) and a.lord (the house of the lord who rides) are copies of it,
// written only by seatRiders. A rider is in one army at most (p.army), or waits in a place's garrison (p.riders), or is
// held by a host that has not marched (w.hosts' riders), or is in a fight in a village (the storm's or the band's riders).
// Yours go where you tick them (the Muster); your lord alone walks: ticked onto an army or host that is not where he is,
// he joins when it passes that place (lordWaits). A house sends its own by the same rules (ridersFor).
//
// A captain is a person (people.js); w.captains is the people who are captains now.
import { jarlOffer } from './homeland.js';
import { FACTIONS, headcount } from './world.js';
import { traitName, CAPTAIN_TRAITS } from '../battle.js';
import { grudge, offerResting, offerDeclined } from './diplomacy.js';
import { sway } from './opinion.js';
import { walledPlace } from './places.js';
import { banCost } from './arriere.js';
import { mark } from './vassals.js';
import { kingFalls } from './outlaws.js';
import { pretenderBeaten } from './crown.js';
import { risingMan, captainDeed, leftRanks, deedText } from './folk.js';
import { LORD_T, skill, lordFought, getsAway, rideLine } from './lordsheet.js';
import { warEvent } from './warbook.js';
import { addPerson, giveYears, SUCCESSION_T, SURNAMES, personOf, lordOf, familyOf, heirOf, isHeir, relationTo, isGrown, grownIn, held, hurtLeft, armyOf, hostOfRider, fightOf, free, firstName, roll, fallInBattle } from './people.js';
import { RIDE_T, presenceEffects, REACH_WORDS, REACH_ORDER } from './ridet.js';
import { bond, bondAll } from './ties.js';
import { isMage, mageHp, mageMana, mageLevel, spellWords, lookOf, battleXp, mageWord, magesIn } from './mages.js';
import { formsOf } from './spellbook.js';
import { intoTheSnow } from './north.js';
import { magesHome } from './schools.js';
import { fieldEffects, honourNames } from './honours.js';
import { honourRow, wordsFor, HONOUR_T, LINES } from './honourst.js';

export { RIDE_T, SUCCESSION_T, held, free };

const FIRST = ['Aldric', 'Bennet', 'Corin', 'Dunstan', 'Emeric', 'Garrick', 'Hugh', 'Jory', 'Kester', 'Leofric', 'Merek', 'Osbert',
  'Piers', 'Roland', 'Sewell', 'Tobin', 'Warin', 'Ada', 'Bryony', 'Elswyth', 'Gunnora', 'Hawise', 'Joan', 'Mabel'];
const LAST = SURNAMES;
const MIN_MEN = 20;
export const HURT = RIDE_T.hurt;   // seconds your lord stays home after a bad wound

const living = w => w.captains.filter(c => c.alive && !c.hold && !hurtLeft(w, c));
// What he is called in a line of news: a northern jarl by his own title.
const titled = c => (c.jarl ? c.name : `Captain ${c.name}`);
export const captainOf = (w, a) => (a?.captain ? (w.captains || []).find(c => c.id === a.captain && c.alive && !c.hold) || null : null);

// `person`: a remembered man raised from the ranks (folk.js), whose record becomes the captain's. The two draws a new
// man's name takes are made all the same, so every later roll in the world is the one it would have been.
export function makeCaptain(w, side, person = null) {
  const r = () => w.rand();
  const first = FIRST[Math.floor(r() * FIRST.length)], last = LAST[Math.floor(r() * LAST.length)];
  const id = (w.captainId = (w.captainId || 0) + 1);
  if (person) {
    // (reg, away, seen, home and deeds are kept for his story; he is of no folk count now)
    Object.assign(person, { kind: 'captain', id, side, level: 1, xp: 0, battles: person.deeds.filter(d => d.k === 'fought').length,
      traits: [], memory: person.deeds.map(d => ({ at: d.at, text: deedText(d) })), army: null, upgrades: [] });
    giveYears(w, person, SUCCESSION_T.captainAge);   // (captains age, V2-6)
    return person;
  }
  const c = { id, side, name: `${first} ${last}`, level: 1, xp: 0, alive: true, battles: 0, traits: [], memory: [], army: null, upgrades: [] };
  addPerson(w, c, 'captain');
  giveYears(w, c, SUCCESSION_T.captainAge);
  return c;
}

// ---- who rides ----

export const ridersOfArmy = (w, a) => (a?.riders || []).map(pid => personOf(w, pid)).filter(Boolean);
// (a child never takes the field: no list has one)
const rides = (w, p) => p.alive && !p.gone && !p.hold && isGrown(w, p);
// Who commands: an outlaw king or a jarl before anyone, else the captain who has seen most.
const rankAs = c => (c.king || c.jarl ? 1e9 : 0) + (c.xp || 0);

// The one writer of an army's a.captain and a.lord: the commander first in a.riders, then the lord (your own house's
// before an ally's), then the rest as they joined. Anyone dead, taken or gone is dropped.
export function seatRiders(w, a) {
  const list = ridersOfArmy(w, a).filter(p => rides(w, p));
  const cmd = list.filter(p => p.kind === 'captain').sort((x, y) => rankAs(y) - rankAs(x))[0];
  const lord = list.find(p => p.kind === 'lord' && p.side === a.side) || list.find(p => p.kind === 'lord');
  const order = [cmd, lord, ...list.filter(p => p !== cmd && p !== lord)].filter(Boolean);
  for (const pid of a.riders || []) {
    const p = personOf(w, pid);
    if (p && p.army === a.id && !order.includes(p)) p.army = null;
  }
  for (const p of order) p.army = a.id;
  a.riders = order.map(p => p.pid);
  a.captain = cmd ? cmd.id : null;
  a.lord = lord ? lord.side : null;
}

// Takes someone out of whatever army or garrison they are with (a host's list and a fight are their own).
export function alight(w, p) {
  if (!p) return;
  for (const a of w.armies) if (a.riders?.includes(p.pid)) { a.riders = a.riders.filter(x => x !== p.pid); if (!a.gone) seatRiders(w, a); }
  for (const q of w.pois) if (q.riders?.includes(p.pid)) q.riders = q.riders.filter(x => x !== p.pid);
  p.army = null;
}
// Puts someone in army a.
export function board(w, a, p) {
  if (!p || !rides(w, p)) return false;
  if (!a.riders?.includes(p.pid)) { alight(w, p); (a.riders ||= []).push(p.pid); }
  seatRiders(w, a);
  return true;
}
// Army a's riders wait in place `at` with the men it left there.
export function lodge(w, a, at) {
  const rode = ridersOfArmy(w, a).filter(p => rides(w, p));
  for (const p of rode) { alight(w, p); (at.riders ||= []).push(p.pid); }
  magesHome(w, rode.map(p => p.pid));   // (your mages go on to their schools: schools.js rule 19)
}
// People (pids) set to wait in a place.
export function lodgePids(w, pids, at) {
  for (const p of (pids || []).map(pid => personOf(w, pid)).filter(p => p && rides(w, p))) { alight(w, p); (at.riders ||= []).push(p.pid); }
}

// The army is gone (into a garrison, beaten, scattered): whoever was still with it is home. Its list is left as it was, so
// that men who go on into a village's fight can be followed there (world.js).
export function releaseRiders(w, a) {
  for (const p of ridersOfArmy(w, a)) if (p.army === a.id) p.army = null;
}

// The best captain of `side` with nothing to do (but not `not`), or null.
// (Norrhold's jarls and their heirs keep to their own holds: homeland.js)
export const idleCaptain = (w, side, not = null) => living(w).filter(c => c.side === side && c !== not && !c.army && !c.king && !c.jarlOf && !c.heirTo && !fightOf(w, c.pid) && !hostOfRider(w, c.pid)).sort((x, y) => y.xp - x.xp)[0] || null;

// A new army takes the best idle captain of its side, or a new one; a house's lord rides with its great hosts.
// `not`: a captain just sent home, who is not to be picked again.
export function assignCaptain(w, a, not = null) {
  if (a.wagon || a.mode === 'wagon' || headcount(a.units) < MIN_MEN) return;
  a.riders ||= [];
  if (!ridersOfArmy(w, a).some(p => p.kind === 'captain' && rides(w, p))) {
    const idle = idleCaptain(w, a.side, not);
    // With nobody idle, a remembered man of one of its named regiments is raised before any stranger (folk.js).
    const man = idle ? null : risingMan(w, a.side, a.units);
    if (man) captainDeed(w, man, a);
    board(w, a, idle || makeCaptain(w, a.side, man));
    if (man) leftRanks(w, a, man);
  }
  // A rival's lord rides with its great hosts; Dunmore's with every host of his.
  if (a.side !== 0) for (const p of ridersFor(w, a.side, a)) board(w, a, p);
  seatRiders(w, a);
}

// Who a house sends with an army of its own, by the rows you tick for yours: its lord if free and the army is big enough
// (a hothead's with any but a raid), and, with kin: true (its great host, a league's), its grown kin who are neither its
// heir nor holding a post, at most kinMax (a hothead house sends its heir too). `men`: the part of the army that is the
// house's own, for a house with men in another's host. A child never rides.
export function ridersFor(w, side, a, { kin = false, men = headcount(a.units) } = {}) {
  const H = FACTIONS[side];
  if (!H || H.bandit || side === 0 || H.alive === false) return [];
  const hot = H.trait === 'hothead', out = [], L = lordOf(w, side);
  // (Norrhold's King does not ride out: he sits the Winter Throne)
  if (L && !H.invader && L.alive && (hot ? a.mode !== 'raid' : men >= RIDE_T.lordFrom) && free(w, L)) out.push(L);
  // Its free mages waiting where a great enough host sets out ride with it (specs/V3_2_THE_MAGE.md rule 18); the rest
  // stay to defend. (Norrhold's are dealt by its wave tables alone: north.js.)
  if (!H.invader && men >= RIDE_T.mageFrom) out.push(...(a.at?.riders || []).map(pid => personOf(w, pid)).filter(p => p && p.kind === 'mage' && p.side === side && !p.walking && free(w, p)));
  if (kin && men >= RIDE_T.kinFrom) {
    const heir = heirOf(w, side);
    out.push(...familyOf(w, side).filter(p => p.kind === 'kin' && p !== L && p.side === side && (hot || p !== heir) && free(w, p))
      .sort((x, y) => y.born - x.born).slice(0, RIDE_T.kinMax));
  }
  return out;
}

// ---- presence ----

// What a person adds in the field: named passive effects (ridet.js presenceEffects; the battle reads them by key).
// A trait's help: his regiment (a mage's, a lone hero's, is himself).
const traitEffects = p => (p.traits || []).filter(k => CAPTAIN_TRAITS[k]).map(k => ({ key: k, name: k, n: 1, reach: 'own' }));
export function presence(w, p) {
  if (p.kind === 'mage') return traitEffects(p);   // (a mage is no commander: what he does is his spells, and a trait he has earned)
  // (a lord's blood, by their command: V2-7; kin keep their own)
  if (p.kind === 'lord') { const k = 1 + LORD_T.cmd.steady * skill(w, p.side, 'command'); return [...presenceEffects('lord', { prowess: skill(w, p.side, 'prowess') }).map(e => (e.reach === 'self' ? e : { ...e, n: e.n * k })), ...traitEffects(p)]; }
  if (p.kind === 'kin') return [...presenceEffects('kin'), ...traitEffects(p)];
  return presenceEffects('command', { level: p.kind === 'vassal' ? 1 + (p.title || 0) : p.level || 1, traits: p.traits || [] });
}
const levelOf = p => (p.kind === 'vassal' ? 1 + (p.title || 0) : p.level || 1);
const num = n => (Math.round(n * 10) / 10).toString();
const hit = n => `${num(n * 100)}%`;

// A rider's name as the lists show it.
export function riderName(w, p) {
  if (p === lordOf(w, 0)) return 'You';
  if (p.kind === 'mage') return p.name;
  if (p.kind === 'lord') return FACTIONS[p.side]?.lord || p.name;
  if (p.kind === 'captain') return p.jarl || p.king ? p.name : `Captain ${p.name.split(' ').at(-1)} (${p.level})`;
  if (p.kind === 'kin') return firstName(p.name);
  return p.name;
}
// What a person adds, in a few words, for a Muster row.
export function riderAdds(w, p) {
  const honours = p.upgrades?.length ? ` · honours: ${honourNames(p)}` : '';
  return addsWords(w, p) + honours;
}
// What each of a person's helps does and where it reaches, widest first: "the whole army +4 morale · nearby +8 morale ·
// his regiment +6 morale, hits +4.5%", the wider the gentler (ridet.js REACH_WORDS).
function reachWords(w, p) {
  const T = RIDE_T, by = e => (e.key === 'blood' ? [T.bloodMorale, T.bloodHit] : [T.cmdMorale, T.cmdHit]);
  const list = presence(w, p).filter(e => e.key === 'blood' || e.key === 'command' || e.key === 'body').sort((x, y) => REACH_ORDER.indexOf(x.reach) - REACH_ORDER.indexOf(y.reach));
  return list.map(e => {
    if (e.key === 'body') return `${REACH_WORDS.self}: harder to kill, hits harder`;
    const [m, h] = by(e), where = e.reach === 'near' ? `nearby (${e.m} m)` : REACH_WORDS[e.reach];
    return `${where} +${num(e.n * m)} morale${e.key === 'command' || e.reach === 'near' ? `, hits +${hit(e.n * h)}` : ''}`;
  }).join(' · ');
}
function addsWords(w, p) {
  if (p.kind === 'mage') return `${spellWords(p)} · weak to horse`;
  return reachWords(w, p);
}
// The numbers, worked out, for a hover: one line a person.
export function riderHover(w, p) {
  // (their Field honours, a line each, after what their presence gives)
  const lines = fieldEffects(p).map(e => `\n${e.name} (${riderName(w, p)}; ${LINES[honourRow(e.key).grp]} line, reaches ${REACH_WORDS[e.reach]}): ${wordsFor(honourRow(e.key).line, p)}`).join('');
  const march = (p.upgrades || []).map(honourRow).filter(h => h?.branch === 'march' && !h.only).map(h => `\n${h.name} (${riderName(w, p)}): ${wordsFor(h.line, p)}`).join('');
  return presenceHover(w, p) + lines + march;
}
function presenceHover(w, p) {
  const T = RIDE_T, who = riderName(w, p), me = p === lordOf(w, 0);
  if (p.kind === 'mage') return `${who}: a ${mageWord(p)} of level ${mageLevel(p)}. Knows ${spellWords(p)}. ${p.magic.north ? 'Casts as they see fit' : 'Casts as they see fit unless you cast by hand'}; weak to horse`;
  const traits = (p.traits || []).map(k => (CAPTAIN_TRAITS[k] ? `${CAPTAIN_TRAITS[k].name} (${CAPTAIN_TRAITS[k].does.replace(/^his /, 'their ')}; ${REACH_WORDS.own})` : '')).filter(Boolean);
  return `${who}: ${reachWords(w, p)}${skill(w, p.side, 'command') && p.kind === 'lord' ? ` (command ${LORD_T.words[skill(w, p.side, 'command')]})` : ''}${traits.length ? `; ${traits.join(', ')}` : ''}. A hero on his own gives only what reaches the army or those near; seated with a regiment he gives it his own most`
}
// "Rides: You · Captain Hale (3) · Aelis", each person's numbers on hover. '' with nobody. waits: your lord on the way.
export function ridesLine(w, pids, { waits = null } = {}) {
  const esc = t => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  // (the commander first, then the lord, then the rest, as an army holds them)
  const all = (pids || []).map(pid => personOf(w, pid)).filter(p => p && p.alive && !p.gone);
  const cmd = all.filter(p => p.kind === 'captain').sort((a, b) => rankAs(b) - rankAs(a))[0];
  const place = p => (p === cmd ? 0 : p.kind === 'lord' ? 1 : 2), list = all.slice().sort((a, b) => place(a) - place(b));
  // (mages are counted together past one: there may be many)
  const mages = list.filter(p => p.kind === 'mage'), rest = list.filter(p => p.kind !== 'mage');
  const parts = rest.map(p => `<span class="rider" data-act="honours:${p.pid}" title="${esc(riderHover(w, p))}\nClick for their honours.">${esc(riderName(w, p))}</span>`);
  if (mages.length === 1) parts.push(`<span title="${esc(riderHover(w, mages[0]))}">${esc(mages[0].name)}${mages[0].magic.north ? ` (${mageWord(mages[0])}, level ${mageLevel(mages[0])})` : ` (${mageWord(mages[0])})`}</span>`);
  else if (mages.length) {
    // (the north's by their two kinds: "2 frost wizards", "a shaman")
    const kinds = [...new Set(mages.map(mageWord))];
    for (const k of kinds) {
      const of = mages.filter(p => mageWord(p) === k);
      parts.push(`<span title="${esc(of.map(p => `${p.name}, level ${mageLevel(p)}`).join('\n'))}">${of.length === 1 ? `a ${k}` : `${of.length} ${k}s`}</span>`);
    }
  }
  if (waits) parts.push(`<span title="${esc(riderHover(w, lordOf(w, 0)))}">You: joins when the host passes ${esc(waits)}</span>`);
  return parts.length ? `Rides: ${parts.join(' · ')}` : '';
}

// ---- in the field and in a village ----

// Takes an army's riders (or a place's) onto the field of a battle: each mage a regiment of his own, and every lord,
// captain, vassal and kinsman a mounted man standing on his own behind the middle of the line (battle.addRiderHero). `host`: the house whose army (or place) it is; a lord of another is an
// ally's. Returns the seats taken.
// `riding`: they come with an army or a band (not waiting in a garrison), so their Field honours reach it (honours.js).
export function fieldRiders(w, battle, side, pids, regs, host, { riding = true, at = null } = {}) {
  const honours = p => (riding ? fieldEffects(p) : []);
  const all = (pids || []).map(pid => personOf(w, pid)).filter(p => p && rides(w, p) && !hurtLeft(w, p) && !p.walking);
  // (a village's battle has seen other fights: those no longer on its field are no longer its riders)
  battle.riders = battle.riders.filter(R => R.side !== side || (!R.died && R.soldier.alive && !R.soldier.gone && !R.reg.gone));
  // Mages first: each a regiment of his own, whoever else is there (one raised to lord on his horse, and giving his
  // vassal's command from where he stands).
  for (const p of all.filter(isMage)) {
    const lord = p.kind === 'vassal';
    battle.addRiderMage(side, p, { name: p.name, level: mageLevel(p), hp: mageHp(p) + (lord ? 25 : 0), mana: mageMana(p), spells: p.magic.spells, forms: formsOf(p), school: p.magic.school,
      look: lord ? `${lookOf(p).replace(/_f$/, '')}_horse` : lookOf(p), lord, at: at?.(p), effects: [...presence(w, p), ...(lord ? honours(p) : [])] });
  }
  // Everyone else stands on the field on his own (battle.addRiderHero): a mounted man, a little behind the middle of the
  // line, whose help reaches the regiments near him. The commander first, then the lord, then the rest.
  const list = all.filter(p => !isMage(p));
  const cmd = list.find(p => p.kind === 'captain'), lords = list.filter(p => p.kind === 'lord');
  const order = [cmd, ...lords, ...list.filter(p => p.kind === 'vassal'), ...list.filter(p => p !== cmd && p.kind !== 'lord' && p.kind !== 'vassal')].filter(Boolean);
  const seats = [];
  for (const p of order) {
    const kind = p.kind === 'lord' ? 'lord' : p.kind === 'kin' ? 'kin' : 'command';
    // (a captain's record is his own in the battle, which writes his xp and memory; a lord goes as the name the field knows)
    const who = p.kind === 'lord' ? { pid: p.pid, side: p.side, name: lordName(w, p.side), sex: p.sex, lady: p.sex === 'f', prowess: skill(w, p.side, 'prowess'), alive: true } : p;
    const opts = { effects: [...presence(w, p), ...honours(p)], level: levelOf(p), house: p.kind === 'lord' && host !== undefined && p.side !== host ? p.side : null, at: at?.(p) };
    const reg = battle.addRiderHero(side, who, kind, opts);
    if (reg) seats.push(reg.soldiers[0]);
  }
  return seats;
}

// A lord of another house in this army: their house's share of its regiments (as near as the men go), so that their fall
// shakes their own men in full and the rest by half.
export function markAllies(battle, side, army) {
  for (const L of army.lent || []) {
    let left = L.n;
    for (const r of battle.regs.filter(r => r.side === side && !r.rideHouse && !r.T.engine).sort((x, y) => x.alive - y.alive)) {
      if (left <= 0) break;
      r.rideHouse = L.side;
      left -= r.alive;
    }
  }
}

// The name a lord goes by in the field.
export function lordName(w, side) {
  // (yours by their own name, "Aldric of Ashford": lordsheet.js)
  if (side === 0) { const n = lordOf(w, 0)?.name; return n && n !== 'You' ? n : `The Lord of ${(FACTIONS[0].seat || w.home)?.name || 'your house'}`; }
  return FACTIONS[side]?.lord || 'The enemy lord';
}

// ---- ticking people onto armies and hosts ----

const placeName = (w, p) => p?.name || 'your seat';
// Why one of yours cannot be ticked ('' if they can): for the Muster's row. `where`: the army or host asked for.
export function whyNotRide(w, p) {
  const me = p === lordOf(w, 0);
  if (!p.alive || p.gone) return 'Gone';
  const by = held(w, p);
  if (by !== null) return `A prisoner of ${FACTIONS[by]?.name || 'an enemy'}`;
  const mend = hurtLeft(w, p);
  if (mend > 0) return `Mending: ${Math.ceil(mend / 60)} min`;
  if (!isGrown(w, p)) return me ? `You · a child: cannot take the field (grown in ${Math.ceil(grownIn(w, p) / 60)} min)` : 'A child';
  const f = fightOf(w, p.pid);
  if (f) return `In the fighting at ${f.name}`;
  if (p.walking) return `On the road to ${w.byId[p.walking.to]?.name || 'a muster'}`;
  if (p.magic?.training) return `Being schooled: ${Math.ceil(p.magic.training.left / 60)} min`;
  if (p.kind === 'kin' && p.family !== 0) return 'Not of your house';
  return '';
}
// Where they are riding now, if somewhere other than the host or army asked for ('' if not): a row that moves them when
// ticked. A host's own army in the field is the host.
export function ridingElsewhere(w, p, { host = null, army = null } = {}) {
  const H = hostOfRider(w, p.pid);
  if (H && H !== host) return `Rides with ${H.name.replace(/^The /, 'the ')} (they would leave it)`;
  const a = armyOf(w, p.pid);
  if (a && a !== army && !(host && a.units.some(u => u.hostId === host.id))) return `Rides with ${a.name.replace(/^(The|Your) /, m => m.toLowerCase())} (they would leave it)`;
  return '';
}

// Ticks one of yours onto army a, or off it (on: what you want; left out, the other way round). pid left out: your lord.
export function ride(w, a, pid = null, on = null) {
  const me = lordOf(w, 0), p = pid === null ? me : personOf(w, pid), isMe = p === me;
  if (!p) return { ok: false, why: 'Nobody by that name' };
  const here = !!a.riders?.includes(p.pid) || (isMe && !!a.lordWaits);
  on ??= !here;
  const who = isMe ? 'Your lord' : riderName(w, p);
  if (!on) {
    if (isMe) a.lordWaits = false;
    if (a.riders?.includes(p.pid)) { alight(w, p); seatRiders(w, a); }
    if (!a.captain) assignCaptain(w, a, p);   // (the command goes to the next best, or to a new captain)
    return { ok: true, text: `${who} rides home.` };
  }
  const why = whyNotRide(w, p);
  if (why) return { ok: false, why: isMe ? why.replace(/^Mending: (.*)$/, 'Your lord is mending for $1').replace(/^A prisoner of/, 'You are a prisoner of') : why };
  if (!a.at || a.at.owner !== 0) return { ok: false, why: 'Only where the army stands in a place of yours' };
  leaveHosts(w, p);
  if (isMe && w.lordAt() !== a.at) {
    for (const o of w.armies) o.lordWaits = false;
    alight(w, p);
    a.lordWaits = true;
    return { ok: true, text: `You will ride with ${a.name} when it passes ${placeName(w, w.lordAt())}.` };
  }
  board(w, a, p);
  return { ok: true, text: isMe ? `You ride with ${a.name}.` : `${who} rides with ${a.name}.` };
}
// Takes them off every host's list (and your lord's waiting tick).
export function leaveHosts(w, p) {
  for (const H of w.hosts || []) {
    if (H.riders?.includes(p.pid)) H.riders = H.riders.filter(x => x !== p.pid);
    if (p === lordOf(w, 0)) H.lordWaits = false;
  }
}

// Each step: your lord joins the army he was ticked onto when it stands where he is.
export function tickLordWaits(w) {
  for (const a of w.armies) {
    if (!a.lordWaits || a.gone) continue;
    const me = lordOf(w, 0), at = w.lordAt();
    if (!me || !at || a.at !== at || whyNotRide(w, me)) continue;
    a.lordWaits = false;
    board(w, a, me);
    w.log(`You join ${a.name} at ${at.name}.`);
  }
}
// Now and then: nobody dead, taken or gone is left on a list, and nobody waits in a place that is no longer theirs.
export function tidyRiders(w) {
  for (const a of w.armies) if (!a.gone && a.riders?.length && ridersOfArmy(w, a).some(p => !rides(w, p))) seatRiders(w, a);
  // (an army grown past the size that takes a commander, having had none, gets one: men joined it after it was formed)
  for (const a of w.armies) if (!a.gone && !a.wagon && a.mode !== 'wagon' && !a.northJoin && !a.noCaptain && headcount(a.units) >= MIN_MEN && !ridersOfArmy(w, a).some(p => p.kind === 'captain' && rides(w, p))) assignCaptain(w, a);
  for (const q of w.pois) if (q.riders?.length) q.riders = q.riders.filter(pid => { const p = personOf(w, pid); return p && rides(w, p) && (p.side === q.owner || (p.side !== 0 && q.owner === 0 && w.sworn(p.side))) && !armyOf(w, pid); });
}

// ---- after a fight: one fate for everyone (V2-5 rules 6 and 7) ----

const isOutlawKing = (w, p) => p.kind === 'captain' && w.brigands?.king?.captain === p.id;
const isPretender = (w, p) => p.kind === 'captain' && w.crownBid?.stand?.captain === p.id && !w.crownBid.stand.over;
const classOf = p => (p.kind === 'lord' || p.kind === 'kin' || (p.family !== null && p.family !== undefined) ? 'blood' : 'sworn');
// A person's own dice for what becomes of them (people.js roll): never the world's.
function chance(w, p) {
  p.fates ||= 0;
  return roll(w, p.pid, 7000 + p.fates++);
}
// Those of these (pids) still fit to ride on.
export const fit = (w, pids) => (pids || []).filter(pid => { const p = personOf(w, pid); return p && p.alive && !p.gone && !p.hold && !hurtLeft(w, p); });

// What became of everyone who rode. sides: [{ side, won, men, riders: [{ pid, down, hurt, share }] }]: `won`, their side
// held the field (a retreat is beaten); down and hurt as the battle had them; in a fight settled by numbers, `share`, the
// share of that side's men lost, and a roll says who was down. The beaten's captors are the side that won with the most
// men. `where`: the place's name; `near`: where captives are taken from; `trial`: a trial of arms, whose riders are only
// ever hurt. One line of news a side.
// `took`: the side that took a place by this fight, if one did (their lord's command grows the more).
export function fates(w, sides, where = null, { near = null, trial = false, took = null } = {}) {
  const wounded = lordFought(w, sides, took, where);   // (what each lord who rode learns, before anyone's fate: lordsheet.js)
  const me = lordOf(w, 0), yours = sides.some(S => S.side === 0), done = new Set(), told = new Map();
  for (const S of sides) {
    const captor = sides.filter(o => o.won && o.side !== S.side && o.side !== null && o.side !== undefined).sort((a, b) => (b.men || 0) - (a.men || 0))[0]?.side ?? null;
    for (const e of S.riders) {
      const p = personOf(w, e.pid);
      if (!p || !p.alive || p.hold || done.has(p.pid)) continue;
      done.add(p.pid);
      // A lord has a column of their own (V2-6): in a fight settled by numbers they are down only when their side lost half or
      // more, and seldom even then.
      const lord = p.kind === 'lord';
      const down = e.share === undefined ? !!e.down
        : lord ? e.share >= SUCCESSION_T.settledLoss && chance(w, p) < e.share * SUCCESSION_T.resolvedDownLord
        : chance(w, p) < e.share * RIDE_T.resolvedDown;
      const what = down ? 'down' : e.hurt ? 'hurt' : 'standing';
      const cell = lord ? SUCCESSION_T.lordFate[what][S.won ? 'held' : 'beaten'] : RIDE_T.fate[what][S.won ? 'held' : 'beaten'][classOf(p)];
      let end = cell ? (chance(w, p) < cell[1] ? cell[0] : cell[2]) : 'unharmed';
      // (nobody to take them, and the outlaws' king and a pretender are never taken)
      // (Hard to kill: a champion who falls is taken, and only rarely killed)
      if (end === 'killed' && p.upgrades?.includes('hardtokill') && chance(w, p) < HONOUR_T.take) end = 'taken';
      if (end === 'taken' && (captor === null || captor === p.side || isOutlawKing(w, p) || isPretender(w, p))) end = what === 'standing' ? 'unharmed' : 'hurt';
      if (trial && (end === 'killed' || end === 'taken')) end = 'hurt';
      // (prowess: a lord who would be taken may get away: V2-7)
      if (end === 'taken' && lord && getsAway(w, p) && chance(w, p) < getsAway(w, p)) end = 'unharmed';
      if (end === 'unharmed') {
        // (a wound that earned your lord a name but kept nobody in bed has no line of its own in the chronicle)
        if (p === me && wounded.has(p.pid)) w.chron?.(`You were wounded${where ? ` at ${where}` : ''}.`);
        continue;
      }
      const text = apply(w, p, end, { captor, where, near });
      if (text) (told.get(S.side) || told.set(S.side, []).get(S.side)).push(text);
    }
  }
  // Everyone who fought on one side and lives holds a bond of every other, lost battles too (ties.js). With nobody
  // winning, each side's own.
  const decided = new Set(sides.map(S => !!S.won)).size > 1, group = S => (decided ? !!S.won : S.side);
  for (const k of new Set(sides.map(group))) bondAll(w, sides.filter(S => group(S) === k).flatMap(S => S.riders.map(e => e.pid)), where || 'the field');
  for (const [side, list] of told) {
    const mine = side === 0;
    if (!mine && !yours && !(w.knows?.(side))) continue;
    const text = `${where ? `At ${where}` : 'In the fighting'}${mine || side === null || side === undefined ? '' : `, of ${FACTIONS[side]?.name}'s`}: ${list.join('; ')}.`;
    w.log(text, mine ? 1 : yours ? 0 : 2);
    if (mine && list.length && me) w.chron?.(text);
  }
}

// One end, carried out. Returns the words for the side's line.
function apply(w, p, end, { captor, where, near }) {
  const me = p === lordOf(w, 0), name = captiveName(w, p), were = me ? 'were' : 'was';
  // (a shaman is never taken: specs/V3_6 rule 20)
  if (end === 'taken' && p.magic?.north && p.magic.school === 'cleric') return intoTheSnow(w, p, near, RIDE_T.hurt);
  if (end === 'taken') {
    if (takeCaptive(w, p, captor, { near, where: where || '', quiet: true })) return `${name} ${were} taken (held at ${w.byId[p.hold.at]?.name})`;
    end = 'hurt';
  }
  const army = armyOf(w, p.pid);
  if (end === 'hurt') {
    p.hurtUntil = Math.max(p.hurtUntil || 0, w.time + RIDE_T.hurt);
    alight(w, p);
    leaveHosts(w, p);
    if (army && !army.gone) assignCaptain(w, army, p);
    return `${name} ${were} hurt`;
  }
  // Killed. Yours too: your heir takes up your house (succession.js says it all).
  if (me) { lordFell(w, army, where, p, captor); return null; }
  if (isOutlawKing(w, p)) { kingFalls(w, captor, near?.links ? near : null); p.died = { at: Math.round(w.time), how: 'broken' }; return `${p.name} fell`; }
  if (isPretender(w, p)) { pretenderBeaten(w); return `${p.name} fell`; }
  if (p.kind === 'lord') { lordFell(w, army, where, p, captor); return `${name} fell`; }
  if (p.family !== null && p.family !== undefined) { alight(w, p); fallInBattle(w, p); return `${name} fell`; }
  p.alive = false;
  p.died = { at: Math.round(w.time), how: 'battle', where };
  alight(w, p);
  leaveHosts(w, p);
  if (army && !army.gone) assignCaptain(w, army);
  if (p.kind === 'vassal') w.vassalFell?.(p, where);
  else if (p.side !== 0 && captor === 0 && where) grudge(w, p.side, 'captain', where);
  return `${p.kind === 'captain' && p.side === 0 ? `your captain ${p.name}` : name} fell`;
}

// A lord killed in a fight, yours or a house's: their heir takes up the banner (succession.js). `by`: whose arms did it.
function lordFell(w, army, where, p, by = null) {
  alight(w, p);
  leaveHosts(w, p);
  if (army && army.lord === p.side) army.lord = null;
  // (a lord already replaced, or one of a house gone: nothing more)
  if (w.houses[p.side]?.lordPid !== p.pid) { p.alive = false; p.died = { at: Math.round(w.time), how: 'battle', where }; return; }
  w.lordDies(p.side, 'battle', where, by);
}

// After a battle the player was in: every rider's report (levels, traits, memories), then their fates. won: whether you
// won it. sides: who fought each side, where no army says (a place assaulted). trial: a trial of arms.
export function afterBattle(w, battle, armies, where, won = null, sides = null, { trial = false, assault = false } = {}) {
  const field = [0, 1].map(side => {
    // (side 0 of a battle you are in is yours, with or without an army given)
    const a = armies[side] || null, mySide = a?.side ?? sides?.[side] ?? (side === 0 ? 0 : null), foeSide = armies[1 - side]?.side ?? sides?.[1 - side];
    const foe = side === 0 ? FACTIONS[foeSide]?.short : 'you';
    const all = battle.ridersOf(side);
    const reps = [...all.filter(R => R.captain), ...all.filter(R => !R.captain)].map(R => ({ pid: R.person.pid, ...battle.riderReport(R, { where, foe, at: Math.round(w.time) }) }));
    if (side === 0) for (const rep of reps) levelNews(w, rep);
    for (const rep of reps) grantTrait(w, rep);
    for (const rep of reps) if (rep.mage) battleXp(w, rep.person, won === null ? rep : { ...rep, won: side === 0 ? won : !won }, where);
    const pids = new Set([...(a?.riders || []), ...reps.map(r => r.pid)]);
    const riders = [...pids].map(pid => { const r = reps.find(x => x.pid === pid); return { pid, down: !!r?.died, hurt: !!r?.hurt, melee: !!r?.melee, duel: !!r?.duel, duelWon: !!r?.duelWon }; });
    // (a battle nobody won takes nobody)
    return { side: mySide ?? null, won: won === null ? true : side === 0 ? won : !won, men: a?.units ? headcount(a.units) : 0, riders };
  });
  fates(w, field, where, { near: armies[0] || armies[1], trial, took: assault && won ? field[0].side : null });
}
// A trait a lord or a mage earned in a battle (a captain's is written by the battle): kept, and told if yours.
function grantTrait(w, rep) {
  const p = rep.earned && personOf(w, rep.pid ?? rep.person?.pid);
  if (!p || !p.alive || (p.traits || []).includes(rep.earned)) return;
  (p.traits ||= []).push(rep.earned);
  if (p.side === 0) w.log?.(`${p === lordOf(w, 0) ? 'You are' : `${p.name} is`} now ${CAPTAIN_TRAITS[rep.earned]?.name || rep.earned}.`);
}
function levelNews(w, rep) {
  if (!rep.captain || rep.died || !(rep.levelled || rep.trait)) return;
  const C = rep.captain;
  w.log(`${titled(C)}${rep.levelled ? ` is now level ${C.level}` : ''}${rep.levelled && rep.trait ? ', and' : ''}${rep.trait ? ` ${rep.traitName}` : ''}.`);
}

// ---- a village's fight ----

// One side of a village fight that is over for these riders (pids): their reports, as fates takes them. `inBattle`: the
// side they fought on in the village's battle; `owner`: whose they are.
export function villageSide(w, p, inBattle, pids, won, { owner, where = p.name, foe = null } = {}) {
  const b = p.town?.battle;
  const riders = (pids || []).map(pid => {
    const R = b?.riders.find(R => R.side === inBattle && R.person.pid === pid);
    if (!R) return { pid };
    const rep = b.riderReport(R, { where, foe, at: Math.round(w.time), won });
    if (owner === 0) levelNews(w, rep);
    grantTrait(w, rep);
    if (rep.mage) battleXp(w, rep.person, rep, where);
    return { pid, down: rep.died, hurt: rep.hurt, melee: rep.melee, duel: rep.duel, duelWon: rep.duelWon };
  });
  return { side: owner, won, men: pids?.length || 0, riders };
}
// At peace your mages stand in their village as your knights do, each a regiment of their own with a banner and a
// card (the creator, 2026-12-01): the same seat they take when it is fought for. Whoever has left it is off the field.
export function seatMages(w, p) {
  const t = p.town, b = t?.battle;
  if (!b || p.owner !== 0 || t.hostile || t.underAttack) return;
  const party = p === w.home && w.options?.quest === 'heroes' ? w.options.q.party : null;
  if (party) musterHeroes(w, p, party);
  const here = t.revolt ? [] : magesIn(w, p).filter(m => !hurtLeft(w, m));
  for (const R of b.riders.filter(R => R.mage && R.side === 0)) if ((!here.includes(R.person) && !b.mustered?.has(R.person.pid)) || R.reg.gone) b.removeMage(R.person);
  const missing = here.filter(m => !b.riders.some(R => R.mage && R.person === m));
  if (!missing.length) return;
  // (in the square by the keep, in a row)
  const row = m => { const i = here.indexOf(m); return { x: t.keep.x + (i % 8 - 3.5) * 3, z: t.keep.z + 15 + Math.floor(i / 8) * 3, angle: 0 }; };
  fieldRiders(w, b, 0, missing.map(m => m.pid), [], 0, { riding: false, at: row });
}
// The quest's defending company can form up before contact. Keep a hero's post and regiment when
// training changes their battlefield statistics. A rider sent away leaves the town model behind.
function musterHeroes(w, place, party) {
  const town = place.town, b = town.battle;
  b.mustered ||= new Map();
  for (const [i, pid] of Object.values(party).entries()) {
    const p = personOf(w, pid), here = p && place.riders?.includes(pid) && rides(w, p) && !hurtLeft(w, p) && !p.walking && !town.revolt;
    const old = b.riders.find(R => R.person.pid === pid && R.side === 0);
    const build = here && [p.kind, p.level, p.title, p.skills?.command, p.skills?.prowess, p.upgrades, p.magic?.level, p.magic?.spells, p.magic && Object.values(formsOf(p))].join('|');
    if (old && here && b.mustered.get(pid) === build) continue;
    const joined = old && !old.hero && !old.mage ? old.reg : null;
    const at = old ? { x: old.soldier.x, z: old.soldier.z, angle: old.reg.angle }
      : { x: town.keep.x + (i - 1) * 7, z: town.keep.z + 19, angle: 0 };
    if (joined) b.leaveRegiment(old);
    const loose = b.riders.find(R => R.person.pid === pid && R.side === 0);
    if (loose) b.removeRiderUnit(loose.person);
    b.mustered.delete(pid);
    if (!here) continue;
    fieldRiders(w, b, 0, [pid], town.garrison(), 0, { at: () => at });
    const fresh = b.riders.find(R => R.person.pid === pid);
    if (fresh && joined && !joined.gone && fresh.hero) b.joinHero(fresh.reg, joined);
    b.mustered.set(pid, build);
  }
}

// After their fates: whoever fell, was taken or is hurt is off the village's field.
export function leaveField(w, battle) {
  if (!battle) return;
  const gone = battle.riders.filter(R => !fit(w, [R.person.pid]).length);
  for (const R of gone) R.soldier.gone = true;
  battle.riders = battle.riders.filter(R => !gone.includes(R));
  // (the fight over, a mage's or a hero's regiment leaves the village: he waits there again, or goes on with his army)
  for (const R of battle.riders.filter(R => R.mage)) battle.removeMage(R.person);
  for (const R of battle.riders.filter(R => R.hero)) battle.removeHero(R.person);
}

// ---- captives, one shape for everyone (V2-5 rules 7 and 8) ----
// Anyone held has p.hold = { by (the side holding), at (a place of theirs), since, askedAt, kind: 'captive', movedAt }.
// A siege that takes the place breaks them out. Anyone mending has p.hurtUntil. (A child kept at another court is a ward,
// not held: court.js.)

// What he is called in news of captives.
export function captiveName(w, p) {
  if (p === lordOf(w, 0)) return 'you';
  if (p.kind === 'lord') return FACTIONS[p.side]?.lord || p.name;
  if (p.kind === 'captain') return titled(p);
  if (p.family === 0) return `your ${relationTo(w, p, lordOf(w, 0))} ${firstName(p.name)}`;
  return p.name;
}
const cap = t => t[0].toUpperCase() + t.slice(1);
const heShe = p => (p.sex === 'f' ? 'she' : 'he');

const near2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// Where side `by` keeps someone taken near `near` (a place, an army or nothing): its walled place nearest by its own roads,
// else its seat, else its nearest; outlaws at their king's lair, else their nearest camp; the north at the Gate, else its
// nearest war camp. null: it has nowhere.
export function holdPlace(w, by, near = null) {
  const H = FACTIONS[by];
  if (!H) return null;
  const own = w.pois.filter(q => q.owner === by);
  if (!own.length) return null;
  const spot = near || H.seat || w.home;
  const from = spot && (w.pois.includes(spot) ? spot : w.pois.reduce((b, q) => (near2(q, spot) < near2(b, spot) ? q : b)));
  const far = q => { if (q === from) return 0; const d = w.route(from, q, w.safeFor(by)).length; return Number.isFinite(d) ? d : 1e6 + near2(from, q); };
  const nearest = list => (list.length ? list.reduce((b, q) => (far(q) < far(b) ? q : b)) : null);
  if (H.bandit) { const lair = w.byId[w.brigands?.king?.lair]; return lair?.owner === by ? lair : nearest(own); }
  if (H.invader) return own.find(q => q.kind === 'pass') || nearest(own.filter(q => q.kind === 'warcamp')) || nearest(own);
  return nearest(own.filter(q => q.kind !== 'camp' && walledPlace(q))) || (H.seat?.owner === by ? H.seat : nearest(own));
}

// `p` is taken by side `by`: held at `at` if given, else where holdPlace says. false if nobody can be (they are dead, held
// already, their captor's own, or their captor has nowhere to keep them). `where`: the place of the fight, for the news.
// `quiet`: leave the line of news to the caller (fates tells a whole side's ends at once).
export function takeCaptive(w, p, by, { near = null, at = null, where = '', quiet = false, keep = false } = {}) {
  if (!p || !p.alive || p.hold || p.side === by || by === null || by === undefined) return false;
  if (p.magic?.north && p.magic.school === 'cleric') return false;
  const place = at || holdPlace(w, by, near);
  if (!place) return false;
  const army = armyOf(w, p.pid), side = p.side;
  p.hold = { by, at: place.id, since: w.time, askedAt: w.time, kind: 'captive', movedAt: -1e9 };
  alight(w, p);
  leaveHosts(w, p);
  if (army && !army.gone) assignCaptain(w, army);   // (a commander gone leaves the army to the next pick)
  if (p.council) { p.council = false; p.seat = null; }   // (the held sit on no council)
  warEvent(w, by, side, p.kind === 'lord' ? 'lord' : 'captain', { place: where || '' });
  const H = FACTIONS[side], me = p === lordOf(w, 0), spot = where ? ` at ${where}` : '';
  const kept = `${cap(heShe(p))} is held at ${place.name}${FACTIONS[by]?.invader ? ' (the north does not bargain)' : ''}.`, name = captiveName(w, p);
  const say = (text, tone) => { if (!quiet) w.log(text, tone); };
  // (a child found in the keep of a seat that fell: its own words)
  if (keep) {
    const text = `${name} was in the keep of ${place.name}, and is ${by === 0 ? 'your' : `${FACTIONS[by]?.name}'s`} prisoner.`;
    w.log(text, by === 0 || side === 0 ? 0 : 2);
    w.chron?.(text);
    if (by === 0) w.hooks.herald?.({ house: H, person: p, title: `${name} is your prisoner`, text });
    return true;
  }
  if (me) {
    say(`You were taken prisoner by ${FACTIONS[by]?.name}${spot}! You are held at ${place.name}.`, 1);
    w.chron?.(`You were taken prisoner by ${FACTIONS[by]?.name}${spot}.`);
  } else if (side === 0) {
    say(`${p.kind === 'captain' ? `Your captain ${p.name}` : cap(name)} was taken prisoner${spot}. ${kept}`, 1);
    w.chron?.(`${p.kind === 'captain' ? `Your captain ${p.name}` : cap(name)} was taken prisoner${spot}.`);
    if (p.family === 0) w.hooks.herald?.({ house: FACTIONS[0], person: p, title: `${firstName(p.name)} is taken`, text: `${cap(name)} was taken prisoner${spot} by ${FACTIONS[by]?.name}. ${kept}` });
  } else if (by === 0) {
    if (p.kind === 'lord') {
      say(`${name} is your prisoner! ${kept}`, 0);
      w.chron?.(`${name} was taken prisoner${spot}.`);
      w.hooks.herald?.({ house: H, person: p, title: `${name} is your prisoner`, text: `${H.name} will pay to have its lord back. Until then its great hosts march without ${p.sex === 'f' ? 'her' : 'him'}. ${kept}` });
    } else {
      say(`${p.kind === 'captain' ? `${titled(p)} of ${H?.name}` : name} is your prisoner. ${kept}`, 0);
      w.chron?.(`${p.kind === 'captain' ? `${titled(p)} of ${H?.name}` : name} was taken prisoner${spot}.`);
    }
  } else if (w.knows?.(side) || w.knows?.(by)) {
    say(`${name}${p.kind === 'lord' ? '' : ` of ${H?.name}`} was taken prisoner by ${FACTIONS[by]?.name}${spot}.`, 2);
    if (p.kind === 'lord') w.chron?.(`${name} was taken prisoner by ${FACTIONS[by]?.name}${spot}.`);
  }
  return true;
}
export function freeCaptive(w, p) { if (p) p.hold = null; }

// Whoever holds a place holds who is kept there. A place changed hands: the new owner's own go home free; anyone else is
// the new owner's now, at the same place. (A place gone, or nobody's: free.)
export function sweepCaptives(w) {
  for (const p of w.people) {
    const h = p.hold;
    if (!h || !p.alive) continue;
    const q = w.byId[h.at], there = q && w.pois.includes(q);
    if (there && q.owner === h.by) continue;
    if (there && q.owner !== null && q.owner !== p.side) { h.by = q.owner; continue; }
    freeCaptive(w, p);
    const name = captiveName(w, p);
    if (p.side === 0) {
      const text = p === lordOf(w, 0) ? `You are free!${there ? ` The fall of ${q.name} broke your chains.` : ''}`
        : `${p.kind === 'captain' ? `Captain ${p.name}` : cap(name)} is free!${there ? ` ${q.owner === 0 ? `Taking ${q.name}` : `The fall of ${q.name}`} broke ${p.sex === 'f' ? 'her' : 'his'} chains.` : ''}`;
      w.log(text, 0);
      w.chron?.(text);
      w.hooks.herald?.({ house: FACTIONS[0], person: p, title: p === lordOf(w, 0) ? 'You are free' : `${firstName(p.name)} is free`, text });
    } else if (h.by === 0) w.log(`${name} goes free: ${there ? `${q.name} is no longer yours` : 'there is nowhere to hold them'}.`, 0);
  }
}

// ---- moving them, and what a besieger sees ----

// A place is beset: an enemy of its holder is camped at it or storming it.
export function beset(w, q, holder) {
  return !!q.town?.hostile || !!q.town?.attackers?.some(g => !g.truce && !g.leaving)
    || w.armies.some(a => !a.gone && !a.wagon && a.side !== holder && w.atWar(a.side, holder) && (a.at === q && !a.path.length || a.siege?.p === q.id));
}
// Where a captive may be moved to: the holder's other places that its own roads reach.
export function moveTargets(w, p) {
  const h = p.hold, from = h && w.byId[h.at];
  if (!from) return [];
  return w.pois.filter(q => q !== from && q.owner === h.by && q.kind !== 'camp' && Number.isFinite(w.route(from, q, x => x.owner === h.by).length));
}
export function whyNotMove(w, p) {
  const h = p.hold;
  if (!h || h.kind !== 'captive') return 'Not a captive';
  if (w.byId[h.at] && beset(w, w.byId[h.at], h.by)) return 'Can no longer be moved: the place is beset';
  const left = h.movedAt + RIDE_T.moveRest - w.time;
  return left > 0 ? `Moved lately: ${Math.ceil(left / 60)} min` : '';
}
export function moveCaptive(w, p, to) {
  const why = whyNotMove(w, p);
  if (why || !moveTargets(w, p).includes(to)) return { ok: false, why: why || `No road of yours reaches ${to?.name}` };
  p.hold.at = to.id;
  p.hold.movedAt = w.time;
  return { ok: true, text: `${cap(captiveName(w, p))} is moved to ${to.name}.` };
}
// A house takes its captives in to its seat when an enemy marches on the place that holds them.
function housesMove(w) {
  for (const p of w.people) {
    const h = p.hold;
    if (!h || !p.alive || h.by === 0 || h.kind !== 'captive') continue;
    const H = FACTIONS[h.by], from = w.byId[h.at];
    if (!H?.alive || H.bandit || !from || !H.seat || H.seat === from || H.seat.owner !== h.by) continue;
    if (!w.armies.some(a => !a.gone && !a.wagon && w.atWar(a.side, h.by) && a.path.at(-1) === from)) continue;
    const to = H.seat;
    if (moveCaptive(w, p, to).ok && p.side === 0) w.log(`${H.name} has moved ${captiveName(w, p)} from ${from.name} to ${to.name}.`, 1);
  }
}

// How someone held reads on a card.
export function holdsWords(w, p) {
  if (p === lordOf(w, 0)) return 'you';
  if (p.side === 0) return p.kind === 'captain' ? `your captain ${p.name}` : captiveName(w, p);
  const H = FACTIONS[p.side], L = H && lordOf(w, p.side);
  if (p.kind === 'lord') return H?.lord || p.name;
  if (p.kind === 'captain') return `Captain ${p.name}${H ? ` of ${H.short}` : ''}`;
  return L && p.family === p.side ? `${H.lord}'s ${relationTo(w, p, L)} ${firstName(p.name)}` : p.name;
}
// Who is held at place q that you know of: your own always; others where you can see.
export const heldThere = (w, q) => w.people.filter(p => p.alive && p.hold?.at === q.id && (p.side === 0 || q.owner === 0 || q.visible));
export const holdsLine = (w, q) => { const l = heldThere(w, q); return l.length ? `Holds: ${l.map(p => holdsWords(w, p)).join(' · ')}` : ''; };
// "Take Stowe and Captain Hale goes free." (yours only; '' with none there)
export function freesWords(w, q) {
  const l = heldThere(w, q).filter(p => p.side === 0);
  if (!l.length) return '';
  const names = l.map(p => holdsWords(w, p));
  const all = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0];
  return `Take ${q.name} and ${all} ${l.length > 1 || l[0] === lordOf(w, 0) ? 'go' : 'goes'} free.`;
}

// What is asked for p.
export function ransomPrice(w, p) {
  const R = RIDE_T.ransom;
  if (p.kind === 'mage') return R.mage + mageLevel(p) * R.mageLevel;
  if (p.kind === 'lord') return R.lord;
  if (p.family !== null && p.family !== undefined && isHeir(w, p)) return R.heir;
  if (p.kind === 'captain') return R.captain + (p.level || 1) * R.captainLevel;
  if (p.kind === 'vassal') return R.vassal + (p.title || 0) * R.vassalTitle;
  return R.kin;
}

// A ransom was paid for one of yours (`from`: the house that held them). A vassal brought home soon is grateful for good.
// (V2-3b's bond "Ransomed by you" belongs here too.)
function ransomed(w, p, from, since) {
  if (p.kind === 'vassal' && w.time - since <= RIDE_T.vassalWait) mark(w, p, RIDE_T.vassalPaid, `Ransomed me from ${from.short}`, Infinity);
}

// Every few minutes each captive is asked about, once, by one loop for everyone (RIDE_T.askEvery).
export function tickRansoms(w) {
  sweepCaptives(w);
  housesMove(w);
  const me = FACTIONS[0];
  // (a ransom you turned down is not put to you again for a long while, as any declined offer: diplomacy.js)
  const put = (H, p, o, declined) => {
    const kind = `ransom:${p.pid}`;
    if (!offerResting(w, H.index, kind)) w.hooks.offer?.({ house: H, ...o, decline: () => { declined?.(); return offerDeclined(w, H.index, kind); } });
  };
  for (const p of w.people.slice()) {
    const h = p.hold;
    if (!h || h.kind !== 'captive' || !p.alive || w.time - (h.askedAt ?? 0) < RIDE_T.askEvery) continue;
    h.askedAt = w.time;
    const holder = FACTIONS[h.by], theirs = p.side === null ? null : FACTIONS[p.side], mine = p === lordOf(w, 0);
    const name = captiveName(w, p);
    if (!holder?.alive) {
      freeCaptive(w, p);
      if (p.side === 0) w.log(mine ? 'Your gaolers are broken; you walk free.' : `${cap(name)} walks free: the gaolers are broken.`);
      continue;
    }
    // (their own house broken: free, and they leave the realm)
    if (!theirs || theirs.alive === false) { freeCaptive(w, p); p.side = null; continue; }
    // (the north does not bargain, but for a jarl: homeland.js; nor do the die-hards of a pretender)
    if (h.by === 0 && theirs.invader && p.jarlOf) { jarlOffer(w, p); continue; }
    if (holder.invader || theirs.invader || p.pretender) continue;
    const price = ransomPrice(w, p), at = w.byId[h.at]?.name || 'their hold', he = heShe(p), since = h.since;
    // (settled once: the card may wait while they are freed some other way)
    const still = () => p.alive && p.hold === h;
    if (h.by === 0) {
      if (theirs.bandit) continue;   // (outlaws pay nothing for theirs)
      const what = p.kind === 'captain' ? `Captain ${p.name}, level ${p.level}` : name;
      put(theirs, p, { title: p.kind === 'lord' ? `${theirs.name} offers ransom for its lord` : `${theirs.lord} offers ransom`,
        text: `${p.kind === 'lord' ? `${price} gold to send ${theirs.lord} home.` : `${price} gold for ${what}, whom you hold.`} ${cap(he)} is held at ${at}.`,
        accept: () => {
          if (!still()) return { text: 'They are no longer yours to give back.' };
          theirs.gold = Math.max(0, theirs.gold - price); me.gold += price;
          freeCaptive(w, p);
          sway(w, theirs.index, -RIDE_T.theirMen, 'Ransomed their men');
          w.log(p.kind === 'lord' ? `${theirs.lord} goes home for ${price} gold.` : `${p.kind === 'captain' ? `Captain ${p.name}` : name} goes home to ${theirs.name} for ${price} gold.`);
          if (p.kind === 'lord') w.chron?.(`${theirs.lord} was ransomed for ${price} gold.`);
        } });
    } else if (p.side === 0) {
      const who = p.kind === 'captain' ? `Captain ${p.name}` : name;
      const where = mine ? `You are held at ${at} (take it and you go free).` : `${cap(he)} is held at ${at} (take it and ${he} goes free).`;
      put(holder, p, { title: mine ? `${holder.lord} holds you` : `${holder.lord} holds ${p.kind === 'captain' ? 'your captain' : name}`,
        text: mine ? `${price} gold, and you go home. Until then you can ride with no army. ${where}` : `${cap(who)} will be sent home for ${price} gold. ${where}`,
        accept: () => {
          if (!still()) return { text: mine ? 'You are no longer held.' : `${cap(who)} is no longer held.` };
          if (me.gold < price) return { text: mine ? `Your treasury has only ${Math.floor(me.gold)} gold.` : `You have only ${Math.floor(me.gold)} gold.` };
          me.gold -= price; holder.gold += price;
          freeCaptive(w, p);
          ransomed(w, p, holder, since);
          if (!mine) bond(w, p, lordOf(w, 0), 'Ransomed by you');   // (a favour kept, for anyone of yours: ties.js)
          w.log(mine ? 'You are ransomed and ride home.' : `${cap(who)} is home, ransomed for ${price} gold.`);
          if (mine) w.chron?.(`You were ransomed from ${holder.name} for ${price} gold.`);
          return { text: mine ? 'You are home.' : `${cap(who)} is home.` };
        } },
        p.kind === 'vassal' ? () => mark(w, p, -RIDE_T.vassalLeft, `Left me in ${holder.short}'s chains`, RIDE_T.vassalLeftFade) : null);
    } else if (!theirs.bandit && theirs.gold >= price + banCost(w, theirs)) {
      // (a house pays another for its own, keeping back what a call of its ban costs)
      theirs.gold -= price; holder.gold += price;
      freeCaptive(w, p);
      if (w.knows?.(theirs.index) || w.knows?.(holder.index)) w.log(`${theirs.name} has ransomed ${name} from ${holder.name} for ${price} gold.`, 2);
    }
  }
}

// A line for the army panel.
// (`listed`: the riders' line is shown under it, which names the lord already.)
export function captainLine(w, a, { listed = false } = {}) {
  const c = captainOf(w, a), out = [];
  // (yours with a skill in command is said even where the riders' line names you: lordsheet.js rideLine)
  if (a.lord !== null && a.lord !== undefined && (!listed || (a.lord === 0 && skill(w, 0, 'command')))) out.push(a.lord === 0 ? rideLine(w) : `${lordName(w, a.lord)} rides with it`);
  if (c) out.push(`Captain ${c.name}, level ${c.level}${c.traits.length ? ` · ${c.traits.map(traitName).join(', ')}` : ''}`);
  return out.join('<br>');
}
// Under it, who else rides: the whole list, each one's numbers on hover. Nothing with no more than the commander.
export function ridersLine(w, a) {
  const waits = a.side === 0 && a.lordWaits ? placeName(w, w.lordAt()) : null;
  const others = ridersOfArmy(w, a).filter(p => p !== captainOf(w, a));
  return others.length || waits ? ridesLine(w, a.riders, { waits }) : '';
}
export const captainMemory = (w, a) => (captainOf(w, a)?.memory || []).map(m => m.text).join('\n');
