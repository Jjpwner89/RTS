// Feature quests (KNOWN_ISSUES.md C, the creator, 2026-11-30: "go into a custom scenario with a quest, essentially
// the same way you do the goals early on to play out that feature"). Each is a prepared world (testsaves.js
// QUEST_WORLDS, which sets the stage) and a short chain of goals shown in the Goals panel. `world.html?quest=<key>`
// opens one. No rule of the game is its own here: a goal reads the world and ticks when the thing has really been
// done, in any order, and stays ticked.
//
// A quest world is a test campaign (options.test), so nothing it does reaches the campaign save. It is kept under
// its own key, rts.quest.<key>, and opening the link again carries on until the quest is won or lost
// (`?quest=<key>&new` starts it afresh). Its state is world.options.q, saved with the world:
//   { started, done: [time or null, a goal each], fired: { event: time }, told, closed, lost, ... its own marks }
import { FACTIONS, headcount, unit } from './world.js';
import { living, holdingsOf, opinion, mark, seatHolder, SEATS } from './vassals.js';
import { feastPlan } from './court.js';
import { childHeld } from './ties.js';
import { stale } from './opinion.js';
import { lordOf, personOf, firstName } from './people.js';
import { snapshot, markClean } from './save.js';
import { inspect, migrate } from './saveslots.js';
import { academyStands, academyView, academiesOf, wyrdOf, WYRD_T } from './wyrd.js';
import { stands, holds as holdsSchool, inTraining, timeLeft } from './schools.js';
import { learned, owed } from './spellbook.js';
import { mageLevel } from './mages.js';
import { waveHosts, nextWords, gateOf } from './north.js';
import { holds, throneOf, standingHolds } from './homeland.js';

const mmss = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
const place = (w, id) => w.byId[id] || null;

// ---- what you have, wherever it is ----

const towns = w => w.pois.filter(p => p.owner === 0 && p.town && !p.town.hostile).map(p => p.town);
const has = (w, kind) => towns(w).flatMap(t => t.buildings.filter(b => b.kind === kind && b.state !== 'ruined').map(b => ({ t, b })));
const standing = (w, kind) => has(w, kind).some(x => x.b.state === 'active');
// Your regiments and companies of a kind, in villages, on the road, and storming a place.
export function menOf(w, key) {
  let n = 0;
  const stormed = w.pois.filter(p => p.town?.hostile).map(p => p.town);
  for (const t of [...towns(w), ...stormed]) for (const r of t.battle.regs) if (r.side === 0 && !r.gone && r.T.key === key) n += r.alive;
  for (const a of w.armies) if (a.side === 0 && !a.gone && !a.wagon) for (const u of a.units) if (u.key === key) n += u.count;
  return n;
}
// Mail shirts in your stores and workshops.
export const mailIn = w => Math.floor(towns(w).reduce((n, t) => n + (t.keep.store.mail || 0) + t.buildings.reduce((k, b) => k + (b === t.keep ? 0 : b.store?.mail || 0), 0), 0));

const mages = w => w.people.filter(m => m.alive && m.magic && !m.magic.north && m.side === 0);
const sorcerers = w => mages(w).filter(m => m.magic.school === 'sorcerer');

// ---- who is in a fight (for "take them into a fight" and "ride them at a camp") ----

const knightIn = list => list.some(u => (u.key ?? u.T?.key) === 'knight' && (u.count ?? u.alive) > 0);
const campName = p => p.wood && p.hideout ? p.wood : p.name;
// The riders of yours in a fight now, and the outlaw camps your knights are fighting at.
function engaged(w) {
  const pids = new Set(), camps = new Set();
  const e = w.encounter;
  if (e?.army?.side === 0) {
    for (const pid of e.army.riders || []) pids.add(pid);
    if (e.poi?.kind === 'camp' && knightIn(e.army.units)) camps.add(campName(e.poi));
  }
  for (const p of w.pois) {
    const t = p.town;
    if (!t) continue;
    if (t.hostile) {
      for (const pid of t.hostile.riders || []) pids.add(pid);
      if (p.kind === 'camp' && knightIn(t.battle.regs.filter(r => r.side === 0 && !r.gone))) camps.add(campName(p));
    } else if (p.owner === 0 && t.underAttack) for (const pid of p.riders || []) pids.add(pid);
  }
  return { pids, camps };
}

// The world tells of every fight as it is settled (World.noteFight), by hand, by the captains or by numbers: the quest
// listens, and asks who of yours was in it. (Set on this world object only, so nothing of it is saved.)
export function watchQuest(w) {
  if (!questOf(w) || w.questWatch) return;
  const watch = w.questWatch = { pids: new Set(), at: -1e9, camps: new Set() };
  const note = w.noteFight;
  w.noteFight = function (...args) {
    note.apply(this, args);
    const [, where, by, , on, , won] = args;
    if (by !== 0 && on !== 0) return;
    questOf(this)?.fought?.(this, ...args);
    seeFights(this);
    const Q = this.options.q;
    if (this.time - watch.at < 3) for (const pid of watch.pids) (Q.fought ||= {})[pid] = Math.round(this.time);
    if (by === 0 && on === this.bandits && watch.camps.delete(where) && won) Q.rode = Math.round(this.time);
  };
}
function seeFights(w) {
  const watch = w.questWatch, now = engaged(w);
  if (now.pids.size) Object.assign(watch, { pids: now.pids, at: w.time });
  for (const c of now.camps) watch.camps.add(c);
}

// ---- raids that are part of a quest's story ----

// `side`'s men come down a road toward `target` from a few minutes' walk out, as the outlaws' bands do (rivals.js).
// Never out of a place of yours (the creator, 2026-11-30: a host of 80 came out of a castle they held): they come from
// the side of a neighbour you don't hold, or, with none, set out from the nearest place by road that you don't and
// march straight across country: by road they would stop at the first of your places and never reach the one named.
export function bandOn(w, side, target, units, name, mode = 'raid') {
  const far = q => Math.hypot(target.x - q.x, target.z - q.z);
  const near = target.links.filter(q => q.owner !== 0).sort((a, b) => (b.owner === side) - (a.owner === side) || far(a) - far(b))[0];
  const from = near || w.pois.filter(q => q !== target && q.owner !== 0 && Number.isFinite(w.route(q, target).length) && w.route(q, target).length)
    .sort((a, b) => w.route(a, target).length - w.route(b, target).length)[0];
  if (!from) return null;
  const a = w.spawnArmy(side, units, target, name, mode);
  const k = near ? Math.min(1, 300 / Math.max(1, far(from))) : 1;
  Object.assign(a, { x: target.x + (from.x - target.x) * k, z: target.z + (from.z - target.z) * k, at: null, last: from, path: [target], target });
  return a;
}
function tell(w, side, title, text) {
  w.log(text, 1);
  w.hooks.herald?.({ house: FACTIONS[side] || FACTIONS[0], title, text });
  w.hooks.sound?.('horn'); // audio
}

// ---- the quests ----

const lodeOf = w => place(w, w.options.q.lode);
const foeName = w => FACTIONS[w.options.q.foe]?.name || 'the enemy';
const academyAt = w => academiesOf(w, 0).find(p => academyStands(w, p)) || null;
const conclaveAt = w => w.pois.find(p => p.owner === 0 && stands(w, p, 'conclave')) || null;

const SORCERER = {
  name: 'From stone to sorcerer',
  minutes: 25,
  blurb: 'A duke with money, lands and a seat grown into a city. A lode of wyrdstone lies a short march off, in another house’s hands. Dig it, build the Academy, make a mage, school a sorcerer and take them to war.',
  intro: w => `You are a duke, and ${lodeOf(w).name} turns up a pale stone that hums. ${foeName(w)} holds it and will not give it up. You have ${wyrdOf(w, 0)} wyrdstone in store, and the Academy needs ${WYRD_T.academyWyrd}. Your host waits at ${w.home.name}. Your goals are under Goal, top left.`,
  closing: 'A villager went into your Academy and a sorcerer walked out to war. You have made magic from stone.',
  goals: [
    { text: w => `Dig the lode: take ${lodeOf(w).name}, then build a Wyrdstone pit there, beside the pale outcrop (Gather tab).`, short: 'Dig the lode',
      done: w => (w.wyrdTally?.[0] || 0) > 0,
      next: w => {
        const p = lodeOf(w);
        if (p.owner !== 0) return `March your host on ${p.name} and take it`;
        const pit = p.town ? p.town.buildings.find(b => b.kind === 'wyrdpit' && b.state !== 'ruined') : p.eco?.buildings?.wyrdpit && { state: 'active' };
        if (!pit) return `Enter ${p.name}: Gather tab, Wyrdstone pit, beside the pale outcrop`;
        return pit.state === 'active' ? 'The pit is digging: a stone about every 3 minutes' : 'The pit is going up';
      },
      tip: w => `Select your host on the map and right-click ${lodeOf(w).name}. Once it is yours, enter it and build a Wyrdstone pit (Gather tab) beside the pale stone outcrop near the edge of the village. A worker digs it and carries it to the store. Leave men there: they will want it back.` },
    { text: 'Build the Academy in your seat.', short: 'Build the Academy',
      done: w => !!academyAt(w),
      next: w => has(w, 'academy').length ? 'The Academy is going up: set Priority on it' : wyrdOf(w, 0) < WYRD_T.academyWyrd ? `Wyrdstone for it: ${wyrdOf(w, 0)} of ${WYRD_T.academyWyrd}` : 'Lay the Academy in your seat (Village tab)',
      tip: w => `In ${w.home.name}, the Village tab. It takes ${WYRD_T.academyWyrd} wyrdstone, stone, planks and iron. Set Priority on the site and four builders work at it.` },
    { text: 'Train a mage.', short: 'Train a mage',
      done: w => mages(w).length > 0,
      next: w => { const p = academyAt(w); if (!p) return 'The Academy trains mages once it stands'; const v = academyView(w, p); return v.left !== null ? `A mage in training: ${mmss(v.left)}` : v.why || 'Open the Academy and press Train a mage'; },
      tip: `Open the Academy in your seat and press Train a mage: ${WYRD_T.mageWyrd} wyrdstone and ${WYRD_T.mageGold} gold.` },
    { text: 'School a sorcerer at a Conclave.', short: 'School a sorcerer',
      done: w => sorcerers(w).length > 0,
      next: w => {
        const p = conclaveAt(w);
        if (!p) return w.pois.some(q => q.owner === 0 && holdsSchool(q, 'conclave')) ? 'The Conclave is going up: set Priority on it' : academyAt(w) ? 'Build a Conclave in your seat (Village tab)' : 'The Conclave waits for the Academy';
        const m = inTraining(w, p, 'conclave');
        return m ? `${m.name} is being schooled: ${timeLeft(m.magic.training.left)}` : 'Open the Conclave and school your mage';
      },
      tip: 'With the Academy standing, build a Conclave (Village tab). Then open it and send your mage to be schooled.' },
    { text: 'Teach your sorcerer a spell.', short: 'Teach a spell',
      done: w => sorcerers(w).some(m => learned(m) > 0),
      next: w => { const m = sorcerers(w)[0]; return !m ? 'A sorcerer first' : owed(m) ? `Open ${m.name}'s page (People) and pick a spell` : `${m.name} needs level 2 (now ${mageLevel(m)}): study or fight`; },
      tip: 'A new spell comes with a new level. Mages grow slowly while they wait at their school, and fast by fighting. Open their page from People to choose.' },
    { text: 'Take your sorcerer into a fight with the new spell.', short: 'Fight with your sorcerer',
      done: w => sorcerers(w).some(m => learned(m) > 0 && (w.options.q.fought?.[m.pid] ?? -1) >= (w.options.q.taught?.[m.pid] ?? 1e12)),
      next: w => { const m = sorcerers(w).find(o => learned(o) > 0); return m ? `Put ${m.name} in a host and fight` : 'Teach a spell first'; },
      tip: w => `Muster a host with your sorcerer in it and attack ${place(w, w.options.q.mark)?.name || 'an enemy place'}, or be waiting when the enemy comes to you.` },
  ],
  // (when each sorcerer was first seen to know a spell: the fight that counts is one after it)
  watch: w => { for (const m of sorcerers(w)) if (learned(m) > 0) (w.options.q.taught ||= {})[m.pid] ??= Math.round(w.time); },
  events: [
    { id: 'retake', when: (w, since) => since >= 540 && lodeOf(w).owner === 0,
      run: w => {
        const p = lodeOf(w), h = w.options.q.foe;
        if (!bandOn(w, h, p, [unit('spear', 40, `${FACTIONS[h].short} spearmen`), unit('sword', 20, `${FACTIONS[h].short} swords`), unit('archer', 20, `${FACTIONS[h].short} archers`)], `${FACTIONS[h].short} host`, 'assault')) return false;
        tell(w, h, `${FACTIONS[h].name} wants its stone back`, `A host of 80 of ${FACTIONS[h].name} is coming for ${p.name}. Meet it, or lose the lode and its stone.`);
        return true;
      } },
    { id: 'seat', when: w => sorcerers(w).length > 0,
      run: w => {
        const h = w.options.q.foe;
        if (!bandOn(w, h, w.home, [unit('spear', 36, `${FACTIONS[h].short} spearmen`), unit('sword', 24, `${FACTIONS[h].short} swords`)], `${FACTIONS[h].short} raiders`)) return false;
        tell(w, h, 'Word of your sorcerer', `${FACTIONS[h].name} has heard what walked out of your Conclave. 60 men are coming for ${w.home.name}.`);
        return true;
      } },
  ],
  lost: w => (w.home.owner !== 0 ? `${w.home.name} has fallen, and your Academy with it.` : null),
};

const campOf = w => place(w, w.options.q.camp);

const KNIGHTS = {
  name: 'From levies to knights',
  minutes: 25,
  blurb: 'A count with veterans and iron, and no armoury yet. Make mail, drill serjeants, raise the knights’ hall, then men-at-arms, then your first knights, and ride them at an outlaw camp.',
  intro: w => `You are a count with ${w.home.town.veterans().length} veterans, iron in store and levies home from the wars, but nothing to put them in better than leather. Outlaws are gathering at ${campOf(w).name}. Your goals are under Goal, top left.`,
  closing: 'Your own veterans, in mail you made, on horses you bred: the first knights of your house have ridden.',
  goals: [
    { text: 'Make mail.', short: 'Make mail',
      done: w => mailIn(w) > 0 || menOf(w, 'serjeant') > 0,
      next: w => !standing(w, 'armourer') ? 'Build an armourer (Craft tab)' : !standing(w, 'tanner') ? 'Build a tanner for more leather (Craft tab)' : 'The armourer is riveting mail',
      tip: 'An armourer makes a mail shirt from 2 iron and 1 leather. You have a little leather: a tanner cures more from your hides.' },
    { text: 'Drill serjeants at the barracks.', short: 'Drill serjeants',
      done: w => menOf(w, 'serjeant') > 0,
      next: w => has(w, 'barracks').some(x => x.b.training) ? 'The serjeants are drilling' : `Select the barracks, drill serjeants (mail ${mailIn(w)} of 10)`,
      tip: 'Select the barracks and drill serjeants: ten veterans, each with a spear, a mail shirt and a fee.' },
    { text: 'Build the knights’ hall.', short: 'Build the knights’ hall',
      done: w => standing(w, 'hall'),
      next: w => has(w, 'hall').length ? 'The hall is going up: set Priority on it' : 'Build the knights’ hall (Military tab)',
      tip: 'The Military tab. Set Priority on the site and four builders work at it.' },
    { text: 'Raise men-at-arms at the hall.', short: 'Raise men-at-arms',
      done: w => menOf(w, 'maa') > 0,
      next: w => has(w, 'hall').some(x => x.b.training?.key === 'maa') ? 'The men-at-arms are training' : !standing(w, 'weaponsmith') ? 'Build a weaponsmith for swords (Craft tab)' : 'At the hall, train men-at-arms',
      tip: 'Men-at-arms are veterans with a sword and mail. A weaponsmith forges the swords.' },
    { text: 'Raise your first knights.', short: 'Raise knights',
      done: w => menOf(w, 'knight') > 0,
      next: w => has(w, 'hall').some(x => x.b.training?.key === 'knight') ? 'Your first knights are training' : !standing(w, 'stable') ? 'Build a stable for horses (Military tab)' : 'Knights need horse, lance, sword and mail',
      tip: 'Each knight takes a horse (a stable), a lance and a sword (the weaponsmith: switch lances on) and mail. The hall trains one batch at a time.' },
    { text: w => `Ride your knights at ${campOf(w).name}.`, short: 'Ride at the outlaws',
      done: w => !!w.options.q.rode,
      next: w => menOf(w, 'knight') ? `March your knights on ${campOf(w).name}` : 'Raise knights first',
      tip: w => `About ${headcount(campOf(w).garrison) || 'many'} outlaws hold ${campOf(w).name}. Do not send the knights alone: take your serjeants, men-at-arms and levies with them.` },
  ],
  events: [
    { id: 'raid', when: (w, since) => since >= 660,
      run: w => {
        if (!bandOn(w, w.bandits, w.home, [unit('bandit', 26, 'Outlaws of the greenwood')], 'Outlaws')) return false;
        tell(w, w.bandits, 'Outlaws on the road', `Word of your new works has reached the greenwood. 26 outlaws are coming for ${w.home.name}’s stores.`);
        return true;
      } },
  ],
  lost: w => (w.home.owner !== 0 ? `${w.home.name} has fallen, and your works with it.` : null),
};

// Your men beyond the old wall: in armies there and at the Gate, and in the Gate itself.
function northMen(w) {
  const gate = gateOf(w), north = p => p && (p.beyond || p.homeland);
  const out = w.armies.filter(a => a.side === 0 && !a.gone && !a.wagon && (north(a.at) || north(a.last) || north(a.target))).reduce((n, a) => n + headcount(a.units), 0);
  return out + w.pois.filter(p => north(p) && p.town).reduce((n, p) => n + p.town.battle.regs.filter(r => r.side === 0 && !r.gone && !r.T.militia).reduce((k, r) => k + r.alive, 0), 0);
}
// A wave held: every host of it gone, and the Gate yours all the while.
function watchWaves(w) {
  const Q = w.options.q, N = w.north, gate = gateOf(w);
  if (!N) return;
  Q.broken ||= [];
  if (gate.owner !== 0) for (let n = 1; n <= N.wave; n++) if (!Q.broken.includes(n) && N.hosts.some(H => H.wave === n)) Q.broken.push(n);
  if (!Q.held && gate.owner === 0) for (let n = 1; n <= N.wave; n++) if (!Q.broken.includes(n) && !N.hosts.some(H => H.wave === n)) { Q.held = n; break; }
}
const weakestHold = w => holds(w).filter(p => p.owner === w.invader).sort((a, b) => headcount(a.garrison) - headcount(b.garrison))[0] || null;

const NORTH = {
  name: 'Break the north',
  minutes: 30,
  blurb: 'A crowned king with mages, at the Gate of Norrhold. Hold the Gate through one wave, take a jarl’s hall, and storm the Winter Throne.',
  intro: () => 'Your war camps are all broken and the Gate is yours. Your host stands there with its engines and six mages, and the north is already gathering. There is no second host behind this one: lead your fights yourself, or leave them to your captain, for settling them by numbers costs you far more men. Your goals are under Goal, top left.',
  closing: 'The Winter Throne has fallen. The north is broken.',
  goals: [
    { text: 'Hold the Gate through one wave.', short: 'Hold the Gate',
      done: w => !!w.options.q.held,
      next: w => { const [x] = waveHosts(w); return x ? `${x.H.jarl} comes: ${x.mustering ? `sets out in ${mmss(x.secs)}` : 'on the road to the Gate'}` : nextWords(w).split(':')[0] || 'Hold the Gate'; },
      tip: w => `${waveHosts(w).map(x => x.text).join('; ') || nextWords(w)}. Keep your host at the Gate and meet them there.` },
    { text: 'Take a jarl’s hall.', short: 'Take a jarl’s hall',
      done: w => holds(w).some(p => p.owner === 0),
      next: w => `March on a jarl’s hold (${weakestHold(w)?.name || 'any of them'})`,
      tip: w => `Any of the ${holds(w).length} holds. ${weakestHold(w)?.name || 'The weakest'} is the least held. Each one taken thins the Winter Throne by men and a frost wizard. Marching out of it fills your carts from its stores.` },
    { text: 'Storm the Winter Throne.', short: 'Storm the Winter Throne',
      done: w => throneOf(w)?.owner === 0 || w.winner === 0,
      next: w => (throneOf(w)?.owner === 0 ? 'The Throne is yours' : 'Storm it yourself: engines on the gates first'),
      tip: w => `Take command when you storm it. Engines first: break one gate in the outer wall, then one in the inner, and keep your foot out of bowshot until the way is open. The captains will not manage it for you. ${standingHolds(w).length} holds still send it men.` },
  ],
  watch: watchWaves,
  events: [],
  lost: w => (w.home.owner !== 0 ? `${w.home.name} has fallen behind you.`
    : throneOf(w)?.owner !== 0 && !w.encounter && northMen(w) < 250 && !w.pois.some(p => p.town?.hostile) ? 'Your host in the north is broken, and there is no other.' : null),
};

// ---- the court quests ----

// A vassal on good terms: pays, stands in no faction, feuds with nobody and thinks well enough of you.
const GOOD_TERMS = 5;
const landed = w => living(w).filter(v => !v.landless && holdingsOf(w, v).length);
const content = (w, v, least = GOOD_TERMS) => !v.refusing && !v.feud && !w.faction?.members.includes(v.id) && opinion(w, v).total >= least;
const sullen = w => w.vassals.find(v => v.id === w.options.q.sullen);
const sureOf = w => { const v = sullen(w); return !!v && !v.rebel && (!!v.prison || childHeld(w, v) || opinion(w, v).total >= GOOD_TERMS); };
const risen = w => w.vassals.find(v => v.rebel);
// Names for a goal's line, short: the first, and how many more.
const some = list => (list.length > 1 ? `${list[0]} and ${list.length - 1} more` : list[0] || '');
const notYet = w => landed(w).filter(v => !content(w, v)).map(v => `${v.name} (${signed(opinion(w, v).total)})`);
const signed = n => (n > 0 ? `+${n}` : `${n}`);

const VASSALS = {
  name: 'Win round your vassals',
  minutes: 20,
  blurb: 'A duke with three vassals. One holds the heart of your lands and thinks you have wronged them: if they rise, the realm splits. A feast, an empty council seat, and a stick if you want one.',
  intro: w => `${sullen(w).name} holds ${holdingsOf(w, sullen(w)).map(p => p.name).join(', ')} and thinks you have wronged them. You have gold and food for a feast and a seat empty on your council; and if kindness will not do, you may take their child as your ward. Your goals are under Goal, top left.`,
  closing: 'Every vassal of yours stands by you. The realm is whole.',
  goals: [
    { text: 'Hold a feast.', short: 'Hold a feast',
      done: w => (w.feasts?.[0] ?? -1) >= w.options.q.started,
      next: () => 'Hold a feast: People, your lord, then Actions',
      tip: 'Open People, pick your own lord, then Actions: Hold a feast. Every guest thinks the better of you, and great houses may be asked too.' },
    { text: 'Fill the empty seat on your council.', short: 'Fill the council seat',
      done: w => Object.keys(SEATS).every(k => seatHolder(w, k)),
      next: w => `Seat someone as your ${SEATS[Object.keys(SEATS).find(k => !seatHolder(w, k))]?.name.toLowerCase() || 'councillor'}`,
      tip: 'A seat pleases whoever takes it. In People, pick a vassal or one of your grown kin, then Actions: Seat as.' },
    { text: w => `Make sure of ${sullen(w)?.name || 'your sour vassal'}: their goodwill, their child, or your dungeon.`, short: 'Make sure of them',
      done: sureOf,
      next: w => { const v = sullen(w); return v ? `${v.name} stands at ${signed(opinion(w, v).total)}: win them, or hold them` : 'Deal with your sour vassal'; },
      tip: 'People, then their card, then Actions. Gifts, honours and lighter dues win them; their child as your ward holds them to their word; arresting them risks a rising; an accusation, if it holds, does not.' },
    { text: 'Every vassal on good terms.', short: 'Win them all round',
      done: w => sureOf(w) && landed(w).length > 0 && landed(w).every(v => content(w, v) || childHeld(w, v) && opinion(w, v).total >= GOOD_TERMS),
      next: w => (notYet(w).length ? `Win over ${some(notYet(w))}` : 'All stand by you'),
      tip: `On good terms: paying, in no faction, in no feud, and thinking at least ${signed(GOOD_TERMS)} of you. Their card says what weighs on them and what they want.` },
  ],
  events: [
    // (left alone, the sullen one finds a friend: two make a faction)
    { id: 'whispers', when: (w, since) => since >= 420 && !sureOf(w),
      run: w => {
        const v = sullen(w), o = landed(w).filter(x => x !== v && !childHeld(w, x)).sort((a, b) => opinion(w, a).total - opinion(w, b).total)[0];
        if (!v || !o) return false;
        mark(w, o, -20, `Has been listening to ${v.name}`, 900);
        stale(w);
        tell(w, 0, 'Talk among your vassals', `${v.name} has been talking with ${o.name}, who thinks the less of you for it. Two such make a faction.`);
        return true;
      } },
  ],
  lost: w => (w.home.owner !== 0 ? `${w.home.name} has fallen.` : risen(w) ? `${risen(w).name} has risen against you, and the realm is split.` : null),
};

const heirIn = w => personOf(w, w.options.q.heir);
const fosterHouse = w => FACTIONS[w.options.q.house]?.name || 'a friendly house';
const wardHere = w => w.people.some(p => p.alive && p.ward?.by === 0 && !p.ward.forced);
// After the succession: how soon the quest can end, once your vassals stand by the new lord on their own account.
const SETTLE = 60;
// What a vassal thinks of your lord without the loyalty left over from the old one (succession.js), and whether that is
// enough to count on.
const ownRegard = (w, v) => opinion(w, v).total - Math.round((v.marks || []).filter(m => m.kind === 'loyalty' && m.of === lordOf(w, 0).pid)
  .reduce((n, m) => n + m.n * Math.max(0, 1 - (w.time - m.at) / m.fade), 0));
const standsAlone = (w, v) => !v.refusing && !w.faction?.members.includes(v.id) && ownRegard(w, v) >= 0;

const HEIR = {
  name: 'An heir and a match',
  minutes: 18,
  blurb: 'Your lord is old. Find your heir a marriage, foster a ward, and bring your vassals through the succession still loyal.',
  intro: w => `${lordOf(w, 0).name} is old, and ${heirIn(w).name} will follow. Find your heir a match, take a child of ${fosterHouse(w)} to raise, and when the old lord dies, hold your vassals. Your goals are under Goal, top left.`,
  closing: 'The new lord sits, married, with a ward at table and every vassal still sworn.',
  goals: [
    { text: w => `Find your heir${heirIn(w) ? `, ${firstName(heirIn(w).name)},` : ''} a marriage.`, short: 'Marry your heir',
      done: w => !!heirIn(w)?.spouse,
      next: w => `Find ${heirIn(w) ? firstName(heirIn(w).name) : 'your heir'} a match: People, or the Houses`,
      tip: 'A match with a great house binds the two of you; a match from a lesser family is quicker and brings children, no more.' },
    { text: 'Foster a ward at your court.', short: 'Foster a ward',
      done: wardHere,
      next: w => `Offer to raise a child of ${fosterHouse(w)}: see Houses`,
      tip: 'Open Houses, pick the house, click the face of its child, then Actions: Offer to foster. A house thinks twice before marching on the keeper of its child.' },
    { text: 'Come through the succession with your vassals still loyal.', short: 'Hold your vassals',
      done: w => w.options.q.died !== undefined && w.time - w.options.q.died >= SETTLE && landed(w).length > 0 && landed(w).every(v => standsAlone(w, v)),
      next: w => {
        const Q = w.options.q;
        if (Q.died === undefined) return 'Your lord is old. Make friends of your vassals while you may';
        const bad = landed(w).filter(v => !standsAlone(w, v)).map(v => `${v.name} (${signed(ownRegard(w, v))})`);
        return bad.length ? `Win back ${some(bad)}` : `Hold them ${mmss(SETTLE - (w.time - Q.died))} more`;
      },
      tip: 'What they felt for the old lord’s gifts is only loyalty to his memory now, and it fades over twenty minutes. Win them for yourself: feast them, confirm their seats, send gifts, honour them, ease their dues.' },
  ],
  watch: w => {
    const Q = w.options.q;
    if (Q.died !== undefined || w.houses[0].lordPid === Q.old) return;
    Q.died = Math.round(w.time);
  },
  events: [],
  lost: w => (w.home.owner !== 0 ? `${w.home.name} has fallen.` : risen(w) ? `${risen(w).name} has risen against you.` : null),
};

const HEROES = {
  name: 'The Stand at Ashford', minutes: 10,
  blurb: 'Three heroes and sixty defenders face the Red Company.',
  intro: w => `Scouts at ${w.byId[w.options.q.from].name} counted 120 under the red banner. Your lord, captain and wizard have 60 soldiers at ${w.home.name}. Open Prepare heroes under Goal to spend their points before you unpause.`,
  closing: 'The Red Company has broken. Ashford holds.',
  goals: [{ short: 'Hold Ashford', text: 'Break the Red Company and hold Ashford.',
    next: w => w.home.town?.underAttack ? 'The Red Company is here. Defend the town.' : 'Prepare your heroes and deploy your 60 defenders',
    tip: 'Select a hero by their banner to give orders. The lord and captain can join a regiment. Select the wizard to cast. You may grant land to either companion from level 3.',
    done: w => w.home.owner === 0 && !!w.options.q.repulsed }],
  fought(w, kind, where, by, attackers, on, defenders, won, armyId) {
    if (armyId !== w.options.q.host || armyId == null) return;
    if ((kind === 'field' && by === 0 && won) || (kind === 'assault' && where === w.home.name && on === 0 && !won)) w.options.q.repulsed = true;
  },
  events: [], lost: w => w.home.owner !== 0 || w.home.town?.lost ? 'Ashford has fallen to the attackers.' : null,
};

export const QUESTS = { heroes: HEROES, sorcerer: SORCERER, knights: KNIGHTS, north: NORTH, vassals: VASSALS, heir: HEIR };
export const questOf = w => (w?.options?.quest && w.options.q && QUESTS[w.options.quest]) || null;

// Called once the stage is set (testsaves.js): the quest's clock starts now. `marks`: the places it is about.
export function beginQuest(w, key, marks = {}) {
  w.options.quest = key;
  w.options.q = { started: Math.round(w.time), done: QUESTS[key].goals.map(() => null), fired: {}, ...marks };
}

const words = (v, w) => (typeof v === 'function' ? v(w) : v);
export const goalText = (w, i) => words(questOf(w).goals[i].text, w);

// Ticks off what has been done, sets off what the story has due, and says when the quest is won or lost. Cheap enough
// to call every frame.
export function updateQuest(w) {
  const Q = questOf(w), S = w.options.q;
  if (!Q) return;
  watchQuest(w);
  seeFights(w);
  if (!S.told) {
    S.told = true;
    w.log(`${Q.name}: your goals are under Goal, top left.`);
    w.chron(`${Q.name}: ${words(Q.intro, w)}`);
    w.hooks.herald?.({ house: FACTIONS[0], title: Q.name, text: words(Q.intro, w) });
  }
  if (S.closed || S.lost) return;
  Q.watch?.(w);
  const since = w.time - S.started;
  for (const e of Q.events) if (S.fired[e.id] === undefined && e.when(w, since) && e.run(w)) S.fired[e.id] = Math.round(since);
  let fresh = false;
  Q.goals.forEach((g, i) => {
    if (S.done[i] !== null || !g.done(w)) return;
    S.done[i] = Math.round(since);
    fresh = true;
    const next = Q.goals.findIndex((o, k) => S.done[k] === null && k !== i && !o.done(w));
    w.log(`Goal done: ${g.short}.${next >= 0 ? ` Next: ${Q.goals[next].short.toLowerCase()}.` : ''}`);
  });
  if (S.done.every(t => t !== null)) {
    S.closed = Math.round(since);
    w.log(`${Q.name}: done. ${Q.closing}`);
    w.chron(`${Q.name}: ${Q.closing}`);
    w.hooks.herald?.({ house: FACTIONS[0], title: `${Q.name}: done`, text: `${Q.closing} It took you ${Math.max(1, Math.round(since / 60))} minutes. Play on if you like.` });
    return;
  }
  const lost = !fresh && (w.winner === 1 ? 'Your last village has fallen.' : Q.lost(w));
  if (lost) {
    S.lost = lost;
    w.log(`${Q.name}: lost. ${lost}`, 1);
    w.hooks.herald?.({ house: FACTIONS[0], title: `${Q.name}: lost`, text: `${lost} Open Goal to start the quest again.` });
  }
}

// The goal you are on, for the village screen's line, or null.
export function questNow(w) {
  const Q = questOf(w), S = w.options.q;
  if (!Q || S.closed || S.lost) return null;
  const i = S.done.indexOf(null), g = Q.goals[i];
  return g ? { title: g.short, next: g.next(w) || '' } : null;
}

// What the Goals panel shows: { title, rows: [{ state: 'now' | 'done' | 'later', text, tip }], done, of, closing, lost }.
export function questView(w) {
  const Q = questOf(w), S = w.options.q;
  if (!Q) return null;
  const at = S.done.indexOf(null);
  return {
    title: Q.name,
    rows: Q.goals.map((g, i) => ({
      state: S.done[i] !== null ? 'done' : i === at && !S.lost ? 'now' : 'later', text: words(g.text, w),
      tip: i === at && !S.lost ? words(g.tip, w) : '',
    })),
    done: S.done.filter(t => t !== null).length, of: Q.goals.length,
    closing: S.closed ? Q.closing : '', lost: S.lost || '',
  };
}

// ---- its own slot ----

export const questSlot = key => `rts.quest.${key}`;
// The quest as it was left, to carry on with; null if there is none, it can't be read, or it is over.
export function readQuest(key, storage = globalThis.localStorage) {
  let raw = null;
  try { raw = storage?.getItem(questSlot(key)); } catch { return null; }
  if (!raw) return null;
  const i = inspect(raw);
  if (i.status !== 'ok' && i.status !== 'old') { console.warn(`[quest] the kept ${key} quest can't be used (${i.reason}): starting afresh`); return null; }
  try {
    const d = migrate(JSON.parse(raw)), q = d.world.options?.q;
    return d.world.options?.quest === key && q && !q.closed && !q.lost ? d : null;
  } catch (e) { console.warn(`[quest] the kept ${key} quest can't be brought up to date: ${e.message}`); return null; }
}
export function saveQuest(w, storage = globalThis.localStorage) {
  try { storage.setItem(questSlot(w.options.quest), JSON.stringify(snapshot(w))); } catch (e) { console.warn('[quest] not saved', e); return { ok: false, reason: 'The browser would not store it' }; }
  markClean(w, Date.now());
  w.runLog?.flush();
  return { ok: true };
}
