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
import { FACTIONS, headcount } from './world.js';
import { traitName, CAPTAIN_TRAITS } from '../battle.js';
import { grudge, offerResting, offerDeclined } from './diplomacy.js';
import { dropFathers, sway } from './opinion.js';
import { walledPlace } from './places.js';
import { banCost } from './arriere.js';
import { mark } from './vassals.js';
import { warEvent } from './warbook.js';
import { addPerson, succeed, SURNAMES, personOf, lordOf, familyOf, heirOf, isHeir, relationTo, isGrown, grownIn, held, hurtLeft, armyOf, hostOfRider, fightOf, free, firstName } from './people.js';
import { RIDE_T, presenceEffects } from './ridet.js';

export { RIDE_T, held, free };

const FIRST = ['Aldric', 'Bennet', 'Corin', 'Dunstan', 'Emeric', 'Garrick', 'Hugh', 'Jory', 'Kester', 'Leofric', 'Merek', 'Osbert',
  'Piers', 'Roland', 'Sewell', 'Tobin', 'Warin', 'Ada', 'Bryony', 'Elswyth', 'Gunnora', 'Hawise', 'Joan', 'Mabel'];
const LAST = SURNAMES;
const MIN_MEN = 20;
export const HURT = RIDE_T.hurt;   // seconds your lord stays home after a bad wound

const living = w => w.captains.filter(c => c.alive && !c.hold && !hurtLeft(w, c));
// What he is called in a line of news: a northern jarl by his own title.
const titled = c => (c.jarl ? c.name : `Captain ${c.name}`);
export const captainOf = (w, a) => (a?.captain ? (w.captains || []).find(c => c.id === a.captain && c.alive && !c.hold) || null : null);

export function makeCaptain(w, side) {
  const r = () => w.rand();
  const first = FIRST[Math.floor(r() * FIRST.length)];
  const c = { id: (w.captainId = (w.captainId || 0) + 1), side, name: `${first} ${LAST[Math.floor(r() * LAST.length)]}`,
    level: 1, xp: 0, alive: true, battles: 0, traits: [], memory: [], army: null };
  return addPerson(w, c, 'captain');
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
  for (const p of ridersOfArmy(w, a).filter(p => rides(w, p))) { alight(w, p); (at.riders ||= []).push(p.pid); }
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

// A new army takes the best idle captain of its side, or a new one; a house's lord rides with its great hosts.
// `not`: a captain just sent home, who is not to be picked again.
export function assignCaptain(w, a, not = null) {
  if (a.wagon || a.mode === 'wagon' || headcount(a.units) < MIN_MEN) return;
  a.riders ||= [];
  if (!ridersOfArmy(w, a).some(p => p.kind === 'captain' && rides(w, p))) {
    const idle = living(w).filter(c => c.side === a.side && c !== not && !c.army && !c.king && !fightOf(w, c.pid) && !hostOfRider(w, c.pid)).sort((x, y) => y.xp - x.xp)[0];
    board(w, a, idle || makeCaptain(w, a.side));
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
  if (L && H.lordAlive !== false && (hot ? a.mode !== 'raid' : men >= RIDE_T.lordFrom) && free(w, L)) out.push(L);
  if (kin && men >= RIDE_T.kinFrom) {
    const heir = heirOf(w, side);
    out.push(...familyOf(w, side).filter(p => p.kind === 'kin' && p !== L && p.side === side && (hot || p !== heir) && free(w, p))
      .sort((x, y) => y.born - x.born).slice(0, RIDE_T.kinMax));
  }
  return out;
}

// ---- presence ----

// What a person adds in the field: named passive effects (ridet.js presenceEffects; the battle reads them by key).
export function presence(w, p) {
  if (p.kind === 'lord') return presenceEffects('lord');
  if (p.kind === 'kin') return presenceEffects('kin');
  return presenceEffects('command', { level: p.kind === 'vassal' ? 1 + (p.title || 0) : p.level || 1, traits: p.traits || [] });
}
const levelOf = p => (p.kind === 'vassal' ? 1 + (p.title || 0) : p.level || 1);
const num = n => (Math.round(n * 10) / 10).toString();
const hit = n => `${num(n * 100)}%`;

// A rider's name as the lists show it.
export function riderName(w, p) {
  if (p === lordOf(w, 0)) return 'You';
  if (p.kind === 'lord') return FACTIONS[p.side]?.lord || p.name;
  if (p.kind === 'captain') return p.jarl || p.king ? p.name : `Captain ${p.name.split(' ').at(-1)} (${p.level})`;
  if (p.kind === 'kin') return firstName(p.name);
  return p.name;
}
// What a person adds, in a few words, for a Muster row.
export function riderAdds(w, p) {
  const T = RIDE_T;
  if (p.kind === 'lord') return `steadies the whole host (+${T.lordArmy * T.bloodMorale} morale), more near you (+${T.lordNear * T.bloodMorale})`;
  if (p.kind === 'kin') return `men near them +${T.kinNear * T.bloodMorale} morale, hits +${hit(T.kinNear * T.bloodHit)}`;
  const L = levelOf(p);
  return `their regiment +${L * T.cmdMorale} morale, hits +${hit(L * T.cmdHit)}`;
}
// The numbers, worked out, for a hover: one line a person.
export function riderHover(w, p) {
  const T = RIDE_T, who = riderName(w, p), me = p === lordOf(w, 0);
  if (p.kind === 'lord') return `${who}: the whole host +${T.lordArmy * T.bloodMorale} morale and +${hit(T.lordArmy * T.bloodHit)} to hit; within ${T.lordReach} m of ${me ? 'you' : 'them'} +${T.lordNear * T.bloodMorale} and +${hit(T.lordNear * T.bloodHit)}`;
  if (p.kind === 'kin') return `${who}: within ${T.kinReach} m +${T.kinNear * T.bloodMorale} morale and +${hit(T.kinNear * T.bloodHit)} to hit`;
  const L = levelOf(p), near = L * T.nearShare, traits = (p.traits || []).map(k => (CAPTAIN_TRAITS[k] ? `${CAPTAIN_TRAITS[k].name} (${CAPTAIN_TRAITS[k].does.replace(/^his /, 'their ')})` : '')).filter(Boolean);
  return `${who}: their regiment +${L * T.cmdMorale} morale, +${hit(L * T.cmdHit)} to hit and ${hit(Math.min(T.cmdSteadyMax, L * T.cmdSteady))} less morale lost; within ${T.commandReach} m +${num(near * T.cmdMorale)} and +${hit(near * T.cmdHit)}${traits.length ? `; ${traits.join(', ')}` : ''}`;
}
// "Rides: You · Captain Hale (3) · Aelis", each person's numbers on hover. '' with nobody. waits: your lord on the way.
export function ridesLine(w, pids, { waits = null } = {}) {
  const esc = t => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  // (the commander first, then the lord, then the rest, as an army holds them)
  const all = (pids || []).map(pid => personOf(w, pid)).filter(p => p && p.alive && !p.gone);
  const cmd = all.filter(p => p.kind === 'captain').sort((a, b) => rankAs(b) - rankAs(a))[0];
  const place = p => (p === cmd ? 0 : p.kind === 'lord' ? 1 : 2), list = all.slice().sort((a, b) => place(a) - place(b));
  const parts = list.map(p => `<span title="${esc(riderHover(w, p))}">${esc(riderName(w, p))}</span>`);
  if (waits) parts.push(`<span title="${esc(riderHover(w, lordOf(w, 0)))}">You: joins when the host passes ${esc(waits)}</span>`);
  return parts.length ? `Rides: ${parts.join(' · ')}` : '';
}

// ---- in the field and in a village ----

// Seats an army's riders (or a place's) with its regiments in a battle: the commander with the biggest foot regiment, the
// lord with the next, a vassal with the biggest of their own men, everyone else with the biggest regiment that has no
// rider yet, then doubling up from the biggest. `host`: the house whose army (or place) it is; a lord of another is an
// ally's. Returns the seats taken.
export function fieldRiders(w, battle, side, pids, regs, host) {
  const list = (pids || []).map(pid => personOf(w, pid)).filter(p => p && rides(w, p));
  // (a village's battle has seen other fights: those no longer on its field are no longer its riders)
  battle.riders = battle.riders.filter(R => R.side !== side || (!R.died && R.soldier.alive && !R.soldier.gone && !R.reg.gone));
  if (!list.length || !regs?.length) return [];
  const big = (x, y) => y.alive - x.alive, foot = regs.filter(r => !r.T.range && !r.T.engine).sort(big);
  const line = foot.length ? foot : regs.slice().sort(big);
  // (one with no rider yet: foot first, then the bows and horse that are left)
  const unridden = () => line.find(r => !taken.has(r)) || regs.filter(r => !r.T.engine).sort(big).find(r => !taken.has(r));
  const taken = new Set(battle.riders.filter(R => R.side === side).map(R => R.reg));
  const cmd = list.find(p => p.kind === 'captain'), lords = list.filter(p => p.kind === 'lord');
  const order = [cmd, ...lords, ...list.filter(p => p.kind === 'vassal'), ...list.filter(p => p !== cmd && p.kind !== 'lord' && p.kind !== 'vassal')].filter(Boolean);
  let spare = 0;
  const seats = [];
  for (const p of order) {
    let reg = null;
    if (p === cmd) reg = line[0];
    else if (p === lords[0]) reg = line[1] || line[0];
    else if (p.kind === 'vassal') {
      const own = regs.filter(r => (r.vas ?? r.spec?.vas) === p.id).sort(big);
      reg = own[0] || unridden();
    } else reg = unridden();
    reg ||= line[spare++ % line.length];
    taken.add(reg);
    const kind = p.kind === 'lord' ? 'lord' : p.kind === 'kin' ? 'kin' : 'command';
    // (a captain's record is his own in the battle, which writes his xp and memory; a lord goes as the name the field knows)
    const who = p.kind === 'lord' ? { pid: p.pid, side: p.side, name: lordName(w, p.side), sex: p.sex, lady: p.sex === 'f', alive: true } : p;
    const opts = { effects: presence(w, p), level: levelOf(p), house: p.kind === 'lord' && host !== undefined && p.side !== host ? p.side : null };
    const s = kind === 'lord' ? battle.setLord(side, who, reg, opts) : battle.addRider(side, who, kind, reg, opts);
    if (s) seats.push(s);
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
  if (side === 0) return `The Lord of ${(FACTIONS[0].seat || w.home)?.name || 'your house'}`;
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
  for (const q of w.pois) if (q.riders?.length) q.riders = q.riders.filter(pid => { const p = personOf(w, pid); return p && rides(w, p) && (p.side === q.owner || (p.side !== 0 && q.owner === 0 && w.sworn(p.side))) && !armyOf(w, pid); });
}

const CAPTURE = 1 / 3;

// ---- after a fight ----

// After a battle the player was in: every rider's report, and what became of them. won: whether you won it. sides: who
// fought each side, where no army says (a place assaulted). Until V2-5b, the ends are as they were: a captain struck down
// dies; one on the beaten side is taken one time in three; a lord struck down falls, and one wounded on the losing side is
// taken. Kin and vassals who rode come home.
export function afterBattle(w, battle, armies, where, won = null, sides = null) {
  for (const side of [0, 1]) {
    const a = armies[side] || null;
    const mySide = a?.side ?? sides?.[side], foeSide = armies[1 - side]?.side ?? sides?.[1 - side];
    const foe = side === 0 ? FACTIONS[foeSide]?.short : 'you';
    const all = battle.ridersOf(side);
    for (const R of [...all.filter(R => R.captain), ...all.filter(R => !R.captain)]) {
      const rep = battle.riderReport(R, { where, foe, at: Math.round(w.time) });
      const p = personOf(w, R.person.pid);
      if (!p) { console.warn(`[riders] ${R.person.name} is nobody on record`); continue; }
      const mine = side === 0, takenBy = mine ? foeSide ?? w.bandits : 0;
      if (p.kind === 'captain') captainEnd(w, rep, p, { mine, takenBy, where, won, house: mySide ?? p.side, near: a });
      else if (rep.lord) {
        const wounded = !rep.died && R.soldier.hp < 35;
        if (rep.died) lordFell(w, a, where, p);
        // A wounded lord on the losing side is taken.
        else if (wounded && won !== null && won !== mine) { takeCaptive(w, p, takenBy, { near: a, where }); if (a && a.lord === p.side) a.lord = null; }
        else if (wounded && p === lordOf(w, 0)) { p.hurtUntil = w.time + HURT; alight(w, p); w.log('Your lord is wounded and carried home to mend.', 1); }
      }
    }
  }
}
function captainEnd(w, rep, C, { mine, takenBy, where, won, house, near = null }) {
  if (rep.died) {
    C.alive = false;
    const a = armyOf(w, C.pid);
    alight(w, C);
    if (a && C.id === a.captain) a.captain = null;
    if (a) assignCaptain(w, a);   // (a commander gone leaves the army to the next pick)
    w.log(mine ? `Your captain ${C.name} fell${where ? ` at ${where}` : ''}.` : `The enemy captain ${C.name} fell${where ? ` at ${where}` : ''}.`, mine ? 1 : 0);
    if (!mine && where) grudge(w, house, 'captain', where);
  } else if (won !== null && won !== mine && w.rand() < CAPTURE) {
    takeCaptive(w, C, takenBy, { near, where });
  } else if (mine && (rep.levelled || rep.trait)) {
    w.log(`${titled(C)}${rep.levelled ? ` is now level ${C.level}` : ''}${rep.levelled && rep.trait ? ', and' : ''}${rep.trait ? ` ${rep.traitName}` : ''}.`);
  }
}

// A rider struck down in a village's fight: a captain dies, as ever. (Until V2-5b nothing else comes of it.)
export function riderFellInVillage(w, R) {
  const p = personOf(w, R.person.pid);
  if (!p || !R.captain || p.kind !== 'captain') return;
  p.alive = false;
  alight(w, p);
}

// A lord falls in battle. Yours is carried from the field gravely hurt (you are the
// house; the campaign goes on); a rival's heir takes up the banner, and the house reels.
function lordFell(w, a, where, person = null) {
  const side = person ? person.side : a?.lord;
  const p = person || lordOf(w, side);
  if (p) alight(w, p);
  if (a && a.lord === side) a.lord = null;
  if (side === 0) {
    if (p) p.hurtUntil = w.time + HURT * 2;
    w.log(`You were struck down${where ? ` at ${where}` : ''}, and carried from the field more dead than alive.`, 1);
    w.chron?.(`You were struck down${where ? ` at ${where}` : ''} and carried from the field.`);
    return;
  }
  const H = FACTIONS[side];
  if (!H) return;
  const was = H.lord, r = succeed(w, side, 'battle');   // (the heir of the blood: people.js)
  if (!r) return;
  H.lordAlive = true;
  H.mourning = w.time + 900;
  dropFathers(w, side);   // (the heir holds the house's marks now, and this grudge for a father takes the place of any)
  grudge(w, side, 'father', where || 'the battle', 0, { rel: r.rel, his: r.heir.sex === 'f' ? 'her' : 'his' });
  w.log(`${was} has fallen${where ? ` at ${where}` : ''}! ${H.lord} takes up the banner of ${H.name}.`, 0);
  w.chron?.(`${was} fell${where ? ` at ${where}` : ''}, and ${H.lord} took up the banner of ${H.name}.`);
  w.hooks.herald?.({ house: H, title: `${was} is dead`, text: `Fallen in battle${where ? ` at ${where}` : ''}. ${H.lord} is lord of ${H.name} now, and the house is shaken.` });
}

// ---- captives, one shape for everyone (V2-5 rules 7 and 8) ----
// Anyone held has p.hold = { by (the side holding), at (a place of theirs), since, askedAt, kind: 'captive' | 'hostage',
// movedAt, until (a hostage's) }. A siege that takes the place breaks them out. Anyone mending has p.hurtUntil.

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
export function takeCaptive(w, p, by, { near = null, at = null, where = '', quiet = false } = {}) {
  if (!p || !p.alive || p.hold || p.side === by || by === null || by === undefined) return false;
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
  const kept = `${cap(heShe(p))} is held at ${place.name}.`, name = captiveName(w, p);
  const say = (text, tone) => { if (!quiet) w.log(text, tone); };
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

// What is asked for p.
export function ransomPrice(w, p) {
  const R = RIDE_T.ransom;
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
    // (the north does not bargain, nor do the die-hards of a pretender)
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
  if (!listed && a.lord !== null && a.lord !== undefined) out.push(a.lord === 0 ? 'You ride with this army' : `${lordName(w, a.lord)} rides with it`);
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
