import { economyPolicy } from './economy-policy.js';
import { allocationOn, demandOn, allocationBegin, allocationEnd, updateEquipment, ordinary } from './equipment.js';
import { boundedLances, lancePlan, updateLanceTarget, commitLanceOrders, reservedCandidates, reservedTrainingGold, lanceAvailable } from './lances.js';
import { selective, operation, operationBudget, budgetFor, operationSpare, operationTake, setOperation, operationSources, unassignedNeed, raiseForOperation, releaseUnassigned } from './mobilization.js';
// The campaign map: a realm of about thirty places, the roads between them, and armies
// marching along those roads. Places you hold are full villages (economy.js) that keep
// running while you look elsewhere. Everyone else's places are holdings run on the same
// rules at a coarser grain: people grow, workshops make arms, and soldiers are raised
// from the people. The rival houses' minds are in rivals.js.
import { Battle, TYPES, manned, gathered } from '../battle.js';
import { makeVassal, SEATS, seatHolder, vassalOf, holdingsOf, living, mark, remember as recall, opinion, share, tickVassals, endFeud, prisoners, interact, owe, seatPower, kinWar, boundHouse, kingGift, harmWeight, levyShare, TITLED, DUES, LEVIES, RECONCILE } from './vassals.js';
import { tickCompanies, tickHousehold, companiesIn, MOOD as COMPANY_MOOD } from './companies.js';
import { assignCaptain, releaseRiders, tickRansoms, captainOf, board, alight, lodge, lodgePids, seatRiders, fieldRiders, fates, villageSide, leaveField, fit, sweepCaptives, takeCaptive, freesWords, tickLordWaits, tidyRiders, leaveHosts, ridersOfArmy, seatMages } from './captains.js';
import { addPerson, setHouseLord, rollFamilies, tickPeople, houseFled, firstName, relationTo, lordOf, isGrown, fightOf, hostOfRider, armyOf, PEOPLE_T, married, pairKey, widow, roll, SUCCESSION_T, hurtLeft, joined } from './people.js';
import { succeed } from './succession.js';
import { nameYourLord, startLords, lordsDeal, built, NO_STEWARD, stewardMood, stewardTax, hereWords, ledBonus, diplomacyFrom, LORD_T, lordAtCourt, houseMood, houseTax, madePeace, oathbroken, tookPlace } from './lordsheet.js';
import { seedEconomy, runEconomy, buyFood, housing, kits, arm, feedMen, stewardSpare, standDown, AT_WORK, keepAtWork, pressedAt, fromTown, burn, stores, report, worth, WEALTH, HUNGRY_HOLD } from './holdings.js';
import { formRegiments, forLife, Town, OPENING, setWinter, winterFromUrl, winterNow, YEAR_LEN, devTax, noteTrade, settleTrade, MARKET_DUES, DRILLED, trainsAt, canShield, gearOf, carry, marks, sameCall, armourWeight, power, HOPELESS, LEVY_KINDS, value, outfit, outfitKit, ARMOUR_GOOD, baseArmour, weaponKit } from '../economy.js';
import { rng } from '../noise.js';
import { thinkAI, thinkSiegeAttack } from '../ai.js';
import { ground, layPlace, layoutOf, walledPlace, wallMaterial, wallChanged, wallsUp, remember, grownLevels, rememberDevelopment, keepLevelFor, LAYOUT_AS } from './places.js';
import { generateRealm, generateBeyond, generateHomeland, KINDS, BANDITS, INVADER, REALM_RADIUS, PORTRAITS } from './realm.js';
import { thinkHouses, startHouseMinds, startMind, outlawsBeaten, mayDraft, canPay, labMilitaryNeed } from './rivals.js';
import { supplyArmies, moveWagon, catchWagons, tickTrade, followCart, provision, takeFood, capacity, wound, heal, foodLeft, homeland, mouths, EAT, WINTER_EAT, QUARTERED } from './supply.js';
import { govern } from './governor.js';
import { turnOut, yields, standsOrYields, gritOf, handOver, takeIn, driftHome, fledWord, mourn, sendHome } from './militia.js';
import { tickEvents } from './events.js';
import { tickCharters, charterOf, chartered } from './charters.js';
import { tickOutlaws, stalkCart, bandHome, arrivedHome, joinOutlaws, razed, outlawsT, kingFalls, kingOf } from './outlaws.js';
import { tickWalls, unfinishedProject, beginWallProject } from './walling.js';
import { crewsHome } from './siege.js';
import { campTaken, northFalls, newNorth, joinArrive, guardGate, guardCamps, passOn, breakSiege, NORTH_WAVES, northMages, HOMELAND } from './north.js';
import { inHomeland, kingsEnd } from './homeland.js';
import { THRONE, JARLDOMS } from './homelandt.js';
import { payElites, tickMarkets } from './treasury.js';
import { tickWorks, cathedralRule, cathedralDone, workDone, sealMended } from './works.js';
import { tickDecrees, decreeMood, decreed } from './decrees.js';
import { tickWyrd, wyrdNews, digs, academyRule, academyDone, spendWyrd, tickAcademies, houseWants, houseBuilt, wyrdOf, WYRD_T } from './wyrd.js';
import { SCHOOL_T, KINDS as SCHOOL_BUILDINGS, schoolRule, schoolDone, craftBoost, conclaveOf, tickSchools, schoolWants, schoolBuilt, magesHome, riderLines } from './schools.js';
import { magePower, mageCount, mageWord } from './mages.js';
import { MARCH_LIVE, armyStep } from './march.js';
import { tickArriere, rankOf, banArrived, unmarked, banCost } from './arriere.js';
import { hostArrive, gatherIn, hostEntered, partedArrive, pruneHosts, tickSworn, columnBlocked, tickColumns, tickHostLord, tickHostRiders } from './muster.js';
import * as ban from './ban.js';
import { callHeard, sendRelief } from './threat.js';
import { RELIEF, hostsFor, summary as reliefSummary, warnRelief, chase, addLoot, arriveHome, takeBack, breaksOff } from './relief.js';
import { tickCrown, crownStep, wallTaken, keepsPeace, claimOf, CROWN_T } from './crown.js';
import { tickTrial, atField, trialFought, honoured } from './trial.js';
import { startDiplomacy, thinkDiplomacy, leaveLeague, joinLeagueHost, strengthOf, grudge, tauntFor, VASSAL_TRIBUTE } from './diplomacy.js';
import { WAR_SCORE, openWar, closeWar, menOf, warEvent, warLoss, warField, warTaken, retakeFailed } from './warbook.js';
import { tickDues } from './peace.js';
import { lootSize } from './relief.js';
import { earnNames, splitName, lostIt } from './names.js';
import { villageDeed, attachFolk, folkNamed, folkSweep, folkMoved, folkFled, backHome } from './folk.js';
import { atLeast } from './chores.js';
import { writeYear, yearSnapshot } from './yearpage.js';
import { comeHome, triumph, beaten, HOMECOMING } from './homecoming.js';
import { sway, swayTo, stale, markOn, opinionOf } from './opinion.js';
import { OPINION_T } from './opinion-table.js';
import { CLAIM } from './claims.js';
import { worthOf, reckoned } from './pounce.js';
import { tickTies, tickCourtWord, holdsOff, warOnFriends, betray, makeRivals, endRivalry, leagueStood, insult, friends } from './ties.js';
import { wardWar, tickWards, giftPerson, demandWard, COURT_T } from './court.js';
import { tickPlots } from './plots.js';
import { tickHonours, armyHonour, hallHonour, hallN, hallDefence, honourBonus } from './honours.js';

// The houses of this campaign by index (you are 0), and the bandits last. Filled in by
// the World so drawing code can look owners up without holding the world.
export const FACTIONS = [];

export function formHouseRegiments(side, units) {
  const h = FACTIONS[side];
  if (side > 0 && h && !h.bandit && !h.invader && units) formRegiments(units);
}
// A band's or an army's name is often a plural ("Varn raiders was beaten": QC, 2026-11-28).
export const verb = (name, one, many) => (/(raiders|outlaws|lances|men|spears|swords|bows|banners)$|^outlaws of /i.test(name) ? many : one);
export const NEUTRAL = { name: 'Free folk', short: 'Free', color: '#b8ab90' };
export const ownerOf = p => (p.owner === null ? NEUTRAL : FACTIONS[p.owner]);

export { power };   // (economy.js: the village's own defence reckons with it too)
export const headcount = units => units.reduce((n, u) => n + u.count, 0);
// In the homeland the north's gold is the King's hoard, spent on nothing but jarls' ransoms: it earns nothing
// (specs/V3_6 rule 33).
const hoarded = (w, h) => !!h.invader && inHomeland(w);
// A side's name in the run log: 'you', a house's id, 'outlaws' or 'free'.
export const sideId = (w, i) => (i === null || i === undefined ? 'free' : i === 0 ? 'you' : i === w.bandits ? 'outlaws' : FACTIONS[i]?.id || `side${i}`);

// What the herald says as each season turns (seasonStep).
export const RULED = 5;   // from this many places ruled in person, a new one is offered to a vassal (offerRule)
export const SEASON_NEWS = [
  ['Spring', 'The fields are sown. The roads dry.'],
  ['Summer', 'Long days in the fields. The crops are coming on.'],
  ['Autumn', 'Harvest. The barns fill; lay in stores for winter.'],
  ['Winter', 'Snow on the roads: armies march slower. Keep the larder full until spring.'],
];
// The same for a fallow year (economy.js WINTERS.hard): autumn warns of it, winter says it. The first winter of a game
// is a gentle one, and is said to be.
export function seasonNews(s, time) {
  const [title, text] = SEASON_NEWS[s], first = time < YEAR_LEN;
  if (winterNow() !== 'hard') return [title, text];
  if (s === 2) return [title, `${text} ${first ? 'This first winter the fields still give a little; from next year they rest.' : 'The fields rest all winter.'}`];
  if (s === 3) return [title, `Snow on the roads: armies march slower. ${first ? 'The fields give little this first winter.' : 'The fields rest until spring; hunters still feed you.'} Watch the larder.`];
  return [title, text];
}

const MEET = 14;        // opposing armies this close fight
// Everyone near a meeting fights in it (Orchestrator, 2026-11-23): armies this close to either
// host, at war with the other side and at peace with its own, join its side (World.wing).
const WING = 30;
// A field clash this big, where you can see it or near your lands, is news (World.clash), and
// this big goes in the chronicle.
const NEWS_MEN = 300, CHRON_MEN = 600;
// A rival place's smithy makes kit for one man every ninety seconds (yours, run hard, make
// one every twelve), and families settle in its houses as they do in yours.
const SMITHY = 1 / 90, ARRIVALS = 1 / 18;
export const LORD_HERE = 8;          // mood in the village where your lord is
export const BANNER_GUARD = 20;      // men every village keeps home when the banners are called
// Which regiments a village keeps first: those that must stay, then bows and spears before horse; the retinue last.
const KEEP = ['crossbow', 'archer', 'spear', 'sword', 'maa', 'lightcav', 'cav', 'knight'];
export const keepRank = c => (c.stays ? -1 : c.retinue ? 99 : KEEP.includes(c.key ?? c.T?.key) ? KEEP.indexOf(c.key ?? c.T.key) : 50);
const KNIGHT_LEVEL = 3;       // a captain of this level may be knighted with a village
const SIEGE_MEAL = 160;       // seconds a unit of food feeds one mouth in a besieged place
const STARVE = 150;           // seconds of hunger before a besieged place yields
export const GRACE = 1200;     // rival houses leave the free villages beside yours alone for twenty minutes
// Rival aggression (a campaign option): how soon the houses move up their stages (rivals.js
// STAGES), not how strong they are.
export const AGGRESSION = { gentle: { name: 'Gentle', stage: 1.35 }, normal: { name: 'Normal', stage: 1 }, fierce: { name: 'Fierce', stage: 0.7 } };
export const fierceness = w => AGGRESSION[w.options?.aggression] || AGGRESSION.normal;
export const grace = w => GRACE * fierceness(w).stage;
// Gold a person pays a second at fair taxes, yours and the rivals' alike (merchants 1.5×).
export const TAX = 0.012;
// Household guards a lord keeps, by rank, across the realm (creator, 2026-11-22; the King's
// four are the Orchestrator's): every regiment with men left, at home or in the field, counts.
export const HOUSEHOLD_CAP = { Lord: 1, Count: 2, Duke: 3, King: 4 };
// A place with no walls falls far more easily stormed than auto-resolved: its defenders stand about its
// keep and are beaten a few at a time. Measured against the captain's AI in the real village (2026-11-28,
// DESIGN_NOTES): from `likely` of their strength (the defenders' help counted) it won every storm, from
// `better` half or more, where auto-resolve gave 0 to 0.35. Walled places went much as auto-resolve said.
export const STORMED = { likely: 0.7, better: 0.5 };
export const WALLED = 1.4;   // how much more a house reckons walls, weighing a place before it marches (defence, siege.js, pounce.js)
export const COFFER = 5;   // gold a head a place keeps in its strongbox (tickEconomy)
// How a house fills its racks (economy.js POLICIES): Varn raises light and fast, Stonemere
// and the rich houses armour every man they can, Dunmore and Wyndham keep the best for
// their halls.
const ARMOUR_POLICY = { raider: 'none', turtler: 'best', builder: 'best', merchant: 'best', hothead: 'elites', schemer: 'elites' };
export const armourPolicy = h => allocationOn()&&ordinary(h)?'best':(h ? ARMOUR_POLICY[h.trait] ?? 'best' : 'best');
const SIGHT = { place: 250, army: 190 };
// The price of a free place's fealty: gold for each of its people and each man of its
// garrison, half again for a market, abbey or castle, and more again from a duke.
// The campaign's first words: what is safe, and what is coming (rivals.js outlawMind).
// How a campaign's own village begins (creator, 2026-11-30): no ready-made soldiers. The twenty who used to stand
// at the keep as the lord's retinue are gone, and the first men under arms carry what the village made:
// "instead of just spawning in the 20 levy swordsmen... hopefully you have some swords that you can put on some guys,
// and it's really the ones that you all produced yourself". The first outlaw band is small enough for the people
// themselves to see off; the second comes later and wants weapons (rivals.js OUTLAWS, measured there).
// (25 villagers: the creator, 2026-11-30, "does it make sense to reduce your initial population to say 25 and reduce
// the raids by a comparable amount?... I meant the 25-person start.")
export { OPENING };
export const openingLine = options => `The great houses are all still settling their own lands: none will march on you for a while. But outlaws haunt the woods and know what a new village keeps, and ${options?.aggression === 'gentle' ? 'a small band of them will come for your stores after about five minutes' : 'a small band will come for your stores after about five minutes, and a bigger one before the twentieth'}. Nobody in your village is under arms. When the first band comes, muster the militia and your people will see it off, at some cost. Before the next, build a barracks and have spears or swords made, and arm some of them.`;
// What outlaws carry off when they get away from a village of yours: a share of its
// stores, and of the treasury up to a cap.
const OUTLAW_TAKE = { share: 0.35, gold: 120 };
// What a fight with an outlaw band cost each side, as a phrase: "6 of them fell, none of ours",
// and "nobody fell" when it cost nothing.
const toll = (theirs, ours) => !theirs && !ours ? 'nobody fell'
  : `${theirs ? `${theirs} of them fell` : 'none of them fell'}, ${ours ? `${ours} of ours` : 'none of ours'}`;
// How many men one army of yours may hold, by rank (ROADMAP "Caps that grow toward it"). The
// battle bench holds 1,276 men at 11 ms on Medium (fidelity 2730ca4), so a field of about 1,200
// is the target: a duke's 1,000 leaves room for the host he meets, and a king fields it all.
// One table: mustering, joining armies and the muster buttons all read it.
export const ARMY_CAP = { Reeve: 150, Lord: 300, Count: 600, Duke: 1000, King: 1200 };
// The share of its men a winner loses in a fight nobody watches, by the beaten side's strength
// against its own (ratio, 0 to 1): what that side could kill, 0.12 to 0.57 men a man of theirs
// (creator, 2026-11-22: 828 men against 30 lost about 100 when it was a share of the winner's own).
export const winCost = ratio => ratio * (0.12 + 0.45 * ratio);
// An auto-resolved fight's survivors: a share f of each band lost, and the rest learn from it
// as in a fought battle (battle.js veterans): half a step, a whole one for a win.
const cutUnits = (units, f, won) => units.map(u => ({ ...u, count: Math.round(u.count * (1 - f)), xp: Math.round(((u.xp || 0) + (won ? 1 : 0.5)) * 10) / 10, battles: (u.battles || 0) + 1, ...(won ? {} : { lostBattle: (u.battles || 0) + 1 }) }))
  .filter(manned);
export const SKELETON = 12;   // a place's guard while its house's host gathers, plus 4 a level (keepHome)
const NEXT_RANK = { Reeve: 'Lord', Lord: 'Count', Count: 'Duke', Duke: 'King' };
// Why the cap is what it is, for a tooltip: "An army of a count holds at most 600 men (1,000 as a duke)."
// `more`: what an iron duke adds (charters.js).
export function capWhy(rank, more = 0) {
  const n = NEXT_RANK[rank], f = x => x.toLocaleString('en-GB');
  return `An army of a ${rank.toLowerCase()} holds at most ${f(ARMY_CAP[rank] + more)} men${n ? ` (${f(ARMY_CAP[n] + more)} as a ${n.toLowerCase()})` : ''}${more ? `, an iron duke's ${more} counted` : ''}.`;
}
export const capMore = (w, side = 0) => chartered(w, side, 'iron')?.cap || 0;
export const armyCapOf = (w, side, rank) => (ARMY_CAP[rank] || 0) + capMore(w, side);
export const TREAT = { folk: 6, man: 10, rich: ['market', 'monastery', 'castle'], richer: 1.5, duke: 1.6 };   // a duke's name raises the price

export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// What a place's stores hold when you fight in it: its real stores if it keeps them,
// else a rough guess from its size.
function storesOf(p, lvl, base = 30) {
  return p.eco?.stock ? stores(p.eco) : { wood: base + lvl * 20, stone: 10 + lvl * 10, food: 40 + lvl * 20, planks: 10 };
}

// (places are laid out by places.js: one layout for every view of a place)
export { walledPlace };

// A fight this lopsided (strength to one) settles itself, `wait` seconds of play after it is joined (World.ask).
export const ONE_SIDED = { ratio: 5, wait: 8 };

// A fight settled by numbers, told: what it cost both sides, and what became of each of your mages who was in it
// (it used to say only who was beaten).
function settledWords(w, where, won, [had, left], [theirs, after], mages) {
  const lost = (n, m) => `${Math.max(0, n - m)} of ${n}`;
  const end = q => (!q.alive ? 'fell' : q.hold ? 'was taken' : hurtLeft(w, q) ? 'was hurt' : 'came through unhurt');
  return `${won ? 'Won' : 'Lost'} at ${where}, settled by numbers: you lost ${lost(had, left)} men, they lost ${lost(theirs, after)}.`
    + (mages.length ? ` Your mages: ${mages.map(q => `${q.name} ${end(q)}`).join(', ')}.` : '');
}

export class World {
  // hooks: watching() → the place on screen, ask(encounter), townAttacked(place, army),
  // fell(place), captured(place), ended(winner), herald({ house, title, text })
  constructor(seed, hooks, options = {}) {
    this.seed = seed;
    this.hooks = hooks;
    this.march = MARCH_LIVE;   // how fast armies march by make-up (march.js); not saved: it is the game's rule
    // Chosen when the campaign begins (index.html), kept in the save.
    this.options = { size: 'normal', aggression: 'normal', ironman: false, ...options };
    // The winter (economy.js WINTERS): ?winter= on the address if given, else what the save kept, else the fallow one; kept in the save.
    this.options.winter = setWinter(winterFromUrl() || this.options.winter);
    this.rand = rng(seed + 3);
    this.time = 0;
    this.events = [];
    // Everyone in the world (people.js), and the next person's number.
    this.people = [];
    this.personId = 1;
    this.armies = [];
    this.nextArmy = 1;
    this.encounter = null;
    this.winner = null;
    this.half = REALM_RADIUS + 140;

    const realm = generateRealm(seed, this.options.size);
    FACTIONS.length = 0;
    for (const h of realm.houses) FACTIONS.push({ ...h, gold: 100, arms: 0, alive: true });
    this.bandits = FACTIONS.length;
    FACTIONS.push({ ...BANDITS, index: this.bandits, gold: 0, arms: 0, alive: true });
    this.houses = FACTIONS;
    for (const H of FACTIONS) if (!H.bandit) this.newLord(H);   // (everyone's lord is a person, yours too)
    this.wars = new Set();          // "i:j" with i < j
    this.ties = [];                 // friendships and rivalries (ties.js)
    this.feasts = {};                // when each side last feasted (court.js)
    this.betrayed = {};              // marriages between two houses broken by war, by pair (people.js married)
    this.backed = {};                // who has taken whose side against whom, once each (court.js back)
    this.warBook = {};              // one record for each of them (warbook.js)
    this.met = new Set();           // houses that have sent you word
    this.pois = realm.places.map((p, i) => ({ ...p, seed: seed + 1000 * (i + 1), garrison: [], town: null, seen: false, visible: false }));
    this.lodesPlaced = true;   // (the map's wyrdstone is marked, p.wyrd: wyrdmap.js; saved with the places)
    const byOld = new Map(realm.places.map((p, i) => [p, this.pois[i]]));
    for (const p of this.pois) p.links = p.links.map(q => byOld.get(q));
    this.roads = realm.roads.map(r => ({ a: byOld.get(r.a), b: byOld.get(r.b) }));
    this.crown = byOld.get(realm.crown);
    for (const h of FACTIONS) if (h.seat) h.seat = byOld.get(h.seat);
    this.home = FACTIONS[0].seat;
    this.byId = Object.fromEntries(this.pois.map(p => [p.id, p]));
    this.byId.ashford = this.home;
    nameYourLord(this, this.home.name);   // (before the families, so no kin of yours takes your lord's name)
    rollFamilies(this);   // (each great house's family, yours too: people.js. No draw of the world's own)
    startLords(this);     // (every lord's sheet, by their age and temper: lordsheet.js)

    for (const p of this.pois) {
      if (p.kind === 'camp') p.owner = this.bandits;
      p.startOwner = p.owner;
      // Your village starts with a couple of family houses, so it can grow from the first minute.
      if (p.owner === 0) { const t = this.makeTown(p, { kind: p.kind, ...OPENING }); t.buildOpeningHomes(); }
      else this.seedHolding(p);
    }
    // The north, past the old wall: fixed now, opened in Part 2. `wall` is for drawing.
    this.part = 1;
    this.invader = null;
    this.beyond = generateBeyond(seed, this.pois);
    this.homeland = generateHomeland(seed, this.beyond, this.options.size);   // (its own stream: nothing else moves)
    this.wall = { points: this.beyond.wall, fallen: false, breaches: [] };
    this.ecoClock = 0;
    this.spies = [];
    this.chronicle = [];
    this.sightClock = 0;
    startHouseMinds(this);
    startDiplomacy(this);
    this.updateVision();
    // The opening says you are safe for now (creator, 2026-11-20).
    this.log(openingLine(this.options));
  }

  // The captains and your vassals, in the order each became one (a captain knighted is a vassal, and the newest of them).
  get captains() { return this.people.filter(p => p.kind === 'captain'); }
  get vassals() { return this.people.filter(p => p.kind === 'vassal').sort((a, b) => a.id - b.id); }

  // The person who rules house H (its name as H.lord has it now), with the house's painted face if it has one.
  newLord(H) {
    setHouseLord(this, H.index, addPerson(this, { name: H.lord, side: H.index, portrait: PORTRAITS.has(H.id) ? H.id : null }, 'lord'));
  }

  log(text, side = 0) { this.events.push({ time: this.time, side, text }); }
  // News for the run log's next snapshot (runlog.js): kept only while a log is being kept (it makes `runNews`).
  note(kind, e) { this.runNews?.[kind].push({ min: Math.round(this.time / 6) / 10, ...e }); }
  // A fight: who went at whom, with how many, and who held the field.
  noteFight(kind, place, by, attackers, on, defenders, won) {
    // (where each side fought last: a regiment lost there is written as fallen there, folk.js)
    this.lastFight = { ...this.lastFight, [by]: place, [on]: place };
    // (your battles won and lost, for the campaign's last card)
    if (by === 0 || on === 0) { this.record ||= { won: 0, lost: 0 }; this.record[(by === 0) === !!won ? 'won' : 'lost']++; }
    this.note('battles', { kind, place, by: sideId(this, by), attackers: Math.round(attackers), on: sideId(this, on), defenders: Math.round(defenders), won: won ? 'attacker' : 'defender' });
  }
  // The campaign's own story, kept apart from the running log: only what a chronicler
  // would write down (battles, places won and lost, lords fallen, wars, crowns).
  // (`tags`: what the winter page reads of it, yearpage.js: won, lost, battle, fallen, named)
  chron(text, tags) { (this.chronicle ||= []).push({ at: Math.round(this.time), text, ...tags }); if (this.chronicle.length > 400) this.chronicle.shift(); }

  // ---- who fights whom ----

  warKey(i, j) { return i < j ? `${i}:${j}` : `${j}:${i}`; }
  atWar(i, j) {
    if (i === j || i === null || j === null) return false;
    if (i === this.bandits || j === this.bandits) return true;
    if (i === this.invader || j === this.invader) return true;
    return this.wars.has(this.warKey(i, j));
  }
  // An army of side `s` may attack place p: free villages and anyone at war with it.
  canAttack(s, p) { return p.owner !== s && (p.owner === null || this.atWar(s, p.owner)); }

  // `why`: the odds the house saw, or that it is cornered (rivals.js thinkWars), said with it.
  declareWar(i, j, quiet = false, why = '') {
    // (once your claim is pressed, a house that backs it or was broken declares no war on you)
    if (j === 0 && keepsPeace(this, i)) { console.info(`[crown] ${FACTIONS[i].name} holds to its answer to your claim: no war declared`); return; }
    // (the truce of honour after a trial of arms: nobody new moves against either who met there, trial.js)
    if (i !== j && !this.atWar(i, j) && honoured(this, j)) { console.info(`[crown] the realm honours the day: ${FACTIONS[i].name} declares no war on ${FACTIONS[j].name}`); return; }
    if (i === j || this.atWar(i, j)) return;
    // (two houses joined by marriage cannot go to war while the couple live: nothing forces it, creator 2026-11-30)
    if (joined(this, i, j)) { console.info(`[ties] joined by marriage: no war between ${i === 0 ? 'you' : FACTIONS[i].name} and ${j === 0 ? 'you' : FACTIONS[j].name}`); return; }
    // A house lord never betrays a friend or takes up arms against his own blood, and keeps the wait after an insult
    // (ties.js F1, F1a, K1). A pressed claim ends friendships before it comes here (F1b).
    if (i !== 0 && !this.forced && holdsOff(this, i, j)) { console.info(`[ties] ${FACTIONS[i].name} holds off: no war declared on ${j === 0 ? 'you' : FACTIONS[j].name}`); return; }
    this.wars.add(this.warKey(i, j));
    stale(this);
    wardWar(this, i, j);
    if (i === 0) warOnFriends(this, j);   // (your friends there are betrayed; your vassals wed or kin to them mind it)
    this.note('wars', { what: 'declared', by: sideId(this, i), on: sideId(this, j) });
    (this.warBy ||= {})[this.warKey(i, j)] = i;   // who started it (diplomacy.js leagueReason)
    (this.fought ||= {})[this.warKey(i, j)] = this.time;   // and that they have fought, kept after the peace (threat.js)
    openWar(this, i, j);
    const a = FACTIONS[i], b = FACTIONS[j];
    if (i === 0) this.meet(j);
    if (j === 0) {
      this.meet(i);
      this.chron(`${a.name} went to war with you.`);
      if (quiet) return;
      const line = tauntFor(this, a);
      this.log(`${a.name} has declared war on you!${why ? ` ${why}` : ''}`, 1);
      this.hooks.sound?.('boom'); // audio
      this.hooks.herald?.({ house: a, title: `${a.lord} declares war`, text: [line ? `“${line}”` : '', why].filter(Boolean).join('\n\n') });
    } else if (i === 0) {
      this.log(`You have declared war on ${b.name}.`);
      this.chron(`You declared war on ${b.name}.`);
    } else if (this.knows(i) || this.knows(j)) {
      this.log(`${a.name} has gone to war with ${b.name}.${why ? ` ${why}` : ''}`, 2);
    }
  }

  // `words`: what the terms of the peace were (peace.js), said in the log and the chronicle.
  makePeace(i, j, words = '') {
    if (!this.wars.delete(this.warKey(i, j))) return;
    stale(this);
    this.note('wars', { what: 'ended', by: sideId(this, i), on: sideId(this, j) });
    closeWar(this, i, j);
    if (this.warBy) delete this.warBy[this.warKey(i, j)];
    lordsDeal(this, i, j, 'peace', 'a peace made');
    madePeace(this, i, j);   // (Peacemaker: lordsheet.js)
    const a = FACTIONS[i], b = FACTIONS[j];
    if ((i === 0 || j === 0) && this.dip) this.dip[i === 0 ? j : i].peaceAt = this.time;   // (the merchant counts from here: crown.js)
    if (i === 0 || j === 0) { this.log(words || `Peace is made with ${(i === 0 ? b : a).name}.`); this.chron(words || `Peace was made with ${(i === 0 ? b : a).name}.`); this.hooks.peace?.(i === 0 ? b : a); }
    else if (this.knows(i) || this.knows(j)) { this.log(words || `${a.name} and ${b.name} have made peace.`, 2); if (words) this.chron(words); }
    if (i === 0 || j === 0) leaveLeague(this, i === 0 ? j : i);   // (before standOff: its men leave the league's host as their own)
    this.standOff(i, j);
  }

  // Peace holds for the men already in the field, one rule for every side (creator, 2026-11-23: a
  // house's raiders fought on in the village after the peace). A storm of the other's place is
  // pulled back from; men inside the other's village lay down the fight and march out; and every
  // army of either one raiding, besieging, waiting at or marching on the other's places, or going
  // out against the other's hosts, breaks off and goes home (retreat, as any beaten-off army does).
  standOff(i, j) {
    const against = (side, other) => (side === i && other === j) || (side === j && other === i);
    for (const p of this.pois) {
      const t = p.town;
      if (!t) continue;
      if (t.hostile && against(0, t.hostile.owner)) { this.endStorm(p, true); continue; }
      const here = t.hostile ? 0 : p.owner;   // whose men are defending it
      for (const side of [i, j]) if (against(side, here)) t.makeTruce(side, FACTIONS[side].name);
    }
    for (const a of [...this.armies]) {
      if (a.gone || a.wagon || a.retreating) continue;
      const foe = a.side === i ? j : a.side === j ? i : null;
      if (foe === null) continue;
      const host = id => (id == null ? null : this.armies.find(x => x.id === id));
      const theirs = (a.path.at(-1) ?? a.at)?.owner === foe || (a.joins && this.byId[a.joins.to]?.owner === foe)
        || a.wing?.foe != null && host(a.wing.foe)?.side === foe || host(a.meets)?.side === foe || host(a.chasing)?.side === foe;
      if (!theirs) continue;
      if (a.siege) this.liftSiege(a, this.byId[a.siege.p]);
      if (this.encounter && (this.encounter.army === a || this.encounter.enemy === a)) this.encounter = null;
      a.joins = a.wing = a.meets = a.chasing = null;
      if (a.side === 0) this.log(`${a.name} break off and make for home: you are at peace with ${FACTIONS[foe].name}.`);
      else if (foe === 0) this.log(`${a.name} break off and march home.`);
      this.retreat(a);
    }
  }

  strength(i) { return strengthOf(this, i); }

  // You have met a house once you have seen one of its places.
  // A house you have dealt with (war, heralds, offers) is known even before you find its lands.
  knows(h) { return this.met.has(h) || this.pois.some(p => p.owner === h && p.seen); }
  meet(h) { if (h !== null && h !== undefined && h !== 0) this.met.add(h); }

  // ---- holdings you don't run by hand ----

  seedHolding(p) {
    const K = KINDS[p.kind], g = K.garrison || 1;
    const lvl = p.kind === 'crown' ? 3 : p.seat !== undefined ? 2 : 1;
    // Rival holdings and free villages keep a real economy (holdings.js); camps and the
    // north keep the old rough one.
    const tracked = p.kind !== 'camp' && !FACTIONS[p.owner]?.invader;
    p.eco = tracked ? seedEconomy(p, this.rand, { seat: p.seat !== undefined, crown: p.kind === 'crown', kindPop: K.pop })
      : { pop: Math.round((p.seat !== undefined ? 55 : 32) * K.pop + (p.kind === 'crown' ? 30 : 0)), level: lvl, arms: 0 };
    if (tracked) this.strongbox(p.eco, FACTIONS[p.owner], null);
    // No two places keep quite the same guard: poor ones fewer, and a rich trading town
    // trusts to its coin more than its walls.
    const guard = tracked ? WEALTH[p.eco.wealth].guard * (p.eco.focus === 'trade' ? 0.6 : p.eco.focus === 'military' ? 1.25 : 1) : 1;
    const vary = (0.7 + this.rand() * 0.6) * guard;
    const n = k => Math.round(k * g * vary);
    if (p.kind === 'camp') p.garrison = [unit('bandit', 30 + Math.floor(this.rand() * 15), `${p.name.replace(/ Camp$/, '')} outlaws`)];
    else if (FACTIONS[p.owner]?.invader) p.garrison = northGarrison(p, this.rand);
    else if (p.kind === 'crown') p.garrison = [unit('spear', 40, 'Royal guard'), unit('sword', 40, 'Royal men-at-arms'), unit('archer', 30, 'Royal archers'), unit('militia', 40, 'City watch')];
    else if (p.owner === null) p.garrison = [unit('militia', n(26), `${p.name} militia`), unit('archer', n(10), `${p.name} bowmen`)];
    else {
      const h = FACTIONS[p.owner];
      p.garrison = p.seat !== undefined
        ? [unit('spear', 16, `${h.short} spearmen`), unit('sword', 8, `${h.short} men-at-arms`), unit('archer', 8, `${h.short} archers`)]
        : [unit('spear', n(9), `${h.short} spearmen`), unit('archer', n(5), `${h.short} archers`)];
    }
  }

  // How many men a holding keeps at home before sending the rest to its lord.
  keepHome(p) {
    const K = KINDS[p.kind], h = p.owner !== null ? FACTIONS[p.owner] : null, ai = h?.ai, settling = ai?.stage === 0;
    if(p.eco?.buildings && economyPolicy()?.dynamicMobilization && h?.ai && !labMilitaryNeed(this,h)) return (economyPolicy().peaceGuard??12)+4*(p.eco.level||0);
    if(selective() && h?.ai && !h.bandit && !h.invader && p.eco?.buildings && !pressedAt(h,p)) return SKELETON+4*(p.eco.level||0);
    // While its host gathers, to march on a place or out to meet a foe's host, a house keeps
    // only a skeleton guard where no foe presses, as you may strip yours (Orchestrator,
    // 2026-11-22): the rest marches to the host (rivals.js).
    if ((ai?.plan?.phase === 'muster' || (ai?.meet && ai.meet.host == null) || ai?.alert?.until > this.time) && p.eco && !pressedAt(h, p)) return SKELETON + 4 * (p.eco.level || 0);
    // A house arming for war strips the places no enemy is near, as you would (rivals.js).
    const rear = ai?.stance === 'war' && ai.rear?.includes(p.id);
    return Math.round((20 + p.eco.level * 8) * (K.garrison || 1) * (p.seat !== undefined ? 1.6 : 1) * (settling ? 0.5 : 1) * (rear ? 0.5 : 1));
  }

  popCap(p) { return p.eco.buildings ? housing(p.eco) : (25 + p.eco.level * 22) * KINDS[p.kind].pop; }

  // Every few seconds: people grow toward what the place can hold, the house collects
  // taxes and arms, and the place keeps its own garrison filled from its people.
  tickHoldings(dt) {
    for (const h of FACTIONS) if (!h.bandit && !h.invader) h.arms = 0;
    for (const p of this.pois) {
      if (p.town || !p.eco || p.hideout) continue;   // (a hideout lives by plunder: outlaws.js)
      const K = KINDS[p.kind], e = p.eco, h = p.owner === null ? null : FACTIONS[p.owner];
      // Pin the existing town before its first growth tick: seeded walls never stretch
      // for free while the holding waits for its first paid defence project.
      if (e.buildings && !p.mem) wallsUp(p,e.walls,layoutOf(p));
      rememberDevelopment(p);
      if (e.buildings && !e.walling && p.mem) {
        const paid = unfinishedProject(p.mem);
        if (paid) beginWallProject(this,h || {name:p.name,gold:0},p,paid);
      }
      // Those who fled when it changed hands come home while it is fed, safe and has room (militia.js).
      // (those fled here from a lost place come in crowded or not: they have nowhere else)
      if (e.fled) {
        const F = e.fled, back = driftHome(e, dt, !e.hungry && !p.siegeFood && (e.fled.from || e.pop < this.popCap(p)) && !this.armies.some(a => a.at === p && !a.gone && a.side !== p.owner));
        e.pop += back;
        if (back > 0 && F.from && !F.told) { F.told = true; folkFled(this, p, F); }
      }
      if (e.walling) tickWalls(this, p, dt);
      crewsHome(p, dt);   // engines home from a siege back in the yard; their crews fed (siege.js)
      if (e.buildings) { this.tickEconomy(p, dt, K, e, h); continue; }
      // Camps and the northern host: people grow toward what the place holds, and arms
      // come at a rough rate (the north is a war machine and keeps its own pace).
      const cap = this.popCap(p);
      if (e.pop < cap) e.pop = Math.min(cap, e.pop + dt * ARRIVALS * K.pop);
      // Its smithy's arms go into its own store (the north's into its war chest); a house
      // counts them with the kit in its other stores (h.arms is that count, made afresh).
      const arms = h?.invader ? dt * e.pop * 0.0011 * K.arms : dt * SMITHY * K.arms;
      if (h && !h.bandit && !hoarded(this, h)) h.gold += dt * e.pop * TAX * K.gold;
      if (h?.invader) h.arms += arms;
      else e.arms = (e.arms || 0) + arms;
      const pool = h?.invader ? h : e;
      const want = this.keepHome(p), have = headcount(p.garrison);
      if (have < want && pool.arms >= 3 && e.pop > 12 && mayDraft(this, h, p, have)) {
        const k = Math.min(Math.floor(pool.arms), want - have, 6);
        pool.arms -= k;
        e.pop -= k;
        const key = h?.bandit ? 'bandit' : h ? pickKind(h, this.rand(), this.time) : 'militia';
        recruit(p.garrison, key, k, h ? `${h.short} ${TYPES[key]?.name?.toLowerCase() || key}` : `${p.name} militia`, null, this.blooded(p));
      }
      if (h && !h.bandit && !h.invader) h.arms += Math.floor(e.arms);
    }
  }

  // A place with a real economy (holdings.js): it works, eats, builds and arms. Its lord
  // takes the taxes and half of what its market earns; it keeps its own garrison filled
  // from its own kit and people.
  tickEconomy(p, dt, K, e, h) {
    globalThis.__econPlace?.(p);
    const lvl = e.level, v = vassalOf(this, p);
    // Visiting hosts and countryside levies do not fill a vassal's permanent guard.
    const homeGuard = () => headcount(v ? p.garrison.filter(u => !u.until && u.hostId == null && u.sworn == null) : p.garrison);
    e.wantGuardArms = !!v && homeGuard() < this.keepHome(p);
    const pace = h?.trait === 'builder' ? 1.15 : h?.trait === 'raider' || h?.trait === 'hothead' ? 1.05 : 1;
    e.lord = !!this.options.lordSeat && !!h && !h.bandit && !h.invader && h.seat === p && !v;   // (an experiment, off: holdings.js lordMood)
    // A house's charters on its places, by the same rules as yours (charters.js): a merchant prince's markets, a warden's
    // content villages, and in a builder of cities' seat a level more and bigger homes.
    const mine = !v ? p.owner : 0, W = chartered(this, mine, 'warden'), cities = h?.seat === p && chartered(this, p.owner, 'cities');
    e.up = cities ? cities.level : 0;
    e.homes = cities ? cities.homes : 0;
    const mood = (W?.mood || 0) + ((e.cheerUntil || 0) > this.time ? outlawsT(this).cheer : 0);   // (a hideout cleared near by: outlaws.js)
    const lord = !!h && !h.bandit && !h.invader && !v && p.owner !== 0;
    // (a steward on a lode digs it as anyone does: a house's, or your vassal's)
    e.wantPit = !!p.wyrd && digs(this, p.owner) && !e.buildings.wyrdpit;
    if (lord) { houseWants(this, p, p.owner); schoolWants(this, p, p.owner); } else if (e.saveFor || e.wantAcademy || e.wantSchool) { delete e.saveFor; delete e.wantAcademy; delete e.wantSchool; }
    // A house's lord at home in his seat helps it as yours helps where they are: built, and off until the creator clears it
    // (LORD_T.housesSeat). While it is off neither line below is reached.
    const home = LORD_T.housesSeat && lord && h.seat === p && lordAtCourt(this, h.index);
    const built0 = Object.values(e.buildings).reduce((n, k) => n + k, 0);
    allocationBegin(this,p,h);
    updateEquipment(this,p,h,keepAtWork(e,pressedAt(h,p),AT_WORK.guard));
    if(boundedLances())updateLanceTarget(this,p,h);
    const traded = runEconomy(p, dt, { pace, now: this.time, markets: chartered(this, mine, 'merchant')?.markets, mood: home ? mood + LORD_HERE + houseMood(this, h.index) : mood, settle: W?.settle, craft: craftBoost(this, p.owner), granary: hallN(this, p, 'granary') });
    const grew = Object.values(e.buildings).reduce((n, k) => n + k, 0) > built0;
    if (home && grew) built(this, h.index, 'building', `a building finished at ${p.name}`);
    if (lord) { schoolBuilt(this, p, p.owner); houseBuilt(this, p, p.owner); }
    if (grew) wallsUp(p,e.walls,layoutOf(p));
    rememberDevelopment(p); // retain attained development before drafts
    buyFood(e, h && !h.bandit && !h.invader && !v ? h : e, this.time);   // a place short of food for the year buys it, as you can (holdings.js)
    noteTrade(p, traded);
    settleTrade(p, dt);
    // Rival lords tax by the same development as you (economy.js devTax) at fair taxes and a
    // middling mood, the merchant house half as much again; a vassal a little less.
    const taxes = dt / 60 * (devTax(e.pop, Object.entries(e.buildings), e.level) + this.duesOf(p)) * K.gold * (v ? 0.9 : h?.trait === 'merchant' ? 1.5 : 1) * (home ? houseTax(this, h.index) : 1);
    // A vassal keeps what his village earns, less your dues.
    if (v) FACTIONS[0].gold += share(this, v, taxes + traded);
    else if (h && !h.bandit && !hoarded(this, h)) { h.gold += taxes + traded / 2; e.gold += traded / 2; }
    else e.gold += taxes * 0.5 + traded;
    this.strongbox(e, h, v);
    if(allocationOn()&&ordinary(h)){
      if(e.buildings.hall)this.trainAt(p,e,h,dt,'hall');
      if(e.buildings.barracks)this.trainAt(p,e,h,dt,'barracks');
    }
    const want = this.keepHome(p), have = homeGuard();
    // (a house fills it only with men it can feed and pay, rivals.js mayDraft)
    if (have < want && (v || mayDraft(this, h, p, have))) for (const u of arm(e, Math.min(6, want - have), v ? Math.max(12, housing(e) * 0.4) : keepAtWork(e, pressedAt(h, p), AT_WORK.guard), v ? 'best' : armourPolicy(h), pressedAt(h, p)))
      recruit(p.garrison, u.key, u.count, h && !v ? `${h.short} ${TYPES[u.key].name.toLowerCase()}` : `${p.name} ${TYPES[u.key].name.toLowerCase()}`, null, this.blooded(p, gearFields(u)));
    // A house's men eat from the stores; those it cannot feed go home to their fields.
    if (h && !h.bandit && !v) {
      const unfed = p.garrison.length ? feedMen(e, headcount(p.garrison), dt) : 0;
      if (unfed >= 1) {
        e.unfedAt = this.time;
        e.unfedThreatened = pressedAt(h, p);
        standDown(e, p.garrison, Math.min(Math.ceil(unfed), 6), this.pois.filter(q => q.owner === p.owner && q.eco?.buildings && !q.town), { until: this.time + HUNGRY_HOLD, threatened: e.unfedThreatened, dismiss: true });
      }
      h.arms += kits(e);
    }
    // A house's place with a barracks, and a vassal's, arms its own ban out of its own stock (world/ban.js).
    allocationEnd(this,p,h); // equip existing men before judging spare kit for new ban
    if (e.buildings.barracks && ((h && !h.bandit && !h.invader && !v) || v)) ban.aiArm(this, p, e, v ? this.rank : rankOf(this.pois.filter(q => q.owner === p.owner && q.kind !== 'camp').length), dt);
    if (!allocationOn() && h && !h.bandit && !h.invader && !v && e.buildings.hall) this.trainAt(p, e, h, dt, 'hall');
    if (!allocationOn() && h && !h.bandit && !h.invader && !v && e.buildings.barracks) this.trainAt(p, e, h, dt, 'barracks');
    allocationEnd(this,p,h);
    if (e.level > lvl && p.visible) this.log(`${p.name} has grown.`, 2);
  }

  // A place keeps a strongbox, not a treasury (Orchestrator, 2026-11-21: a market town taken
  // at minute 88 held 7,050 gold): COFFER a head at most. A house's place sends the rest
  // to its lord; a free place spends it on itself. From the day it is founded, too.
  strongbox(e, h, v) {
    const box = e.pop * COFFER;
    if (e.gold > box) { if (h && !h.bandit && !v && !hoarded(this, h)) h.gold += e.gold - box; e.gold = box; }
  }

  // A rival's knights' hall and barracks, on your rules (economy.js trainsAt): veterans of its
  // garrison train in batches for their kit and a fee, and march out as men-at-arms or knights
  // (Dunmore's as knights when there are horses) from a hall, or as serjeants and yeomen from
  // a barracks once the house holds as much as a lord (two places), as you drill from Lord.
  trainingCandidates(h,where,includeField=false) {
    const S=trainsAt(where),held=this.pois.filter(q=>q.owner===h.index&&!q.town);
    const candidates=held.flatMap(q=>q.garrison);
    if(includeField)for(const a of this.armies)if(!a.gone&&!a.wagon&&a.side===h.index)candidates.push(...(a.units||[]),...(a.wounded||[]));
    const anyMan = (h.ai?.stage ?? 0) >= 1 && h.gold > 600;
    return candidates.filter(u => (!u.until&&u.home===undefined) && !u.elite && !DRILLED[u.key] && (anyMan || (u.xp || 0) >= S.veteran) && !TYPES[u.key]?.engine && !TYPES[u.key]?.merc);
  }
  trainingPool(p,e,h,where,allowUnfunded=false) {
    const S=trainsAt(where);
    const fee=k=>Math.round(S.kinds[k].fee*(1-(chartered(this,h.index,'tourney')?.fees||0)));
    if (!allowUnfunded && !canPay(h)) return;   // trained men draw more: not while wages run near its income (rivals.js)
    const held = this.pois.filter(q => q.owner === h.index && !q.town);
    if (!S.elite && rankOf(held.filter(q => q.kind !== 'camp').length) === 'Reeve') return;
    const trained = u => S.elite ? !!u.elite : !!DRILLED[u.key];
    const already = p.garrison.filter(trained).reduce((n, u) => n + u.count, 0);
    // Normal training uses candidates present at this building. The disabled-allocation
    // experiment retains the old cross-town pool; temporary ban are never eligible.
    // Established wealthy houses can also train inexperienced regulars.
    const vets=this.trainingCandidates(h,where).filter(u=>!allocationOn()||p.garrison.includes(u));
    // A great house keeps more of them the more places it holds.
    const room = Math.round(S.cap * Math.max(1, held.length / 2)) - already, men = vets.reduce((n, u) => n + u.count, 0);
    if (!allowUnfunded && (room <= 0 || !men)) return;
    // Weapons, and the armour: mail at the least for elites (plate if there is enough), their kind's for drilled men.
    const has = g => Math.floor(Math.max(0,(e.stock[g]||0)-(allocationOn()?(e.equipmentExports?.[g]||0):0)));
    const body = k => S.elite ? Math.max(has('mail'), has('armour')) : has(ARMOUR_GOOD[TYPES[k].armour]);
    const kitN = (k,omit=null) => Math.min(body(k), ...Object.entries(weaponKit(k)).filter(([g])=>g!==omit).map(([g,q])=>Math.floor(has(g)/q)));
    return {S,fee,held,vets,room,men,has,kitN,gold:Math.max(0,h.gold-banCost(this,h))};
  }
  trainingKind(h,S,kitN) {
    return S.elite ? (h.trait === 'hothead' && kitN('knight') >= 3 ? 'knight' : 'maa')
      : kitN('yeoman') > kitN('serjeant') ? 'yeoman' : 'serjeant';
  }

  trainAt(p, e, h, dt, where) {
    const S = trainsAt(where), slot = where === 'hall' ? 'training' : 'drilling', T = e[slot];
    const fee = k => Math.round(S.kinds[k].fee * (1 - (chartered(this, h.index, 'tourney')?.fees || 0)));   // (charters.js)
    if (T) {
      T.left -= dt;
      if (T.left > 0) return;
      e[slot] = null;
      p.garrison.push({ ...unit(T.key, T.n, `${h.short} ${TYPES[T.key].name.toLowerCase()}`), xp: T.xp + S.gain, ...(S.elite ? { elite: true } : {}), armour: T.armour ?? baseArmour(T.key), shield: T.shield ?? canShield(T.key) });
      return;
    }
    const decision=boundedLances()?commitLanceOrders(this,h):null,orders=decision?.orders;
    const planned=S.elite?orders?.get(p.id):null;
    const pool=this.trainingPool(p,e,h,where);if(!pool)return;
    const {held,vets,room}=pool;
    const reserved=boundedLances()?reservedCandidates(this,h,planned?p.id:null):new Map();
    const men=vets.reduce((n,u)=>n+Math.max(0,u.count-(reserved.get(u)||0)),0);
    const has=planned?pool.has:g=>Math.floor(lanceAvailable(e,g));
    const body=k=>S.elite?Math.max(has('mail'),has('armour')):has(ARMOUR_GOOD[TYPES[k].armour]);
    const kitN=k=>Math.min(body(k),...Object.entries(weaponKit(k)).map(([g,q])=>Math.floor(has(g)/q)));
    const heldGold=reservedTrainingGold(this,h,planned?p.id:null);
    const key=planned?.key||(S.elite&&decision?.intents.has(p.id)?'knight':this.trainingKind(h,S,kitN));
    // (a house trains only with gold over the price of a call of its ban, arriere.js banCost)
    const n = Math.min(S.batch, planned?.n??Infinity, room, men, kitN(key), Math.floor(Math.max(0, h.gold - banCost(this, h) - heldGold) / fee(key)));
    if (n < 3 || (planned && (n<planned.n || !Object.entries(outfitKit(key,planned.n,planned.fit)).every(([g,q])=>has(g)>=q)))) return;
    const fit = planned?.fit || (S.elite ? outfit(key, n, has, 'best', true) : { armour: TYPES[key].armour, shield: canShield(key) && has('shields') >= n });
    if (!fit) return;
    for (const [g, q] of Object.entries(outfitKit(key, n, fit))) e.stock[g] = (e.stock[g] || 0) - q;
    h.gold -= fee(key) * n;
    if(planned)delete e.lanceOrder;
    let left = n, xp = 0;
    for (const u of vets.sort((x, y) => (y.xp || 0) - (x.xp || 0))) {
      const k = Math.min(left, Math.max(0,u.count-(reserved.get(u)||0)));
      if(economyPolicy()?.trainingReuse) for(const [g,q] of Object.entries(outfitKit(u.key,k,gearOf(u)))) { e.stock[g]=(e.stock[g]||0)+q; globalThis.__econFlow?.(e,'trainingReturn',g,q); }
      u.count -= k; left -= k; xp = Math.max(xp, u.xp || 0);
      if (!left) break;
    }
    for (const q of held) q.garrison = q.garrison.filter(u => u.count > 0);
    e[slot] = { key, n, xp, left: S.kinds[key].drill * n * hallN(this, p, 'drill'), ...fit };   // (Drillmaster)
  }

  // A house raises men for its field army at its muster place, drawing them from whichever
  // of its places has people to spare.
  raiseFromPeople(h, at, n) {
    if(selective() && h?.ai && !h.bandit && !h.invader)return raiseForOperation(this,h,at,n);
    let raised = 0;
    if (!mayDraft(this, h, at, headcount(at.garrison))) return 0;
    // Places with a real economy arm men from their own stores and people.
    const real = this.pois.filter(p => p.owner === h.index && p.eco?.buildings).sort((p, q) => kits(q.eco) - kits(p.eco));
    const keep = p => keepAtWork(p.eco, pressedAt(h, p));
    const take = (p, stock, floor = keep(p), upto = n) => {
      const e = stock ? { ...p.eco, stock, ...(boundedLances()?{lanceOrder:real.find(q=>q.eco.stock===stock)?.eco.lanceOrder}:{}) } : p.eco;
      if(stock) globalThis.__econAlias?.(e,p);
      for (const u of arm(e, Math.min(upto - raised, 6), floor, armourPolicy(h), pressedAt(h, p))) {
        recruit(at.garrison, u.key, u.count, null, h, gearFields(u));
        raised += u.count;
      }
      if (stock) { p.eco.pop = e.pop; p.eco.raised = e.raised; }
    };
    for (const p of real) { if (raised >= n) break; take(p); }
    // The kit is often where the people are not: a seat's racks full and its people few,
    // market towns full of people with no weapons (creator, 2026-11-21: 400 to 700 arms
    // unspent at minute 100). The house carries its kit to its people.
    const stores = real.filter(p => kits(p.eco) > 0);
    for (const p of [...real].sort((p, q) => (q.eco.pop - keep(q)) - (p.eco.pop - keep(p)))) {
      if (raised >= n || p.eco.pop - keep(p) < 1) break;
      for (const s of stores) { if (s !== p && raised < n) take(p, s.eco.stock); }
    }
    // A muster still short (rivals.js houseMind, h.ai.muster) draws deeper, down to the last
    // twelve, from its own places within a march of where it gathers, nearest the target
    // first, and only as many as it is short: the rest of its lands keep their workers.
    const M = h.ai?.muster, T = M && this.byId[M.at], S = M && this.byId[M.from];
    if (T && S && M.short > 0 && raised < n) {
      const upto = Math.min(n, raised + M.short);
      for (const p of real.filter(p => dist(p, S) < 400).sort((p, q) => dist(p, T) - dist(q, T))) {
        if (raised >= upto) break;
        take(p, null, 12, upto);
        for (const s of stores) { if (s !== p && raised < upto) take(p, s.eco.stock, 12, upto); }
      }
    }
    // Places with no buildings (a camp it holds) arm men from their own smithy's arms, or
    // with kit carried from a store that has it; with neither, nobody comes (Orchestrator,
    // 2026-11-22: h.arms counts the kit in its stores, it is not kit of its own).
    for (const p of this.pois.filter(p => p.owner === h.index && p.eco && !p.eco.buildings).sort((p, q) => q.eco.pop / this.popCap(q) - p.eco.pop / this.popCap(p))) {
      const floor = pressedAt(h, p) ? 12 : this.popCap(p) * 0.45;
      while (raised < n && p.eco.pop - floor >= 1) {
        const k = Math.min(n - raised, 6, Math.floor(p.eco.pop - floor)), own = Math.min(k, Math.floor(p.eco.arms || 0)), was = raised;
        if (own > 0) {
          p.eco.arms -= own;
          p.eco.pop -= own;
          recruit(at.garrison, pickKind(h, this.rand(), this.time), own, null, h, this.blooded(at));
          raised += own;
          continue;
        }
        for (const s of stores) { if (raised < was + k) take(p, s.eco.stock, floor, was + k); }
        if (raised === was) break;
      }
    }
    if (raised) h.arms = Math.max(0, h.arms - raised);
    return raised;
  }

  // ---- your villages ----

  // The direction of a road leaving `p` toward `q`, as an angle on p's own village map.
  angle(p, q) { return Math.atan2(q.x - p.x, q.z - p.z); }

  heraldry(unit) {
    const u = unit.spec || unit;
    const vassal = u.vas ?? (u.src != null && u.sworn == null ? this.byId[u.src]?.vassal : null);
    if (vassal != null) {
      const dye = this.vassals.find(v => v.id === vassal)?.color;
      if (dye) return dye;
    }
    return FACTIONS[u.sworn ?? unit.heraldicHouse]?.color;
  }

  makeTown(p, opts) {
    // (the same ground the place was planned on, places.js)
    const { roadAngles, heightAt, onRoad, trees } = ground(p);
    p.roadAngles = roadAngles;
    const battle = new Battle(heightAt, p.seed, { deploy: false, homes: [{ x: 0, z: 0 }, { x: 0, z: -225 }], disbandAtHome: [false, true] });
    const town = new Town(battle, heightAt, trees, rng(p.seed + 7), { kind: p.kind, ...opts, ...(LAYOUT_AS[p.kind] ? { kind: LAYOUT_AS[p.kind] } : {}) });
    if (LAYOUT_AS[p.kind]) town.heart = p.kind;   // (a jarl's hall or the Winter Throne stands where the keep would: view.js heartModel)
    town.purse = FACTIONS[0];
    battle.hostForHouse = town.hostForHouse = house => FACTIONS[house]?.invader ? 'norrhold' : 'south';
    battle.heraldry = r => this.heraldry(r);
    battle.riderDye = rider => this.vassals.find(v => v.pid === rider.person?.pid)?.color || FACTIONS[rider.house]?.color;
    town.ownerDye = () => vassalOf(this,p)?.color || ownerOf(p)?.color;
    town.assaultDye = () => FACTIONS[0].color;
    town.roadAngles = roadAngles;   // so arrivals form up off its roads (economy.js standSlot)
    town.onFall = () => { p.falling = true; };
    town.placeName = p.name;
    town.placeKey = p.id;
    // What the village's defence says reaches the world's log when you are not there to see it.
    town.onNote = (text, side) => { if (this.hooks.watching() !== p) this.log(`${p.name}: ${text}`, side); };
    town.rebelHouse = this.bandits;
    // A knights' hall wants the rank of Count, and its finishing is a moment.
    // The household guard is a lord's: from the rank of Lord (creator, 2026-11-21: the first conquest is all home-grown troops).
    // So many of them by rank (HOUSEHOLD_CAP); an old save over the cap keeps them, but hires no more.
    town.householdRule = () => {
      const { have, cap } = this.households(0);
      if (!cap) return 'From the rank of Lord';
      // Raised only at your seat (creator, 2026-11-30: calling one up in a threatened town "cheapens the game";
      // "I actually have to send the relief army").
      if (this.home && this.home !== p) return `The household guard is raised at your seat, ${this.home.name}, and marches from there`;
      return have >= cap ? `A ${this.rank.toLowerCase()} keeps ${cap} household guard${cap > 1 ? 's' : ''} (you have ${have})` : null;
    };
    town.householdCount = () => this.households(0);
    // From Count your steward answers small village matters (chores.js); the keep's tick box asks for them back.
    town.villageMatters = () => (atLeast(this, 'Count') ? { ask: !!this.options.askVillage, toggle: () => { this.options.askVillage = !this.options.askVillage; } } : null);
    // Its lord's charter, and whether this is his seat (charters.js).
    town.charter = key => chartered(this, p.owner, key);
    town.isSeat = () => FACTIONS[p.owner]?.seat === p || (p.owner === 0 && this.home === p);
    town.clock = () => this.time;   // the seasons turn on the campaign's clock, not the village's age (economy.js fieldShare)
    // A lode shows its outcrop (and the diggings, while its holder has them dug): economy.js wyrdSpot, townview.js.
    if (p.wyrd) { town.wyrdLand = p; town.wyrdDigging = () => town.buildings.some(b => b.kind === 'wyrdpit' && b.state === 'active'); }
    town.digRule = () => (digs(this, p.owner) ? null : `From the rank of ${WYRD_T.digRank}`);
    town.wyrdHeld = () => wyrdOf(this, p.owner);
    // Armies of its owner's marching on the village, for a raid band to weigh (economy.js checkRelief).
    town.reliefComing = () => { const hs = hostsFor(this, p); return hs.length ? reliefSummary(hs) : null; };
    // The village's ban: what is armed, and arming a batch out of the racks (world/ban.js).
    town.banInfo = () => ban.describe(this, p);
    town.banCheck = (key, tier) => ban.armCheck(this, p, town, key, tier);
    town.armBan = (key, tier) => ban.arm(this, p, town, key, tier);
    town.hallRule = () => ['Count', 'Duke', 'King'].includes(this.rank) ? null : 'From the rank of Count';
    // Veterans drill at a barracks into serjeants and yeomen from the rank of Lord (creator, 2026-11-22).
    town.drillRule = () => ['Lord', 'Count', 'Duke', 'King'].includes(this.rank) ? null : 'From the rank of Lord';
    town.greatRule = kind => (kind === 'academy' ? academyRule(this, p, p.owner) : kind === 'cathedral' ? cathedralRule(this) : schoolRule(this, p, p.owner, kind));
    town.craftBoost = () => craftBoost(this, p.owner);
    town.wyrdPay = n => spendWyrd(this, p.owner, n);
    town.wyrdBack = n => spendWyrd(this, p.owner, -n);
    // Finished buildings go on the Needs you list for a while (alerts.js).
    town.onBuilt = b => { if (p.owner === 0 && !town.hostile && !town.readOnly && !NO_STEWARD.has(b.kind)) built(this, 0, 'building', `a ${b.B.name.toLowerCase()} finished at ${p.name}`); if (p.owner === 0 && b.kind !== 'house') { (this.built ||= []).push({ p: p.id, name: b.B.name, icon: b.B.icon, at: this.time }); if (this.built.length > 12) this.built.shift(); } };
    town.levyMax = () => (['Duke', 'King'].includes(this.rank) ? 40 : 20);
    town.hall = key => hallHonour(this, p, key);   // (the Hall honours of whoever stays here: honours.js)
    // Meals eaten in a siege of the village: fewer where it is Laid up for siege, more under a Siege-master's blockade.
    town.siegeEat = () => {
      const g = town.attackers.find(g => g.besieging && !g.leaving && !g.truce);
      return g ? (armyHonour(this, g, 'siegemaster')?.n2 || 1) / hallN(this, p, 'laidup') : 1;
    };
    town.battle.hallFor = (side, key) => (side === (town.hostile ? 1 : 0) ? hallHonour(this, p, key) : null);
    town.onKeep = () => { if (p.owner === 0 && !town.hostile && !town.readOnly) built(this, 0, 'keep', `the keep raised at ${p.name}`); };
    town.onMilestone = b => {
      if (p.owner !== 0) return;
      if (b?.kind === 'cathedral') return cathedralDone(this, p);
      if (b?.kind === 'academy') return academyDone(this, p);
      if (SCHOOL_BUILDINGS.includes(b?.kind)) return schoolDone(this, p, b.kind);
      this.log(`A knights' hall stands in ${p.name}. Your veterans may train there as men-at-arms and knights.`, 0);
      this.hooks.herald?.({ house: FACTIONS[0], title: `A knights' hall in ${p.name}`, text: 'Your veterans may train there as men-at-arms and knights: few, costly, slow to replace, and the best men in the realm.' });
      this.hooks.rankUp?.('hall');
    };
    // Hired companies stationed here weigh on the village's mood.
    // ... and your lord in person lifts it while he is there.
    town.moodHooks = [() => [companiesIn(this, town) * COMPANY_MOOD, 'sellswords in the village'], () => [this.lordAt() === p ? LORD_HERE + stewardMood(this) : 0, hereWords(this)], () => [town.charter('warden')?.mood || 0, 'a warden of the roads'], () => decreeMood(this), () => [town.time < (town.quarteredUntil || 0) ? QUARTERED.mood : 0, 'soldiers quartered on the farms'], () => [town.time < (town.menHomeUntil || 0) ? HOMECOMING.lift : 0, 'the men are home'], () => [town.time < (town.cheerUntil || 0) ? outlawsT(this).cheer : 0, 'the outlaws are cleared']];
    // What the village saw that is worth remembering, and who of its people the game remembers (folk.js).
    town.deed = (kind, who, info) => villageDeed(this, p, town, kind, who, info);
    town.onRebel = n => {
      if (p.owner !== 0) return;
      this.log(`${n} villagers of ${p.name} have risen in revolt!`, 1);
      this.hooks.sound?.('mob'); // audio
      this.hooks.herald?.({ house: FACTIONS[this.bandits], title: `${p.name} rises`, text: `Taxed and hungry and grieving, ${n} of your own people have taken up pitchforks. Put them down, then ease their lot.` });
    };
    Object.assign(p, { town, heightAt, trees, garrison: [], aiClock: 0, pruneClock: 30, onRoad });
    attachFolk(this, p);
    return town;
  }

  // ---- armies ----

  // `riders` (pids): who goes with it already (men coming out of a fight, a lent army going home).
  spawnArmy(side, units, at, name, mode = 'march', riders = null) {
    formHouseRegiments(side, units);
    const h = FACTIONS[side];
    const a = { id: this.nextArmy++, side, units, name: name || (side === 0 ? 'Your army' : `${h.short} host`),
      x: at.x, z: at.z, at, last: at, path: [], heading: 0, halted: false, retreating: false, mode, target: null, visible: side === 0 };
    if (mode !== 'wagon') provision(a);
    this.armies.push(a);
    if (mode !== 'wagon') {
      a.riders = [];
      for (const pid of riders || []) board(this, a, this.people.find(p => p.pid === pid));
      assignCaptain(this, a);
    }
    return a;
  }

  removeArmy(a) { this.armies = this.armies.filter(o => o !== a); a.gone = true; releaseRiders(this, a); }

  // Shortest way by road from one place to another.
  // pass(p), if given, says which places on the way may be marched through.
  route(from, to, pass = null) {
    const d = new Map(this.pois.map(p => [p, Infinity])), prev = new Map();
    d.set(from, 0);
    const open = new Set(this.pois);
    while (open.size) {
      let u = null;
      for (const p of open) if (!u || d.get(p) < d.get(u)) u = p;
      open.delete(u);
      if (u === to || d.get(u) === Infinity) break;
      // (a hideout is off the road net: its track is walked to it, never through it, outlaws.js)
      for (const q of to.hideout && to.links.includes(u) ? [...u.links, to] : u.links) {
        if (pass && q !== to && !pass(q)) continue;
        const nd = d.get(u) + dist(u, q);
        if (nd < d.get(q)) { d.set(q, nd); prev.set(q, u); }
      }
    }
    const path = [];
    for (let p = to; p && p !== from; p = prev.get(p)) path.unshift(p);
    return { path, length: d.get(to) };
  }

  // March to a place. An army out on a road turns back or carries on, whichever is shorter.
  // pass, if given, limits the places it may march through (see route).
  // To or from a hideout, an army keeps to the road only among places that will let it by, and goes the rest over
  // country: a hideout's own track would lead it into whoever holds the place at the end of it (outlaws.js). The path.
  overCountry(a, dest) {
    const open = q => !q.hideout && !this.canAttack(a.side, q);
    const ends = (a.at ? [a.at] : [a.last, a.path[0]]).filter(q => q && !q.hideout);
    if (dest.hideout) {
      // the place nearest the hideout it can come to by road, if that is nearer than where it stands
      for (const j of this.pois.filter(q => open(q) && dist(q, dest) < dist(a, dest)).sort((p, q) => dist(p, dest) - dist(q, dest)))
        for (const e of ends) {
          const r = this.route(e, j, open);
          if (e === j || Number.isFinite(r.length) && r.path.length) return [...(e === a.at ? r.path : [e, ...r.path]), dest];
        }
      return [dest];
    }
    // coming away from one: to the nearest open place, and on by road from there
    for (const j of this.pois.filter(open).sort((p, q) => dist(p, a) - dist(q, a))) {
      if (j === dest) return [dest];
      const r = this.route(j, dest, open);
      if (Number.isFinite(r.length) && r.path.length) return [j, ...r.path];
    }
    return [dest];
  }

  order(a, dest, pass = null) {
    if (a.halted || a.retreating) return false;
    a.escort = null;
    // The field of a trial of arms lies off every road: straight over country (trial.js).
    if (dest.trialField) { Object.assign(a, { path: [dest], target: dest, at: null }); return true; }
    if (dest.hideout || a.at?.hideout || (!a.at && a.last?.hideout && !a.path.length)) {
      if (a.at === dest) return false;
      Object.assign(a, { path: this.overCountry(a, dest), target: dest, at: null });
      return true;
    }
    const ends = a.at ? [a.at] : [a.last, a.path[0]].filter(Boolean);
    let best = null;
    for (const e of ends) {
      const r = this.route(e, dest, pass);
      const len = dist(a, e) + r.length;
      if (!best || len < best.len) best = { len, path: e === a.at ? r.path : [e, ...r.path] };
    }
    if (!best || !best.path.length || !Number.isFinite(best.len)) return false;   // no road there (a mended wall)
    a.path = best.path;
    a.target = dest;
    a.at = null;
    // A march of yours abroad in winter says what it will cost (supply.js WINTER_EAT).
    if (a.side === 0 && this.winter && !a.wagon && !a.musterFor && !a.parted && a.food > 0 && a.winterTold !== Math.floor(this.time / 1200) && !homeland(this, { side: 0, x: dest.x, z: dest.z })) { a.winterTold = Math.floor(this.time / 1200); this.log(`${a.name} marches in winter: your men eat half again as much outside your lands, so its food lasts about ${Math.max(1, Math.round(a.food / (mouths(a) * EAT * WINTER_EAT * 60)))} min there.`); }
    return true;
  }

  moveArmy(a, dt) {
    if (a.halted || !a.path.length) return;
    if (a.shelter) a.shelter = null;
    const to = a.path[0];
    const d = dist(a, to), step = armyStep(this, a) * dt;   // by what the army is made of, the snow, the king's roads (march.js)
    a.heading = Math.atan2(to.x - a.x, to.z - a.z);
    if (d > step) { a.x += (to.x - a.x) / d * step; a.z += (to.z - a.z) / d * step; a.at = null; return; }
    a.x = to.x; a.z = to.z;
    const came = a.last;
    a.last = to;
    a.path.shift();
    // Marching on through friendly or peaceful places; a hostile one stops the army. A free
    // one stops only yours, and not when falling back.
    if (a.path.length && (a.retreating || !this.canAttack(a.side, to))) return;
    if (a.path.length && (a.side !== 0 || a.retreating) && to.owner === null && a.target !== to) return;
    a.at = to;
    this.arrive(a, to, came);
    gatherIn(this, a);   // a host's columns waiting where its army halts fall in (muster.js)
  }

  arrive(a, p, came) {
    a.at = p;
    if (a.lordWaits) tickLordWaits(this);   // (passing the place where you are)
    // An army falling back passes hostile holdings. If its refuge changed hands in
    // the meantime, choose another before any arrival can start a raid or a siege.
    if (a.retreating && p.owner !== a.side) return this.retreat(a);
    a.path = [];
    a.retreating = false;
    if (a.vassalMarch) {
      const v = living(this).find(o => o.id === a.vassalMarch.lord);
      if (v && !v.refusing && !v.landless && !a.vassalMarch.returning && a.vassalMarch.target === p.id &&
          p.eco?.buildings && !p.town && p.owner != null && p.owner !== this.bandits && p.owner !== boundHouse(this, v) && this.atWar(0, p.owner)) {
        return this.autoAssault(a, p);
      }
      if (v && p.owner === 0 && p.vassal === v.id && p.eco) {
        mergeInto(p.garrison, a.units);
        p.eco.stock.food = (p.eco.stock.food || 0) + (a.food || 0);
        lodge(this, a, p); this.removeArmy(a);
        return;
      }
      if (p.owner !== 0) { a.vassalMarch.returning = true; return this.retreat(a); }
      delete a.vassalMarch;
    }
    if (p.trialField) return atField(this, a, p);
    // A league member's men reaching the muster fall in with its host, or wait there for it (diplomacy.js callIn).
    if (a.toLeague !== undefined && (joinLeagueHost(this, a) || a.toLeague !== undefined)) return;
    if (a.northJoin !== undefined && p.owner === a.side) return joinArrive(this, a, p);   // a war camp's share reaching its muster
    if (a.wave && breakSiege(this, a, p)) return;   // a northern relief falls on your army before the place
    // Men of yours going home after a host is disbanded, and columns on their way to join one.
    if (a.side === 0 && a.parted && p.owner === 0) return partedArrive(this, a, p);
    if (a.side === 0 && a.musterFor && !p.town?.hostile && (p.owner === 0 || !this.canAttack(0, p))) return hostArrive(this, a, p);
    // Only an army you sent there asks about storming it. A column, or men falling back, that find an enemy's place in
    // their road go round, wait or turn home (muster.js).
    if (a.side === 0 && (a.musterFor || a.parted) && !p.town?.hostile && this.canAttack(0, p)) return columnBlocked(this, a, p, came);
    if (a.side === 0) a.musterFor = a.parted = a.held = null;
    // Sent to march with a partner's host (rivals.js joinMarch): it waits outside the muster,
    // and outside the place they march on until the host comes; with no host coming, home.
    if (a.joins && (p.id === a.joins.from || p.id === a.joins.to)) {
      const H = this.armies.find(x => x.id === a.joins.host && !x.gone && !x.retreating);
      const fighting = p.town?.underAttack && p.town.attackers.some(g => g.house === a.joins.lead);
      if (p.id === a.joins.from) { if (!this.canAttack(a.side, p)) return; }
      else if (!fighting && H && H.at !== p) return;
      // (no longer joined: bound home and already at a place of their own, retreat() brings them straight back here)
      else if (!fighting && !H) { a.joins = null; this.retreat(a); return; }
    }
    // A place being stormed: your men join the fight, its own lord's men come to relieve it,
    // and anyone else waits their turn.
    if (p.town?.hostile) {
      const angle = this.angle(p, came === p ? p.links[0] : came);
      if (a.side === 0) {
        const h = p.town.hostile, regs = p.town.addTroops(a.units, angle, { stand: 95 });
        this.removeArmy(a);
        (h.riders ||= []).push(...(a.riders || []));
        this.fieldVillage(p, 0, a.riders, regs, 0);
        this.log(`${a.name} ${verb(a.name, 'joins', 'join')} the attack on ${p.name}.`);
      } else if (a.side === p.owner) {
        this.removeArmy(a);
        p.town.receiveAttack(a.units, angle, { mode: 'assault', name: a.name, house: a.side,
          onLeave: left => { if (left.length) this.retreat(this.spawnArmy(a.side, left, p, a.name, 'march', band.riders)); } });
        const band = p.town.attackers.at(-1);
        band.riders = [...(a.riders || [])];
        this.fieldVillage(p, 1, a.riders, p.town.lastRegs, a.side);
        this.log(`${a.name} ${verb(a.name, 'has', 'have')} come to relieve ${p.name}!`, 1);
      } else this.retreat(a);
      return;
    }
    if (p.hideout && a.side === this.bandits) return arrivedHome(this, a, p);
    if (p.owner === a.side) {
      if (a.loot) arriveHome(this, a, p);
      banArrived(this, a.units);   // levies' time starts here (arriere.js)
      if (a.side !== 0) { mergeInto(p.garrison, a.units.map(unmarked)); lodge(this, a, p); this.removeArmy(a); }
      else this.enterHolding(a, p, came);
      return;
    }
    // Sent to join a partner's host (rivals.js meetHost), it waits outside its place, and its
    // lord hears it has come at once.
    if (a.wing?.at === p.id && !this.canAttack(a.side, p)) { const ai = FACTIONS[a.wing.lead]?.ai; if (ai) ai.think = 0; return; }
    // A friend's place takes your host in: it defends from their walls beside their men (sheltering).
    if (a.side === 0 && !a.wagon && this.friendly(p)) {
      this.enterHolding(a, p, came);
      return;
    }
    if (!this.canAttack(a.side, p)) {
      if (a.side !== 0) this.retreat(a);
      // yours waits outside, and says why, so a march on a house at peace is never silent
      else if (p.owner !== null && FACTIONS[p.owner]) this.log(`${a.name} ${verb(a.name, 'waits', 'wait')} outside ${p.name}: you are at peace with ${FACTIONS[p.owner].name}. Declare war on them first to attack it.`, 1);
      return;
    }
    if (a.side === 0) { this.ask({ kind: 'assault', army: a, poi: p, bound: a.target && a.target !== p ? a.target : null }); return; }   // (bound: where they were going, if this stands in the way)
    // An army of yours waiting outside one of your villages falls back into it and
    // fights there; outside anyone else's, it meets them in the open.
    // (a host taken into a friend's place fights from its walls, not out in the open: sheltering)
    const guard = this.armies.find(o => o.side === 0 && o.at === p && !o.path.length && !o.halted && !this.insideHolding(o));
    if (guard && p.owner === 0 && p.town) {
      const other = p.links.find(q => q !== came) || p.links[0];
      p.town.addTroops(guard.units, this.angle(p, other), { stand: 30 });
      this.removeArmy(guard);
      this.log(`${guard.name} falls back into ${p.name} to meet them.`);
    } else if (guard && this.atWar(a.side, 0)) { this.ask({ kind: 'field', army: guard, enemy: a, poi: p, then: () => this.arrive(a, p, came) }); return; }
    if (p.owner === 0 && p.town) {
      this.attackTown(a, p, came);
      for (const x of this.joinersOf(a, p)) this.attackTown(x, p, came);   // a partner's men waiting there go in with it
    }
    else if (a.mode === 'raid') this.autoRaid(a, p);
    else this.autoAssault(a, p);
  }

  // A partner's men waiting outside p for host a (rivals.js joinMarch).
  joinersOf(a, p) { return this.armies.filter(x => x !== a && !x.gone && !x.retreating && x.joins?.host === a.id && x.joins.to === p.id && x.at === p && !x.path.length); }

  insideHolding(a) {
    return !!(a.side === 0 && a.at && a.shelter === a.at.id && !a.path.length && (a.at.owner === 0 || this.friendly(a.at)));
  }

  canEnterHolding(a, p) {
    return !!(p && a?.side === 0 && !a.gone && !a.wagon && !a.halted && !a.retreating && !a.escort
      && a.at === p && !a.path.length && !this.insideHolding(a) && !p.town?.hostile && (p.owner === 0 || this.friendly(p)));
  }

  enterHolding(a, p, came) {
    if (!this.canEnterHolding(a, p)) return false;
    if (p.owner === 0 && p.town) this.enterTown(a, p, came);
    else {
      // Keep the host together under its own banner while it defends the holding.
      a.shelter = p.id;
      hostEntered(this, a.units, p);
      this.log(`${a.name} ${verb(a.name, 'goes', 'go')} into ${p.name} to defend it alongside the garrison.`);
    }
    return true;
  }

  enterTown(a, p, came, quiet = false) {
    heal(a);
    if (a.food > 0) p.town.put(p.town.keep, 'food', Math.floor(a.food));
    const angle = this.angle(p, came === p ? p.links[0] : came || p.links[0]);
    const regs = p.town.addTroops(a.units, angle);
    lodge(this, a, p);
    this.removeArmy(a);
    comeHome(this, p, a.units, regs, angle);
    if (quiet) return;
    hostEntered(this, a.units, p);
    const who = a.units.some(u => u.hostId !== undefined) ? a.name : 'Your army';
    this.log(`${who} ${verb(who, 'has', 'have')} marched into ${p.name}.`);
  }

  // The banners: your villages send their men and your vassals their share. Every regiment of a village may be
  // called, and you tick which come (creator, 2026-11-30: no guard is held back for you); only its militia, and men
  // routing or rallying, cannot. Each barracks also raises what it can arm, keeping half its people at work (a third
  // under the levy decree). `rid` names a regiment or a fresh levy in a muster's ticks.
  // bannerPlan works out who would come without moving anyone: the one reckoning the Muster
  // shows and carries out (world/muster.js).
  // Places a column may march through on its way to your banners: your own, and those of
  // anyone you are not at war with. Never through a free or enemy place, which would stop
  // it and set it on alone.
  friendlyRoad() { return q => !this.canAttack(0, q); }
  // A house's columns the same way: its own places and those of houses it is at peace with. A free
  // place stops a house's army too (moveArmy), so not through one of those either.
  roadOf(side) { return q => q.owner === side || (q.owner !== null && !this.canAttack(side, q)); }

  bannerPlan(dest) {
    // (the strongest levies first; never a trained kind: economy.js LEVY_KINDS)
    const BEST = [...LEVY_KINDS].sort((a, b) => value(b) - value(a));
    const plan = { dest, villages: [], vassals: [], men: 0, raised: 0, from: 0 };
    for (const p of this.pois) {
      const t = p.town;
      if (p.owner !== 0 || !t || t.hostile || t.underAttack) continue;
      // Fresh levies, counted on a copy of each barracks' racks, the village's stores (shared between them) and
      // the free hands: by the same rule raise() takes the kit (economy.js kitPool).
      const raise = [], stores = t.storeKit();
      let free = t.levyHands().length;
      const floor = Math.ceil(t.population / (decreed(this, 'levy') ? 3 : 2));
      let room = t.atWork - floor;
      for (const b of t.buildings) {
        if (b.kind !== 'barracks' || b.state !== 'active') continue;
        const pool = t.kitPool([b], stores);
        for (const key of BEST) for (;;) {
          const c = t.levyCheck(key, b, free, pool);
          if (!c.ok || c.n > room) break;
          t.drawKit(pool, outfitKit(key, c.n, c.fit));
          free -= c.n;
          room -= c.n;
          raise.push({ key, b, n: c.n });
        }
      }
      const men = r => r.soldiers.filter(s => s.alive && !s.gone && !s.captain).length;
      const send = [
        ...t.garrison().filter(r => !(r.T.militia || r.routing || r.regrouping)).map(r => ({ rid: `g${r.id}`, reg: r, key: r.T.key, men: men(r), retinue: !!r.retinue })),
        ...raise.map((l, i) => ({ rid: `r${i}`, levy: l, key: l.key, men: l.n })),
      ].filter(c => c.men > 0);
      const v = { p, raise, raised: raise.reduce((n, l) => n + l.n, 0), send, men: send.reduce((n, c) => n + c.men, 0) };
      if (!v.raised && !v.men) continue;
      plan.villages.push(v);
      plan.raised += v.raised;
      plan.men += v.men;
      if (v.men) plan.from++;
    }
    // Vassals send their share of their men, unless they are too aggrieved to.
    for (const p of this.pois) {
      const v = vassalOf(this, p);
      if (!v || p === dest || p.owner !== 0) continue;
      if (v.refusing) { plan.vassals.push({ v, p, men: 0, refusing: true }); continue; }
      const kin = kinWar(this, v);
      if (kin) { plan.vassals.push({ v, p, men: 0, refusing: true, kin }); continue; }
      const n = headcount(takeUnits(p.garrison.map(g => ({ ...g })), this.vassalWant(v, p))) + headcount(this.vassalDraft(v, p, true));
      if (!n) continue;
      plan.vassals.push({ v, p, men: n });
      plan.men += n;
      plan.from++;
    }
    plan.here = dest.town ? dest.town.garrison().reduce((n, r) => n + r.alive, 0) : 0;
    return plan;
  }

  // An army waits at a place of yours: inside its village, or in its garrison if it has none.
  waitAt(a, p) {
    banArrived(this, a.units);   // (a stage counts as the muster, arriere.js)
    if (p.town) return this.enterTown(a, p, p, true);
    mergeInto(p.garrison, a.units);
    lodge(this, a, p);
    this.removeArmy(a);
  }

  // A landed lord uses their own permanent companies, spare local recruits and provisions.
  // The same estimate as the houses includes walls and armies able to relieve the place.
  vassalCampaign(v) {
    if (v.refusing || v.landless || v.gone || v.prison || this.armies.some(a => !a.gone && a.vassalMarch?.lord === v.id)) return;
    const bound = boundHouse(this, v);
    const foes = this.pois.filter(p => p.seen && p.eco?.buildings && !p.town && !p.hideout &&
      p.owner != null && p.owner !== bound && p.owner !== this.bandits && this.atWar(0, p.owner) &&
      !this.armies.some(a => !a.gone && !a.wagon && !a.retreating && a.side === 0 && (a.target === p || a.at === p)));
    if (!foes.length) return;
    let best = null;
    for (const home of holdingsOf(this, v)) {
      const e = home.eco;
      if (home.owner !== 0 || !e?.buildings || e.hungry || e.ahead?.short ||
          this.armies.some(a => !a.gone && !a.wagon && !a.retreating && this.atWar(0, a.side) && (a.target === home || a.at === home))) continue;
      const guard = home.garrison.filter(u => !u.until && u.hostId == null && u.sworn == null);
      const retain = Math.min(this.keepHome(home), SKELETON + 4 * (e.level || 0));
      const spare = Math.max(0, headcount(guard) - retain);
      if (!spare) continue;
      const fraction = spare / headcount(guard);
      const available = power(guard) * fraction + power(this.vassalDraft(v, home, true));
      for (const target of foes) {
        const need = reckoned(this, target, 0) + 20;
        if (available < need) continue;
        const road = this.route(home, target, this.friendlyRoad());
        if (!Number.isFinite(road.length)) continue;
        const score = worthOf(target) / (Math.max(1, need) * Math.max(1, road.length));
        if (!best || score > best.score) best = { home, guard, fraction, target, score, need };
      }
    }
    if (!best) return;
    const { home, guard, fraction, target, need } = best;
    // Small remnants stay at home. Only subtract the soldiers actually marching.
    const party = guard.map(u => ({...u, count: Math.floor(u.count * fraction)})).filter(manned);
    const recruits = this.vassalDraft(v, home, true);
    if (power([...party, ...recruits]) < need) return;
    const meals = Math.floor(stewardSpare(home.eco)), proposed = {side: 0, units: [...party, ...recruits]};
    const travel = this.route(home, target, this.friendlyRoad()).length / armyStep(this, proposed);
    if (Math.min(capacity(proposed), meals) < mouths(proposed) * EAT * travel * (this.winter ? WINTER_EAT : 1)) return;
    const a = this.spawnArmy(0, party, home, v.name + "'s host", 'assault');
    if (!this.order(a, target, this.friendlyRoad())) { this.removeArmy(a); return; }
    for (const u of guard) {
      const n = Math.floor(u.count * fraction);
      if (manned({...u, count:n})) u.count -= n;
    }
    home.garrison = home.garrison.filter(u => u.count > 0);
    a.units.push(...this.vassalDraft(v, home));
    a.vassalMarch = {lord:v.id, target:target.id};
    a.food = Math.min(meals, capacity(a));
    const grain = Math.min(home.eco.stock.food || 0, a.food);
    home.eco.stock.food = (home.eco.stock.food || 0) - grain;
    home.eco.stock.bread = (home.eco.stock.bread || 0) - (a.food - grain);
    this.log(`${v.name} marches from ${home.name} with ${headcount(a.units)} men to take ${target.name}.`);
  }

  // How much of a vassal's strength at p answers a call to arms.
  vassalShare(v) { return Math.min(0.9, levyShare(v) * (decreed(this, 'levy') ? 1.5 : 1) * (1 + seatPower(this, 'marshal')) * (1 + (chartered(this, 0, 'kingmaker')?.vassals || 0))); }
  vassalWant(v, p) { return power(p.garrison) * this.vassalShare(v); }
  // The men a vassal raises from his people for a call (down to the 40% his guard keeps at
  // work), armed from his place's stores; `dry` counts them without taking anything.
  vassalDraft(v, p, dry = false) {
    const e = p.eco;
    if (!e?.buildings) return [];
    const floor = Math.max(12, housing(e) * 0.4), E = dry ? { ...e, stock: { ...e.stock } } : e;
    return arm(E, Math.round(this.vassalShare(v) * Math.max(0, e.pop - floor)), floor, 'best')
      .map(u => ({ ...unit(u.key, u.count, `${p.name} ${TYPES[u.key].name.toLowerCase()}`), ...gearFields(u) }));
  }

  // A vassal's share of the men at one of their places marches for dest, a column of your host
  // (world/muster.js), each man marked as theirs (vas). Returns how many went.
  // A vassal raises a host for the call as a house does (Orchestrator, 2026-11-22): the same
  // share of the people their place can spare from work, armed from its own stores, marches too.
  vassalMen(v, p, dest, hostId) {
    const units = [...takeUnits(p.garrison, this.vassalWant(v, p)), ...this.vassalDraft(v, p)].map(u => ({ ...u, hostId, src: p.id, vas: v.id }));
    if (!units.length) return 0;
    const n = headcount(units);
    if (p === dest) { mergeInto(p.garrison, units); return n; }
    const a = this.spawnArmy(0, units, p, `${v.name}'s men`);
    a.musterFor = hostId;
    a.column = true;
    if (!this.order(a, dest, this.friendlyRoad())) { console.warn(`[muster] no road from ${p.name} to ${dest.name}: ${v.name}'s men stay`); for (const u of units) { delete u.hostId; delete u.src; delete u.vas; } mergeInto(p.garrison, units); this.removeArmy(a); return 0; }
    v.sent += n;
    return n;
  }

  // Two armies of yours waiting at the same place become one, up to the cap: men beyond it
  // stay in b, which stays an army of its own. Returns how many moved.
  // `quiet`: columns of a host falling in with it say nothing (world/muster.js).
  join(a, b, quiet = false) {
    const add = u => {
      const same = a.units.find(o => o.key === u.key && o.name === u.name && sameGear(o, u) && sameCall(o, u) && (o.levy || null) === (u.levy || null));
      if (same) { same.xp = Math.round(((same.xp || 0) * same.count + (u.xp || 0) * u.count) / Math.max(1, same.count + u.count) * 10) / 10; same.count += u.count; same.battles = Math.max(same.battles || 0, u.battles || 0); if (u.glory) same.glory ||= u.glory; } else a.units.push({ ...u });
    };
    const room = this.armyCap - headcount(a.units), all = headcount(b.units);
    if (room <= 0) { if (!quiet) this.log(`${a.name} is full. ${capWhy(this.rank, capMore(this))}`, 1); return 0; }
    if (all > room) {
      const moved = [];
      let k = room;
      for (const u of b.units) {
        const m = Math.min(u.count, k);
        if (!m) continue;
        u.count -= m; k -= m;
        const part = { ...u, count: m };
        if (u.count > 0) splitName(u, part);
        // (a name that goes over with the larger part takes its wounded with it)
        if (part.called && u.count > 0 && !u.called) for (const hurt of (b.wounded || []).filter(h => h.called === part.called)) { b.wounded.splice(b.wounded.indexOf(hurt), 1); (a.wounded ||= []).push(hurt); }
        moved.push(part);
      }
      b.units = b.units.filter(u => u.count > 0);
      const food = (b.food || 0) * room / all;
      b.food = (b.food || 0) - food;
      a.food = (a.food || 0) + food;
      for (const u of moved) add(u);
      this.log(`${room} of ${b.name} join ${a.name}: ${headcount(a.units)} men, the most it may hold. ${all - room} stay with ${b.name}.`, quiet ? 1 : 0);
      return room;
    }
    for (const u of b.units) add(u);
    a.wounded = [...(a.wounded || []), ...(b.wounded || [])];
    a.food = (a.food || 0) + (b.food || 0);
    // (a muster column's own captain only brought it in: they do not ride on with the host)
    for (const [x, y] of [[b, a], [a, b]]) if (x.column && y.captain) {
      for (const p of ridersOfArmy(this, x)) if (p.kind === 'captain' && !hostOfRider(this, p.pid)) alight(this, p);
      delete x.column;
    }
    // Everyone who rode with either rides on with the joined army; the best captain commands it.
    for (const pid of [...(b.riders || [])]) board(this, a, this.people.find(p => p.pid === pid));
    if (b.lordWaits) a.lordWaits = true;
    if (!a.captain) assignCaptain(this, a); else seatRiders(this, a);
    if (!quiet) this.log(`${b.name} joins ${a.name}: ${headcount(a.units)} men.`);
    this.removeArmy(b);
    return all;
  }

  get armyCap() { return armyCapOf(this, 0, this.rank); }

  // Regiments leave a village of yours and become an army on the map, as many as one army of
  // your rank may hold (ARMY_CAP); the rest stay in the village. `quiet`: a column of a host
  // (world/muster.js says one word for the whole call).
  muster(p, regs, { quiet = false, name = null, riders = null } = {}) {
    const cap = this.armyCap, size = r => r.alive ?? 0;
    regs = regs.filter(r => !r.T?.person);   // (a mage or a hero rides with the army, never among its men)
    let n = 0;
    const go = regs.filter(r => { if (n && n + size(r) > cap) return false; n += size(r); return true; });
    const left = regs.filter(r => !go.includes(r)).reduce((k, r) => k + size(r), 0);
    regs = go;
    if (left && !quiet) this.log(`${left} men stay at ${p.name}. ${capWhy(this.rank, capMore(this))}`, 1);
    const units = p.town.takeTroops(regs);
    if (!units.length) return null;
    const a = this.spawnArmy(0, units, p, name || `Army of ${p.name}`, 'march', riders);
    // The carts are loaded from the village stores, as far as they go.
    a.food = takeFood(p.town, capacity(a));
    if (quiet) return a;
    const mins = Math.floor(a.food / Math.max(1, headcount(units)) * 2);
    if (mins < 1) this.log(`${a.name} ${verb(a.name, 'has', 'have')} mustered ${headcount(units)} men, but ${p.name} has no food to load on the carts. Your villages will feed them in your own lands; beyond them they will desert within the minute, so send a wagon after them.`, 1);
    else this.log(`${a.name} ${verb(a.name, 'has', 'have')} mustered: ${headcount(units)} men, with food for ${mins} minute${mins > 1 ? 's' : ''} beyond your lands.${this.winter ? ` Winter: your men eat half again as much outside your lands, so about ${Math.max(1, Math.floor(mins / WINTER_EAT))}.` : ''}`);
    return a;
  }

  // Back to the nearest place the army's side holds; with nowhere to go, it scatters.
  retreat(a, leaving = null) {
    if (a.vassalMarch) a.vassalMarch.returning = true;
    // (a league's army going home is its house's men again: it came back from a village still "The league host")
    a.escort = a.stalk = a.chasing = a.shelter = null;
    if (a.name === 'The league host' && FACTIONS[a.side]) a.name = `${FACTIONS[a.side].short}'s men`;
    if (a.hide && a.side === this.bandits && a.units.length && bandHome(this, a)) return;
    // (of the bandits' armies, only a company's deserters settle into a hideout on the way: the camps' raiders go to a
    // camp, and the northmen who march as bandits are no outlaws; nobody joins a king's lair uncalled)
    const mine = p => p !== leaving && p.owner === a.side && !(p.hideout && a.side === this.bandits && (p.lair || !a.deserters));
    const homes = this.pois.filter(mine).sort((p, q) => dist(a, p) - dist(a, q));
    a.halted = false;
    a.retreating = false;
    if (a.units.length) {
      if (homes.includes(a.at)) return this.arrive(a, a.at, a.last);
      // Prefer a clear road; cut across hostile land only when every refuge requires it.
      for (const pass of [this.safeFor(a.side), null]) for (const home of homes) {
        if (!this.order(a, home, pass)) continue;
        a.retreating = true;
        return;
      }
      if (a.side !== this.bandits && a.side !== this.invader) joinOutlaws(this, a, headcount(a.units));
    }
    this.removeArmy(a);
  }

  // ---- fights ----

  ask(enc) {
    this.encounter = enc;
    enc.army.halted = true;
    if (enc.enemy) enc.enemy.halted = true;
    if (enc.kind === 'field' && enc.enemy) this.lend(enc.enemy, enc.army);
    enc.defenders = enc.kind === 'assault' ? enc.poi.garrison : enc.enemy.units;
    formHouseRegiments(enc.kind === 'assault' ? enc.poi.owner : enc.enemy.side, enc.defenders);
    if (this.oneSided(enc)) enc.auto = this.time + ONE_SIDED.wait;
    this.hooks.ask(enc);
  }

  // A fight with nothing in doubt does not stop the game (scout, 2026-11-28: 862 men against 68 raised a prompt):
  // at ONE_SIDED.ratio to one or better, by the strength the prompt's own odds go by, it settles itself after a
  // few seconds, unless you take command first (enc.auto = undefined). The same for you, the houses and the north.
  // A hopeless storm of your own is still put to you: you can pull back from it.
  oneSided(enc) {
    // (mages counted on both sides, as the odds card counts them: specs/V3_3 rule 44)
    const { D, bonus } = this.autoSides(enc), a = power(enc.army.units) + magePower(this, enc.army.riders), d = (power(D) + magePower(this, enc.kind === 'assault' ? enc.poi.riders : enc.enemy?.riders)) * bonus;
    return a >= d * ONE_SIDED.ratio || (enc.kind === 'field' && d >= a * ONE_SIDED.ratio);
  }
  settleItself(enc) {
    const a = enc.army, e = enc.enemy;
    if (a.gone || e?.gone) {   // nothing left to fight
      this.encounter = null;
      a.halted = false;
      if (e) { e.halted = false; this.unlend(e); }
      return;
    }
    const o = this.autoOdds(enc), where = enc.poi?.name || 'the road';
    const foe = enc.kind === 'assault' ? `${o.them} holding it` : `${e.name.replace(/^The /, 'the ')} (${o.them})`;
    const won = this.autoResolve(enc);
    const text = `${won ? 'Won' : 'Lost'} at ${where} without you: your ${o.us} against ${foe}.`;
    this.log(text, won ? 0 : 1);
    this.hooks.settled?.(enc, text, won);
  }

  // ---- sieges without storming ----
  // Starve them out: the army sits down before the place and lets hunger do the work.
  // The place eats through its stores (its people and garrison both), then goes hungry,
  // its men slipping away, until it yields whole. A relief host can break it up.
  blockade(enc) {
    const a = enc.army, p = enc.poi;
    this.encounter = null;
    a.halted = false;
    a.siege = { p: p.id, since: this.time };
    p.siegeFood ??= this.storesFor(p) * hallN(this, p, 'laidup');   // (Laid up for siege)
    // The race, said plainly: their stores against your carts (foraging stretches them).
    const m = t => t === Infinity ? 'as long as it takes' : `${Math.max(1, Math.round(t / 60))} min`;
    const ours = foodLeft(this, a), home = homeland(this, a);
    this.log(`${a.name} ${verb(a.name, 'sits', 'sit')} down before ${p.name} to starve it out. Its stores last about ${m(p.siegeFood)}; your carts, foraging, ${m(ours)}${home ? `, and then ${home.name} and your other villages feed you` : ours < p.siegeFood ? '. Send a wagon before they run out' : ''}.`, home || ours >= p.siegeFood ? 0 : 1);
    if (this.part === 2 && p.beyond && p.owner === this.invader && (p.kind === 'pass' || p.kind === 'warcamp')) this.log('The next northern wave to muster will march to break your siege.', 1);
    this.chron(`You laid siege to ${p.name}.`);
  }
  // Seconds a place can eat: its food and bread, for its people and its men.
  storesFor(p) {
    if (p.beyond && p.kind === 'pass' && p.owner === this.invader) return NORTH_WAVES.gateStores;   // a fortress, stocked for a siege (north.js)
    if (p.homeland && p.stores && p.owner === this.invader) return p.stores;   // a jarl's hold and the Throne (homeland.js)
    const e = p.eco, mouths = headcount(p.garrison) + (e?.pop ?? 20);
    const food = e?.stock ? (e.stock.food || 0) + (e.stock.bread || 0) : (e?.pop ?? 20) * 2;
    return Math.min(1200, Math.max(120, food / Math.max(1, mouths) * SIEGE_MEAL));
  }
  tickSieges(dt) {
    // A house camped before one of your villages holds a siege on you.
    for (const p of this.pois) if (p.owner === 0 && p.town) for (const g of p.town.attackers) if (g.besieging && !g.leaving && !g.truce) this.scoreSiege(g, g.time, g.house, 0, p);
    for (const a of this.armies) {
      if (!a.siege || a.gone) continue;
      const p = this.byId[a.siege.p];
      if (!p || p.owner === 0 || a.at !== p || a.path.length || a.retreating || p.town) { this.liftSiege(a, p); continue; }
      this.scoreSiege(a.siege, this.time - a.siege.since, 0, p.owner, p);
      p.siegeFood -= dt * (armyHonour(this, a, 'siegemaster')?.n2 || 1);   // (a Siege-master's blockade)
      if (p.siegeFood > 0) continue;
      if (p.eco) { p.eco.hungry = true; p.eco.pop = Math.max(Math.min(8, p.eco.pop), p.eco.pop * (1 - 0.004 * dt)); }
      // Hungry men slip over the wall at night.
      for (const u of p.garrison) u.count = Math.floor(u.count * (1 - 0.006 * dt));
      p.garrison = p.garrison.filter(manned);
      if (-p.siegeFood > STARVE / gritOf(FACTIONS[p.owner]) || !p.garrison.length) {
        this.log(`${p.name} is starved into surrender!`);
        this.hooks.sound?.('siegeends'); // audio
        this.chron(`${p.name} was starved into surrender.`);
        a.siege = null;
        delete p.siegeFood;
        if (p.eco) p.eco.hungry = false;
        this.capture(p, a, 'yielded');
      }
    }
  }
  // A siege held on the enemy counts for the besieger each full minute (warbook.js).
  scoreSiege(S, held, by, on, p) {
    const minutes = Math.floor(held / 60), more = minutes - (S.scored || 0);
    if (more <= 0) return;
    warEvent(this, by, on, 'siege', { delta: WAR_SCORE.siege * more, place: p.name });
    S.scored = minutes;
  }
  liftSiege(a, p) {
    a.siege = null;
    if (p) { delete p.siegeFood; if (p.eco) p.eco.hungry = false; if (p.owner !== 0) this.log(`The siege of ${p.name} is lifted.`, 1); }
  }

  // Burn the fields: the army fires the farms and granaries round a place and stays
  // before it. The place loses most of its food and some of its people, and comes to a
  // siege or a storm already hungry. Its lord won't forget it.
  burnFields(enc) {
    const a = enc.army, p = enc.poi, e = p.eco;
    this.encounter = null;
    a.halted = false;
    if (e?.stock) { e.stock.food = Math.floor((e.stock.food || 0) * 0.3); e.stock.bread = Math.floor((e.stock.bread || 0) * 0.5); }
    if (e?.buildings) burn(e, ['farm', 'farm', 'mill']);
    if (e) e.pop = Math.max(Math.min(8, e.pop), e.pop * 0.9);
    if (p.siegeFood) p.siegeFood *= 0.4;
    for (const u of a.units) u.count = Math.max(1, Math.round(u.count * 0.97));
    grudge(this, p.owner, 'burned', p.name);
    this.log(`${a.name} ${verb(a.name, 'burns', 'burn')} the fields round ${p.name}.`);
    this.chron(`You burned the fields round ${p.name}.`);
  }

  // The player thinks better of an attack and falls back without a fight.
  // ---- treating with a free place ----
  // From Count, gold can buy a free place's fealty instead of storming it: it swears to you
  // whole, its people, stores and garrison with it. A great house's place is not for sale.
  treatPrice(p) {
    const T = TREAT, folk = p.eco?.pop ?? 20, men = headcount(p.garrison);
    return Math.round((folk * T.folk + men * T.man) * (T.rich.includes(p.kind) ? T.richer : 1) * (this.rank === 'Duke' || this.crowned ? T.duke : 1) / 10) * 10;
  }
  canTreat(enc) {
    const p = enc?.poi;
    if (!p || enc.kind !== 'assault' || p.owner !== null || p.kind === 'camp' || p.kind === 'crown') return { ok: false, why: 'Only a free place will treat.' };
    if (!['Count', 'Duke', 'King'].includes(this.rank)) return { ok: false, why: 'A free place swears only to a count or better.' };
    const price = this.treatPrice(p), gold = Math.floor(FACTIONS[0].gold || 0);
    if (gold < price) return { ok: false, price, why: `They ask ${price} gold; you have ${gold}.` };
    return { ok: true, price };
  }
  treat(enc) {
    const c = this.canTreat(enc);
    if (!c.ok) { console.warn('treat refused:', c.why); return { ok: false, text: c.why }; }
    const p = enc.poi, a = enc.army;
    this.encounter = null;
    a.halted = false;
    FACTIONS[0].gold -= c.price;
    const kept = p.garrison || [];   // (makeTown clears it)
    this.takePlace(p, 0);
    const pop = p.eco?.pop ?? 20, lvl = p.eco?.level ?? 1;
    const town = this.makeTown(p, { villagers: Math.min(80, Math.round(pop)), retinue: false, stock: storesOf(p, lvl) });
    layPlace(town, p, 0);
    p.mem = null;
    grownLevels(town, p.eco);
    p.eco = null;
    const angle = this.angle(p, a.last === p ? p.links[0] : a.last);
    if (kept.length) town.addTroops(kept, angle);
    town.addTroops(a.units, angle, { parade: true });   // a victory march (parade.js)
    this.removeArmy(a);
    const text = `${p.name} swears fealty to you for ${c.price} gold. Its people, stores and garrison are yours.`;
    this.log(text);
    this.chron(`${p.name} swore fealty to you for ${c.price} gold, and not a roof was burned.`);
    this.hooks.sound?.('seal'); // audio
    this.offerRule(p);
    this.hooks.captured(p, null);
    return { ok: true, text };
  }

  pullBack(enc) {
    this.encounter = null;
    enc.army.halted = false;
    this.log(`${enc.army.name} ${verb(enc.army.name, 'pulls', 'pull')} back from ${enc.poi.name}.`);
    this.retreat(enc.army);
  }

  // The land remembers: a cairn where a field battle was fought (worldview draws them,
  // world.cairns), and the nearest place takes its name from the first one fought by it:
  // "Hollin Ford, where Varn's host broke".
  remember(at, loser, near) {
    const host = loser.replace(/^The /, 'the ');
    (this.cairns ||= []).push({ x: Math.round(at.x), z: Math.round(at.z), at: Math.round(this.time), text: `Here ${host} broke` });
    if (this.cairns.length > 60) this.cairns.shift();
    const p = this.pois.find(q => q.name === near);
    if (p && !p.epithet) p.epithet = `where ${host} broke`;
  }

  // Half the armour and shields of the men who fell (before minus after) go to the
  // winner's nearest place: into the keep of a village you run, or a rival's stores. That
  // is how your next levy comes to wear Stonemere's mail. Only a place with stores takes it:
  // an outlaw camp or the north keeps none, so outlaws carry theirs off (2026-11-23: losing
  // a fight to outlaws threw here).
  loot(before, after, side, at) {
    const count = (units, sign, into) => {
      for (const u of units) {
        const g = gearOf(u);
        if (g.armour !== 'none') into[ARMOUR_GOOD[g.armour]] = (into[ARMOUR_GOOD[g.armour]] || 0) + sign * u.count;
        if (g.shield) into.shields = (into.shields || 0) + sign * u.count;
      }
      return into;
    };
    const fell = count(after, -1, count(before, 1, {}));
    const got = Object.fromEntries(Object.entries(fell).map(([g, n]) => [g, Math.floor(n / 2)]).filter(([, n]) => n > 0));
    if (!Object.keys(got).length || side === null || side === undefined) return null;
    const near = this.pois.filter(p => p.owner === side && (side === 0 ? p.town : p.eco?.stock)).sort((p, q) => Math.hypot(p.x - at.x, p.z - at.z) - Math.hypot(q.x - at.x, q.z - at.z))[0];
    if (!near) return null;
    for (const [g, n] of Object.entries(got)) {
      if (side === 0) near.town.put(near.town.keep, g, n);
      else near.eco.stock[g] = (near.eco.stock[g] || 0) + n;
    }
    if (side === 0) this.log(`Stripped from the fallen and carried to ${near.name}: ${Object.entries(got).map(([g, n]) => `${n} ${g === 'armour' ? 'plate' : g}`).join(', ')}.`);
    return got;
  }

  // A quick sum of strength with some luck either way, for fights nobody watches. The winner
  // loses what the beaten side could kill (winCost), the loser more than half.
  // `ma`, `md`: what the mages riding with each side are worth (mages.js magePower).
  resolve(A, D, bonus = 1, ma = 0, md = 0) {
    const pa = (power(A) + ma) * (0.85 + this.rand() * 0.3), pd = (power(D) + md) * bonus * (0.85 + this.rand() * 0.3);
    const attackerWins = pa > pd;
    const ratio = Math.min(pa, pd) / Math.max(pa, pd, 1);
    const winLoss = winCost(ratio), loseLoss = 0.55 + 0.3 * ratio;
    const lossA = attackerWins ? winLoss : loseLoss, lossD = attackerWins ? loseLoss : winLoss;
    return { attackerWins, lossA, lossD, A: cutUnits(A, lossA, attackerWins), D: cutUnits(D, lossD, !attackerWins) };
  }

  defenceBonus(p) {
    const own = p.kind === 'jarldom' ? JARLDOMS[p.jarldom]?.defence : p.kind === 'throne' ? THRONE.defence : null;
    return 1.2 * (own ?? KINDS[p.kind].defence) * (p.kind === 'crown' && workDone(this, 'walls') ? 1.5 : 1) * (walledPlace(p) ? hallDefence(this, p) : 1);   // (the Walls honours)
  }

  // The one sum for a storm settled by numbers, for you and between the houses (the same rules: Orchestrator,
  // 2026-11-22). Matched to unwatched storms of a castle, a walled town and the Winter Throne (2026-11-29): thrown
  // stones break any wall, rams and giants timber only, ladders nothing. Bare walls: nothing here breaks them, and the
  // defenders count by the place's own worth (defenceBonus). Broken open, the walls count for nothing, honours and all.
  bareWalls(p, units) {
    if (!p || !walledPlace(p)) return false;
    const wood = wallMaterial(p) === 'wood';
    return !units.some(u => { const T = TYPES[u.key], k = T?.engine?.kind; return k === 'trebuchet' || k === 'mangonel' || (wood && (k === 'ram' || T?.giant)); });
  }
  stormBonus(p, units) { return walledPlace(p) && !this.bareWalls(p, units) ? 1 : this.defenceBonus(p); }

  // Who an auto-resolved fight sets against you: the defenders, the folk who turn out for
  // a place, and how much the place and its walls help them.
  // Forced march (march.js armyStep).
  marchBoost(a) { return armyHonour(this, a, 'forced')?.n || 1; }
  // Blooded at home: what new soldiers of a place carry (honours.js).
  blooded(p, gear = {}) { const xp = hallN(this, p, 'blooded', 0); return xp ? { ...gear, xp: Math.max(gear.xp || 0, xp) } : gear; }

  autoSides(enc) {
    const p = enc.poi, bare = enc.kind === 'assault' && this.bareWalls(p, enc.army.units);
    const folk = enc.kind === 'assault' ? turnOut(p, enc.army.units, FACTIONS[p.owner]) : [];
    return { folk, D: [...enc.defenders, ...folk], bonus: enc.kind === 'assault' ? this.stormBonus(p, enc.army.units) : 1, bare };
  }

  // What auto-resolve would likely do, without rolling: its chance of winning (resolve's
  // luck is a 0.85–1.15 roll on each side) and the share of your men a win would cost.
  autoOdds(enc) {
    if (this.wouldYield(enc)) return { us: headcount(enc.army.units), them: headcount(enc.defenders), chance: 1, winLoss: 0, bare: false, yields: true };
    const { D, bonus, bare } = this.autoSides(enc);
    const theirs = enc.kind === 'assault' ? enc.poi.riders : enc.enemy?.riders;
    // (Field honours are of those who ride: a garrison's captains bring none)
    const a = power(enc.army.units) + magePower(this, enc.army.riders), d = (power(D) + magePower(this, theirs)) * honourBonus(this, ledBonus(this, bonus, [enc.army.riders], [theirs]), [enc.army.units, [enc.army.riders]], [D, enc.kind === 'assault' ? [] : [theirs]]), N = 24;
    let win = 0;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (a * (0.85 + 0.3 * (i + 0.5) / N) > d * (0.85 + 0.3 * (j + 0.5) / N)) win++;
    const ratio = Math.min(a, d) / Math.max(a, d, 1);
    const led = enc.kind !== 'assault' || walledPlace(enc.poi) ? null : a >= d * STORMED.likely ? 'likely' : a >= d * STORMED.better ? 'better' : null;
    return { us: headcount(enc.army.units), them: headcount(D), mages: mageCount(this, enc.army.riders), theirMages: mageCount(this, theirs), chance: win / (N * N), winLoss: winCost(ratio), bare, led };
  }

  autoResolve(enc) {
    if (this.wouldYield(enc)) { this.yieldTo(enc); return true; }
    const p = enc.poi, { folk, D, bonus } = this.autoSides(enc);
    if (folk.length) this.log(`The people of ${p.name} have turned out to defend it.`);
    const r = this.resolve(enc.army.units, D, honourBonus(this, ledBonus(this, bonus, [enc.army.riders], [enc.kind === 'assault' ? p.riders : enc.enemy.riders]), [enc.army.units, [enc.army.riders]], [D, enc.kind === 'assault' ? [] : [enc.enemy.riders]]), magePower(this, enc.army.riders), magePower(this, enc.kind === 'assault' ? p.riders : enc.enemy.riders));
    r.D = sendHome(p, folk, r.D);
    // (who rode on each side, read before the fight is settled and the armies move)
    const a = enc.army, e = enc.kind === 'assault' ? null : enc.enemy, near = p || a;
    const rode = [[0, r.attackerWins, r.lossA, [...(a.riders || [])], headcount(a.units)],
      [e ? e.side : p.owner, !r.attackerWins, r.lossD, [...((e ? e.riders : p.riders) || [])], headcount(D)]];
    const where = enc.kind === 'assault' ? p.name : this.nearName(a);
    const mages = (a.riders || []).map(pid => this.people.find(q => q.pid === pid)).filter(q => q?.magic && q.alive);
    const mine = [headcount(a.units), headcount(r.A)], theirs = [headcount(D), headcount(r.D)];
    this.settle(enc, r.attackerWins, r.A, r.D);
    this.settledFates(rode, where, near, enc.trial !== undefined, enc.kind === 'assault' && r.attackerWins ? 0 : null);
    this.log(settledWords(this, where, r.attackerWins, mine, theirs, mages), r.attackerWins ? 0 : 1);
    return r.attackerWins;
  }
  // The riders of a fight settled by numbers (captains.js fates): [side, held the field, share of men lost, pids, men].
  settledFates(rode, where, near, trial = false, took = null) {
    fates(this, rode.map(([side, won, share, pids, men]) => ({ side, won, men, riders: pids.map(pid => ({ pid, share })) })), where, { near, trial, took });
  }

  // Against hopeless odds a place you march on yields without a fight (militia.js yields):
  // its garrison marches out under arms to its lord and the place is yours whole.
  wouldYield(enc) { return enc.kind === 'assault' && yields(enc.poi, enc.army.units, FACTIONS[enc.poi.owner]); }
  yieldTo(enc) {
    const p = enc.poi, a = enc.army;
    this.encounter = null;
    a.halted = false;
    this.log(`${p.name} cannot hold against ${a.name} and yields on terms.`);
    const men = p.garrison;
    p.garrison = [];
    this.capture(p, a, 'yielded', men);
    this.checkEnd();
  }

  // A house's nearest other place with people (yours too), by a road that passes no enemy's
  // place, which would stop its men (moveArmy): where a lost place's garrison and those who flee it go (creator, 2026-11-22: "TO
  // THEIR NEAREST FRIENDLY VILLAGE... the people are running from me, their rival lord").
  // None for free folk, outlaws and the north, or a place cut off from the rest.
  safeFor(side) { return q => q.owner === side || q.owner === null || !this.canAttack(side, q); }
  kinOf(side, p) {
    const H = side === null ? null : FACTIONS[side];
    if (!H?.alive || H.bandit || H.invader) return null;
    const road = new Map(this.pois.filter(q => q !== p && q.owner === side && (q.town || q.eco)).map(q => [q, this.route(p, q, this.safeFor(side)).length]));
    return [...road.keys()].filter(q => Number.isFinite(road.get(q))).sort((a, b) => road.get(a) - road.get(b))[0] || null;
  }

  // `p` has changed hands `how` ('storm' or 'yielded'), taken from `was`: how many of its
  // `pop` stay (militia.js handOver), and where the rest go. The same for every house and
  // for you. With a house's place to go to (kinOf), its garrison men who got away (`men`:
  // routed out, beaten off or marching out on terms) go there as a band on the map that
  // joins its garrison, and those who fled walk there and join its people. With none, free
  // folk's men (or a house's with nowhere else) stay on as its people, and those who fled
  // drift back while it is fed and safe. Your last place lost, your men are lost with it.
  // Call it once the place has changed hands. Returns { stay, away, word }: the people who
  // stay, the record of those drifting back, and what to tell you.
  leave(p, was, pop, how, men = [], name = null) {
    const kin = this.kinOf(was, p), H = was === null ? null : FACTIONS[was];
    // (soldiers for life never become anyone's people, economy.js forLife: with nowhere to go they leave service)
    const plain = men.filter(u => !forLife(u));
    if (!kin && was !== 0 && !H?.bandit && !H?.invader) pop += headcount(plain);
    const { stay, fled, away } = handOver(pop, how);
    const band = kin ? men.filter(manned) : [];
    const goers = kin ? fled + headcount(plain.filter(u => !band.includes(u))) : 0;
    if (band.length) {
      const g = this.spawnArmy(was, band, p, name || `${H.short} garrison`);
      if (this.order(g, kin, this.safeFor(was))) g.retreating = true; else this.retreat(g);
    }
    if (goers > 0) takeIn(kin.town || kin.eco, goers, p.name, p.owner === this.bandits ? 'the outlaws' : FACTIONS[p.owner]?.name);
    folkMoved(this, p, was, kin, stay, fled);
    const loud = p.visible || was === 0 || p.owner === 0;
    const word = !loud ? null
      : kin && how === 'yielded' && band.length ? `The garrison of ${p.name} marches out under arms to ${kin.name}${goers > 0 ? `, and ${goers} of its people go with it` : ''}.`
      : kin && goers > 0 ? `${goers} of ${p.name}'s people fled to ${kin.name}${band.length ? ' with its garrison' : ''}.`
      : kin && band.length ? `The garrison of ${p.name} falls back to ${kin.name}.`
      : away ? fledWord(fled, p.name) : null;
    return { stay, away: kin ? null : away, word };
  }

  // ---- what a fight does to a war (warbook.js; specs/WARS.md) ----

  // A fight you were in, before it is settled: its men as they went in, and who came out.
  // An assault of yours thrown back, or a field fight won by either side, and the losses.
  warFight(enc, won, mine, theirs) {
    const a = enc.army, lostMine = headcount(a.units) - headcount(mine);
    if (enc.kind === 'assault') {
      const p = enc.poi, d = p.owner;
      warLoss(this, 0, d, lostMine);
      warLoss(this, d, 0, headcount(enc.defenders) - headcount(theirs));
      if (!won) { warEvent(this, d, 0, 'repulsed', { place: p.name }); retakeFailed(this, 0, d, p.id); }
      return;
    }
    const e = enc.enemy, lent = e.lent || [], lentMen = lent.reduce((n, L) => n + L.n, 0);
    // (a host that fought with its partners' hosts as one: each side's men, and its share of the losses)
    const sides = [{ side: e.side, men: Math.max(0, headcount(e.units) - lentMen), more: -lentMen }, ...lent.map(L => ({ side: L.side, men: L.n, more: L.n }))];
    const all = headcount(e.units), lostTheirs = all - headcount(theirs), place = enc.poi?.name || this.nearName(a);
    const total = new Map(sides.map(s => [s.side, menOf(this, s.side) + s.more])), yourTotal = menOf(this, 0), yourMen = headcount(a.units);
    for (const s of sides) {
      warLoss(this, s.side, 0, all ? lostTheirs * s.men / all : 0);
      warLoss(this, 0, s.side, lostMine / sides.length);
      if (won) {
        warField(this, 0, s.side, { beaten: s.men, total: total.get(s.side), place });
        this.retakeBeaten(e, s.side, 0);
      } else {
        warField(this, s.side, 0, { beaten: yourMen, total: yourTotal, place });
        this.retakeBeaten(a, 0, s.side);
      }
    }
  }
  // A beaten host bound for a place its side had lost: that attempt to win it back has failed.
  retakeBeaten(a, side, foe) {
    const to = a.siege ? this.byId[a.siege.p] : a.target || a.path.at(-1);
    if (to) retakeFailed(this, side, foe, to.id);
  }
  nearName(at) { return this.pois.filter(p => p.kind !== 'camp').reduce((b, p) => Math.hypot(p.x - at.x, p.z - at.z) < Math.hypot(b.x - at.x, b.z - at.z) ? p : b).name; }

  // A storm's dead on each side (the people who turned out are no soldiers of theirs).
  stormLosses(t, foe) {
    const dead = side => t.battle.regs.filter(r => r.side === side && !r.T.militia && !r.T.person).reduce((n, r) => n + Math.max(0, r.initial - r.soldiers.filter(s => s.alive && !s.captain).length), 0);
    warLoss(this, 0, foe, dead(0));
    warLoss(this, foe, 0, dead(1));
    return dead(0);
  }

  // An attack on one of your villages that did not take it: a raid that plundered, or one
  // driven off, or an assault thrown back. (An attack that takes it is warTaken's; one that
  // marched home on a peace is no war any more.)
  attackRepulsed(mode, by, p, survivors, dead, loot) {
    // (the chronicle tells your village's fights, with your dead, for the winter page: yearpage.js)
    // (a raid beaten off is a battle though none of yours died: the page read 'No battle was fought' after two.
    // One that came and went without a blow is none.)
    if (p.owner === 0 && (mode !== 'raid' || dead.ours > 0 || dead.theirs > 0)) {
      const who = FACTIONS[by]?.bandit ? 'the outlaws' : FACTIONS[by]?.name || 'raiders';
      this.chron(mode === 'raid' && survivors.length && lootSize(loot) > 0 ? `${who[0].toUpperCase()}${who.slice(1)} plundered ${p.name}.` : `${p.name} was held against ${who}.`, { battle: true, fallen: dead.ours || 0 });
    }
    warLoss(this, 0, by, dead.ours || 0);
    warLoss(this, by, 0, dead.theirs || 0);
    if (mode === 'raid' && survivors.length && ((dead.burned || 0) > 0 || lootSize(loot) > 0)) { warEvent(this, by, 0, 'raidPlunder', { place: p.name }); return; }
    warEvent(this, 0, by, mode === 'raid' ? 'raidDriven' : 'repulsed', { place: p.name });
    retakeFailed(this, by, 0, p.id);
  }

  // The outcome of a fight the player was in, fought or auto-resolved.
  settle(enc, won, mine, theirs) {
    this.encounter = null;
    const a = enc.army;
    const sides = [a.side, enc.kind === 'assault' ? enc.poi.owner : enc.enemy.side];
    this.warFight(enc, won, mine, theirs);   // the war's score and losses, from the sides as they went in
    this.noteFight(enc.kind === 'assault' ? 'assault' : 'field', enc.poi?.name || this.nearName(a), 0, headcount(a.units),
      enc.kind === 'assault' ? enc.poi.owner : enc.enemy.side, headcount(enc.kind === 'assault' ? enc.defenders : enc.enemy.units), won, enc.enemy?.id);
    // Whoever holds the field strips the fallen of the armour and shields they can use.
    const foe = enc.kind === 'assault' ? enc.defenders : enc.enemy.units;
    this.loot(won ? foe : a.units, won ? theirs : mine, won ? 0 : enc.kind === 'assault' ? enc.poi.owner : enc.enemy.side, enc.poi || a);
    a.halted = false;
    const before = a.units, hurt = headcount(a.wounded || []);
    a.units = mine;
    wound(a, before);
    // Your dead (those not only wounded), for the chronicle and the winter page.
    const fallen = Math.max(0, headcount(before) - headcount(mine) - (headcount(a.wounded || []) - hurt));
    const captain = this.captains.find(c => c.id === a.captain && c.alive), led = captain ? `Captain ${captain.name}` : 'Your army';
    const was = enc.poi ? enc.poi.name : 'the road';
    // A victory to bring home, or none at all after a beating (homecoming.js).
    (won ? units => triumph(units, this.time) : beaten)([...a.units, ...(a.wounded || [])]);
    lostIt(won ? theirs : [...mine, ...(a.wounded || [])]);   // (no name from a lost fight, names.js)
    if (enc.kind === 'assault') {
      const p = enc.poi;
      if (won) { if (!p.hideout) { this.log(`You have taken ${p.name}!`); if (walledPlace(p)) this.stormed ||= p.id; } this.capture(p, a, 'storm', theirs); }
      else { p.garrison = theirs; this.log(`The attack on ${p.name} failed.`, 1); this.retreat(a); }
      this.chron(won ? `${led} stormed and won ${p.hideout ? `the outlaw camp in ${p.wood}` : p.name}.` : `${led} was thrown back from ${p.name}.`, { battle: true, fallen });
    } else {
      const e = enc.enemy;
      e.halted = false;
      const theirsBefore = e.units;
      e.units = theirs;
      wound(e, theirsBefore);
      this.disengage(won ? e : a, [won ? a : e]);
      this.unlend(e, a);
      if (won && enc.trial === undefined) grudge(this, e.side, 'beaten', enc.poi?.name || this.pois.reduce((b, p) => Math.hypot(p.x - a.x, p.z - a.z) < Math.hypot(b.x - a.x, b.z - a.z) ? p : b).name);
      const cap = this.captains.find(c => c.id === a.captain && c.alive), field = enc.poi?.name || this.pois.reduce((b, p) => Math.hypot(p.x - a.x, p.z - a.z) < Math.hypot(b.x - a.x, b.z - a.z) ? p : b).name;
      const them = e.name.replace(/^The /, 'the ');
      this.chron(won ? `${cap ? `Captain ${cap.name}` : 'Your army'} beat ${them} near ${field}.` : `${e.name} beat ${cap ? `Captain ${cap.name}` : 'your army'} near ${field}.`, { battle: true, fallen });
      this.remember(a, won ? e.name : 'your army', field);
      if (won) {
        // An outlaw band met in the open gets the same word as one beaten off a village.
        const dead = headcount(theirsBefore) - headcount(theirs), lost = headcount(before) - headcount(mine);
        this.log(e.outlaws ? `The outlaws are beaten off at ${was}: ${toll(dead, lost)}.` : `${e.name} ${verb(e.name, 'was', 'were')} beaten at ${was}.`);
        if (e.outlaws) outlawsBeaten(this);
        if (e.loot) takeBack(this, e, enc.poi || a);
        if (e.king) kingFalls(this, 0, a);
        this.retreat(e);
        if (!a.units.length) this.removeArmy(a);
      } else {
        this.log(`Your army was beaten at ${was}.`, 1);
        this.retreat(a);
        if (!e.units.length) this.removeArmy(e);
        else enc.then?.();
      }
    }
    if (enc.trial !== undefined) trialFought(this, enc, won);
    if (!won && enc.kind !== 'assault') leagueStood(this, sides[1], sides[0]);   // (a league's host that beat you)
    this.lastNamed = earnNames(this, enc.poi?.name || this.nearName(a));   // (at once, for the battle's report)
    folkNamed(this, this.lastNamed);
    folkSweep(this, enc.poi?.name || this.nearName(a));
    this.checkEnd();
  }

  // Coin found in a place you take goes to your purse.
  plunder(p) {
    const g = Math.round(p.eco?.gold || 0);
    if (g < 1) return;
    FACTIONS[0].gold += g;
    this.log(`You found ${g} gold in ${p.name}.`);
  }

  // `how` it was taken, 'storm' or 'yielded', sets how many of its people stay, and `men`
  // are its garrison who got away (leave).
  capture(p, a, how = 'storm', men = []) {
    if (p.hideout) { triumph(a.units, this.time); razed(this, p, 0, a); this.checkEnd(); return; }
    const was = p.owner;
    if (how !== 'storm') tookPlace(this, a, was);   // (a storm's riders count it as their fight ends: lordsheet.js)
    triumph(a.units, this.time);
    this.takePlace(p, 0);
    const { stay, away, word } = this.leave(p, was, p.eco?.pop ?? 20, how, men);
    const lvl = p.eco?.level ?? 1;
    const town = this.makeTown(p, { villagers: stay, retinue: false,
      stock: storesOf(p, lvl, 60) });
    town.fled = away;
    if (word) this.log(word);
    layPlace(town, p, 0);
    p.mem = null;
    grownLevels(town, p.eco);
    this.plunder(p);
    p.eco = null;
    town.addTroops(a.units, this.angle(p, a.last === p ? p.links[0] : a.last), { parade: true });   // a victory march (parade.js)
    lodge(this, a, p);
    this.removeArmy(a);
    hostEntered(this, a.units, p);   // a host stays a host (muster.js)
    this.offerRule(p);
    this.hooks.captured(p, was);
    this.checkBroken(was);
  }

  // How many household guards a side keeps (regiments with men left, in its villages, places
  // and armies) and how many its lord's rank allows. Only you hire them today; a house that
  // ever does goes by its lord's rank the same way.
  households(side) {
    const live = r => r.side === side && !r.gone && r.T.key === 'household' && r.soldiers.some(s => s.alive && !s.gone);
    const have = this.pois.filter(p => p.owner === side).reduce((n, p) => n + (p.town ? p.town.battle.regs.filter(live).length : p.garrison.filter(u => u.key === 'household' && u.count > 0).length), 0)
      + this.armies.filter(a => a.side === side && !a.gone).reduce((n, a) => n + a.units.filter(u => u.key === 'household' && u.count > 0).length, 0);
    const rank = side === 0 ? this.rank : rankOf(this.pois.filter(p => p.owner === side && p.kind !== 'camp').length);
    return { have, cap: HOUSEHOLD_CAP[rank] || 0 };
  }

  // A place given up by the terms of a peace (peace.js): it changes owner with its people and
  // stores, its men march home to the side that gave it up, and no grudge or war score comes
  // of it. (The peace is made first, so nobody is fighting there.)
  cede(p, to) {
    const was = p.owner;
    if (!p || was === to || was === null) { console.warn(`cede refused: ${p?.name} from ${was} to ${to}`); return; }
    if (was === 0 && p.town) this.stopRunning(p);   // (your village as a holding: its men are its garrison)
    const men = p.town ? [] : p.garrison.filter(u => u.count > 0);
    this.takePlace(p, to, 'terms');
    p.garrison = [];
    const waiting = this.armies.filter(a => a.side === was && !a.gone && !a.wagon && a.at === p);
    if (men.length) waiting.push(this.spawnArmy(was, men, p, was === 0 ? `Garrison of ${p.name}` : `${FACTIONS[was].short} garrison`));
    if (to === 0) {
      // yours to run as it stands
      const pop = p.eco?.pop ?? 20, town = this.makeTown(p, { villagers: Math.round(pop), retinue: false, stock: storesOf(p, p.eco?.level ?? 1, 60) });
      layPlace(town, p, 0);
      grownLevels(town, p.eco);
      p.mem = null;
      p.eco = null;
      this.offerRule(p);
    } else if (p.eco) this.strongbox(p.eco, FACTIONS[to], null);
    for (const a of waiting) this.retreat(a);
    this.checkBroken(was);
    this.updateVision();
    this.hooks.ceded?.(p);
    this.checkEnd();
  }

  // A place changes hands. Seats move to the house's next-best place when lost.
  takePlace(p, owner, gift = false) {
    const was = p.owner;
    // A house that takes another's place is owed a grudge, as you are (diplomacy.js grudge).
    const core = was != null && p.startOwner === was;
    const attached = core || this.time - (p.since ?? 0) >= YEAR_LEN;
    const loss = core ? 18 : 12;
    if (!gift && attached && was != null && owner != null && owner !== was) grudge(this, was, 'took', p.name, owner, { n: -loss });
    // ... and a place taken in a war moves its score (warbook.js), before its seat moves on.
    if (!gift && was !== null && owner !== null && owner !== was) {
      warTaken(this, owner, was, p, FACTIONS[was]?.seat === p);
      if (owner === 0 && this.dip[was]) sway(this, was, -8, `You took ${p.name}`);
      else if (owner > 0 && was > 0 && this.dip[was] && this.dip[owner]) {
        markOn(this, lordOf(this, was), lordOf(this, owner), -8, `${FACTIONS[owner].short} took ${p.name}`);
      }
    }
    // (a wall taken by arms is some houses' price for your claim: read before the place is yours, crown.js)
    const walled = !gift && owner === 0 && was !== null && walledPlace(p);
    p.owner = owner;
    if (owner === 0 && was !== null) this.tookFrom = was;   // (whoever broke a house has its card: checkBroken)
    // (whoever waited here for the old owner is home again)
    if (owner !== was && p.riders?.length) p.riders = p.riders.filter(pid => this.people.find(q => q.pid === pid)?.side === owner);
    if (owner !== was) this.note('taken', { place: p.name, from: sideId(this, was), to: sideId(this, owner), how: gift === 'terms' ? 'terms' : gift ? 'given' : 'taken' });
    if (walled) wallTaken(this, was, p);
    if (owner !== was) p.since = this.time;   // (how long it has been its owner's: a homecoming is to a place held before the victory)
    p.free = null;
    campTaken(this, p, owner);   // a war camp broken, or the Gate lost, thins the north's next wave
    const who = i => (i === null ? 'the free folk' : i === this.bandits ? 'outlaws' : FACTIONS[i]?.name);
    // The ban is tied to the land: its armed men and what they have learned go with the place (world/ban.js).
    if (owner !== was && p.ban?.units.some(u => u.count > 0)) {
      const said = `The armed ban of ${p.name} now answers to ${owner === 0 ? 'you' : who(owner)}.`;
      this.chron(said);
      if (was === 0 || owner === 0) this.log(said, 1);
    }
    if (gift === 'terms') { if (owner === 0 || was === 0) this.chron(owner === 0 ? `${p.name} was ceded to you by ${who(was)}.` : `You ceded ${p.name} to ${who(owner)} to make peace.`, owner === 0 ? { won: p.name } : { lost: p.name }); }
    else if (owner === 0 && was !== 0) this.chron(`You took ${p.name} from ${who(was)}.`, { won: p.name });
    else if (was === 0) this.chron(gift ? `You gave ${p.name} to ${who(owner)}.` : `${p.name} was lost to ${who(owner)}.`, { lost: p.name });
    const v = vassalOf(this, p);
    // A league's members stand together when one of them takes a place of the side they league against.
    if (!gift && owner !== null && owner !== was && was !== null) leagueStood(this, owner, was);
    if (v) {
      p.vassal = null;
      recall(this, v, `Lost ${p.name} to ${FACTIONS[owner]?.name || 'free folk'}`);
      const taker = !gift && owner && FACTIONS[owner] && !FACTIONS[owner].bandit && !FACTIONS[owner].invader ? lordOf(this, owner) : null;
      if (taker && attached) markOn(this, v, taker, -loss, `Took ${p.name} from me`, 3600, { kind: 'took', place: p.name, slight: true, why: `since ${FACTIONS[owner].short} took ${p.name}` });
      this.log(`${v.name} has lost ${p.name}.`, 1);
      for (const o of living(this)) if (o !== v) mark(this, o, -8, `You let ${p.name} fall`, 1200);
    }
    if (owner === 0 && was !== null && was !== 0 && gift !== 'terms') for (const o of living(this)) {
      mark(this, o, 4, 'Your victories', 900);
      // Those whose men are in the field with you share the glory.
      if (this.armies.some(a => !a.gone && a.units.some(u => u.vas === o.id))) { o.glory = this.time; mark(this, o, 6, `Fought beside you for ${p.name}`, 1800); recall(this, o, `Fought beside you when you took ${p.name}`); }
    }
    // A seat that falls with a child lord in it: they are in the keep, and are taken with it (V2-5 rule 1.7).
    if (!gift && was !== null && owner !== null && owner !== was && FACTIONS[was]?.seat === p) {
      const L = lordOf(this, was);
      if (L?.alive && !L.hold && !isGrown(this, L)) takeCaptive(this, L, owner, { at: p, keep: true });
    }
    if (was !== null && FACTIONS[was]?.seat === p) {
      // (its castle stays standing when the seat moves on: the place keeps the layout it has)
      if (!p.mem && !p.town) p.mem = { ...layoutOf(p), at: this.time };
      // (you fall back to a village you run yourself, the biggest first)
      const size = q => q.town ? 1000 + q.town.population : q.eco?.pop ?? 0;
      const next = this.pois.filter(q => q.owner === was).sort((q, r) => size(r) - size(q))[0];
      FACTIONS[was].seat = next || null;
      if (next) next.seat = was;
      delete p.seat;
      if (was === 0 || owner === 0) this.hooks.sound?.('seatfalls'); // audio
      if (was === 0) {
        if (next) { this.home = next; this.log(`You have lost ${p.name}. Your seat is now ${next.name}.`, 1); }
      } else if (next && (p.visible || this.knows(was))) this.log(`${FACTIONS[was].name} has lost its seat and fallen back to ${next.name}.`, 2);
    }
    // A lord with no seat makes his seat of the first place he takes.
    if (owner === 0 && (!FACTIONS[0].seat || FACTIONS[0].seat.owner !== 0)) { FACTIONS[0].seat = p; p.seat = 0; this.home = p; }
    sweepCaptives(this);   // (whoever was held here goes home, or is the new owner's)
  }

  // A house with no places left is broken; its armies scatter.
  checkBroken(h) {
    if (h === null || h === undefined || h === 0 || h === this.bandits) return;
    const H = FACTIONS[h];
    if (!H.alive || this.pois.some(p => p.owner === h)) return;
    H.alive = false;
    houseFled(this, H.index);
    this.note('fell', { house: sideId(this, h) });
    for (const a of [...this.armies]) if (a.side === h) this.removeArmy(a);
    for (const k of [...this.wars]) {
      const [i, j] = k.split(':').map(Number);
      if (i === h || j === h) { this.wars.delete(k); closeWar(this, i, j); }
    }
    this.log(`${H.name} is broken. ${H.lord} has fled the realm.`, 0);
    // (a great house broken by you is a moment, ui/moments.js: its card says it the first time)
    const yours = this.tookFrom === h && !H.invader;
    if (yours) this.broke ||= h;
    this.hooks.herald?.({ house: H, title: `${H.name} is broken`, text: `${H.lord} has fled the realm.`, ...(yours ? { card: 'house-broken' } : {}) });
  }

  // ---- storming a place ----
  // You fight for a place in the place itself: it is laid out as a real village with
  // what its people have built, its garrison holds the keep, and your army marches in by
  // the road it came on. Win and it is yours as it stands, less whatever you burned.

  storm(enc) {
    const p = enc.poi, a = enc.army, owner = p.owner;
    this.encounter = null;
    a.halted = false;
    const lvl = p.eco?.level ?? 1, pop = p.eco?.pop ?? 20;
    // Outnumbered, the place's people take up tools too and stand by the keep (militia.js).
    const folk = turnOut(p, a.units, FACTIONS[owner]);
    const defenders = [...p.garrison, ...folk];
    const mayYield = standsOrYields(p, FACTIONS[owner]);
    if (folk.length) this.log(`The people of ${p.name} have turned out to defend it.`);
    else if (yields(p, a.units, FACTIONS[owner])) this.log(`Against so many, the people of ${p.name} shelter in their homes rather than turn out.`);
    const town = this.makeTown(p, { kind: p.kind, villagers: 0, retinue: false, stock: storesOf(p, lvl) });
    const came = this.angle(p, a.last && a.last !== p ? a.last : p.links[0]);
    // It stands as it was laid out (places.js): castles, lords' seats and Kingsbridge behind
    // their walls, with a gate on every road. Walls broken in a storm stay broken a while.
    const walledR = layPlace(town, p, 1, { mended: !p.mem || this.time - p.mem.at > 240 });
    p.mem = null;
    // (the Long Hall's gate and the Throne's are half as strong again: specs/V3_6 rules 34 and 40)
    if (p.gateMul) for (const q of town.battle.walls.pieces) if (q.gate && q.side === 1) { q.hp *= p.gateMul; q.maxHp *= p.gateMul; }
    // its numbers' walls are the walls that stand (remembered ones may be a lord's own work)
    const stood = town.battle.walls.pieces.find(q => q.side === 1);
    if (p.eco?.walls) p.eco.walls = stood ? stood.material : 'none';
    const walled = walledR > 0;
    town.keepLevel = town.keepLevel || keepLevelFor(p);
    const H = owner === null ? NEUTRAL : FACTIONS[owner];
    town.hostile = { owner, pop, eco: p.eco, color: H.color, name: H.name, army: a.name, entry: came, folk, where: p.name, men: [headcount(a.units), headcount(defenders)] };
    town.battle.hosts = [a.side, owner].map(side => FACTIONS[side]?.invader ? 'norrhold' : 'south');
    town.assaultDye = () => FACTIONS[a.side]?.color;
    town.flagColor = H.color;
    const kin = this.kinOf(owner, p);
    town.holdKeep(defenders, came, { house: owner ?? 1, flee: kin ? this.angle(p, kin) : null });
    // (a jarl commands his own walls, by his temper)
    const jarl = p.homeland && this.people.find(q => q.jarlOf === p.id && q.alive && p.riders?.includes(q.pid));
    if (jarl) town.battle.generals[1] = { trait: jarl.leaning, name: jarl.name };
    // Its people are about the place, all but those who turned out to fight.
    town.townsfolk(Math.max(0, Math.min(80, Math.round(pop - folk.reduce((n, u) => n + u.count, 0)))));
    town.hostile.riders = [...(a.riders || [])];
    this.fieldVillage(p, 0, town.hostile.riders, town.addTroops(a.units, came, { stand: 100 }), a.side);
    // Whoever waits in the place defends it.
    const held = town.attackers.find(g => g.mode === 'hold');
    if (held && p.riders?.length) this.fieldVillage(p, 1, p.riders, held.regs, owner);
    // The army forms up out of bowshot on the road it came by, then goes in (battle.js).
    // (a great town's walls run far out: the army still forms up on the map)
    const R = walled ? walledR : 16, far = Math.min(R + 140, 205);
    town.battle.startDeployment(0, { at: { x: 0, z: 0 }, toward: came, near: Math.min(R + 70, far - 45), far, width: 80, limit: 90 });
    // A beaten garrison may ask for terms (battle.js); a hungry place asks sooner. Yielding,
    // its men march out under arms to their lord, and the place is yours whole: no more
    // burning, and more of its people stay.
    const b = town.battle;
    b.termsAllowed = true;
    b.grit[1] = gritOf(FACTIONS[owner]);   // (Norrhold's garrisons are slower to ask)
    // (walled or not, a garrison under a third of your strength asks at once: militia.js yields)
    if (mayYield) b.holder = { side: 1, hopeless: () => town.strength(b.regs.filter(r => r.side === 1 && b.usable(r))) < town.strength(b.regs.filter(r => r.side === 0 && b.usable(r))) * HOPELESS };
    if (p.eco?.hungry) b.setHunger(1, 0.5);
    const yieldTo = b.acceptTerms.bind(b);
    b.acceptTerms = () => {
      if (b.terms?.side === 1 && town.hostile) town.hostile.yielded = b.regs.filter(r => r.side === 1 && !r.gone && r.alive > 0 && !r.T.militia && !r.T.person).map(r => ({ ...unit(r.T.key, r.alive, r.name), ...carry(r) }));
      yieldTo();
    };
    // Or they buy their way out: their lord pays a ransom for the men, and resents it.
    const H2 = owner !== null && !FACTIONS[owner]?.bandit && !FACTIONS[owner]?.invader ? FACTIONS[owner] : null;
    b.termsExtra = T => {
      if (T.side !== 1 || !H2) return null;
      const men = b.regs.filter(r => r.side === 1 && !r.gone && r.alive > 0 && !r.T.person).reduce((n, r) => n + r.alive, 0);
      const price = Math.min(Math.floor(H2.gold), 40 + 4 * men);
      if (price < 30) return null;
      return { label: `Let them go for a ransom (${price} gold)`, run: () => {
        H2.gold -= price; FACTIONS[0].gold += price;
        if (this.dip[owner]) sway(this, owner, -5, 'Ransomed their men');
        this.log(`${H2.lord} pays ${price} gold to see the garrison of ${p.name} home.`);
        this.chron(`The garrison of ${p.name} was ransomed by ${H2.name} for ${price} gold.`);
        b.acceptTerms();
      } };
    };
    this.removeArmy(a);
    this.log(`${a.name} ${verb(a.name, 'is', 'are')} storming ${p.name}.${freesWords(this, p) ? ` ${freesWords(this, p)}` : ''}`);
  }

  // Called each step while a place is being stormed: is it won or lost yet?
  checkStorm(p) {
    const t = p.town, b = t.battle;
    const standing = r => !r.gone && !r.routing;
    // (a mage left standing alone holds nothing: the men decide it)
    const ours = b.regs.filter(r => r.side === 0 && standing(r) && !r.T.person);
    const theirs = t.attackers.flatMap(g => g.regs).filter(r => standing(r) && !r.T.person);
    if (!theirs.length) this.wonStorm(p);
    else if (!ours.length) this.endStorm(p, false);
  }

  wonStorm(p) {
    if (p.hideout) return this.razeStormed(p);
    const t = p.town, h = t.hostile, was = h.owner;
    this.noteFight('storm', p.name, 0, h.men?.[0] ?? 0, was, h.men?.[1] ?? 0, true);
    if (walledPlace(p)) this.stormed ||= p.id;   // (a moment: ui/moments.js)
    const fell = this.stormLosses(t, was);
    this.chron(`${h.army || 'Your army'} stormed and won ${p.name}.`, { battle: true, fallen: fell });
    t.blooded();
    triumph(t.battle.regs.filter(r => r.side === 0 && !r.gone), this.time);   // (a storm is a battle come through, like a village's own fight)
    foughtOn(t.battle.regs.filter(r => r.side === 1));
    lostIt(t.battle.regs.filter(r => r.side === 1));
    if (t.buildings.some(o => o.state === 'ruined')) grudge(this, was, 'burned', p.name);
    const rode = [villageSide(this, p, 0, h.riders, true, { owner: 0, foe: FACTIONS[was]?.short }), villageSide(this, p, 1, p.riders, false, { owner: was, foe: 'you' })];
    this.takePlace(p, 0);
    lodgePids(this, h.riders, p);   // (those who stormed it with you wait here now)
    magesHome(this, h.riders);
    fates(this, rode, p.name, { near: p, took: 0 });
    leaveField(this, t.battle);
    // Of the townsfolk struck down, most were hurt, not killed, and come home: a third are lost. Of
    // those left, seven in ten stay on when it is taken by storm, nearly nine in ten under terms;
    // the rest have fled, and come home while it is fed and safe (militia.js handOver).
    if (h.folk?.length) h.pop = Math.max(Math.min(5, h.pop), h.pop - Math.round(Math.max(0, h.folk.reduce((n, u) => n + u.count, 0) - militiaLeft(t.battle)) / 3));
    // Its garrison men who got away (routed off the field toward their house's next place,
    // or marching out on terms) go on there, and some of its people with them (leave).
    const held = t.attackers.find(g => g.mode === 'hold')?.regs || [];
    const got = r => r.soldiers.filter(s => s.alive && !s.captain && (s.gone || r.routing)).length;
    const men = h.yielded || held.filter(r => !r.T.militia && got(r) > 0).map(r => ({ ...unit(r.T.key, got(r), r.name), ...carry(r) }));
    const { stay, away, word } = this.leave(p, was, h.pop, h.yielded ? 'yielded' : 'storm', men);
    t.claim({ villagers: stay });
    t.fled = away;
    t.flagColor = null;
    p.eco = h.eco;
    this.plunder(p);
    p.eco = null;
    p.garrison = [];
    // The village's own fighting goes on: no winner, no more terms.
    Object.assign(t.battle, { winner: null, surrendered: null, terms: null, termsAllowed: false });
    if (h.yielded) this.log(`${p.name} yields on terms.`);
    this.log(`You have taken ${p.name}!`);
    if (word) this.log(word);
    this.offerRule(p);
    this.hooks.stormEnded?.(p, true);
    this.hooks.captured(p, was);
    this.checkBroken(was);
    this.checkEnd();
  }

  // Your men who came out of a storm, an army again at the place (their wounded with them, a third of the fallen).
  stormParty(p, t, mine) {
    const b = t.battle, left = r => r.soldiers.filter(s => s.alive && !s.gone && !s.captain).length;
    const back = this.spawnArmy(0, mine, p, t.hostile.army, 'march', fit(this, t.hostile.riders));
    back.wounded = b.regs.filter(r => r.side === 0 && !r.T.person && r.initial > left(r))
      .map(r => ({ key: r.T.key, name: r.name, levy: r.levy || null, retinue: !!r.retinue, count: Math.round((r.initial - left(r)) * 0.35), ...carry(r) })).filter(u => u.count > 0);
    if (t.carried) back.loot = t.carried;
    return back;
  }

  // A hideout stormed and won is razed (outlaws.js): your men stand where it was, and walk back down its track.
  razeStormed(p) {
    const t = p.town, h = t.hostile;
    this.noteFight('storm', p.wood, 0, h.men?.[0] ?? 0, h.owner, h.men?.[1] ?? 0, true);
    const fell = this.stormLosses(t, h.owner);
    this.chron(`${h.army || 'Your army'} stormed the outlaw camp in ${p.wood}.`, { battle: true, fallen: fell });
    t.blooded();
    triumph(t.battle.regs.filter(r => r.side === 0 && !r.gone), this.time);
    fates(this, [villageSide(this, p, 0, h.riders, true, { owner: 0 }), villageSide(this, p, 1, p.riders, false, { owner: h.owner, foe: 'you' })], p.name, { near: p, took: 0 });
    leaveField(this, t.battle);
    const mine = stormers(t.battle);
    const army = mine.length ? this.stormParty(p, t, mine) : null;
    p.eco = h.eco || p.eco;
    p.town = null;
    p.garrison = [];
    razed(this, p, 0, army);
    this.hooks.stormEnded?.(p, true, false);
    this.checkEnd();
  }

  // The attack is beaten off, or you call it off: the place goes back to its owner as a
  // holding, poorer for whatever burned, and your survivors fall back.
  endStorm(p, chose) {
    const t = p.town, h = t.hostile, b = t.battle;
    const left = r => r.soldiers.filter(s => s.alive && !s.gone && !s.captain).length;
    // (a peace that pulls you back beats nobody: nobody is taken)
    const peace = h.owner !== null && !this.atWar(0, h.owner);
    fates(this, [villageSide(this, p, 0, h.riders, peace, { owner: 0, foe: FACTIONS[h.owner]?.short }), villageSide(this, p, 1, p.riders, true, { owner: h.owner, foe: 'you' })], p.name, { near: p });
    leaveField(this, b);
    this.noteFight('storm', p.hideout ? p.wood : p.name, 0, h.men?.[0] ?? 0, h.owner, h.men?.[1] ?? 0, false);
    t.blooded();
    foughtOn(b.regs.filter(r => r.side === 1));
    if (!chose) beaten(b.regs.filter(r => r.side === 0));
    lostIt(b.regs.filter(r => r.side === 0));   // (thrown back or pulled back: either way the place was not won)
    const mine = stormers(b);
    const theirs = gathered(b.regs.filter(r => r.side === 1 && !r.gone && !r.T.militia && !r.T.person).map(r => ({ ...unit(r.T.key, left(r), r.name), ...carry(r) })).filter(manned));
    const ruins = t.buildings.filter(o => o.state === 'ruined'), burned = ruins.length;
    p.mem = remember(t, 1, this.time);
    p.town = null;
    p.garrison = theirs;
    p.eco = h.eco || { pop: h.pop, level: 1, arms: 0 };
    if (p.hideout) p.garrison = theirs.map(u => ({ ...u, key: 'bandit', name: `Outlaws of ${p.wood}` }));
    if (h.folk?.length) mourn(p, h.folk, militiaLeft(b));
    if (burned) {
      p.eco.pop *= Math.max(0.4, 1 - burned * 0.1);
      if (p.eco.buildings) burn(p.eco, ruins.map(o => o.kind));
      else p.eco.level = Math.max(1, p.eco.level - Math.floor(burned / 3));
    }
    const fell = this.stormLosses(t, h.owner);
    if (!chose || fell) this.chron(chose ? `${h.army || 'Your army'} pulled back from ${p.name}.` : `${h.army || 'Your army'} was thrown back from ${p.name}.`, { battle: true, fallen: Math.round(fell * 0.65) });   // (a third of the fallen were only wounded)
    if (!chose) {
      warEvent(this, h.owner, 0, 'repulsed', { place: p.name });
      retakeFailed(this, 0, h.owner, p.id);
    }
    if (burned) grudge(this, h.owner, 'burned', p.name);
    const fire = burned ? `, leaving ${burned} of its buildings in ashes` : '';
    this.log(chose ? `You pull back from ${p.name}${fire}.` : `The attack on ${p.name} has failed${fire}.`, chose ? 0 : 1);
    if (mine.length) {
      const back = this.stormParty(p, t, mine);
      this.retreat(back);
      // A host come to relieve the place follows you home, if it is the stronger and the road is not long (relief.js).
      // (nobody follows you home out of a peace: standOff pulls you back here too)
      const hunters = h.owner === null || this.atWar(0, h.owner) ? hostsFor(this, p, h.owner).map(x => x.a) : [];
      if (hunters.length && chase(this, hunters, back)) this.log(`${hunters[0].name} ${hunters.length > 1 ? 'and others are' : 'is'} following you home.`, 1);
    }
    this.hooks.stormEnded?.(p, false, chose);
    this.checkEnd();
  }

  // A walled village of yours that cannot hold may yield on terms: its men march out under
  // arms to your nearest place, and the village passes whole to the attacker, its people
  // spared (rather than storm and sack).
  allowYield(p) {
    const t = p.town, b = t.battle;
    if (b.yieldWired) return;
    b.yieldWired = true;
    b.termsAllowed = true;
    // Walled or not, it can yield when its men and people are under a third of an assault's
    // strength (militia.js yields), as a rival's or a free place does (not to a raid, which leaves);
    // away, you hear of it.
    // pressed(): someone is at the walls who could take the place; without that no offer is made or stands.
    const pressed = () => !!t.hostile || t.attackers.some(g => !['raid', 'hold'].includes(g.mode) && !g.leaving && !g.truce && g.regs.some(r => !r.gone && r.alive > 0));
    b.holder = { side: 0, pressed, hopeless: () => pressed() && t.hopeless() };
    b.onTerms = T => { if (T.side === 0 && this.hooks.watching() !== p) this.log(`${p.name} cannot hold: go there to yield it on terms, or it fights on.`, 1); };
    const yieldTo = b.acceptTerms.bind(b);
    b.acceptTerms = () => {
      if (b.dropStaleTerms()) return;
      if (b.terms?.side === 0 && !t.hostile && p.owner === 0) {
        t.yieldedOurs = t.garrison().filter(r => r.alive > 0 && !r.T.militia)
          .map(r => ({ key: r.T.key, count: r.alive, name: r.name, xp: r.xp || 0, elite: !!r.elite, ...carry(r) }));
        yieldTo();
        t.lost = true;
        this.chron(`${p.name} yielded on terms.`);
        p.falling = true;
        return;
      }
      yieldTo();
    };
  }

  // Riders take the field in a village's fight (captains.js fieldRiders). `host`: whose army or garrison they are with.
  fieldVillage(p, side, pids, regs, host) {
    const b = p.town.battle;
    // Ashford's three quest defenders are already deployed. Keep the positions and joins the player chose.
    const company = side === 0 && p === this.home && pids === p.riders && this.options.quest === 'heroes';
    const incoming = company ? pids.filter(pid => !b.mustered?.has(pid) || !b.riders.some(R => R.person.pid === pid && !R.died)) : pids;
    fieldRiders(this, b, side, incoming, regs, host, { riding: company || pids !== p.riders });
  }

  // A rival marches on one of your villages: the fight happens there, in the village itself.
  attackTown(a, p, came) {
    const t = p.town, H = FACTIONS[a.side], c = captainOf(this, a), riders = [...(a.riders || [])], outlaws = H.bandit && !a.northern && !a.pretender, sent = headcount(a.units);   // (the Duke's northern warband is no band of outlaws)
    if (!H.bandit) this.meet(a.side);
    this.removeArmy(a);
    this.allowYield(p);
    // A great house's host before walls it cannot get through eats from its carts as a blockading army does, and
    // A house's host before walls follows the ordinary rule (ai.js SIEGE.patience). A pretender's has CROWN_T.camp
    // instead: shut out for that long, it breaks up from hunger (crown.js).
    const provisions = a.siegeProvisions ?? (a.pretender ? CROWN_T.camp : undefined);
    let band = null;   // whose men these are may change while they fight (a league host, diplomacy.js leaveLeague)
    t.receiveAttack(a.units, this.angle(p, came), {
      mode: a.mode === 'march' ? 'assault' : a.mode, name: a.name, house: a.side, provisions,
      onLeave: (survivors, gotAway, dead = {}, loot = null) => {
        if (t.fallenSaid && this.hooks.watching() !== p) this.log(`${p.name}: ${t.fallenSaid}`, 1);
        // How a band's raid ended, said where you are: in the village if you are watching it
        // (QC, 2026-11-21: a band beaten off left only "1 battle" on the card).
        const say = (text, bad) => { if (this.hooks.watching() === p) t.event(text, bad ? 1 : 0); else this.log(text, bad ? 1 : 0); };
        const cost = toll(dead.theirs || 0, dead.ours || 0);
        if (p.owner === 0 && !t.lost) {
          this.noteFight(a.mode === 'raid' ? 'raid' : 'assault', p.name, band?.house ?? a.side, sent, 0, band?.stood ?? 0, false, a.id);
          this.attackRepulsed(a.mode, band?.house ?? a.side, p, survivors, dead, loot);
        }
        // Its riders and yours, by how it ended (a raid that got its plunder was not beaten; nor is anyone by a peace).
        if (!t.lost) {
          const whose = band?.house ?? a.side, raided = a.mode === 'raid' && gotAway && survivors.length > 0 && (lootSize(loot) > 0 || (dead.burned || 0) > 0);
          fates(this, [villageSide(this, p, 0, p.riders, true, { owner: p.owner, foe: H.short }),
            villageSide(this, p, 1, band?.riders, raided || !this.atWar(p.owner, whose), { owner: whose, foe: 'you' })], p.name, { near: p });
          leaveField(this, t.battle);
        }
        if (outlaws && p.owner === 0 && !t.lost && !gotAway) say(`The outlaws are beaten off at ${p.name}: ${cost}.`);
        if (a.outlaws && !t.lost && !gotAway) outlawsBeaten(this);
        // The outlaw king beaten off, or got away with too few: broken (outlaws.js).
        if (a.king && !t.lost && (!survivors.length || !gotAway || headcount(survivors) < sent * outlawsT(this).king.broken)) { kingFalls(this, p.owner, p); return survivors.length && this.retreat(this.spawnArmy(a.side, survivors, p, a.name, 'march', fit(this, band.riders))); }
        if (t.lost || !survivors.length) return;
        if (a.pretender) return;   // (turned back: the die-hards go their ways, crown.js tickStand)
        // Outlaws who get away take a share of the stores and the purse with them.
        if (gotAway && outlaws && p.owner === 0) {
          const took = t.rob(OUTLAW_TAKE.share), gold = Math.min(OUTLAW_TAKE.gold, Math.floor((FACTIONS[0].gold || 0) * OUTLAW_TAKE.share));
          FACTIONS[0].gold -= gold;
          loot = addLoot(loot, took, gold);   // carried, so whoever catches them on the road has it back (relief.js)
          const list = [...Object.entries(took).filter(([, n]) => n > 0).map(([g, n]) => `${n} ${g}`), gold ? `${gold} gold` : null].filter(Boolean);
          const and = xs => xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs[0];
          if (list.length) say(`The outlaws got away from ${p.name} with ${and(list)} (${cost}).`, true);
        }
        const back = this.spawnArmy(band?.house ?? a.side, survivors, p, a.name, 'march', fit(this, band?.riders));
        if (loot) back.loot = loot;
        if (a.hide) back.hide = a.hide;
        // (their lair may have changed while they were here: outlaws.js newLair)
        if (a.king && kingOf(this)) {
          for (const pid of [...back.riders]) alight(this, this.people.find(q => q.pid === pid));
          if (c) board(this, back, c);
          Object.assign(back, { king: true, kingName: a.kingName, hide: kingOf(this).lair });
        }
        this.retreat(back);
      },
    });
    band = t.attackers.at(-1);
    Object.assign(band, { sent, stood: t.garrison().reduce((n, r) => n + r.alive, 0) });   // (for the run log)
    Object.assign(band, { army: a, came });   // (a quiet siege is saved as this army camped here: save.js)
    delete a.siegeProvisions;
    if (a.king) band.king = true;
    if (a.pretender) band.pretender = true;
    if (a.league) band.league = true;
    if (a.mode === 'siege') band.besieging = true;   // (its camp counts toward the war while it stands: tickSieges)
    band.riders = riders;
    this.fieldVillage(p, 1, riders, t.lastRegs, a.side);
    if (p.riders?.length) this.fieldVillage(p, 0, p.riders, t.garrison(), p.owner);
    // The village's own message says it when you are there to see it.
    if (this.hooks.watching() !== p) {
      this.log(a.northern ? `The northern warband has reached ${p.name}!` : a.mode === 'raid' ? `${H.short} raiders have reached ${p.name}!`
        : a.mode === 'siege' ? `${a.name} ${verb(a.name, 'has', 'have')} laid siege to ${p.name}!` : `${a.name} ${verb(a.name, 'is', 'are')} attacking ${p.name}!`, 1);
    }
    this.hooks.townAttacked(p, a);
  }

  // A house sworn to you, or your ally.
  friendly(p) { return p.owner !== null && p.owner !== 0 && (this.sworn(p.owner) || !!this.dip[p.owner]?.allied) && !this.atWar(0, p.owner); }
  // Your hosts inside a friend's place that fight an enemy of yours who comes against it.
  sheltering(p, by) {
    return (p.owner === 0 || this.friendly(p)) && this.atWar(0, by) ? this.armies.filter(x => x.side === 0 && !x.gone && x.shelter === p.id && x.at === p && !x.path.length && x.units.length) : [];
  }
  // Their share of that fight (resolve's loss to the defenders); beaten, those left go home.
  shelteredFought(G, p, a, loss, held) {
    for (const x of G) {
      const before = headcount(x.units);
      x.units = cutUnits(x.units, loss, held);
      const lost = before - headcount(x.units);
      warLoss(this, 0, a.side, lost);
      this.log(held ? `${x.name} and ${p.name}'s men beat off ${a.name}: you lost ${lost}.` : `${p.name} falls to ${a.name}: of ${x.name} ${lost} are lost.`, 1);
      if (!x.units.length) this.removeArmy(x);
      else if (!held) { this.disengage(x, [a]); this.retreat(x, p); }
    }
  }

  autoAssault(a, p) {
    const was = p.owner, H = FACTIONS[a.side], G = this.sheltering(p, a.side), guests = G.flatMap(x => x.units);
    // A partner's men waiting there fight with it, as one (rivals.js joinMarch); after it, each
    // goes home with its share, and the place, if taken, is the host's.
    const J = this.joinersOf(a, p), all = [...a.units, ...J.flatMap(x => x.units)];
    const part = won => { for (const x of J) { x.units = cutUnits(x.units, part.loss, won); x.joins = null; if (x.units.length) this.retreat(x); else this.removeArmy(x); } };
    // Against hopeless odds it yields: its garrison marches out and more of its people stay.
    if (!G.length && yields(p, all, FACTIONS[p.owner])) {
      part.loss = 0; part(true);
      if (p.visible || was === 0) this.log(`${p.name} cannot hold against ${a.name} and yields on terms.`, 2);
      return this.tookBy(a, p, 'yielded', p.garrison);
    }
    // Its people turn out if the keep itself is in danger (militia.js).
    const folk = turnOut(p, all, FACTIONS[p.owner]);
    const manned = headcount(p.garrison);
    const r = this.resolve(all, [...p.garrison, ...folk, ...guests], honourBonus(this, ledBonus(this, this.stormBonus(p, all), [a, ...J].map(x => x.riders), [p.riders, ...G.map(x => x.riders)]), [all, [a, ...J].map(x => x.riders)], [[...p.garrison, ...folk, ...guests], G.map(x => x.riders)]),
      [a, ...J].reduce((n, x) => n + magePower(this, x.riders), 0), G.reduce((n, x) => n + magePower(this, x.riders), magePower(this, p.riders)));
    const rode = [...[a, ...J, ...G].map(x => [x.side, x === a || J.includes(x) ? r.attackerWins : !r.attackerWins, x === a || J.includes(x) ? r.lossA : r.lossD, [...(x.riders || [])], headcount(x.units || [])]),
      [was, !r.attackerWins, r.lossD, [...(p.riders || [])], manned]];
    if (G.length) r.D = cutUnits([...p.garrison, ...folk], r.lossD, !r.attackerWins);
    r.D = sendHome(p, folk, r.D);
    this.shelteredFought(G, p, a, r.lossD, !r.attackerWins);
    this.noteFight('assault', p.name, a.side, headcount(all), was, manned, r.attackerWins);
    if (J.length) { a.units = cutUnits(a.units, r.lossA, r.attackerWins); part.loss = r.lossA; part(r.attackerWins); }
    else a.units = r.A;
    warLoss(this, a.side, was, headcount(all) - headcount([...a.units, ...J.flatMap(x => x.units)]));
    warLoss(this, was, a.side, manned - headcount(r.D));
    if (!r.attackerWins) { warEvent(this, was, a.side, 'repulsed', { place: p.name }); retakeFailed(this, a.side, was, p.id); }
    if (r.attackerWins) this.tookBy(a, p, 'storm', r.D);
    else {
      p.garrison = r.D;
      this.retreat(a);
    }
    this.settledFates(rode, p.name, p, false, r.attackerWins ? a.side : null);
  }

  // A rival's army takes a place, by storm or on terms: the same share of its people stay
  // as when you take one, and its garrison who got away (`men`) and those who flee go to
  // their house's next place (leave).
  tookBy(a, p, how, men = []) {
    if (p.hideout) { razed(this, p, a.side, a); return; }
    const was = p.owner, H = FACTIONS[a.side];
    if (how !== 'storm') tookPlace(this, a, was);
    this.takePlace(p, a.side);
    const conqueror = a.vassalMarch && living(this).find(v => v.id === a.vassalMarch.lord);
    if (conqueror) {
      p.vassal = conqueror.id;
      p.eco.stock.food = (p.eco.stock.food || 0) + (a.food || 0);
      recall(this, conqueror, 'Took ' + p.name + ' for the realm');
      this.chron(`${conqueror.name} won ${p.name} and holds it as your vassal.`);
    }
    const on = passOn(this, a, p);   // (a northern wave takes what stands in its way and goes on to its target: north.js)
    if (!on) { p.garrison = a.units; lodge(this, a, p); }
    const { stay, away, word } = this.leave(p, was, p.eco?.pop ?? 0, how, men);
    if (p.eco) {
      p.eco.pop = stay;
      p.eco.fled = away;
      if (p.eco.gold) { H.gold += p.eco.gold * 0.8; p.eco.gold *= 0.2; }
      this.strongbox(p.eco, H, vassalOf(this, p));   // (fewer people, a smaller box)
    }
    if (!on) this.removeArmy(a);
    if (conqueror) this.log(`${conqueror.name} has taken ${p.name} and now holds it for you.`);
    else if (p.visible || was === 0 || (H.invader && was !== null)) this.log(`${H.name} has taken ${p.name}.`, was === 0 || H.invader ? 1 : 2);
    if (word) this.log(word, was === 0 ? 1 : 2);
    this.checkBroken(was);
    this.checkEnd();
  }

  // A band at a house's place: its places near enough to be there in time send what they can
  // spare (threat.js; most relief went out when the band was seen coming, rivals.js houseMind).
  relieve(p, band) {
    const h = p.owner != null ? FACTIONS[p.owner] : null;
    if (h?.ai && p.owner !== 0 && !h.bandit && !h.invader) sendRelief(this, h, p, band, RELIEF.eta * armyStep(this, band));
  }

  // Raiders on a holding: if they beat the guard, they burn and steal, then go home.
  autoRaid(a, p) {
    if (a.hide && p.owner > 0) { const h = this.byId[a.hide]; if (h) h.knownTo[p.owner] = true; }
    // The raided place's friends send relief first (this.relieve, if the rivals' rules define it); a band that sees a
    // host clearly stronger than itself marching on the place turns back without a fight (relief.js).
    this.relieve?.(p, a);
    const seen = breaksOff(this, a, p);
    if (seen) {
      if (warEvent(this, p.owner, a.side, 'raidDriven', { place: p.name })) retakeFailed(this, a.side, p.owner, p.id);
      if (p.visible || p.owner === 0) this.log(`${FACTIONS[a.side].short} raiders at ${p.name} see a host of about ${Math.round(seen.men / 10) * 10} men coming and turn back.`, p.owner === 0 ? 1 : 2);
      this.retreat(a);
      return;
    }
    const came = headcount(a.units), manned = headcount(p.garrison), G = this.sheltering(p, a.side);
    const r = this.resolve(a.units, [...p.garrison, ...G.flatMap(x => x.units)], honourBonus(this, ledBonus(this, this.defenceBonus(p) * 0.9, [a.riders], [p.riders, ...G.map(x => x.riders)]), [a.units, [a.riders]], [[...p.garrison, ...G.flatMap(x => x.units)], G.map(x => x.riders)]), magePower(this, a.riders), G.reduce((n, x) => n + magePower(this, x.riders), magePower(this, p.riders)));
    const rode = [[a.side, r.attackerWins, r.lossA, [...(a.riders || [])], came], ...G.map(x => [x.side, !r.attackerWins, r.lossD, [...(x.riders || [])], headcount(x.units || [])]),
      [p.owner, !r.attackerWins, r.lossD, [...(p.riders || [])], manned]];
    if (G.length) r.D = cutUnits(p.garrison, r.lossD, !r.attackerWins);
    this.shelteredFought(G, p, a, r.lossD, !r.attackerWins);
    a.units = r.A;
    this.noteFight('raid', p.name, a.side, came, p.owner, manned, r.attackerWins);
    warLoss(this, a.side, p.owner, came - headcount(r.A));
    warLoss(this, p.owner, a.side, manned - headcount(r.D));
    if (!r.attackerWins && a.king) kingFalls(this, p.owner, p);
    if (r.attackerWins) warEvent(this, a.side, p.owner, 'raidPlunder', { place: p.name });
    else if (warEvent(this, p.owner, a.side, 'raidDriven', { place: p.name })) retakeFailed(this, a.side, p.owner, p.id);
    if (r.attackerWins) {
      p.garrison = r.D;
      if (p.eco) {
        const loss = p.eco.pop * 0.18;
        p.eco.pop -= loss;
        let carried = 0;
        if (p.eco.stock) for (const g of Object.keys(p.eco.stock)) { carried += Math.max(0, p.eco.stock[g]) * 0.25; p.eco.stock[g] *= 0.75; }
        if (p.owner !== null && FACTIONS[p.owner]) FACTIONS[p.owner].gold = Math.max(0, FACTIONS[p.owner].gold - loss * 2);
        // (a hideout's band carries it home, where it feeds the camp: outlaws.js)
        if (a.hide) a.loot = addLoot(a.loot, { food: Math.round(carried) }, Math.round(loss * 2));
        else FACTIONS[a.side].gold += loss * 2;
      }
      if (p.visible) this.log(`${FACTIONS[a.side].short} raiders burned the edges of ${p.name}.`, p.owner === 0 ? 1 : 2);
      const v = vassalOf(this, p);
      if (v) { mark(this, v, -6, 'Raided while you looked on', 600); recall(this, v, `${p.name} was raided by ${FACTIONS[a.side].name}`); }
    } else p.garrison = r.D;
    this.retreat(a);
    this.settledFates(rode, p.name, p);
  }

  // The keep has fallen: the place goes to the attacker, and your survivors make for home.
  fall(p) {
    const t = p.town;
    p.falling = false;
    const alive = r => r.soldiers.filter(s => s.alive && !s.captain).length;
    const groups = t.attackers.filter(g => g.regs.some(r => !r.disbanded && alive(r) > 0));
    const side = groups[0]?.house ?? 1;
    this.noteFight('assault', p.name, side, groups[0]?.sent ?? 0, 0, groups[0]?.stood ?? 0, true);
    const dead = i => t.battle.losses[i] - (groups[0]?.losses?.[i] ?? t.battle.losses[i]);
    warLoss(this, 0, side, dead(0));
    warLoss(this, side, 0, dead(1));
    foughtOn([...groups.flatMap(g => g.regs), ...(t.yieldedOurs ? [] : t.garrison())]);
    beaten([...t.garrison(), ...(t.yieldedOurs || [])]);
    lostIt([...t.garrison(), ...(t.yieldedOurs || [])]);
    const theirs = groups.flatMap(g => g.regs).filter(r => !r.disbanded && alive(r) > 0)
      .map(r => ({ ...unit(r.T.key, alive(r), r.name), ...carry(r) }));
    // The militia are the village's own people: they stay with it, under the new lord.
    const ours = t.yieldedOurs || t.garrison().filter(r => alive(r) > 0 && !r.T.militia)
      .map(r => ({ key: r.T.key, count: alive(r), name: r.name, levy: r.levy || null, retinue: !!r.retinue, xp: r.xp || 0, elite: !!r.elite, ...carry(r) }));
    for (const r of t.militia) for (const s of r.soldiers) if (s.alive && s.villager) s.villager.state = 'idle';
    const pop = t.villagers.filter(v => v.state !== 'soldier').length;
    const taken = t.attackers.flatMap(g => g.riders || []);
    // (a village that yields on terms: its men march out under arms, and nobody of them is taken)
    const rode = [...t.attackers.map(g => villageSide(this, p, 1, g.riders, true, { owner: g.house, foe: 'you' })),
      villageSide(this, p, 0, p.riders, !!t.yieldedOurs, { owner: 0, foe: FACTIONS[side]?.short })];
    this.takePlace(p, side);
    fates(this, rode, p.name, { near: p, took: side });
    leaveField(this, t.battle);
    lodgePids(this, fit(this, taken), p);
    const told = [...(this.chronicle || [])].reverse().find(e => e.lost === p.name);
    if (told) told.fallen = Math.max(0, dead(0));
    p.mem = remember(t, 0, this.time);
    // The north and outlaws keep their rough reckoning; a house runs what it took.
    // (as many stay as when you take a place: fewer by storm than on terms, militia.js handOver)
    // (your men and those who flee make for your nearest other place, as a house's do: leave)
    const { stay, away, word } = this.leave(p, 0, pop, t.yieldedOurs ? 'yielded' : 'storm', ours, t.yieldedOurs ? `Garrison of ${p.name}` : `Survivors of ${p.name}`);
    const eco = FACTIONS[side].invader || FACTIONS[side].bandit ? { pop: stay, level: 1, arms: 0 } : fromTown(t, { pop: stay });
    eco.fled = away;
    Object.assign(p, { town: null, garrison: theirs.length ? theirs : [unit('spear', 10, `${FACTIONS[side].short} spearmen`)], eco });
    wallChanged(p);
    this.log(`${p.name} has fallen to ${FACTIONS[side].name}.`, 1);
    if (word) this.log(word, 1);
    this.hooks.fell(p);
    this.checkEnd();
  }

  // Opponents separate from their last fight before either may fight the other again.
  // Other armies can close the road immediately. These IDs travel with a saved army.
  disengage(a, opponents) {
    a.disengaging = [...new Set([...(a.disengaging || []), ...opponents.map(o => o.id)])];
  }

  checkMeetings() {
    for (const a of this.armies) if (a.disengaging) {
      a.disengaging = a.disengaging.filter(id => this.armies.some(o => !o.gone && o.id === id && dist(a, o) < MEET));
      if (!a.disengaging.length) delete a.disengaging;
    }
    const free = a => !a.halted && !a.gone && !a.wagon && !this.insideHolding(a);
    const meet = (a, e) => free(a) && free(e) && !(a.retreating && (e.retreating || e.escort))
      && !(e.retreating && a.escort) && !a.disengaging?.includes(e.id) && !e.disengaging?.includes(a.id)
      && this.atWar(a.side, e.side) && dist(a, e) < MEET;
    let yours = null;
    for (const a of this.armies) {
      if (!free(a)) continue;
      for (const e of this.armies) {
        if (e.side <= a.side || !meet(a, e)) continue;
        if (a.side === 0) { if (!yours || a.pursue === e.id) yours = [a, e]; continue; }
        this.clash(a, e);
      }
    }
    // Resolve allied and rival contacts before offering the player's field battle.
    if (yours && !this.encounter && meet(...yours)) {
      const [army, enemy] = yours;
      this.ask({ kind: 'field', army, enemy, poi: army.at || enemy.at });
    }
  }

  // The armies fighting on a's side when a meets e: a, and every army of the houses' (not
  // yours: you are asked) within WING of either, at war with e's side and at peace with a's.
  // A host marching with its league's or its allies' hosts fights as one with them.
  wing(a, e) {
    return [a, ...this.armies.filter(x => x !== a && x !== e && !x.gone && !x.wagon && !x.halted && !x.retreating && x.side !== 0 && x.side !== e.side
      && this.atWar(x.side, e.side) && (x.side === a.side || !this.atWar(x.side, a.side)) && (dist(x, a) < WING || dist(x, e) < WING))];
  }

  // Rival armies meet on the road; nobody is watching, so it is settled by numbers, each side
  // with all its armies there (wing), every army losing the same share of its men.
  clash(a, e) {
    const A = this.wing(a, e), D = this.wing(e, a), was = new Map([...A, ...D].map(x => [x, x.units]));
    const had = new Map([...A, ...D].map(x => [x.side, menOf(this, x.side)]));
    const nA = headcount(A.flatMap(x => x.units)), nD = headcount(D.flatMap(x => x.units));
    const r = this.resolve(A.flatMap(x => x.units), D.flatMap(x => x.units), honourBonus(this, ledBonus(this, 1, A.map(x => x.riders), D.map(x => x.riders)), [A.flatMap(x => x.units), A.map(x => x.riders)], [D.flatMap(x => x.units), D.map(x => x.riders)]), A.reduce((n, x) => n + magePower(this, x.riders), 0), D.reduce((n, x) => n + magePower(this, x.riders), 0));
    for (const x of A) x.units = cutUnits(was.get(x), r.lossA, r.attackerWins);
    for (const x of D) x.units = cutUnits(was.get(x), r.lossD, !r.attackerWins);
    for (const x of [...A, ...D]) wound(x, was.get(x));
    const [W, L] = r.attackerWins ? [A, D] : [D, A];
    this.hooks.clash?.(A, nA, D, nD, W === A);
    const near = this.pois.filter(p => p.kind !== 'camp').sort((p, q) => dist(p, a) - dist(q, a))[0];
    for (const side of new Set(W.map(x => x.side))) for (const other of new Set(L.map(x => x.side))) leagueStood(this, side, other);
    this.noteFight('field', near?.name, a.side, nA, e.side, nD, W === A);
    // The war's score: each side that won, against each beaten side it is at war with.
    const sidesOf = S => [...new Set(S.map(x => x.side))], men = (S, side, units) => headcount(S.filter(x => x.side === side).flatMap(units));
    for (const w of sidesOf(W)) for (const l of sidesOf(L)) {
      warLoss(this, w, l, men(W, w, x => was.get(x)) - men(W, w, x => x.units));
      warLoss(this, l, w, men(L, l, x => was.get(x)) - men(L, l, x => x.units));
      if (!this.atWar(w, l)) continue;
      warField(this, w, l, { beaten: men(L, l, x => was.get(x)), total: had.get(l), place: near?.name });
      for (const x of L.filter(o => o.side === l)) this.retakeBeaten(x, l, w);
    }
    // News (Orchestrator, 2026-11-23): a big clash you can see, or near your lands or your sworn houses'.
    const known = a.visible || e.visible || this.pois.some(p => this.sightOf(p.owner) && dist(p, a) < 400);
    if (nA + nD >= NEWS_MEN && known && near) {
      const of = (S, n) => `${this.sideName(S)} (about ${roughly(n)})`, held = this.sideName(W);
      this.log(`Word from the road: ${of(A, nA)} met ${of(D, nD)} near ${near.name}; ${held} held the field.`, 1);
      if (nA + nD >= CHRON_MEN) this.chron(`${held[0].toUpperCase()}${held.slice(1)} beat ${this.sideName(L)} in the field near ${near.name}, ${nA + nD} men in all.`);
    } else if (a.visible || e.visible) this.log(`${W[0].name} beat ${L[0].name} on the road.`, 2);
    if (L.some(x => x.king)) kingFalls(this, W[0].side, a);
    const rode = [...A, ...D].map(x => [x.side, W.includes(x), A.includes(x) ? r.lossA : r.lossD, [...(x.riders || [])], headcount(was.get(x))]);
    for (const x of L) { this.disengage(x, W); if (x.units.length) this.retreat(x); else this.removeArmy(x); }
    for (const x of W) if (!x.units.length) this.removeArmy(x);
    this.settledFates(rode, near?.name, a);
  }
  // The same for you (Orchestrator, 2026-11-23): a host you meet in the field fights with its
  // wing (its league's or its allies' hosts marching with it), as one army for the battle;
  // after it each takes its share of the survivors and goes home (unlend).
  lend(e, a) {
    const W = this.wing(e, a).slice(1);
    if (!W.length) return;
    e.lent = W.map(x => ({ side: x.side, name: x.name, n: headcount(x.units), riders: [...(x.riders || [])] }));
    e.lentOf = headcount(e.units) + e.lent.reduce((n, L) => n + L.n, 0);
    // (their riders come with their men)
    for (const x of W) { mergeInto(e.units, x.units); this.removeArmy(x); for (const pid of x.riders || []) board(this, e, this.people.find(p => p.pid === pid)); }
  }
  unlend(e, opponent = null) {
    if (!e.lent) return;
    const lent = e.lent, all = power(e.units);
    for (const L of lent) {
      const units = takeUnits(e.units, all * L.n / e.lentOf);
      if (!units.length) continue;
      // (those who came with them and ride still go back with them)
      const home = (L.riders || []).filter(pid => e.riders?.includes(pid));
      for (const pid of home) alight(this, this.people.find(p => p.pid === pid));
      const x = this.spawnArmy(L.side, units, e.at || e.last, L.name, 'march', home);
      Object.assign(x, { x: e.x, z: e.z, at: e.at, last: e.last, path: [...e.path] });
      if (opponent) this.disengage(x, [opponent]);
      this.retreat(x);
    }
    e.lent = e.lentOf = null;
  }
  // How the news names one side of a clash: one house's host, a league's, or its houses together.
  sideName(S) {
    const sides = [...new Set(S.map(x => x.side))], short = i => FACTIONS[i]?.short || 'outlaw';
    if (sides.length === 1) return S.length === 1 && !/host/i.test(S[0].name) ? S[0].name.replace(/^The /, 'the ') : `the ${short(sides[0])} host`;
    if ((this.leagues || []).some(L => sides.every(i => L.members.includes(i))) || (this.coalition?.members || []).length && sides.every(i => this.coalition.members.includes(i))) return 'the league';
    return `the ${sides.slice(0, -1).map(short).join(', ')} and ${short(sides.at(-1))} hosts`;
  }

  // ---- what you can see ----

  // A house that has bent the knee is yours to see: its places and its armies light the map as your own do,
  // for as long as it stays your vassal. (Knights' villages are yours outright, so they were always lit.)
  sworn(h) { return h > 0 && !!this.dip?.[h]?.vassal && !!FACTIONS[h]?.alive; }
  sightOf(owner) { return owner === 0 || this.sworn(owner); }

  updateVision() {
    const eyes = [
      ...this.pois.filter(p => this.sightOf(p.owner)).map(p => ({ x: p.x, z: p.z, r: SIGHT.place + lookouts(p) })),
      ...this.armies.filter(a => this.sightOf(a.side)).map(a => ({ x: a.x, z: a.z, r: SIGHT.army })),
    ];
    const sees = o => eyes.some(e => dist(e, o) < e.r);
    for (const p of this.pois) {
      p.visible = this.sightOf(p.owner) || sees(p);
      if (p.visible) {
        p.seen = true;
        p.known = { owner: p.owner, men: p.town ? null : headcount(p.garrison), level: p.eco?.level ?? null, at: this.time };
      }
    }
    // How much you can make out: far off, only that an army is there (1); nearer, how big it is (2);
    // close, which troops (3).
    const know = o => eyes.reduce((k, e) => { const f = dist(e, o) / e.r; return Math.max(k, f < 0.45 ? 3 : f < 0.75 ? 2 : f < 1 ? 1 : 0); }, 0);
    for (const a of this.armies) { a.know = this.sightOf(a.side) ? 3 : Math.max(know(a), a.wave || a.pretender ? 2 : 0); a.visible = a.know > 0; }   // (a northern wave or a pretender is told of: its banner is always on the map)
  }

  // ---- the end ----

  // Each rank brings new tools and new trouble, with a moment when you reach it.
  checkRank() {
    const ORDER = ['Reeve', 'Lord', 'Count', 'Duke', 'King'], now = ORDER.indexOf(this.rank);
    const seen = ORDER.indexOf(this.rankSeen || 'Reeve');
    if (now <= seen) return;
    this.rankSeen = this.rank;
    const R = RANKS[this.rank];
    if (!R) return;
    this.log(`You are now ${R.title}. ${R.tools}`, 0);
    this.chron(`You were acknowledged ${R.title}.`);
    // The charters you rose with are named, and this rank's three are put to you once the herald is read (charters.js).
    const mine = charterOf(this, 0).map(C => C.as);
    const rose = mine.length ? ` You rose as ${mine.length > 1 ? `${mine.slice(0, -1).join(', ')} and ${mine.at(-1)}` : mine[0]}; now a ${this.rank.toLowerCase()}'s charter is yours to choose.` : ` A ${this.rank.toLowerCase()}'s charter is yours to choose.`;
    // (`card`: the campaign says it on one card with the charter to choose, ui/cards.js, instead of a herald)
    this.hooks.herald?.({ house: FACTIONS[0], title: `You are ${R.title}`, text: `${R.tools} ${R.trouble}${rose}`, card: 'rank' });
    this.charterDue = this.time;
    this.hooks.rankUp?.(this.rank);
  }

  // Your rank follows how much of the realm you hold.
  // The year runs twenty minutes: spring, summer, autumn and winter, five minutes each.
  get season() { return Math.floor((this.time % 1200) / 300); }
  get winter() { return this.season === 3; }

  // A line at the turn of each season (the first one of a game, or of a loaded save, is not announced). Winter's own
  // herald, in Part 2, is the northern house's (rivals.js winterRaids); in Part 1 winter has this one.
  seasonStep() {
    const s = this.season;
    this.yearStart ||= yearSnapshot(this);
    if (this.seasonSeen === undefined) { this.seasonSeen = s; return; }
    if (s === this.seasonSeen) return;
    this.seasonSeen = s;
    // As winter begins the year is written as one page (yearpage.js), and offered unless ticked off.
    if (s === 3) { const page = writeYear(this); if (page && !this.options.noYearPage) this.hooks.yearPage?.(page); }
    if (s === 3 && this.part === 2) return;
    const [title, text] = seasonNews(s, this.time);
    this.hooks.herald?.({ title, text, season: s });
  }

  get rank() {
    const n = this.pois.filter(p => p.owner === 0).length;
    if (this.crowned) return 'King';
    return rankOf(n);
  }

  checkEnd() {
    if (this.winner !== null) return;
    if (this.part === 2) {
      // Part 2 ends when the north is beaten, or when you have nothing left. Every war camp broken and the Gate taken
      // opens Norrhold; the Winter Throne taken sends the rest home and wins (north.js northFalls, homeland.js).
      northFalls(this);
      if (!this.pois.some(p => p.owner === this.invader) && !this.armies.some(a => a.side === this.invader)) {
        this.winner = 0; this.victory = 'north';
        this.chron(inHomeland(this) ? `The Winter Throne fell, and the north was beaten. The realm was safe. ${kingsEnd(this)}` : 'The host of Norrhold was driven back through the wall, and the realm was safe.');
      }
      else if (!this.pois.some(p => p.owner === 0) && !this.armies.some(a => a.side === 0 && !a.wagon)) this.winner = 1;
      if (this.winner !== null) this.hooks.ended(this.winner);
      return;
    }
    // The crown is won house by house and only once your claim is pressed (crown.js tickCrown).
    if (!this.pois.some(p => p.owner === 0) && !this.armies.some(a => a.side === 0 && !a.wagon)) this.winner = 1;
    if (this.winner !== null) this.hooks.ended(this.winner);
  }

  // ---- Part 2: the wall falls ----
  // You are crowned. Every great house left kneels to you, their wars are ended, and the
  // old wall in the north comes down: a new land opens beyond it, and a host with it.
  beginPart2() {
    if (this.part === 2) return;
    this.part = 2;
    this.chron('The old wall in the north fell, and the host of Norrhold came through it.');
    this.winner = null;
    this.wars.clear();
    this.warBook = {};
    // (your claim is won: no league stands against it, and no pretender is left in the field)
    this.crownBid ||= { at: Math.round(this.time), crowned: Math.round(this.time) };
    if (this.coalition) this.coalition.members = [];
    for (const a of [...this.armies]) if (a.pretender || a.league) this.removeArmy(a);
    for (const H of FACTIONS.slice(1, this.bandits)) {
      if (!H.alive) continue;
      const d = this.dip[H.index];
      Object.assign(d, { vassal: true, backs: true, truceUntil: Infinity });
      swayTo(this, H.index, 40, 'Swore to the crown', 600);
      const c = claimOf(this, H.index);
      Object.assign(c, { stand: 'backs', done: c.done || { how: 'knee', at: Math.round(this.time) } });
      H.vassalOf = 0;
      this.meet(H.index);
    }
    // The host of the north.
    const inv = { ...INVADER, index: FACTIONS.length, gold: 2000, arms: 400, alive: true };
    FACTIONS.push(inv);
    this.invader = inv.index;
    this.newLord(inv);
    this.dip.push({ truceUntil: 0, allied: false, backs: false, vassal: false, broken: 0, warSince: 0, offerCd: Infinity });
    // Its land joins the map.
    const B = this.beyond, byOld = this.joinLand(B, inv.index, false), added = [...byOld.values()];
    for (const { from, to } of B.breaches) {
      const a = byOld.get(from);
      a.links.push(to); to.links.push(a);
      this.roads.push({ a, b: to });
      this.wall.breaches.push({ x: (a.x + to.x) / 2, z: (a.z + to.z) / 2, from: a, to });
      a.seen = true;   // you can see the camps through the gaps
    }
    this.wall.fallen = true;
    sealMended(this);   // a stretch mended before the crowning holds (works.js)
    const pass = byOld.get(B.pass);
    pass.seat = inv.index;
    inv.seat = pass;
    for (const p of added) this.seedHolding(p);
    this.half = Math.max(this.half, ...added.map(p => Math.max(Math.abs(p.x), Math.abs(p.z)) + 140));
    startMind(this, inv);
    this.north = newNorth(this);
    guardGate(this);
    guardCamps(this);
    northMages(this, pass, HOMELAND.gateMages);   // the Gate's own magic (specs/V3_6 rule 23)
    this.updateVision();
    for (const p of added) if (p.seen) p.known = { owner: p.owner, men: headcount(p.garrison), level: p.eco?.level ?? null, at: this.time };
    this.log('The old wall has fallen. The north is coming.', 1);
    this.hooks.herald?.({ house: inv, title: 'The wall has fallen', text: `“${inv.taunts[0]}” ${inv.lord} brings his host down through the north. His hosts will come in waves, each one told before it marches. Break the war camps to thin them, take ${pass.name} to march into Norrhold, or lose all you have built. Beyond the Gate lies Norrhold itself: its jarls’ holds, and the Winter Throne.` });
  }

  // A land made with the map joins it, owned by `owner`: its places copied in, with their links, roads and holdings.
  // The one way in for the north beyond the wall and Norrhold beyond the Gate (specs/V3_6 rule 39). `settle`: give
  // each its holding now (the wall's fall does it itself, after its breaches).
  joinLand(land, owner, settle = true) {
    const start = this.pois.filter(p => !p.hideout).length;   // (a place's seed must not hang on the hideouts of the day)
    const added = land.places.map((p, i) => ({ ...p, owner, seed: this.seed + 1000 * (start + i + 1), garrison: [], town: null, seen: false, visible: false }));
    const byOld = new Map(land.places.map((p, i) => [p, added[i]]));
    for (const p of added) p.links = p.links.map(q => byOld.get(q));
    for (const r of land.roads) this.roads.push({ a: byOld.get(r.a), b: byOld.get(r.b) });
    for (const p of added) { this.pois.push(p); this.byId[p.id] = p; }
    if (settle) for (const p of added) this.seedHolding(p);
    return byOld;
  }

  // ---- time ----

  update(dt) {
    if (this.winner !== null) return;
    this.time += dt;
    this.seasonStep();
    for (const p of this.pois) if (p.town) this.updateTown(p, dt);
    for (const a of [...this.armies]) if (!a.gone) { if (a.wagon) moveWagon(this, a, dt); else if (a.escort) followCart(this, a); else if (a.stalk) { if (!a.halted) stalkCart(this, a, dt); } else this.moveArmy(a, dt); }
    tickLordWaits(this);
    tickHostLord(this);
    this.checkMeetings();
    this.supplyClock = (this.supplyClock || 0) - dt;
    if (this.supplyClock <= 0) { this.supplyClock = 1; supplyArmies(this, 1); catchWagons(this, MEET); }
    this.ecoClock -= dt;
    if (this.ecoClock <= 0) { this.ecoClock = 5; this.tickHoldings(5); this.collectTaxes(5); this.tickSpies(); tickVassals(this, 5); for (const v of living(this)) this.vassalCampaign(v); tickTies(this, 5); tickCourtWord(this); tickWards(this); tickPlots(this); tickPeople(this, h => banCost(this, FACTIONS[h])); tidyRiders(this); tickCompanies(this, 5); tickHousehold(this); payElites(this, 5); tickMarkets(this, 5); tickEvents(this, 5); tickTrade(this, 5); tickDues(this); tickWorks(this, 5); tickWyrd(this, 5); tickAcademies(this, 5); tickSchools(this, 5); for (const p of this.pois) if (p.town) seatMages(this, p); tickDecrees(this, 5); tickArriere(this); tickSworn(this); tickColumns(this); pruneHosts(this); tickHostRiders(this); this.tickSieges(5); if (Math.floor(this.time) % 30 < 5) tickRansoms(this); this.checkRank(); wyrdNews(this); tickCharters(this); tickHonours(this); }
    this.crownClock = (this.crownClock || 0) - dt;
    if (this.crownClock <= 0) { this.crownClock = 1; tickCrown(this); crownStep(this); tickTrial(this); }
    this.nameClock = (this.nameClock || 0) - dt;
    if (this.nameClock <= 0) { this.nameClock = 1; folkNamed(this, earnNames(this)); folkSweep(this); }
    this.reliefClock = (this.reliefClock || 0) - dt;
    if (this.reliefClock <= 0) { this.reliefClock = 5; warnRelief(this); }
    this.sightClock -= dt;
    if (this.sightClock <= 0) { this.sightClock = 0.5; this.updateVision(); }
    thinkHouses(this, dt);
    tickOutlaws(this, dt);
    thinkDiplomacy(this, dt);
    if (this.encounter?.auto !== undefined && this.time >= this.encounter.auto) this.settleItself(this.encounter);
  }

  // ---- vassals ----
  // From the rank of Lord you may give a village to a vassal, who runs it on the same rules
  // as every place you don't run yourself. Its streets and walls are remembered, so if you
  // take it back you find it as you left it, with whatever the vassal built since.

  canGrant(p) {
    if (p.owner !== 0 || !p.town) return { ok: false, why: 'Not a village of yours' };
    if (this.rank === 'Reeve') return { ok: false, why: 'From the rank of Lord' };
    if (p === this.home || FACTIONS[0].seat === p) return { ok: false, why: 'Your seat stays yours' };
    if (p.town.hostile || p.town.underAttack || p.town.revolt) return { ok: false, why: 'Not while it is fighting' };
    const foe = this.armies.find(a => a.target === p && a.side !== 0 && !a.wagon && !a.gone && this.atWar(0, a.side));
    return { ok: true, warn: foe ? `${foe.name} is marching on ${p.name}: a new lord's household may not hold it` : null };
  }

  // The homecoming's word of one remembered man (folk.js; homecoming.js cannot import it).
  folkBack(p, units) { return backHome(this, p, units); }

  // Where your lord is: with the army he rides with, if it waits at one of your places;
  // at your seat if he rides with none; nowhere while he is on the road.
  lordAt() {
    if (lordOf(this, 0)?.hold) return null;
    const me = lordOf(this, 0)?.pid;
    const a = this.armies.find(o => !o.gone && (o.riders?.includes(me) || o.lord === 0));
    if (a) return !a.path.length && a.at?.owner === 0 ? a.at : null;
    if (fightOf(this, me)) return null;
    return this.pois.find(q => q.owner === 0 && q.riders?.includes(me)) || FACTIONS[0].seat || this.home;
  }

  // A captain of yours who has served well can be given a village and made a vassal.
  // A captain who has served well, or a mage of the same level (specs/V3_2_THE_MAGE.md rule 17).
  knightable() {
    return [...(this.captains || []).filter(c => c.alive && c.side === 0 && !c.hold && c.level >= KNIGHT_LEVEL),
      ...this.people.filter(m => m.alive && m.kind === 'mage' && m.side === 0 && !m.hold && !m.walking && m.magic.level >= KNIGHT_LEVEL)];
  }
  knight(p, c) {
    if (!c || !this.knightable().includes(c) || !this.canGrant(p).ok) return null;
    const atMuster = this.options.quest === 'heroes' && this.home.riders?.includes(c.pid) && Object.values(this.options.q.party).includes(c.pid);
    const led = this.armies.find(a => !a.gone && a.riders?.includes(c.pid));
    alight(this, c);
    leaveHosts(this, c);
    // The same person, from today a vassal: their record turns into the vassal's, with the last of their story.
    const name = c.name, mage = c.kind === 'mage';   // (a mage raised keeps their magic, p.magic, and rides to war)
    Object.assign(c, { knighted: true, army: null, memory: (c.memory || []).slice(-10), ...(mage ? {} : { knightedFrom: c.id }) });
    const v = this.grant(p, null, c);
    if (!v) return null;
    v.name = `${v.sex === 'f' ? 'Dame' : 'Sir'} ${name}`;
    v.temper = 'loyal';
    mark(this, v, 15, 'Knighted by you', Infinity);
    recall(this, v, 'Knighted by you after years in your service');
    if (mage) {
      this.log(`${name} kneels and rises ${v.name}, ${v.sex === 'f' ? 'lady' : 'lord'} of ${p.name} under you. ${v.sex === 'f' ? 'She keeps her' : 'He keeps his'} spells and rides to war on horseback.`);
      this.chron(`${name}, a ${mageWord(c)}, was raised to ${v.sex === 'f' ? 'lady' : 'lord'} of ${p.name}.`);
    } else {
      this.log(`Captain ${name} kneels and rises ${v.name}, lord of ${p.name} under you.`);
      // (one who rose from the ranks is told so: folk.js)
      const fields = c.deeds && this.byId[c.home]?.name;
      this.chron(`Captain ${name}${fields ? `, who came from the fields of ${fields},` : ''} was knighted and given ${p.name}.`);
    }
    if (led) assignCaptain(this, led);
    if (atMuster) lodgePids(this, [v.pid], this.home);
    return v;
  }

  // Gives village p to vassal v, or to a new one.
  // A place just taken, by a lord who already rules RULED or more in person, is offered to a vassal (specs/ECONOMY.md
  // 7): p.undecided until you say "Rule it yourself" or grant it, and the card is put up (hooks.ruleOffer). Called
  // wherever a place becomes yours: stormed, yielded, sworn for gold or ceded in a peace. No limit on ruling by hand.
  ruledByYou(but = null) { return this.pois.filter(q => q !== but && q.owner === 0 && !q.vassal).length; }
  // `why`: a line for the card in place of the usual one (a kin of yours who held it has died).
  offerRule(p, why = null) {
    delete p.undecided;
    if (p.homeland && p.kind === 'throne') return false;   // (the war's end: nobody is asked whether to grant the Winter Throne)
    if (p.owner !== 0 || this.rank === 'Reeve' || p === this.home || FACTIONS[0].seat === p || this.ruledByYou(p) < RULED) return false;
    p.undecided = true;
    this.hooks.ruleOffer?.(p, why);
    return true;
  }

  // The part of a grant any lord shares: you stop running the village and it becomes a place
  // of numbers, its streets remembered. Returns its garrison and its people.
  stopRunning(p) {
    delete p.undecided;
    const t = p.town;
    // (every mark goes with them: a levy still a levy, your retinue still yours, or they could never be sent home)
    const men = t.garrison().filter(r => r.alive > 0).map(r => ({ ...unit(r.T.key, r.alive, r.name), ...(r.levy ? { levy: r.levy } : {}), ...(r.retinue ? { retinue: true } : {}), xp: r.xp || 0, ...(r.elite ? { elite: true } : {}), ...carry(r) }));
    const people = t.villagers.filter(o => o.state !== 'soldier').length;
    p.mem = remember(t, 0, this.time);
    const eco = fromTown(t, { kept: 1 });
    eco.pop = Math.max(10, people);
    Object.assign(p, { town: null, garrison: men, eco });
    wallChanged(p);
    return { men, eco };
  }

  // A house that has sworn to you can be given one of your villages as a vassal can: it stays
  // sworn, so its places and the men in them stay in your sight, and it is warmer to you for it.
  // What a place is worth in favour (creator, 2026-11-30: a castle is far more than a gift): five to ten of the
  // recipient's gifts, more for a bigger place, a seat or a castle.
  grantTimes(p) { return Math.max(5, Math.min(10, Math.round(4 + worthOf(p) + (p.kind === 'castle' ? 2 : 0)))); }
  grantFavour(p) { return COURT_T.gift * this.grantTimes(p); }
  canGrantTo(p, h) {
    const c = this.canGrant(p);
    if (!c.ok) return c;
    if (!this.sworn(h)) return { ok: false, why: `${FACTIONS[h]?.name || 'That house'} is not sworn to you` };
    return { ...c, warn: c.warn || `${p.name} passes to ${FACTIONS[h].name}, which keeps it if it ever breaks faith` };
  }
  grantToHouse(p, h) {
    if (!this.canGrantTo(p, h).ok) return null;
    const H = FACTIONS[h], favour = OPINION_T.giftHouse * this.grantTimes(p);
    const { eco } = this.stopRunning(p);
    this.takePlace(p, h, true);
    this.strongbox(eco, H, null);
    const need = Math.min(30, 12 + Math.round(eco.pop / 8)) - headcount(p.garrison);
    if (need > 0) p.garrison.push(unit('spear', need, `${H.short} household`));
    sway(this, h, favour, `Given ${p.name}`, CLAIM.fade);
    this.log(`You have given ${p.name} to ${H.name}. ${H.lord} holds it for you, sworn.`, 1);
    this.hooks.granted?.(p, null);
    return H;
  }

  // (`person`: a captain being knighted, who becomes the new vassal; knight() below)
  // ---- places to your own blood (specs/V2_2_FAMILIES.md rule 5) ----
  // The grown kin of yours at court, who may be given a place.
  kinAtCourt() {
    const me = lordOf(this, 0);
    // (not those riding with an army or a host: they are not at court)
    return this.people.filter(q => q.alive && q.family === 0 && q.kind === 'kin' && q !== me && isGrown(this, q) && !armyOf(this, q.pid) && !hostOfRider(this, q.pid));
  }
  kinWords(q) { return `your ${relationTo(this, q, lordOf(this, 0))} ${firstName(q.name)}`; }
  // A kin of yours holds a place as a vassal on their own record: loyal, and never in a faction or a rising.
  grantToKin(p, q) {
    if (!q || !this.kinAtCourt().includes(q) || !this.canGrant(p).ok) return null;
    alight(this, q);
    leaveHosts(this, q);
    const v = this.grant(p, null, q);
    if (!v) return null;
    v.temper = 'loyal';
    mark(this, v, PEOPLE_T.kinMark, 'Of your blood', Infinity);
    const mate = v.spouse && this.people.find(o => o.pid === v.spouse);
    if (mate && typeof mate.bornOf === 'number' && mate.bornOf > 0) v.wed = { house: mate.bornOf, at: v.wedAt, spouse: mate.pid };
    this.chron(`Your ${relationTo(this, v, lordOf(this, 0))} ${v.name} was given ${p.name}.`);
    return v;
  }
  // A vassal not of your blood has fallen in a fight (captains.js fates): their places are yours again.
  vassalFell(v, where) { this.vassalDies(v, 'battle', where); }
  // A vassal not of your blood has died (specs/V2_6 rule 7.2): their eldest grown child at their court, or else their
  // husband or wife, takes up their places with the same title and dues; with neither, they are yours to give again.
  vassalDies(v, how = 'age', where = null) {
    const held = holdingsOf(this, v), me = lordOf(this, 0), name = v.name, felt = opinionOf(this, v, me).total;
    const atCourt = q => !!q && q.alive && !q.gone && q !== v && q.side === 0 && q.kind === 'kin' && isGrown(this, q) && !q.hold;
    const heir = this.people.filter(q => atCourt(q) && q.parents?.includes(v.pid)).sort((a, b) => a.born - b.born)[0]
      || [this.people.find(q => q.pid === v.spouse)].filter(atCourt)[0] || null;
    const word = heir ? relationTo(this, v, heir) : null;
    v.alive = false;
    v.died ||= { at: Math.round(this.time), how, ...(where ? { where } : {}) };
    v.hold = null;
    v.gone = true; v.council = false; v.seat = null; v.favours = 0;
    if (v.feud) endFeud(this, v, this.vassals.find(o => o.id === v.feud));
    if (this.faction) this.faction.members = this.faction.members.filter(id => id !== v.id);
    alight(this, v);
    leaveHosts(this, v);
    widow(this, v);
    const places = held.map(p => p.name).join(', '), ended = how === 'age' ? 'has died, full of years' : how === 'sudden' ? 'has died suddenly' : `fell${where ? ` at ${where}` : ''}`;
    const fell = how === 'battle';
    if (heir && held.length) {
      const own = heir.name, k = { n: 0 };
      const nv = makeVassal(this, held[0], heir, { dice: () => roll(this, heir.pid, 800 + k.n++) });
      nv.name = /^(Sir|Dame|Lady|Baron|Baroness|Count|Countess|Duke|Duchess) /.test(own) ? own : `${nv.sex === 'f' ? 'Dame' : 'Sir'} ${own}`;
      Object.assign(nv, { title: v.title || 0, dues: v.dues, levy: v.levy, favours: 0, family: nv.family ?? null });
      // (what they were given is an inheritance, not a gift of yours)
      nv.marks = (nv.marks || []).filter(m => m.text !== `Given ${held[0].name}`);
      nv.memory = nv.memory.filter(m => m.text !== `Given ${held[0].name} by you`);
      for (const p of held) p.vassal = nv.id;
      const n = Math.max(-SUCCESSION_T.carryMax, Math.min(SUCCESSION_T.carryMax, Math.round(felt * SUCCESSION_T.carry)));
      if (n) markOn(this, nv, me, n, n > 0 ? `My ${word} served you well` : `My ${word} died hating you`, SUCCESSION_T.carryFade, { kind: 'carry' });
      recall(this, nv, `Took up ${places} after ${name}`);
      this.log(`${nv.name} takes up ${places} after ${name}.`);
      this.chron(`${name} ${fell ? 'fell' : 'died'}, and ${nv.name} took up ${places}.`);
      this.hooks.herald?.({ house: FACTIONS[0], person: v, title: `${name} ${fell ? 'has fallen' : 'has died'}`, text: `${name} ${ended}. ${nv.name} takes up ${places}.` });
      return;
    }
    let told = false;
    for (const p of held) {
      if (!this.revoke(p, true)) continue;
      const why = `${name} has ${fell ? 'fallen' : 'died'} with no heir. ${p.name} is yours to give again.`;
      told = true;
      this.log(why, 1);
      if (!this.offerRule(p, why)) this.hooks.herald?.({ house: FACTIONS[0], person: v, title: `${name} ${fell ? 'has fallen' : 'has died'}`, text: why });
    }
    if (!told) this.hooks.herald?.({ house: FACTIONS[0], person: v, title: `${name} ${fell ? 'has fallen' : 'has died'}`, text: `${name} ${ended}.` });
  }
  // A lord has died, by arms or by age (specs/V2_6): the heir takes their place (succession.js).
  lordDies(h, how, where = null, by = null) { return succeed(this, h, how, where, { by }); }

  // A captain has died of age: their army takes its next commander.
  captainDies(p) {
    const a = this.armies.find(o => !o.gone && o.riders?.includes(p.pid));
    p.alive = false;
    p.died = { at: Math.round(this.time), how: 'age' };
    alight(this, p);
    leaveHosts(this, p);
    if (a) assignCaptain(this, a);
    if (p.side === 0) this.log(`Captain ${p.name} has died, full of years.`, 1);
  }

  // A kin vassal has died (people.js): their places are yours again, to rule or to give.
  kinDied(v, rel) {
    const held = holdingsOf(this, v), name = firstName(v.name);
    v.gone = true; v.council = false; v.seat = null;
    if (v.feud) endFeud(this, v, this.vassals.find(o => o.id === v.feud));
    let told = false;
    for (const p of held) {
      if (!this.revoke(p, true)) continue;
      const why = `${name} has died. ${p.name} is yours to give again.`;
      told = true;
      this.log(why, 1);
      if (!this.offerRule(p, why)) this.hooks.herald?.({ house: FACTIONS[0], person: v, title: `${name} has died`, text: `Your ${rel} ${why}` });
    }
    if (!told) this.hooks.herald?.({ house: FACTIONS[0], person: v, title: `${name} has died`, text: `Your ${rel} ${v.name} has died, full of years.` });
  }

  grant(p, v = null, person = null) {
    if (!this.canGrant(p).ok) return null;
    const favour = this.grantFavour(p);
    const { men, eco } = this.stopRunning(p);
    if (v) {
      if (v.landless) { v.landless = false; mark(this, v, 10, 'Given land again', 2400); }
      mark(this, v, favour, `Given ${p.name}`, Infinity);
      recall(this, v, `Given ${p.name} by you`);
    } else v = makeVassal(this, p, person, { favour });
    p.vassal = v.id;
    diplomacyFrom(this, 0, 'vassal', v.pid, 'a vassal given a place');
    // A vassal comes with a household to hold the place, however few you left there.
    const need = Math.min(30, 12 + Math.round(eco.pop / 8)) - headcount(men);
    if (need > 0) p.garrison.push(unit('spear', need, `Household of ${v.name.split(' ').at(-1)}`));
    this.log(`You have given ${p.name} to ${v.name}.`);
    this.hooks.granted?.(p, v);
    return v;
  }

  // Takes a village back from its vassal. It stands as you left it, with what the vassal
  // built since laid out around your streets. The other vassals take note.
  revoke(p, quiet = false) {
    const v = vassalOf(this, p);
    if (!v || p.owner !== 0) return false;
    const e = p.eco, men = p.garrison;
    const town = this.makeTown(p, { villagers: Math.min(80, Math.round(e.pop)), retinue: false, stock: stores(e) });
    layPlace(town, p, 0);
    p.mem = null;
    grownLevels(town, e);
    p.eco = null;
    p.vassal = null;
    if (men.length) town.addTroops(men, this.angle(p, p.links[0]));
    recall(this, v, `${p.name} was taken back by you`);
    if (quiet) return true;
    const left = !holdingsOf(this, v).length;
    // (a prisoner stripped of everything waits, landless, to be let out or sent away)
    if (left && v.prison) v.landless = true;
    else if (left) { v.gone = true; v.council = false; v.seat = null; recall(this, v, 'Left your service, landless'); }
    mark(this, v, -30, `You took ${p.name} back`, 2400);
    for (const o of living(this)) if (o !== v) mark(this, o, -12 * harmWeight(v), `You took ${p.name} from ${v.name}`, 1800);
    this.log(`You have taken ${p.name} back from ${v.name}.${left && !v.prison ? ` It was all they held: ${v.name} has left your service for good.` : ''}`, 1);
    return true;
  }

  // Who holds a place you may look round but not run: a knight vassal of yours, or a house sworn to you.
  overseer(p) {
    if (!p?.eco || p.town) return null;
    if (p.owner === 0) return vassalOf(this, p);
    return this.sworn(p.owner) ? FACTIONS[p.owner] : null;
  }

  // A look round a vassal's village, read-only: laid out from his tally on your
  // remembered streets, and that layout kept as the place's own (the layout rule), so
  // what you saw is what you get back if you ever take it back. The village itself goes on
  // being run as numbers; the town returned here is a picture of it, thrown away after.
  viewTown(p) {
    const v = this.overseer(p), e = p.eco;
    if (!v || !e) return null;
    const keep = { town: p.town, heightAt: p.heightAt, trees: p.trees, garrison: p.garrison, aiClock: p.aiClock, pruneClock: p.pruneClock, onRoad: p.onRoad };
    const town = this.makeTown(p, { villagers: Math.min(80, Math.round(e.pop)), retinue: false, stock: stores(e) });
    const look = { town, heightAt: p.heightAt, trees: p.trees, onRoad: p.onRoad };
    Object.assign(p, keep);
    layPlace(town, p, 0);
    grownLevels(town, e);
    if (!e.walling) p.mem = remember(town, 0, this.time);
    town.battle.pauseWallConstruction = true; town.wallRevision = p.wallRevision || 0;
    if (keep.garrison.length) town.addTroops(keep.garrison.map(u => ({ ...u })), this.angle(p, p.links[0]));
    Object.assign(town, { readOnly: v, purse: { gold: Math.round(v.gold) }, flagColor: v.color, event: () => {},
      onFall: () => {}, onRebel: () => {}, onMilestone: () => {}, hallRule: () => 'Not your village', greatRule: () => 'Not your village' });
    return look;
  }

  // What you can do for or to a vassal, from the place panel.
  // arg: a place (grant, revoke, arms) or a council seat (seat); see vassals.js interact.
  // Every dealing with a vassal, from the map panel and the Realm screen. A refusal always
  // says why, on screen (the caller shows .text) and in the console.
  vassalAct(v, act, arg) {
    const r = this.dealWith(v, act, arg);
    stale(this);
    if (!r.ok) console.warn(`[vassals] ${v?.name || 'no vassal'}, ${act}: ${r.text}`);
    return r;
  }

  dealWith(v, act, arg) {
    if (!v || v.gone) return { ok: false, text: 'They are no longer your vassal' };
    const me = FACTIONS[0];
    // (from the dungeon: let out, sent away, or their places taken back)
    if (v.prison && !['pardon', 'banish', 'revoke'].includes(act)) return { ok: false, text: `${v.name} is in your dungeon` };
    if (act === 'gift') return giftPerson(this, v.pid);   // (the one gift: court.js)
    if (act === 'ward') return demandWard(this, v);
    const done = interact(this, v, act, arg);
    if (done) return done;
    if (act === 'dues+' || act === 'dues-' || act === 'levy+' || act === 'levy-') {
      const k = act.startsWith('dues') ? 'dues' : 'levy', up = act.endsWith('+');
      const was = v[k];
      v[k] = Math.max(0, Math.min(2, v[k] + (up ? 1 : -1)));
      if (v[k] === was) return { ok: false, text: `${k === 'dues' ? 'Dues' : 'Levies'} are as ${up ? 'heavy' : 'light'} as they go` };
      // Raising what they owe stings for a while on top of the standing grievance, unless
      // they owe you a favour.
      let text;
      if (up && v.favours > 0) { v.favours--; text = `${v.name} accepts it: they owed you.`; }
      else if (up) mark(this, v, -6, 'You raised what is owed', 900);
      recall(this, v, `${k === 'dues' ? 'Dues' : 'Levies'} set to ${(k === 'dues' ? DUES : LEVIES)[v[k]].name.toLowerCase()}`);
      return { ok: true, text };
    }
    // Their feud: side with one, or pay them both to make peace.
    const foe = v.feud && this.vassals.find(o => o.id === v.feud);
    if (act === 'judge' && foe) {
      betray(this, lordOf(this, 0), foe);   // (judging against a friend betrays them)
      mark(this, v, 15, `You judged for them against ${foe.name}`, 2400);
      markOn(this, foe, lordOf(this, 0), -20, `You judged for ${v.name} against them`, 2400, { slight: true });
      makeRivals(this, foe, v, `since you judged between them`);
      recall(this, v, `You judged their feud with ${foe.name} in their favour`);
      recall(this, foe, `You judged their feud with ${v.name} against them`);
      endFeud(this, v, foe);
      owe(this, v, `judging their feud with ${foe.name} for them`);
      return { ok: true, text: `You judge for ${v.name}. ${foe.name} goes home angry.` };
    }
    if (act === 'reconcile' && foe) {
      if (me.gold < RECONCILE) return { ok: false, text: `Needs ${RECONCILE} gold` };
      me.gold -= RECONCILE;
      for (const [a, b] of [[v, foe], [foe, v]]) { mark(this, a, 5, `You made their peace with ${b.name}`, 1200); recall(this, a, `Reconciled with ${b.name} at your table`); }
      endFeud(this, v, foe);
      endRivalry(this, v, foe);
      return { ok: true, text: `${v.name} and ${foe.name} shake hands at your table.` };
    }
    if (act === 'judge' || act === 'reconcile') return { ok: false, text: `${v.name} has no feud to settle` };
    return { ok: false, text: `No such dealing: ${act}` };
  }

  // A grown kin of yours at court takes a seat on your council, or leaves it (V2-3 K2). They never refuse you.
  seatKin(p, key) {
    const no = text => ({ ok: false, text });
    if (!this.kinAtCourt().includes(p)) return no(`${p?.name || 'They'} cannot sit on your council: only grown kin of yours at court`);
    if (!SEATS[key]) return no(`No such council seat: ${key}`);
    const was = seatHolder(this, key);
    if (was === p) return no(`${p.name} is your ${SEATS[key].name.toLowerCase()} already`);
    if (was) { was.council = false; was.seat = null; mark(this, was, -10, 'Put off your council', 1200); recall(this, was, `Put off your council for ${p.name}`); }
    p.council = true; p.seat = key;
    recall(this, p, `Made your ${SEATS[key].name.toLowerCase()}`);
    stale(this);
    return { ok: true, text: `${p.name} is your ${SEATS[key].name.toLowerCase()} now${was ? `, in place of ${was.name}` : ''}.` };
  }
  unseatKin(p) {
    if (!p?.council) return { ok: false, text: `${p?.name || 'They'} has no seat on your council` };
    p.council = false; p.seat = null;
    mark(this, p, -10, 'Put off your council', 1200);
    recall(this, p, 'Put off your council');
    stale(this);
    return { ok: true, text: `${p.name} leaves your council.` };
  }

  // You may end a friendship the way a house lord does (ties.js F1a): openly, and your war on them waits.
  insultByYou(h) {
    const L = lordOf(this, h), me = lordOf(this, 0);
    if (!L || !friends(this, L, me)) return { ok: false, text: `${FACTIONS[h]?.lord || 'They'} is no friend of yours` };
    insult(this, me, L);
    this.dip[h].youInsulted = this.time;
    stale(this);
    return { ok: true, text: `You have insulted ${L.name} before your court.` };
  }

  // Out of your dungeon, landless and grateful, until you give them a village.
  pardon(v) {
    if (!v?.prison) return false;
    v.prison = false;
    v.landless = !holdingsOf(this, v).length;
    v.marks = v.marks.filter(m => m.n > 0);
    mark(this, v, 25, 'Pardoned by you', 3600);
    recall(this, v, 'Pardoned and let out of your dungeon');
    for (const o of living(this)) if (o !== v) mark(this, o, 5, `You pardoned ${v.name}`, 1200);
    this.log(`You pardon ${v.name}${v.landless ? ', who waits at your court for land' : ', who goes home to their lands'}.`);
    return true;
  }

  // The faction's demand, answered. Yes: light dues and levies for every member (or, if
  // they already pay light, nothing more can be given and they go free). No: they rise,
  // and their villages declare themselves free of you.
  factionAnswer(yes) {
    const F = this.faction;
    if (!F) return;
    const vs = F.members.map(id => this.vassals.find(o => o.id === id)).filter(v => v && !v.gone && !v.prison);
    this.faction = null;
    // A different king (vassals.js claimant): giving way means light dues and an ally in their king's house;
    // refusing sends their villages over to that house, which goes to war on you.
    const c = F.demand === 'king' && F.claimant != null && FACTIONS[F.claimant]?.alive ? F.claimant : null, K = c != null && FACTIONS[c];
    if (yes && c != null) {
      const d = this.dip[c];
      for (const v of vs) { v.dues = 0; v.levy = 0; v.refusing = false; mark(this, v, 10, 'You gave in to the faction', 2400); recall(this, v, `Won light dues from you, and ${K.name} as your ally`); }
      const gift = kingGift(this), peace = !this.atWar(0, c);
      if (peace) { FACTIONS[0].gold -= gift; K.gold += gift; d.allied = true; sway(this, c, 15, 'Made your ally by your vassals'); this.chron(`You allied with ${K.name} at your vassals' demand.`); }
      this.log(`You give way: ${vs.map(v => v.name).join(', ')} pay light dues and send light levies${peace ? `, ${K.name} is your ally, and you send it ${gift} gold` : ''}.`, 1);
      return;
    }
    if (yes && (F.demand === 'dues' || F.demand === 'king')) {
      for (const v of vs) { v.dues = 0; v.levy = 0; v.refusing = false; mark(this, v, 10, 'You gave in to the faction', 2400); recall(this, v, 'Won light dues from you with the faction'); }
      this.log(`You give way: ${vs.map(v => v.name).join(', ')} pay light dues and send light levies.`, 1);
      return;
    }
    for (const v of vs) {
      for (const p of holdingsOf(this, v)) {
        // A titled lord who rises draws twice the men to their banner (vassals.js TITLED).
        if (!yes && v.title) for (const u of p.garrison || []) u.count *= TITLED.faction;
        p.vassal = null; p.owner = c ?? null; p.since = this.time; p.free = c != null ? null : v.name;
        sweepCaptives(this);
      }
      v.gone = true; v.council = false; v.seat = null;
      v.rebel = !yes;
      recall(this, v, yes ? 'Released from your service' : 'Rose against you');
    }
    for (const o of living(this)) mark(this, o, yes ? -5 : 8, yes ? 'You let the faction go' : 'Stood by you when others rose', 2400);
    if (c == null) this.log(yes ? `${vs.map(v => v.name).join(', ')} hold their villages free of you now.` : `${vs.map(v => v.name).join(', ')} have risen against you! Their villages are free of you; take them back by force.`, 1);
    this.chron(yes ? `${vs.map(v => v.name).join(', ')} were let go from your service.` : `${vs.map(v => v.name).join(', ')} rose against you.`);
    if (c != null) {
      this.chron(`${vs.map(v => v.name).join(', ')} swore to ${K.name} as their king.`);
      this.log(`${vs.map(v => v.name).join(', ')} hold their villages for ${K.name} now, and ${K.name} goes to war on you.`, 1);
      this.dip[c].allied = false; swayTo(this, c, 0, 'Named king by your vassals', 600, true);
      this.declareWar(c, 0);
    }
    if (!yes) this.hooks.herald?.({ house: { name: vs[0]?.name || 'Your vassals', color: vs[0]?.color || '#8a6a3a' }, title: 'Your vassals rise', text: `${vs.map(v => v.name).join(', ')} refuse you as their lord. Their villages stand against you now.` });
  }

  // ---- spies ----
  // A spy walks in as a pedlar and comes back with what the place holds: its people,
  // buildings, stores and garrison, as they were that day. Walls and soldiers make it
  // harder; a spy who is caught angers the lord whose place it is.

  spyCost(p) { return 40 + (p.seat !== undefined ? 30 : 0) + (p.kind === 'crown' ? 60 : 0); }
  spyRisk(p) {
    const w = p.eco?.walls;
    const risk = Math.min(0.6, 0.12 + (w === 'stone' ? 0.15 : w === 'wood' ? 0.06 : 0) + (p.eco?.focus === 'military' ? 0.08 : 0) + (p.seat !== undefined ? 0.1 : 0)
      + (p.owner !== 0 && conclaveOf(this, p.owner) ? SCHOOL_T.spyGuard : 0));
    return risk * (conclaveOf(this, 0) ? SCHOOL_T.spyRisk : 1);
  }
  canSpy(p) {
    if (!p.seen || p.owner === 0 || p.town || !p.eco?.buildings) return { ok: false, why: 'Nothing to spy on there' };
    if (this.spies.some(s => s.at === p.id)) return { ok: false, why: 'A spy is on the way' };
    if (FACTIONS[0].gold < this.spyCost(p)) return { ok: false, why: `Needs ${this.spyCost(p)} gold` };
    return { ok: true };
  }
  sendSpy(p) {
    if (!this.canSpy(p).ok) return false;
    FACTIONS[0].gold -= this.spyCost(p);
    const from = this.home && this.home.owner === 0 ? this.home : p;
    const secs = (25 + Math.hypot(p.x - from.x, p.z - from.z) * 0.25) * (conclaveOf(this, 0) ? SCHOOL_T.spyTime : 1);
    this.spies.push({ at: p.id, back: this.time + secs });
    this.log(`A spy sets out for ${p.name} dressed as a pedlar: expect word in about ${Math.max(1, Math.round(secs / 60))} minute${secs >= 90 ? 's' : ''}.`);
    return true;
  }
  tickSpies() {
    for (const s of this.spies.filter(s => s.back <= this.time)) {
      this.spies.splice(this.spies.indexOf(s), 1);
      const p = this.byId[s.at];
      if (!p || !p.eco?.buildings || p.owner === 0) continue;
      if (this.rand() < this.spyRisk(p)) {
        this.log(`Your spy was caught in ${p.name}.`, 1);
        if (p.owner !== null && this.dip?.[p.owner]) { sway(this, p.owner, -10, 'Caught your spy'); this.meet(p.owner); }
        continue;
      }
      p.intel = report(p, this.time);
      if (conclaveOf(this, 0)) p.intel.riders = riderLines(this, p);
      const r = p.intel, rich = ['poor', 'modest', 'rich'][r.wealth];
      this.hooks.sound?.('quill'); // audio
      this.log(`Your spy is back from ${p.name}: a ${rich} place, stores worth about ${worth(r.stock, r.gold)} gold, ${r.men} men.`);
    }
  }

  // Your taxes, from what each village has built (Town.taxBase) and its market's dues, at its
  // rate and mood; more in fords and the royal seat; vassals send a share of theirs.
  // Tax gold a second from one of the villages you run: the tithe and your steward add to it.
  taxOf(p) {
    const t = p.town;
    if (!t) return 0;
    const m = this.taxMultipliers(p);
    return (t.taxBase + m.dues) / 60 * t.taxRate * m.kind * m.tithe * m.steward * m.lord;
  }
  // What multiplies a village's tax beyond its own rate, for the HUD's breakdown to read too.
  taxMultipliers(p) {
    return { dues: this.duesOf(p), kind: KINDS[p.kind].gold, tithe: decreed(this, 'tithe') ? 1.25 : 1, steward: 1 + seatPower(this, 'steward'), lord: this.lordAt() === p ? stewardTax(this) : 1 };
  }
  // A market's dues: a share of the trade done there (economy.js noteTrade), gold a minute.
  duesOf(p) {
    const market = p.town ? p.town.buildings.some(b => b.kind === 'market' && b.state === 'active') : !!p.eco?.buildings?.market;
    return market ? MARKET_DUES * (p.tradeRate || 0) : 0;
  }

  collectTaxes(dt) {
    const me = FACTIONS[0];
    for (const p of this.pois) {
      if (p.owner !== 0 || !p.town || p.town.hostile) continue;
      // What its market sold since the last tick (Town.earned) is trade done there.
      const sold = p.town.earned || 0;
      noteTrade(p, Math.max(0, sold - (p.soldSeen ?? sold)));
      p.soldSeen = sold;
      settleTrade(p, dt);
      me.gold += dt * this.taxOf(p);
    }
    for (const h of FACTIONS) if (this.dip?.[h.index]?.vassal && h.alive) { const n = Math.min(h.gold, dt * VASSAL_TRIBUTE / 60); h.gold -= n; me.gold += n; }
  }

  updateTown(p, dt) {
    const t = p.town, b = t.battle;
    b.step(dt);
    t.update(dt);
    p.aiClock -= dt;
    if (p.aiClock <= 0) {
      p.aiClock = 1;
      t.thinkAttackers();
      // With nobody watching, the garrison turns out against attackers by itself.
      if (t.underAttack && this.hooks.watching() !== p) {
        if (t.hostile && b.walls.structures().some(s => s.side === 1 && s.state === 'up')) thinkSiegeAttack(b, 0);
        // (not the militia, and not the village's own foot soldiers: their sorties, falling back and
        // return are the village's own rules, economy.js thinkDefenders. The AI's regiments run
        // ahead of the militia they should lead, and a retinue sent out so died to a man.)
        else thinkAI(b, 0, { start: 0, regs: b.regs.filter(r => !r.T.militia && (b.shoots(r) || r.T.engine || t.hostile)) });
      }
    }
    p.pruneClock -= dt;
    if (p.pruneClock <= 0) { p.pruneClock = 30; b.prune(); }
    if (p.owner === 0 && this.hooks.watching() !== p) govern(t, dt);
    if (p.falling) this.fall(p);
    if (t.hostile) this.checkStorm(p);
  }

  // How hard a place would be to take, in the same units as power().
  defence(p) {
    // (a house reckons a walled place as its host would meet it, with no engines: they bring
    // a siege train only against you)
    if (!p.town) return power(p.garrison) * this.defenceBonus(p) * (walledPlace(p) ? WALLED : 1);
    const regs = p.town.garrison();
    return regs.reduce((n, r) => n + r.alive * value(r.T.key), 0) + 25 + p.town.population * 0.3;
  }
}

export function unit(key, count, name) { return { key, count, name }; }
// Regiments that fought and lived through a storm or the fall of a village have one more battle to their name
// (your own in a village learn by economy.js blooded).
const foughtOn = regs => { for (const r of regs) if (r.fought && !r.disbanded && r.alive > 0 && !r.T.militia && !r.T.engine) { r.fought = false; r.battles = (r.battles || 0) + 1; } };

// Your regiments still standing at the end of a storm, as an army's units (a captain riding with one is no man of its ranks).
const stormers = b => b.regs.filter(r => r.side === 0 && !r.gone && !r.T.person)
  .map(r => ({ key: r.T.key, count: r.soldiers.filter(s => s.alive && !s.gone && !s.captain).length, name: r.name, levy: r.levy || null, retinue: !!r.retinue, xp: r.xp || 0, elite: !!r.elite, ...carry(r) })).filter(manned);

// A stormed place's militia still alive, run off or not.
const militiaLeft = b => b.regs.filter(r => r.side === 1 && r.T.militia).reduce((n, r) => n + r.soldiers.filter(s => s.alive && !s.captain).length, 0);

// An army as you can make it out (updateVision's a.know): its name and size close up, its
// name and a rough size in the middle distance, at the edge only that an army is there.
export const roughly = n => (n < 100 ? Math.max(10, Math.round(n / 10) * 10) : Math.round(n / 50) * 50);
export function seenAs(a) {
  const know = a.side === 0 ? 3 : a.know ?? 3, men = headcount(a.units);
  return { know, name: know >= 2 ? a.name : 'An army', men: know >= 3 ? `${men}` : know === 2 ? `about ${roughly(men)}` : '' };
}

// What each rank brings (the crown has its own moment).
const RANKS = {
  Lord: { title: 'a lord', tools: 'You may give villages to vassals to run for you, lay out whole quarters from town templates, muster a host from all your places, and drill veterans at a barracks into serjeants and yeoman archers.',
    trouble: 'Vassals have minds of their own: watch what they think of you.' },
  Count: { title: 'a count', tools: 'Your villages with a strong keep may raise a knights\' hall for elite men.',
    trouble: 'The great houses take you seriously now, and a slighted vassal may stop paying.' },
  Duke: { title: 'a duke', tools: 'Half the realm looks to you; the crown is within reach.',
    trouble: 'Every house measures itself against you now.' },
};

// The north fights in great numbers, with heavy foot and horse when the battle code has them.
function northGarrison(p, rand) {
  const k = { pass: 3.2, warcamp: 2.2, castle: 1.6 }[p.kind] || 0.8;
  const n = x => Math.round(x * k * (0.8 + rand() * 0.4));
  const heavy = TYPES.maa ? 'maa' : 'sword', horse = TYPES.lightcav ? 'lightcav' : 'cav';
  return [unit('spear', n(60), 'Northern spears'), unit(heavy, n(40), 'Northern axemen'), unit('archer', n(30), 'Northern bows'), unit(horse, n(16), 'Northern riders')];
}

// What a house's workshops turn out, by its lord's bent.
function pickKind(h, r, time) {
  const has = k => !!TYPES[k];
  const late = time > 900;
  const mix = {
    raider: ['spear', 'archer', has('lightcav') ? 'lightcav' : 'cav', 'sword'],
    builder: ['spear', 'archer', 'spear', 'sword'],
    turtler: ['spear', has('crossbow') ? 'crossbow' : 'archer', 'archer', 'spear'],
    schemer: ['spear', 'archer', 'sword', 'spear'],
    // Men-at-arms and knights come only from a knights' hall, for every house (trainAt).
    merchant: ['spear', has('crossbow') ? 'crossbow' : 'archer', 'sword', 'sword'],
    hothead: ['spear', 'cav', 'cav', 'sword'],
  }[h.trait] || ['spear', 'archer', 'sword', 'spear'];
  const k = mix[Math.floor(r * mix.length)];
  return k === 'cav' && !late && h.trait !== 'hothead' && h.trait !== 'raider' ? 'spear' : k;
}

// Folds arriving units into a garrison, filling regiments of the same kind first.
// How much further a place of yours sees for its watchtowers (only the best three count).
export const placeSight = p => SIGHT.place + lookouts(p);
function lookouts(p) {
  if (!p.town) return 0;
  return p.town.buildings.filter(b => b.kind === 'watchtower' && b.state === 'active')
    .map(b => b.B.sight * (1 + 0.3 * ((b.level || 1) - 1))).sort((a, b) => b - a).slice(0, 3)
    .reduce((n, r, i) => n + r / (i + 1), 0);
}

// Men in different armour stay in different regiments (one level to a regiment).
const sameGear = (a, b) => { const x = gearOf(a), y = gearOf(b); return x.armour === y.armour && x.shield === y.shield; };
const gearFields = u => ({ ...(u.armour !== undefined || u.shield !== undefined ? gearOf(u) : {}), ...(u.battles ? { battles: u.battles } : {}), ...(u.xp ? { xp: u.xp } : {}), ...(u.elite ? { elite: true } : {}), ...(u.levy ? { levy: u.levy } : {}), ...(u.retinue ? { retinue: true } : {}), ...marks(u) });

export function mergeInto(garrison, units) {
  for (const u of units) recruit(garrison, u.key, u.count, u.name, null, gearFields(u));
}

export function recruit(garrison, key, n, name, house, gear = {}) {
  // (a named regiment is one regiment whatever its size: it is never cut in two by the usual size)
  const size = gear.called ? Infinity : TYPES[key]?.count || 40;
  const like = { key, ...gear };
  while (n > 0) {
    let g = garrison.find(u => u.key === key && u.count < size && sameGear(u, like) && !!u.elite === !!gear.elite && (u.levy || null) === (gear.levy || null) && !!u.retinue === !!gear.retinue && sameCall(u, gear));
    if (!g) garrison.push(g = { ...unit(key, 0, name || `${house ? house.short + ' ' : ''}${(TYPES[key]?.name || key).toLowerCase()}`), ...gear, xp: 0 });
    const k = Math.min(n, size - g.count);
    if (gear.battles) g.battles = Math.max(g.battles || 0, gear.battles);
    // Fresh men dilute a regiment's experience; veterans joining raise it.
    if (gear.xp || g.xp) g.xp = Math.round(((g.xp || 0) * g.count + (gear.xp || 0) * k) / Math.max(1, g.count + k) * 10) / 10;
    g.count += k;
    n -= k;
  }
}

// Takes roughly `want` strength out of a garrison, a slice of each regiment.
// The regiments a village keeps as its guard when the banners are called: those that
// must stay (on the walls, militia, broken), then the fewest extra men that make up
// `guard`, regiments being sent whole. `all` comes sorted best-to-keep first (bows and
// spears before horse); a large garrison simply keeps in that order.
export function guardOf(all, guard) {
  const keep = new Set(all.filter(c => c.stays));
  let need = guard - [...keep].reduce((n, c) => n + c.men, 0);
  const rest = all.filter(c => !c.stays);
  if (need <= 0) return keep;
  if (rest.length > 12) { for (const c of rest) if (need > 0) { keep.add(c); need -= c.men; } return keep; }
  let best = null, bestMen = Infinity;
  for (let m = 1; m < 1 << rest.length; m++) {
    let men = 0;
    for (let i = 0; i < rest.length; i++) if (m & 1 << i) men += rest[i].men;
    if (men >= need && men < bestMen) { best = m; bestMen = men; }
  }
  rest.forEach((c, i) => { if (best === null || best & 1 << i) keep.add(c); });
  return keep;
}

export function takeUnits(garrison, want) {
  const total = power(garrison);
  if (want <= 0 || total <= 0) return [];
  const f = Math.min(1, want / total);
  const out = [];
  for (const g of garrison) {
    const k = Math.round(g.count * f);
    if (k < 3) continue;
    g.count -= k;
    const part = { ...unit(g.key, k, g.name), ...gearFields(g) };
    splitName(g, part);
    out.push(part);
  }
  for (let i = garrison.length - 1; i >= 0; i--) if (!manned(garrison[i])) garrison.splice(i, 1);
  return out;
}
