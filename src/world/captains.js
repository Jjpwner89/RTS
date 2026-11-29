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
import { dropFathers } from './opinion.js';
import { warEvent } from './warbook.js';
import { addPerson, succeed, SURNAMES, personOf, lordOf, familyOf, heirOf, isGrown, grownIn, held, hurtLeft, armyOf, hostOfRider, fightOf, free, firstName } from './people.js';
import { RIDE_T, presenceEffects } from './ridet.js';

export { RIDE_T, held, free };

const FIRST = ['Aldric', 'Bennet', 'Corin', 'Dunstan', 'Emeric', 'Garrick', 'Hugh', 'Jory', 'Kester', 'Leofric', 'Merek', 'Osbert',
  'Piers', 'Roland', 'Sewell', 'Tobin', 'Warin', 'Ada', 'Bryony', 'Elswyth', 'Gunnora', 'Hawise', 'Joan', 'Mabel'];
const LAST = SURNAMES;
const MIN_MEN = 20;
export const HURT = RIDE_T.hurt;   // seconds your lord stays home after a bad wound

const living = w => w.captains.filter(c => c.alive && c.captive === undefined);
// What he is called in a line of news: a northern jarl by his own title.
const titled = c => (c.jarl ? c.name : `Captain ${c.name}`);
export const captainOf = (w, a) => (a?.captain ? (w.captains || []).find(c => c.id === a.captain && c.alive && c.captive === undefined) || null : null);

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
const rides = (w, p) => p.alive && !p.gone && held(w, p) === null && isGrown(w, p);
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
      if (p.kind === 'captain') captainEnd(w, rep, p, { mine, takenBy, where, won, house: mySide ?? p.side });
      else if (rep.lord) {
        const wounded = !rep.died && R.soldier.hp < 35;
        if (rep.died) lordFell(w, a, where, p);
        // A wounded lord on the losing side is taken.
        else if (wounded && won !== null && won !== mine) lordTaken(w, a, takenBy, where, p);
        else if (wounded && p === lordOf(w, 0)) { w.lordHurt = w.time + HURT; alight(w, p); w.log('Your lord is wounded and carried home to mend.', 1); }
      }
    }
  }
}
function captainEnd(w, rep, C, { mine, takenBy, where, won, house }) {
  if (rep.died) {
    C.alive = false;
    const a = armyOf(w, C.pid);
    alight(w, C);
    if (a && C.id === a.captain) a.captain = null;
    if (a) assignCaptain(w, a);   // (a commander gone leaves the army to the next pick)
    w.log(mine ? `Your captain ${C.name} fell${where ? ` at ${where}` : ''}.` : `The enemy captain ${C.name} fell${where ? ` at ${where}` : ''}.`, mine ? 1 : 0);
    if (!mine && where) grudge(w, house, 'captain', where);
  } else if (won !== null && won !== mine && w.rand() < CAPTURE) {
    takePrisoner(w, C, takenBy, null, where);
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
    w.lordHurt = w.time + HURT * 2;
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

// ---- prisoners and ransom ----
// A beaten side's captain may be taken (one time in three), and a lord wounded on the
// losing side always is. Their house offers gold for them now and then; your own are
// held to ransom the same way. c.captive is the side holding a captain; a house's lord
// held prisoner is H.captive (the holding side), and yours is w.lordCaptive.
const CAPTURE = 1 / 3, ASK_EVERY = 240;
const price = c => 60 + c.level * 45;
const LORD_PRICE = 350;

export function takePrisoner(w, c, by, a, where) {   // (exported for checks(), as lordTaken)
  c.captive = by;
  c.askedAt = w.time;
  if (c.pid !== undefined) {
    const army = armyOf(w, c.pid);
    alight(w, c);
    if (army) assignCaptain(w, army);
  }
  warEvent(w, by, c.side, 'captain', { place: where || '' });
  w.log(by === 0 ? `${titled(c)} of ${FACTIONS[c.side]?.name} is your prisoner.` : `Your captain ${c.name} was taken prisoner${where ? ` at ${where}` : ''}.`, by === 0 ? 0 : 1);
  w.chron?.(by === 0 ? `${titled(c)} of ${FACTIONS[c.side]?.name} was taken prisoner${where ? ` at ${where}` : ''}.` : `Your captain ${c.name} was taken prisoner${where ? ` at ${where}` : ''}.`);
}

export function lordTaken(w, a, by, where, person = null) {
  const side = person ? person.side : a.lord;
  const p = person || lordOf(w, side);
  if (p) alight(w, p);
  if (a && a.lord === side) a.lord = null;
  warEvent(w, by, side, 'lord', { place: where || '' });
  if (side === 0) {
    w.lordCaptive = by;
    w.lordAskedAt = w.time;
    w.log(`You were taken prisoner by ${FACTIONS[by]?.name}${where ? ` at ${where}` : ''}!`, 1);
    w.chron?.(`You were taken prisoner by ${FACTIONS[by]?.name}${where ? ` at ${where}` : ''}.`);
    return;
  }
  const H = FACTIONS[side];
  if (!H) return;
  H.captive = by;
  H.askedAt = w.time;
  w.log(`${H.lord} is your prisoner!`, 0);
  w.chron?.(`${H.lord} was taken prisoner${where ? ` at ${where}` : ''}.`);
  w.hooks.herald?.({ house: H, title: `${H.lord} is your prisoner`, text: `${H.name} will pay to have its lord back. Until then its great hosts march without him.` });
}

// Every few minutes each house offers ransom for its people you hold, and asks it for
// yours. Accept and the gold changes hands; refuse and they ask again later.
export function tickRansoms(w) {
  const me = FACTIONS[0];
  // (a ransom you turned down is not put to you again for a long while, as any declined offer: diplomacy.js)
  const put = (H, kind, o) => { if (!offerResting(w, H.index, kind)) w.hooks.offer?.({ house: H, ...o, decline: () => offerDeclined(w, H.index, kind) }); };
  for (const c of w.captains || []) {
    if (c.captive === undefined || !c.alive || w.time - (c.askedAt ?? 0) < ASK_EVERY) continue;
    c.askedAt = w.time;
    const H = FACTIONS[c.side === 0 ? c.captive : c.side], gold = price(c);
    if (!H?.alive) { if (c.side === 0) delete c.captive; else c.alive = false; continue; }
    if (H.invader) continue;   // the north is not bargained with
    if (c.captive === 0) put(H, `ransom:${c.name}`, { title: `${H.lord} offers ransom`, text: `${gold} gold for Captain ${c.name}, level ${c.level}, whom you hold.`,
      accept: () => { H.gold = Math.max(0, H.gold - gold); me.gold += gold; delete c.captive; w.log(`Captain ${c.name} goes home to ${H.name} for ${gold} gold.`); } });
    else if (c.side === 0) put(H, `ransom:${c.name}`, { title: `${H.lord} holds your captain`, text: `Captain ${c.name} will be sent home for ${gold} gold.`,
      accept: () => { if (me.gold < gold) return { text: `You have only ${Math.floor(me.gold)} gold.` }; me.gold -= gold; H.gold += gold; delete c.captive; w.log(`Captain ${c.name} is home, ransomed for ${gold} gold.`); return { text: `Captain ${c.name} is home.` }; } });
  }
  for (const H of FACTIONS) {
    if (H.captive !== 0 || !H.alive || w.time - (H.askedAt ?? 0) < ASK_EVERY) continue;
    H.askedAt = w.time;
    put(H, 'ransom-lord', { title: `${H.name} offers ransom for its lord`, text: `${LORD_PRICE} gold to send ${H.lord} home.`,
      accept: () => { H.gold = Math.max(0, H.gold - LORD_PRICE); me.gold += LORD_PRICE; delete H.captive; w.log(`${H.lord} goes home for ${LORD_PRICE} gold.`); w.chron?.(`${H.lord} was ransomed for ${LORD_PRICE} gold.`); } });
  }
  if (w.lordCaptive !== undefined && w.lordCaptive !== null && w.time - (w.lordAskedAt ?? 0) >= ASK_EVERY) {
    w.lordAskedAt = w.time;
    const H = FACTIONS[w.lordCaptive];
    if (!H?.alive) { w.lordCaptive = null; w.log('Your gaolers are broken; you walk free.'); return; }
    put(H, 'ransom-you', { title: `${H.lord} holds you`, text: `${LORD_PRICE} gold, and you go home. Until then you can ride with no army.`,
      accept: () => { if (me.gold < LORD_PRICE) return { text: `Your treasury has only ${Math.floor(me.gold)} gold.` }; me.gold -= LORD_PRICE; H.gold += LORD_PRICE; w.lordCaptive = null; w.log('You are ransomed and ride home.'); w.chron?.(`You were ransomed from ${H.name} for ${LORD_PRICE} gold.`); return { text: 'You are home.' }; } });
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
