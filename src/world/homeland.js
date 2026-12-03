// Norrhold's homeland, V3's end (specs/V3_6_NORRHOLD_AND_THE_HOMELAND.md Part C): how it opens past the Gate, what
// stands in its holds, its jarls and their heirs, guards, larders and shares, the Fell marching out, the Winter
// Throne's sallies, a jarl's ransom, and what its places' cards say. The waves are north.js's (one wave machine), the
// numbers homelandt.js's. state: w.north (stage 'homeland', fallen, fell, sally, vengeance).
import { FACTIONS, headcount, dist, unit, recruit, roughly } from './world.js';
import { northUnits, giantsOrNot, gateOf, northMages, northKind, extraWords, clock, JARLS } from './north.js';
import { HOMELAND, JARLDOMS, THRONE, HOMELAND_WAVES } from './homelandt.js';
import { addPerson, roll, rename, personOf, lordOf, nameOf } from './people.js';
import { alight, board, sweepCaptives, freeCaptive } from './captains.js';
import { mark } from './vassals.js';
import { TYPES } from '../battle.js';

const about = n => roughly(n).toLocaleString('en-GB');
const her = p => (p.sex === 'f' ? { he: 'she', him: 'her', his: 'her', He: 'She' } : { he: 'he', him: 'him', his: 'his', He: 'He' });
const TEMPER_WORD = { hothead: 'a hothead', schemer: 'a schemer', turtler: 'a turtler', raider: 'a raider' };

export const inHomeland = w => w.north?.stage === 'homeland';
export const holds = w => w.pois.filter(p => p.homeland && p.kind === 'jarldom');
export const throneOf = w => w.pois.find(p => p.homeland && p.kind === 'throne') || null;
export const steadingOf = (w, p) => w.pois.find(q => q.homeland && q.kind === 'steading' && q.of === p.id) || null;
// A hold's name in a sentence ("Skarholt"), from "Skarholt Fell", "Kolgard Long Hall" or "The Rime-tower of Isenvik".
export const shortName = p => p.name.replace(/^The Rime-tower of /, '').replace(/ (Fell|Long Hall|Howe)$/, '');

// ---- the jarls ----

export const jarlOf = (w, p) => w.people.find(q => q.jarlOf === p.id && q.alive) || null;
const heirOfHold = (w, p) => w.people.find(q => q.heirTo === p.id && q.alive) || null;
// Free to lead his hold: alive and not held.
export const jarlFree = (w, p) => { const j = jarlOf(w, p); return !!j && !j.hold; };
// A hold standing: the north's, with a jarl of its own free (specs/V3_6 rule 36: a held jarl's hold counts for nothing).
export const standing = (w, p) => p.owner === w.invader && jarlFree(w, p);
export const standingHolds = w => holds(w).filter(p => standing(w, p));

function newJarl(w, p, salt, used) {
  const rec = { name: 'Jarl', side: w.invader, level: JARLDOMS[p.jarldom].level, xp: 0, alive: true, battles: 0, army: null,
    jarl: true, leaning: JARLDOMS[p.jarldom].temper, traits: [], memory: [] };
  addPerson(w, rec, 'captain');
  rec.id = (w.captainId = (w.captainId || 0) + 1);
  // (a name rolled for him, never w.rand: the campaign's other rolls stay as they were)
  const free = JARLS.filter(n => !used.has(n));
  const pick = (free.length ? free : JARLS)[Math.floor(roll(w, rec.pid, salt) * (free.length || JARLS.length))];
  used.add(pick);
  rename(rec, `Jarl ${pick}`);
  (p.riders ||= []).push(rec.pid);
  return rec;
}

// ---- what stands there ----

const guardUnits = (p, men) => {
  const dogs = Math.round(men * (JARLDOMS[p.jarldom]?.dogs || 0));
  return [...northUnits(men - dogs, 3).map(u => ({ ...u, name: `${shortName(p)} guard` })), ...(dogs ? [unit('wardog', dogs, `${shortName(p)} dogs`)] : [])];
};
const men = units => units.reduce((n, u) => n + (TYPES[u.key]?.giant ? 0 : u.count), 0);
// What a hold's or the Throne's guard is made good to.
export function guardFloor(w, p) {
  if (p.kind === 'throne') return THRONE.guard + THRONE.share * standingHolds(w).length;
  return JARLDOMS[p.jarldom]?.guard || 0;
}

function furnish(w) {
  const used = new Set();
  const throne = throneOf(w);
  for (const p of holds(w)) {
    const J = JARLDOMS[p.jarldom];
    p.garrison = [...guardUnits(p, J.guard), ...giantsOrNot(w, J.giants, J.level, { gate: p.jarldom === 'hall' })];
    p.stores = J.stores;
    if (J.gate) p.gateMul = J.gate;
    const jarl = newJarl(w, p, 71, used);
    const heir = newJarl(w, p, 72, used);
    heir.name = heir.name.replace(/^Jarl /, '');
    heir.jarl = false;
    heir.heirTo = p.id;
    jarl.jarlOf = p.id;
    northMages(w, p, J);
  }
  throne.garrison = [...northUnits(THRONE.guard + THRONE.share * holds(w).length, 4).map(u => ({ ...u, name: 'Throne guard' })), ...giantsOrNot(w, THRONE.giants, 8, { gate: true })];
  throne.stores = THRONE.stores;
  throne.gateMul = THRONE.gate;
  throne.frozen = true;   // nothing grows round it (supply.js)
  // The King waits in his hall, a lord among his own (he steadies them as any lord does: captains.js fieldRiders).
  const king = personOf(w, FACTIONS[w.invader].lordPid);
  // (this King is the one the Throne's card and the end card speak of, whoever may follow him: succession.js)
  if (king) { alight(w, king); (throne.riders ||= []).push(king.pid); w.north.king = king.pid; }
  else console.warn('[homeland] the north has no lord to sit the Winter Throne');
  // (its own wizards and shamans, and one more wizard for each hold while that hold stands: rule 36)
  northMages(w, throne, { frost: THRONE.frost, frostLevel: THRONE.frostLevel, shaman: THRONE.shaman });
  for (const p of holds(w)) for (const m of northMages(w, throne, { frost: 1, frostLevel: THRONE.shareLevel })) m.shareOf = p.id;
}

// ---- opening ----

// The land beyond the Gate joins the map. Also on loading a save made after it opened (save.js), which then puts
// every place back as it was.
export function joinHomeland(w) {
  const H = w.homeland, gate = gateOf(w);
  const added = w.joinLand(H, w.invader);
  for (const j of H.gateRoads) {
    const a = added.get(j);
    gate.links.push(a); a.links.push(gate);
    w.roads.push({ a: gate, b: a });
  }
  w.half = Math.max(w.half, ...[...added.values()].map(p => Math.max(Math.abs(p.x), Math.abs(p.z)) + 140));
  return added;
}

// V1's end becomes the opening (rule 39): the realm side of the wall is free of the north, and its own land is seen.
export function openHomeland(w) {
  const N = w.north, h = FACTIONS[w.invader];
  for (const p of w.pois.filter(p => p.owner === w.invader)) { p.owner = null; p.garrison = []; delete p.seat; }
  sweepCaptives(w);
  for (const a of w.armies.filter(a => !a.gone && a.side === w.invader)) w.removeArmy(a);
  const added = [...joinHomeland(w).values()];
  Object.assign(N, { stage: 'homeland', wave: 0, next: w.time + HOMELAND_WAVES.first, hosts: [], broken: [], took: [], fallen: [], larders: [] });
  furnish(w);
  h.seat = throneOf(w);
  h.gold = HOMELAND.hoard;   // spent on nothing but a jarl's ransom
  h.alive = true;
  w.updateVision();
  for (const p of added) { p.seen = true; p.known = { owner: p.owner, men: headcount(p.garrison), level: p.eco?.level ?? null, at: w.time }; }
  const jarls = holds(w).map(p => nameOf(w, jarlOf(w, p).pid));
  const list = jarls.length > 1 ? `${jarls.slice(0, -1).join(', ')} and ${jarls.at(-1)}` : jarls[0];
  w.log('The Gate is yours. Norrhold itself lies beyond it.', 1);
  w.chron('The Gate fell, and the realm’s host looked down into Norrhold.');
  w.hooks.homeland?.();   // (the map is made again with the new land on it)
  w.hooks.herald?.({ house: h, title: 'Norrhold itself', text: `The Gate is yours. From its towers you can see the whole of Norrhold: the holds of ${list}, and beyond them the Winter Throne. The north will come for the Gate first. Leave it a garrison, take the holds to thin the Throne, and bring everything you have.` });
  w.hooks.sound?.('horn');
}

// ---- time ----

const enemyNear = (w, p) => w.armies.some(a => !a.gone && !a.wagon && a.side !== w.invader && dist(a, p) < 60);
const quiet = (w, p) => p.owner === w.invader && p.siegeFood === undefined && !p.town && !enemyNear(w, p);

function makeGood(w) {
  for (const p of holds(w)) {
    if (!quiet(w, p) || !jarlFree(w, p)) continue;
    const short = guardFloor(w, p) - men(p.garrison);
    if (short > 0) for (const u of guardUnits(p, short)) recruit(p.garrison, u.key, u.count, u.name);
  }
  const t = throneOf(w);
  if (t && quiet(w, t)) {
    const short = guardFloor(w, t) - men(t.garrison);
    if (short > 0) for (const u of northUnits(short, 4)) recruit(t.garrison, u.key, u.count, 'Throne guard');
  }
}

// A jarl who has died is followed by his heir.
function succeed(w) {
  for (const p of holds(w)) {
    if (jarlOf(w, p)) continue;
    const heir = heirOfHold(w, p);
    if (!heir || p.owner !== w.invader) continue;
    heir.jarlOf = p.id; delete heir.heirTo;
    heir.jarl = true;
    heir.name = `Jarl ${heir.name}`;
    w.log(`${heir.name} is jarl of ${shortName(p)} now.`);
  }
}

// A hold fallen, or its jarl held: its shares leave the Throne and the north's hosts, said once (rule 36). A larder
// taken is stores lost for good (rule 35).
function shares(w) {
  const N = w.north, t = throneOf(w);
  N.fallen ||= []; N.larders ||= [];
  for (const p of holds(w)) {
    const s = steadingOf(w, p);
    if (s && s.owner !== w.invader && !N.larders.includes(p.id)) {
      N.larders.push(p.id);
      p.stores = Math.round((p.stores || JARLDOMS[p.jarldom].stores) * (1 - HOMELAND.larder));
      if (p.siegeFood !== undefined) p.siegeFood = Math.min(p.siegeFood, p.stores);
      w.log(`${shortName(p)}’s larder at ${s.name} is lost: its stores last a third less.`);
    }
    const out = !standing(w, p), was = N.fallen.includes(p.id);
    if (out === was) continue;
    if (!out) { N.fallen = N.fallen.filter(id => id !== p.id); continue; }   // (a jarl let go: his hold stands again)
    N.fallen.push(p.id);
    // the Throne is thinner at once
    if (t && t.owner === w.invader) {
      let spare = men(t.garrison) - guardFloor(w, t);
      for (const u of [...t.garrison].sort((a, b) => b.count - a.count)) {
        if (spare <= 0 || TYPES[u.key]?.giant) continue;
        const k = Math.min(spare, u.count - 3);
        if (k > 0) { u.count -= k; spare -= k; }
      }
    }
    // its wizard at the Throne leaves with the next host that musters (the Throne is thinner; the wizard is not lost)
    const wizards = w.people.filter(m => m.alive && !m.gone && m.shareOf === p.id && t?.riders?.includes(m.pid));
    for (const m of wizards) { delete m.post; delete m.shareOf; m.nextHost = true; }
    const next = HOMELAND_WAVES.waves[Math.min(N.wave, HOMELAND_WAVES.waves.length - 1)].jarl;
    const why = p.owner !== w.invader ? `${shortName(p)} has fallen` : `${shortName(p)} has no jarl`;
    w.log(`${why}: the Winter Throne loses ${THRONE.share} men${wizards.length ? ' and a frost wizard' : ''}, and the north’s next host is ${next} smaller.`);
    w.chron(`${why}, and the north was the weaker for it.`);
  }
}

// An army of yours bound for, or sitting before, a place.
const onIt = (w, a, p) => !a.gone && a.side === 0 && !a.wagon && !a.retreating && (a.siege?.p === p.id || a.target === p || a.path.at(-1) === p);

// A field fight put to the player (or the captain) between your army and one of the north's, here and now.
function fall(w, a, e, poi = null, extra = {}) {
  Object.assign(e, { x: a.x + 18, z: a.z - 18, at: null, path: [], halted: false, mode: 'march' });
  w.ask({ kind: 'field', army: a, enemy: e, poi, ...extra });
}

// The Fell does not wait behind its walls (rule 34).
function fellMarches(w) {
  const N = w.north;
  for (const p of holds(w)) {
    if (p.jarldom !== 'fell' || p.owner !== w.invader || p.town) continue;
    const coming = w.armies.find(a => onIt(w, a, p));
    if (!coming) { if (N.fell?.at && N.fell.place === p.id && !N.fell.out) N.fell = null; continue; }
    if (!N.fell) {
      const going = men(p.garrison) - HOMELAND.keepBack, g = p.garrison.reduce((n, u) => n + (TYPES[u.key]?.giant ? u.count : 0), 0);
      if (!jarlFree(w, p) || (going <= 0 && !g)) continue;
      N.fell = { place: p.id, army: coming.id, at: w.time + HOMELAND.meetWarn };
      const jarl = jarlOf(w, p);
      const J = her(jarl);
      const text = `${jarl.name} will not wait behind ${J.his} walls: ${J.he} leads out ${about(Math.max(0, going))} men${g ? ` and ${g} giant${g > 1 ? 's' : ''}` : ''} against you. They meet you in ${clock(HOMELAND.meetWarn)}.`;
      w.log(text, 1);
      w.hooks.herald?.({ house: FACTIONS[w.invader], title: `${jarl.name} marches out`, text });
      w.hooks.sound?.('horn');
      continue;
    }
    if (N.fell.place !== p.id || N.fell.out || w.time < N.fell.at || w.encounter) continue;
    const a = w.armies.find(x => x.id === N.fell.army && onIt(w, x, p)) || coming;
    const jarl = jarlOf(w, p);
    if (!jarl || jarl.hold) { N.fell = null; continue; }
    const host = sortie(w, p, Math.max(0, men(p.garrison) - HOMELAND.keepBack), `The host of ${jarl.name}`);
    if (!host) { N.fell = null; continue; }
    board(w, host, jarl);
    N.fell.out = host.id;
    fall(w, a, host);
  }
}

// `n` men of the guard and every giant, out of a place as a host of their own, to come home again after.
function sortie(w, p, n, name) {
  const out = [];
  let left = n;
  for (const u of p.garrison) {
    if (TYPES[u.key]?.giant) { out.push({ ...u }); u.count = 0; continue; }
    const k = Math.min(left, u.count);
    if (k < 3) continue;
    out.push({ ...u, count: k });
    u.count -= k; left -= k;
  }
  p.garrison = p.garrison.filter(u => u.count > 0);
  if (!out.length) return null;
  const a = w.spawnArmy(w.invader, out, p, name);
  a.home = p.id;
  return a;
}

// A host that came out goes back in when its fight is done.
function comeHome(w) {
  for (const a of w.armies.filter(a => !a.gone && a.side === w.invader && a.home)) {
    if (w.encounter?.enemy === a || a.halted) continue;
    const p = w.byId[a.home];
    if (!p || p.owner !== w.invader) { delete a.home; continue; }
    if (dist(a, p) < 30 && !a.path.length) {
      for (const u of a.units) recruit(p.garrison, u.key, u.count, u.name);
      for (const pid of a.riders || []) { const q = personOf(w, pid); if (q) { alight(w, q); (p.riders ||= []).push(pid); } }
      w.removeArmy(a);
      if (w.north.fell?.out === a.id) w.north.fell = null;
    } else if (!a.path.length || a.target !== p) { a.mode = 'march'; if (!w.order(a, p)) Object.assign(a, { path: [p], target: p, at: null }); }
  }
}

export const giantsAt = p => p.garrison.reduce((n, u) => n + (TYPES[u.key]?.giant ? u.count : 0), 0);
// The north's mages waiting in a place, counted by kind.
export function magesAt(w, p) {
  const list = (p.riders || []).map(pid => personOf(w, pid)).filter(m => m?.alive && !m.gone && !m.hold && m.magic?.north);
  return { frost: list.filter(m => northKind(m) === 'frost').length, shaman: list.filter(m => northKind(m) === 'shaman').length };
}
// The Throne's besieger of yours, if any.
export const atThrone = w => { const t = throneOf(w); return t ? w.armies.find(a => !a.gone && a.side === 0 && a.siege?.p === t.id && !a.retreating && !a.path.length) || null : null; };

// While you sit before the Throne, the King sallies at your engines (rule 41), each time told before.
function sallies(w) {
  const N = w.north, t = throneOf(w), S = THRONE.sally;
  if (!t || t.owner !== w.invader) return;
  const a = atThrone(w);
  if (!a) { N.sally = null; return; }
  // (giants out on a sally are not yet dead)
  if (!giantsAt(t) && !w.armies.some(x => !x.gone && x.home === t.id && x.units.some(u => TYPES[u.key]?.giant))) {
    if (!N.sallyOver) { N.sallyOver = true; w.log('The King’s giants are dead: he keeps behind his walls.'); }
    N.sally = null;
    return;
  }
  N.sallyOver = false;
  if (!giantsAt(t)) return;
  N.sally ||= { at: w.time + S.every, told: false };
  if (!N.sally.told && w.time >= N.sally.at - S.warn) {
    N.sally.told = true;
    N.sally.at = Math.max(N.sally.at, w.time + S.warn);
    const text = `The King’s giants are gathering behind the gate. They come out at your engines in ${clock(N.sally.at - w.time)}.`;
    w.log(text, 1);
    w.hooks.herald?.({ house: FACTIONS[w.invader], title: 'The King means to sally', text });
    w.hooks.sound?.('horn');
  }
  if (!N.sally.told || w.time < N.sally.at) return;
  // (none comes while a fight at the Throne is being had)
  if (w.encounter || t.town) return;
  const host = sortie(w, t, S.men, 'The King’s sally');
  N.sally = { at: w.time + S.every, told: false };
  if (host) fall(w, a, host, null, { sally: true });
}

export function tickHomeland(w) {
  succeed(w);
  shares(w);
  makeGood(w);
  fellMarches(w);
  sallies(w);
  comeHome(w);
}

// ---- a jarl's ransom (rule 33): the one bargain the north makes ----

export const ransomFor = p => HOMELAND.ransom.base + HOMELAND.ransom.level * (p.level || 1);
const holdOfJarl = (w, p) => w.byId[p.jarlOf] || null;

// Called by the one ransom loop (captains.js tickRansoms) for a jarl you hold.
export function jarlOffer(w, p) {
  const price = ransomFor(p), north = FACTIONS[w.invader], hold = holdOfJarl(w, p), at = w.byId[p.hold.at], J = her(p);
  if (!hold || !north || north.gold < price) return;
  const h = p.hold;
  const still = () => p.alive && p.hold === h;
  // (asked straight: the north has no other offers to make, and its envoys are stood down for good: beginPart2)
  w.hooks.offer?.({ house: north, title: `${shortName(hold)} offers ransom for ${p.name}`,
    text: `${price} gold to send ${p.name} home, from the King’s hoard. Take the gold and ${J.he} goes home, swearing to burn ${at?.name || `where you held ${J.him}`}, where you held ${J.him}. Keep ${J.him} and ${shortName(hold)} has no jarl: its guard is not made good and it sends no men to the north’s hosts.`,
    decline: () => {},
    accept: () => {
      if (!still()) return { text: `${J.He} is no longer yours to give back.` };
      north.gold = Math.max(0, north.gold - price);
      FACTIONS[0].gold += price;
      const me = lordOf(w, 0);
      freeCaptive(w, p);
      alight(w, p);
      (hold.riders ||= []).push(p.pid);
      (p.traits ||= []).push(`sold:${at?.name || 'your keep'}`);
      if (me) mark(w, p, -HOMELAND.hate, 'Held me and sold me back', Infinity);
      if (at) w.north.vengeance = { pid: p.pid, from: hold.id, to: at.id };
      w.log(`${p.name}, sold back to ${J.his} hold, swears to burn ${at?.name || `where ${J.he} was held`}.`, 1);
      w.chron(`${p.name} was ransomed for ${price} gold, and swore vengeance.`);
    } });
}

// ---- what its places say ----

export function homelandNote(w, p) {
  if (!w.north || !p) return '';
  const size = HOMELAND_WAVES.waves[Math.min(w.north.wave, HOMELAND_WAVES.waves.length - 1)];
  if (p.kind === 'pass' && p.beyond) {
    if (!inHomeland(w)) return '';
    return p.owner === w.invader ? 'The north holds your road home: take it again.' : 'Your road home. Leave it a garrison: the north’s hosts come for it first.';
  }
  if (!p.homeland) return '';
  if (p.kind === 'steading') {
    const hold = w.byId[p.of];
    return hold ? `${shortName(hold)}’s larder: take it and ${shortName(hold)}’s stores last a third less.` : '';
  }
  if (p.owner !== w.invader) return '';
  if (p.kind === 'jarldom') {
    const jarl = jarlOf(w, p), heir = heirOfHold(w, p), s = steadingOf(w, p), g = giantsAt(p);
    const who = jarl ? `${jarl.name}, ${TEMPER_WORD[jarl.leaning] || 'a jarl'}${jarl.hold ? ' (held)' : ''}${heir ? ` · heir: ${heir.name}` : ''}` : 'No jarl';
    const walls = p.walls === 'wood' ? 'timber walls' : p.jarldom === 'rime' ? 'stone walls and towers' : p.jarldom === 'hall' ? 'stone walls, its gate half as strong again' : 'stone walls';
    const bits = [`${who}. Behind ${walls}.`, `About ${about(men(p.garrison))} men${extraWords({ ...magesAt(w, p), giants: g })}. Stores for ${Math.round((p.stores || 0) / 60)} minutes.`];
    if (s && s.owner === w.invader) bits.push(`Its larder is ${s.name}: take it and its stores last a third less.`);
    bits.push(standing(w, p) ? `While it stands: +${size.jarl} to each of the north’s hosts, and ${THRONE.share} men and a frost wizard at the Winter Throne.` : 'It sends the north nothing now.');
    if (p.jarldom === 'fell') bits.push('A host marching on it is met on the road by its jarl.');
    return bits.join(' ');
  }
  if (p.kind === 'throne') {
    const n = standingHolds(w).length, g = giantsAt(p), king = personOf(w, w.north.king);
    return [`${king?.alive ? king.name : 'The King’s hall'} · two stone walls.`,
      `Holds about ${about(THRONE.guard)}, and ${THRONE.share} more and a frost wizard for each hold still standing (${n}): about ${about(guardFloor(w, p))}${extraWords(magesAt(w, p), ', with ')}.`,
      'Nothing grows here: a host that sits before it eats from its own carts and wagons.',
      g ? `While you sit before it, the King sallies every ${THRONE.sally.every / 60} minutes, while his giants live (${g}).` : 'The King’s giants are dead: he keeps behind his walls.',
      `Stores for ${Math.round((p.stores || 0) / 60)} minutes.`].join(' ');
  }
  return '';
}

// The goal line's addition in the homeland: how many holds stand, how strong the Throne, and a sally or the Fell coming.
export function homelandLine(w) {
  const t = throneOf(w), N = w.north;
  const bits = [`Holds standing: ${standingHolds(w).length} of ${holds(w).length}.`, t ? `The Winter Throne: about ${about(men(t.garrison))}.` : ''];
  if (N.sally?.told) bits.unshift(`The King’s giants come out at your engines in ${clock(Math.max(0, N.sally.at - w.time))}.`);
  if (N.fell && !N.fell.out) bits.unshift(`${jarlOf(w, w.byId[N.fell.place])?.name || 'The jarl'} meets you in ${clock(Math.max(0, N.fell.at - w.time))}.`);
  return bits.filter(Boolean).join(' ');
}

// The King's end, for the end card: what became of him (V2-5's fates).
export function kingsEnd(w) {
  const king = w.north?.king !== undefined ? personOf(w, w.north.king) : null;
  if (!king) return '';
  return !king.alive ? `${king.name} fell on the steps of his throne.` : king.hold ? `${king.name} was taken in his hall.` : `${king.name} fled into the snow.`;
}
