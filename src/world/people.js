// One kind of person (specs/V2_1_CHARACTERS.md). Every person in the world is one record in one list, w.people, in the order
// they were made; w.personId is the next pid. A captain's or vassal's record IS the person: it keeps its own `id` (the
// captain or vassal number that armies, places and feuds point at) and every field it had. `pid` is the person, `kind` what
// they are now; w.captains and w.vassals are views of the one list (world.js). A person enters the world by addPerson only.
//
// A person held has `hold` ({ by, at, since, askedAt, kind, movedAt, until? }, captains.js takeCaptive) and one mending
// `hurtUntil`, the same for everyone. Still kept on the house: H.mourning. Nothing here draws a random number: a seed
// makes the world it did.
//
// Succession (specs/V2_6_DEATH_AND_SUCCESSION.md): each person of a great family but yours has a `leaning`, and the
// house's temper (H.trait) is a copy of its lord's, written by setHouseLord alone. Captains and vassals age too. What
// happens at a lord's death is world/succession.js (it needs the opinion model, which reads this file).
//
// Families (specs/V2_2_FAMILIES.md) are here too: each great house, yours included, is a family of named people who are
// born, marry, grow up and die. Family rolls use a hash of the seed and the person's pid (roll), never w.rand.
//
// Only pure tables are imported: world/saveslots.js uses this to bring old saves up, on the front page too. What needs the
// rest of the game (a dead lord, a dead kin vassal's villages) is a World method the tick calls.

import { GRUDGES } from './opinion-table.js';

// ('folk': a villager the game saw do something, folk.js. Not a character: he holds no opinions, is held in none, and
// no view of characters lists him.)
// ('mage': a villager the Academy has made one, world/mages.js. The magic block, not the kind, is what makes a mage.)
export const PERSON_KINDS = ['lord', 'captain', 'vassal', 'sellsword', 'kin', 'folk', 'mage'];
export const FAMILY_FIELDS = ['born', 'span', 'family', 'spouse', 'parents', 'bornOf'];   // (null for those of no great family)

// Every number death and succession live by (drafts, specs/V2_6_DEATH_AND_SUCCESSION.md).
export const SUCCESSION_T = {
  guardWarn: 0.25,                // a lord's regiment under this share of its starting men: the battle warns once
  // What becomes of a lord after a fight, as [end, chance, else] by what happened and whether their side held the field
  // ('down': their guard dead to the last man). Others are RIDE_T.fate's.
  lordFate: {
    down: { held: ['killed', 0.3, 'hurt'], beaten: ['killed', 0.5, 'taken'] },
    hurt: { held: ['hurt', 1, 'hurt'], beaten: ['taken', 0.9, 'hurt'] },
    standing: { held: null, beaten: ['taken', 0.5, 'unharmed'] },
  },
  settledLoss: 0.5,               // in a fight settled by numbers a lord is down only when their side lost this share or more,
  resolvedDownLord: 0.1,          // and then with this chance times the loss share
  carry: 0.25,                    // share of an opinion of the dead lord carried to the heir
  heirCarry: 0.25,                // share of the dead lord's opinions the heir takes up
  carryMax: 10, carryFade: 1800,  // most a carried reason is worth; seconds it takes to fade
  stranger: 8, strangerFade: 2400,   // a cousin from the cadet line, a stranger to all
  graceFull: 600, graceHalf: 300, graceQuarter: 300,   // a vassal's grace after a succession, three steps one after another (the creator)
  graceHalfShare: 0.5, graceQuarterShare: 0.25,        // the share of their fall added back in the second and third steps
  childLord: 5,                   // vassals' mark while a child holds the lordship
  loyaltyFade: 1200,              // seconds over which loyalty to the old lord (for what was given) fades to nothing
  sameLeaning: 0.5,               // an heir takes after a parent; else one of the others by leanWeights
  leanWeights: { raider: 1, builder: 1, turtler: 1, schemer: 1, merchant: 1, hothead: 1 },
  mournBattle: 900,               // seconds a house mourns a lord who died by arms
  captainAge: [20, 38], vassalAge: [24, 50],   // years when made
};
export const LEANINGS = Object.keys(SUCCESSION_T.leanWeights);

// Every number a family lives by (drafts, specs/V2_2_FAMILIES.md).
export const PEOPLE_T = {
  ADULT: 16,                      // years at which a child is grown
  CHILDHOOD: 1500,                // seconds of play from birth to grown
  ADULT_YEAR: 600,                // seconds of play an adult takes to age a year
  bands: [4, 16, 30, 55],         // where child, young, grown and old begin (under the first: an infant)
  life: { youth: 20 },            // under this a grown child is told as a youth, after it as grown, from 30 as in their prime
  lordAges: { player: 30, varn: 40, carrow: 55, stonemere: 70, wyndham: 35, penhallow: 50, dunmore: 22 },   // from the portrait briefs
  heirLordAge: [18, 26],          // a "Young" lord found in an old save: their age today, if the fallen lord's years allow
  elderChance: 0.4,               // a living parent of a house's lord at the start
  elderGap: [22, 30],             // how much older than the lord
  elderMax: 75,                   // no living parent if even the youngest would be older than this
  wedFrom: 25,                    // a lord this old may start the campaign wed, and a house's steward seeks them a match
  wedUntil: 50,                   // the steward seeks no match for a lord older than this
  spouseChance: 0.85,             // a starting spouse
  spouseGap: [-8, 3],             // a spouse's age against their partner's
  spouseMin: 18,
  spouseFromHouse: 0.5,           // a starting spouse born of another great house in the campaign
  children: [0.15, 0.35, 0.3, 0.2],   // chances of 0, 1, 2, 3 starting children of a wed lord
  firstChildAge: [20, 30],        // the eldest is this much younger than the younger parent
  childGap: [2, 5],               // years between children
  siblings: [0.35, 0.45, 0.2],    // chances of 0, 1, 2 brothers and sisters
  siblingGap: [-12, 8],           // their age against the lord's
  siblingMin: 16,
  familyMin: 4, familyMax: 7,     // living members of a house's family at the start
  playerHeirAge: [18, 26],        // your brother or sister at the start
  cousinAge: [30, 45],            // a cousin from the cadet line, when a house has no heir
  kinMark: 15,                    // a kin vassal's lasting "Of your blood"
  lesserMatch: 150,               // gold for a match into a lesser family, the same for everyone
  fertileTo: 46,                  // the wife's age after which no more children (the draft's 42 left old houses childless)
  firstBirth: 480,                // seconds after a wedding before a first child can be due
  birthGap: [720, 1200],          // seconds between one birth falling due and the next
  birthChance: 0.75,
  childrenMax: 4,                 // to a couple
  familyCap: 11,                  // no births in a family this large (living): a match may still add one
  span: [64, 82],                 // the age in years at which a family member dies of age
  firstAgeDeath: 100,             // minutes of play before which nobody dies of age
  ageDeathSpread: [0, 40],        // minutes over which a span raised for that is spread
  mournAge: 600,                  // seconds a house mourns a lord dead of age
};
const T = PEOPLE_T;

// First names, men's and women's: the lists the game already names people by, and more, so a family seldom repeats.
export const MEN = ['Aldric', 'Bennet', 'Corin', 'Dunstan', 'Emeric', 'Garrick', 'Hugh', 'Jory', 'Kester', 'Leofric', 'Merek', 'Osbert',
  'Piers', 'Roland', 'Sewell', 'Tobin', 'Warin', 'Aldous', 'Bertram', 'Cuthbert', 'Drogo', 'Edmund', 'Fulk', 'Godric', 'Hamon', 'Ivo',
  'Jocelin', 'Lambert', 'Miles', 'Nigel', 'Odo', 'Payn', 'Ralf', 'Simon', 'Turold', 'Walter', 'Robert', 'Geoffrey', 'Edwin', 'Stephen',
  'Richard', 'Aldred', 'Baldwin', 'Gilbert', 'Reynard'];
export const WOMEN_NAMES = ['Ada', 'Bryony', 'Elswyth', 'Gunnora', 'Hawise', 'Joan', 'Mabel', 'Alys', 'Beatrix', 'Cecily', 'Edith',
  'Isolde', 'Matilda', 'Petronel', 'Ysolt', 'Wenna', 'Maud', 'Aelis', 'Isabel', 'Eleanor', 'Agnes', 'Margery', 'Sybil', 'Avice', 'Emma',
  'Rosamund', 'Clemence', 'Idony', 'Muriel', 'Sabina', 'Amice', 'Juliana'];
const NORTH_KINGS = ['Hrolf', 'Ulfr', 'Torvald', 'Ketil', 'Eirik', 'Orm', 'Ivar', 'Gunnar', 'Bodvar', 'Steinar'];
export const SURNAMES = ['Hale', 'Brand', 'Ashdown', 'Fletcher', 'Grimsby', 'Holt', 'Kemp', 'Lacy', 'Marsh', 'Norris', 'Oakes', 'Pike',
  'Redmayne', 'Strand', 'Tallis', 'Vance', 'Wolde', 'Yarrow'];

// Surnames of the great and the knighted, as vassals are named (vassals.js); villagers take these and SURNAMES (folk.js).
export const VASSAL_SURNAMES = ['Wren', 'Ashby', 'Colet', 'Dane', 'Ferrers', 'Gale', 'Harcourt', 'Lisle', 'Mallory', 'Neville', 'Orme', 'Pell', 'Quincey',
  'Rook', 'Stour', 'Thorne', 'Vane', 'Warrick', 'Bray', 'Crane'];

// Women's first names, for a name met from outside these lists too (the outlaw kings and the northern jarls).
const WOMEN = new Set([...WOMEN_NAMES, 'Aldith', 'Rohese', 'Madge', 'Moll', 'Skuld', 'Ragna', 'Asa', 'Sigrun', 'Halla', 'Yrsa',
  // (and the north's casters: north.js NORTH_NAMES.f)
  'Groa', 'Ylva', 'Heid', 'Svala', 'Thyra', 'Runa', 'Alfhild', 'Gudrun', 'Hervor', 'Bera', 'Dalla', 'Eydis', 'Freydis', 'Gerd', 'Hild', 'Jorunn', 'Oddny', 'Saga', 'Thora']);
const LADY_TITLES = new Set(['Lady', 'Dame', 'Baroness', 'Countess', 'Duchess']);
const TITLE_WORDS = new Set([...LADY_TITLES, 'Sir', 'Baron', 'Count', 'Duke', 'Lord', 'King', 'Captain', 'Jarl', 'Young', 'Old', 'Grey']);

export function sexOf(name) {
  const words = String(name || '').split(' ');
  if (LADY_TITLES.has(words[0])) return 'f';
  return WOMEN.has(words.find(w => !TITLE_WORDS.has(w))) ? 'f' : 'm';
}

// The fields every person has, keeping any the record already holds.
export function personFields(rec, kind) {
  return {
    kind,
    sex: rec.sex ?? sexOf(rec.name),
    side: rec.side !== undefined ? rec.side : kind === 'vassal' ? 0 : null,
    alive: rec.alive ?? true,
    traits: rec.traits ?? [],
    memory: rec.memory ?? [],
    marks: rec.marks ?? [],   // (what they remember of others, and how it weighs: opinion.js)
    portrait: rec.portrait ?? null,
    fates: rec.fates ?? 0,         // (rolls of what became of them after fights, counted: V2-5b)
    hold: rec.hold ?? null,        // (held: captains.js takeCaptive)
    hurtUntil: rec.hurtUntil ?? 0, // (mending until then)
    upgrades: rec.upgrades ?? [],       // (their honours, in the order taken: honours.js)
    honourPath: rec.honourPath ?? null, // (a path set by hand, and the next honour chosen ahead)
    honourNext: rec.honourNext ?? null,
    ...Object.fromEntries(FAMILY_FIELDS.map(k => [k, rec[k] ?? null])),
  };
}

// The only way a person enters the world. `rec` itself is the person.
export function addPerson(w, rec, kind) {
  Object.assign(rec, personFields(rec, kind), { pid: w.personId });
  w.personId += 1;
  w.people.push(rec);
  return rec;
}

export const personOf = (w, pid) => (pid === undefined || pid === null ? null : w.people.find(p => p.pid === pid) || null);
export function nameOf(w, pid) {
  const p = personOf(w, pid);
  if (!p) console.warn(`[people] nobody has the pid ${pid}`);
  return p?.name ?? '';
}

// A house's lord (h: its number in w.houses). H.lord, the name every view reads, is a copy of the person's, written here
// and nowhere else.
export const lordOf = (w, h) => personOf(w, w.houses[h]?.lordPid);
// The house's temper is its lord's (V2-6 rule 6.3), for every house but yours; H.lord is the name every view reads
// ('You' for yours).
export function setHouseLord(w, h, person) {
  const H = w.houses[h], old = personOf(w, H.lordPid);
  H.lordPid = person.pid;
  H.lord = h === 0 ? 'You' : person.name;
  person.upgrades ||= [];   // (their honours: honours.js)
  if (leans(w, h) && person.leaning) H.trait = person.leaning;
  if (old && old !== person) passGrievances(w, h, old, person);
}
// A house's quarrels are the house's (V2-6 rule 4.1): the grievances the old lord held, and those held about them, are the
// new lord's in full. Every other mark stays with who holds it, about whom it was about (succession.js carries a share).
function passGrievances(w, h, old, heir) {
  const family = pid => personOf(w, pid)?.family === h;
  const kept = (old.marks || []).filter(m => GRUDGES[m.kind] && m.of !== heir.pid && !family(m.of)).map(m => ({ ...m }));
  if (kept.length) heir.marks = [...(heir.marks || []), ...kept];
  for (const p of w.people) {
    if (p === old || p.family === h) continue;
    for (const m of p.marks || []) if (GRUDGES[m.kind] && m.of === old.pid) m.of = heir.pid;
  }
  w.opinionStamp = (w.opinionStamp | 0) + 1;   // (opinion.js: nothing cached stands)
}

// A person given another name (a jarl, an outlaw king: a captain's record made, then named).
export function rename(person, name) {
  person.name = name;
  person.sex = sexOf(name);
  return person;
}

// ==== riding (specs/V2_5_CHARACTERS_IN_ARMIES.md) ====

// Who holds them prisoner (a side), or null. (The three shapes of today: V2-5b makes them one.)
export const held = (w, p) => p?.hold?.by ?? null;
// The place someone held is kept at.
export const heldAt = (w, p) => (p?.hold ? w.byId?.[p.hold.at] ?? null : null);
export const hurtLeft = (w, p) => Math.max(0, (p.hurtUntil || 0) - w.time);
export const armyOf = (w, pid) => w.armies?.find(a => !a.gone && a.riders?.includes(pid)) || null;
export const hostOfRider = (w, pid) => w.hosts?.find(H => H.riders?.includes(pid)) || null;
// The village where they are in a fight just now (a storm of yours, a band at its walls, or waiting in a place under
// attack), or null.
export const fightOf = (w, pid) => w.pois?.find(q => q.town && (q.town.hostile?.riders?.includes(pid) || q.town.attackers?.some(g => g.riders?.includes(pid)) || q.town.underAttack && q.riders?.includes(pid))) || null;
// Free to be sent somewhere: alive, not held, not mending, grown, and riding with nothing.
export const free = (w, p) => !!p && p.alive && !p.gone && held(w, p) === null && !hurtLeft(w, p) && isGrown(w, p) && !armyOf(w, p.pid) && !hostOfRider(w, p.pid) && !fightOf(w, p.pid) && !p.magic?.training;

// ==== families ====

// A number in [0, 1) that is this person's own for purpose k: the seed and their pid, hashed (mulberry32). The world's
// own random stream is never touched.
export function roll(w, pid, k) {
  let t = (((w.seed >>> 0) ^ Math.imul(pid, 2654435761) ^ Math.imul(k, 40503)) + 0x6D2B79F5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const between = (w, pid, k, [a, b]) => a + roll(w, pid, k) * (b - a);
// What a member of a family is good at, for a seat on your council (vassals.js KNACKS; V2-3 K2): theirs from birth.
export const knackFor = (w, pid) => ['figures', 'war', 'tongue'][Math.floor(roll(w, pid, 700) * 3)];
const pickOf = (w, pid, k, list) => list[Math.floor(roll(w, pid, k) * list.length)];
const weighted = (w, pid, k, weights) => { let r = roll(w, pid, k); for (let i = 0; i < weights.length; i++) { r -= weights[i]; if (r < 0) return i; } return weights.length - 1; };
// What each roll is for (k). Births, deaths and matches add their own counts.
const K = { elder: 1, elderWho: 2, elderGap: 3, ofHouse: 4, spouse: 5, spouseAge: 6, spouseHouse: 7, spouseWhich: 8, children: 9, name: 10,
  knack: 700, sex: 11, span: 12, spread: 13, heirAge: 14, lordAge: 15, due: 16, childAge: 20, childSex: 30, childName: 40, siblings: 50, sibAge: 60,
  sibSex: 70, sibName: 80, birth: 100, gap: 200, match: 300, matchAge: 400, matchName: 500, cousin: 600,
  leaning: 61, otherLeaning: 62, parentLeaning: 63, made: 64 };

// ---- age ----

const secondsFor = years => (years < T.ADULT ? years * T.CHILDHOOD / T.ADULT : T.CHILDHOOD + (years - T.ADULT) * T.ADULT_YEAR);
const yearsIn = s => (s < T.CHILDHOOD ? T.ADULT * s / T.CHILDHOOD : T.ADULT + (s - T.CHILDHOOD) / T.ADULT_YEAR);
// When someone of this age now (or at time `at`) was born, and a family member's age in years. Someone of no family
// (born null) is of no known age: a grown man or woman.
export const bornAt = (w, years, at = w.time) => Math.round(at - secondsFor(years));
export const age = (w, p) => (p.born === null || p.born === undefined ? null : yearsIn(w.time - p.born));
export const isGrown = (w, p) => p.born === null || p.born === undefined || age(w, p) >= T.ADULT - 1e-9;
export function band(w, p) {
  const a = age(w, p) ?? 35, [child, young, grown, old] = T.bands;
  return a < child ? 'infant' : a < young ? 'child' : a < grown ? 'young' : a < old ? 'grown' : 'old';
}
// Years are told only of those already grown when the campaign began. A child grows up in 25 minutes while the grown age
// a year in 10, so the years of anyone who was a child then, or born since, would soon stand too close to a parent's (a
// father of 24 with a child of 19: played QC, 2026-11-29). Of them it is told where they are in life, and no number.
export const toldYears = (w, p) => (p.born !== null && p.born !== undefined && p.born <= -T.CHILDHOOD ? Math.floor(age(w, p)) : null);
export function lifeWord(w, p) {
  const a = age(w, p) ?? 35, [babe, child, grown, old] = T.bands;
  return a < babe ? 'a babe' : a < child ? 'a child' : a < T.life.youth ? 'a youth' : a < grown ? 'grown' : a < old ? `in ${p.sex === 'f' ? 'her' : 'his'} prime` : 'old';
}
// Seconds until a child is grown.
export const grownIn = (w, p) => Math.max(0, p.born + T.CHILDHOOD - w.time);

// The age in years at which p dies of age: nobody before firstAgeDeath minutes of the campaign, nor within ten minutes of
// the day an old save is brought up.
function spanFor(w, p) {
  let span = between(w, p.pid, K.span, T.span);
  const floor = Math.max(T.firstAgeDeath * 60, w.time + 600);
  if (p.born + secondsFor(span) < floor) span = yearsIn(floor + between(w, p.pid, K.spread, T.ageDeathSpread) * 60 - p.born);
  return Math.round(span * 100) / 100;
}

// ---- who is who ----

export const firstName = name => String(name).split(' ').find(x => !TITLE_WORDS.has(x)) || name;
export const familyOf = (w, h) => w.people.filter(p => p.alive && p.family === h);
export const isPlayerLord = (w, p) => p.pid === w.houses[0]?.lordPid;
const isLord = (w, p) => p.family !== null && p.family !== undefined && w.houses[p.family]?.lordPid === p.pid;
const sharesParent = (a, b) => a !== b && !!a.parents && !!b.parents && a.parents.some(x => b.parents.includes(x));
const kinByBlood = (a, b) => sharesParent(a, b) || !!a.parents?.includes(b.pid) || !!b.parents?.includes(a.pid);
const greatHouse = H => !!H && !H.bandit && !H.invader;
const eldest = list => list.slice().sort((a, b) => a.born - b.born || a.pid - b.pid);

// Who inherits from house h's lord (null: nobody, and ensureHeir finds a cousin): the lord's children, eldest first, son or
// daughter alike; brothers and sisters; their children; then any of the house's own blood. Married-in spouses never do.
export function heirOf(w, h) {
  const L = lordOf(w, h), mem = familyOf(w, h).filter(p => p !== L);
  const sibs = L ? w.people.filter(p => sharesParent(p, L)) : [];
  const lines = L ? [mem.filter(p => p.parents?.includes(L.pid)), mem.filter(p => sharesParent(p, L)),
    mem.filter(p => sibs.some(s => p.parents?.includes(s.pid)))] : [];
  lines.push(mem.filter(p => p.bornOf === h));
  for (const line of lines) if (line.length) return eldest(line)[0];
  return null;
}
export const isHeir = (w, p) => p.family !== null && p.family !== undefined && heirOf(w, p.family) === p;
// Why the heir is the heir, for a hover.
export function heirReason(w, p) {
  const L = lordOf(w, p.family);
  if (!L) return 'next of the blood';
  if (p.parents?.includes(L.pid)) return 'eldest living child';
  if (sharesParent(p, L)) return 'eldest brother or sister, with no child to inherit';
  if (w.people.some(s => sharesParent(s, L) && p.parents?.includes(s.pid))) return 'child of a brother or sister';
  return 'next of the house\'s blood';
}

// What p is to `ref`: "sister", "son", "wife", "cousin"...
export function relationTo(w, p, ref) {
  const she = p.sex === 'f', say = (f, m) => (she ? f : m);
  if (!ref) return say('kinswoman', 'kinsman');
  if (p === ref) return 'yourself';
  if (ref.spouse === p.pid) return say('wife', 'husband');
  if (ref.parents?.includes(p.pid)) return say('mother', 'father');
  if (p.parents?.includes(ref.pid)) return say('daughter', 'son');
  if (sharesParent(p, ref)) return say('sister', 'brother');
  const by = pid => personOf(w, pid);
  if (ref.parents?.some(x => by(x)?.parents?.includes(p.pid))) return say('grandmother', 'grandfather');
  if (p.parents?.some(x => by(x)?.parents?.includes(ref.pid))) return say('granddaughter', 'grandson');
  if (p.parents?.some(x => { const q = by(x); return q && sharesParent(q, ref); })) return say('niece', 'nephew');
  if (ref.parents?.some(x => { const q = by(x); return q && sharesParent(p, q); })) return say('aunt', 'uncle');
  const mate = p.spouse ? by(p.spouse) : null;
  if (mate && sharesParent(mate, ref)) return say('sister-in-law', 'brother-in-law');
  if (mate?.parents?.includes(ref.pid)) return say('daughter-in-law', 'son-in-law');
  if (p.bornOf === ref.bornOf) return 'cousin';
  return say('kinswoman', 'kinsman');
}

// ---- making family ----

// A first name nobody living in family f bears.
function freeName(w, f, sex, pid, k) {
  const taken = new Set(familyOf(w, f).map(p => firstName(p.name))), all = sex === 'f' ? WOMEN_NAMES : MEN;
  const free = all.filter(n => !taken.has(n));
  return pickOf(w, pid, k, free.length ? free : all);
}
// "Robert Varn" for a great house, "Aelis of Ashford" for yours, "Maud Pike" for a lesser family.
function surnameFor(w, bornOf, pid, k, homeName) {
  if (bornOf === 'lesser') return pickOf(w, pid, k + 1, SURNAMES);
  return bornOf === 0 ? `of ${homeName}` : w.houses[bornOf].short;
}
const homeOf = w => w.houses[0]?.seat?.name || w.home?.name || w.homeName || 'your house';

// A new member of family f. `born`: when; `bornOf`: the house, or 'lesser'; `name` is rolled unless given.
function newKin(w, { f, sex, born, bornOf, parents = null, name = null, k = K.name }) {
  const pid = w.personId;
  const full = name || `${freeName(w, f ?? bornOf, sex, pid, k)} ${surnameFor(w, bornOf, pid, k, homeOf(w))}`;
  const p = addPerson(w, { name: full, side: f, sex, family: f, bornOf, born, parents }, 'kin');
  p.knack = knackFor(w, p.pid);
  p.span = spanFor(w, p);
  p.grown = isGrown(w, p);
  giveLeaning(w, p);
  return p;
}

// A young cousin of house h's blood, of `years`, sent for when a ward must be given and the house has no child of an
// age (court.js giveWard).
export function youngKin(w, h, years) {
  const pid = w.personId, sex = roll(w, pid, K.childSex) < 0.5 ? 'm' : 'f';
  return newKin(w, { f: h, sex, born: bornAt(w, years), bornOf: h, k: K.childName });
}
// A child of a vassal of yours (of no great family), of `years`: written only once one is asked for (court.js
// demandWard).
export function childFor(w, parent, years) {
  const pid = w.personId, sex = roll(w, pid, K.childSex) < 0.5 ? 'm' : 'f';
  const taken = new Set(w.people.filter(p => p.parents?.includes(parent.pid)).map(p => firstName(p.name)));
  const all = sex === 'f' ? WOMEN_NAMES : MEN, open = all.filter(n => !taken.has(n));
  const name = `${pickOf(w, pid, K.childName, open.length ? open : all)} ${parent.name.split(' ').at(-1)}`;
  const p = addPerson(w, { name, side: 0, sex, family: null, bornOf: null, born: bornAt(w, years), parents: [parent.pid] }, 'kin');
  p.knack = knackFor(w, p.pid);
  p.span = spanFor(w, p);
  p.grown = false;
  return p;
}

// ---- leanings (V2-6 rule 6) ----
// A house whose people lean: any great house but yours (not the bandits or the north).
export const leans = (w, h) => h !== null && h !== undefined && h > 0 && !!w.houses[h] && !w.houses[h].bandit && !w.houses[h].invader;
// One of the six, by weight; not `not`.
function rollOther(w, pid, not) {
  const list = LEANINGS.filter(k => k !== not), sum = list.reduce((n, k) => n + SUCCESSION_T.leanWeights[k], 0);
  let r = roll(w, pid, K.otherLeaning) * sum;
  for (const k of list) { r -= SUCCESSION_T.leanWeights[k]; if (r < 0) return k; }
  return list.at(-1);
}
// Gives p the leaning they should have: none for yours or the unfamilied; else, once, rolled from their own pid. A child
// of the house takes after a parent half the time (at the start of a campaign, after the house's first lord); one who
// married in, after their birth house's; from a family of no house, any of the six.
export function giveLeaning(w, p) {
  if (p.family === 0) { delete p.leaning; return; }
  if (!leans(w, p.family) || p.leaning) return;
  const founded = h => (leans(w, h) ? w.houses[h].founded || w.houses[h].trait : null);
  let from = null;
  if (p.bornOf !== p.family) from = founded(p.bornOf);
  else if (p.born > 0 && p.parents) from = personOf(w, p.parents[roll(w, p.pid, K.parentLeaning) < 0.5 ? 0 : 1])?.leaning || founded(p.family);
  else from = founded(p.family);
  p.leaning = from && roll(w, p.pid, K.leaning) < SUCCESSION_T.sameLeaning ? from : rollOther(w, p.pid, from);
}

// ---- the years of those of no family: captains and vassals (rule 7.1) ----
// Born, with their span, if they have none yet: an age rolled in `range` as of time `at`.
export function giveYears(w, p, range, at = w.time) {
  if (p.born !== null && p.born !== undefined) return;
  p.born = bornAt(w, between(w, p.pid, K.made, range), at);
  p.span = spanFor(w, p);
  p.grown = true;
}
// Whether someone of no family ages: a captain or a vassal, but not the outlaws' king, a jarl or a pretender.
export const agesAlone = (w, p) => (p.kind === 'captain' || p.kind === 'vassal') && !p.king && !p.jarl && !(w.crownBid?.stand?.captain === p.id && p.side === w.bandits);

// Two people married: nobody moves here (match() decides who does). `due`: when a first child may be due.
function join(w, a, b, wedAt = w.time, due = null) {
  a.spouse = b.pid; b.spouse = a.pid;
  a.wedAt = b.wedAt = Math.round(wedAt);
  const wife = a.sex === 'f' ? a : b;
  wife.dueAt = Math.round(due ?? wedAt + T.firstBirth + roll(w, wife.pid, K.due) * (T.birthGap[1] - T.birthGap[0]) / 2);
  wife.dueN ||= 0;
}

// The lord who fell before a "Young" one in an old save: their record if the save kept one, else made anew by the name
// the house began with (`w.firstLords`, from the old save's bringing up).
function fallenLord(w, H) {
  const kept = w.people.filter(p => p.kind === 'lord' && p.side === H.index && !p.alive && p.family === null).pop();
  if (kept) return kept;
  const name = w.firstLords?.[H.id] || `Lord ${firstName(H.lord)} ${H.short}`;
  const p = addPerson(w, { name, side: H.index, portrait: H.id && w.firstLords?.[H.id] ? H.id : null }, 'lord');
  p.alive = false;
  return p;
}

// The family of house H at the start of a campaign. In an old save brought up, ages are as at the start, lived on to now;
// where the lord had already fallen, it is the fallen lord's family, and the lord now is their eldest child.
function rollFamily(w, H) {
  const h = H.index, now = lordOf(w, h);
  if (!now || now.family !== null) return;
  const heir = h !== 0 && /^Young /.test(now.name) ? now : null, lord = heir ? fallenLord(w, H) : now;
  const P = lord.pid, other = s => (s === 'f' ? 'm' : 'f');
  const years = T.lordAges[H.id] ?? 40, born = y => bornAt(w, y, 0);
  Object.assign(lord, { family: h, bornOf: h, born: born(years), parents: null });
  lord.span = spanFor(w, lord);
  lord.grown = true;
  // (the first lord's leaning is the house's temper as it was: nothing changes at the start)
  if (leans(w, h)) { H.founded ||= H.trait; lord.leaning = H.trait; }
  if (heir) {
    // (young today, but young enough to be the fallen lord's child)
    const today = Math.min(between(w, P, K.heirAge, T.heirLordAge), Math.max(1, yearsIn(w.time - lord.born) - 18));
    Object.assign(heir, { family: h, bornOf: h, born: bornAt(w, today), portrait: null });
    heir.span = spanFor(w, heir);
    heir.grown = isGrown(w, heir);
    if (leans(w, h)) heir.leaning = H.trait;   // (the lord the house has now)
    lord.died = { at: Math.round(w.time), how: 'battle' };
  }
  // The brothers and sisters' ages first: their parents must be old enough for them all.
  const sibAge = i => Math.max(T.siblingMin, years + between(w, P, K.sibAge + i, T.siblingGap));
  const heirAge = h === 0 ? between(w, P, K.heirAge, T.playerHeirAge) : 0;
  const nSibs = h === 0 ? 0 : weighted(w, P, K.siblings, T.siblings), ages = Array.from({ length: nSibs + T.familyMin }, (_, i) => sibAge(i));

  // Parents, who died before the campaign unless one lives yet; so brothers and sisters share them.
  const elder = h !== 0 && years + T.elderGap[0] <= T.elderMax && roll(w, P, K.elder) < T.elderChance;
  const alive = elder ? (roll(w, P, K.elderWho) < 0.5 ? 'm' : 'f') : null;
  const ours = roll(w, P, K.ofHouse) < 0.5 ? 'm' : 'f';   // which of the two was born to the house
  const elderYears = Math.max(years + between(w, P, K.elderGap, T.elderGap), heirAge + 20, ...ages.map(a => a + 20));
  const parents = ['m', 'f'].map((sex, i) => {
    const q = newKin(w, { f: h, sex, born: born(elderYears + (i ? -2 : 0)), bornOf: h === 0 || sex === ours ? h : 'lesser', k: K.name + 1000 * (i + 1) });
    if (sex !== alive) Object.assign(q, { alive: false, died: { at: 0, how: 'before' } });
    return q.pid;
  });
  lord.parents = parents;

  if (h === 0) {
    const sex = roll(w, P, K.sex) < 0.5 ? 'm' : 'f';
    newKin(w, { f: 0, sex, born: born(heirAge), bornOf: 0, parents: [...parents] });
    return;
  }

  // A husband or wife, perhaps born to another house of the campaign.
  let spouse = null, spouseYears = 0;
  if (heir || (years >= T.wedFrom && roll(w, P, K.spouse) < T.spouseChance)) {
    spouseYears = Math.max(T.spouseMin, years + between(w, P, K.spouseAge, T.spouseGap));
    const others = w.houses.filter(o => greatHouse(o) && o.index !== 0 && o.index !== h);
    const bornOf = others.length && roll(w, P, K.spouseHouse) < T.spouseFromHouse ? pickOf(w, P, K.spouseWhich, others).index : 'lesser';
    spouse = newKin(w, { f: h, sex: other(lord.sex), born: born(spouseYears), bornOf, k: K.name + 3000 });
  }
  // Children, the eldest first; any not yet born when the campaign began are dropped.
  const kids = [];
  if (heir) {
    // The new lord is the eldest; any brothers and sisters are born after them.
    heir.parents = lord.sex === 'm' ? [P, spouse.pid] : [spouse.pid, P];
    const n = weighted(w, P, K.children, T.children);
    for (let i = 0, at = heir.born; i < n; i++) {
      at += between(w, P, K.childAge + i, T.childGap) * T.ADULT_YEAR;
      if (at > w.time) break;
      kids.push({ sex: roll(w, P, K.childSex + i) < 0.5 ? 'm' : 'f', born: Math.round(at), parents: heir.parents, k: K.childName + i * 2 });
    }
  } else if (spouse) {
    const n = weighted(w, P, K.children, T.children), pair = lord.sex === 'm' ? [P, spouse.pid] : [spouse.pid, P];
    let y = Math.min(years, spouseYears) - between(w, P, K.childAge, T.firstChildAge);
    for (let i = 0; i < n; i++) {
      if (i) y -= between(w, P, K.childAge + i, T.childGap);
      if (y <= 0) break;
      kids.push({ sex: roll(w, P, K.childSex + i) < 0.5 ? 'm' : 'f', years: y, parents: pair, k: K.childName + i * 2 });
    }
    const wed = born(kids.length ? kids[0].years + 1 : roll(w, P, K.due) * 6);
    join(w, lord, spouse, Math.min(wed, 0), w.time + between(w, P, K.due, T.birthGap));
  }
  // The lord's brothers and sisters, unwed; then the family is kept to its size.
  const sib = i => ({ sex: roll(w, P, K.sibSex + i) < 0.5 ? 'm' : 'f', years: ages[i], parents: [...parents], k: K.sibName + i * 2 });
  const sibs = Array.from({ length: nSibs }, (_, i) => sib(i));
  // (the living: the lord, or the heir of a fallen one; a living parent; a husband or wife)
  const fixed = 1 + (alive ? 1 : 0) + (spouse ? 1 : 0);
  sibs.sort((a, b) => b.years - a.years);
  while (fixed + kids.length + sibs.length > T.familyMax && sibs.length) sibs.pop();   // the youngest first
  while (fixed + kids.length + sibs.length > T.familyMax && kids.length) kids.pop();
  for (let i = nSibs; fixed + kids.length + sibs.length < T.familyMin && i < ages.length; i++) sibs.push(sib(i));
  for (const c of [...kids, ...sibs]) newKin(w, { f: h, sex: c.sex, born: c.born ?? born(c.years), bornOf: h, parents: c.parents, k: c.k });
  if (heir) {
    // The fallen lord is dead, their husband or wife widowed; the grudge for them says who they were to the heir.
    lord.alive = false;
    lord.spouse = null;
    if (spouse) { spouse.spouse = null; delete spouse.dueAt; }
    for (const g of H.grudges || []) if (g.kind === 'father' && !g.rel) Object.assign(g, { rel: lord.sex === 'f' ? 'mother' : 'father', his: heir.sex === 'f' ? 'her' : 'his' });
  }
}

// Every great house's family, yours first (specs/V2_2_FAMILIES.md rule 4). Safe to call again: a house that has one keeps it.
export function rollFamilies(w) {
  for (const H of w.houses) if (greatHouse(H) && H.alive !== false) rollFamily(w, H);
  for (const H of w.houses) if (greatHouse(H) && H.alive !== false) ensureHeir(w, H.index, true);
}

// A house always has an heir while it stands: with nobody of the blood, a cousin comes from the cadet line.
export function ensureHeir(w, h, quiet = false) {
  const H = w.houses[h], L = lordOf(w, h);
  if (!greatHouse(H) || H.alive === false || !L || L.family !== h || heirOf(w, h)) return heirOf(w, h);
  const pid = w.personId, k = K.cousin;
  const c = newKin(w, { f: h, sex: roll(w, pid, k) < 0.5 ? 'm' : 'f', born: bornAt(w, between(w, pid, k + 1, T.cousinAge)), bornOf: h, k: k + 2 });
  c.cadet = true;   // (nobody of the house's blood was left: a stranger to all, V2-6 rule 5.5)
  if (!quiet) w.chron?.(`A cousin of ${h === 0 ? 'your house' : H.name} comes from the cadet line: ${c.name}.`);
  return c;
}

// ---- marriage ----

export const isFree = (w, p) => !p.hold;
export const canWed = (w, p) => !!p && p.alive && !p.spouse && isGrown(w, p) && isFree(w, p) && p.family !== null && p.family !== undefined;
const head = (w, p) => isLord(w, p) || isHeir(w, p);

// Who would move if a (of the house that asks) married b (of the house asked): the one who is neither lord nor heir, or
// else the one of the house asked. null: no such match.
export function whoMoves(w, a, b, isHead = p => head(w, p)) {
  const x = isHead(a), y = isHead(b);
  if (x && y) return null;
  const mover = x ? b : y ? a : b;
  return mover.kind === 'kin' ? mover : null;   // (nobody leaves a post to marry)
}
// The one who moves must be of their house's own blood, or the match would join nothing (married, below).
function matchable(w, a, b, isHead) {
  if (!canWed(w, a) || !canWed(w, b) || a.sex === b.sex || a.family === b.family || kinByBlood(a, b)) return false;
  const mover = whoMoves(w, a, b, isHead);
  return !!mover && mover.bornOf === mover.family;
}
// Every match house `asker` could put to house `asked`, the one it would choose first: its lord, else its heir, else its
// eldest unwed; theirs the eldest of the other sex for whom the match works.
export function matches(w, asker, asked) {
  const order = f => {
    const L = lordOf(w, f), heir = heirOf(w, f);
    return [L, heir, ...eldest(familyOf(w, f).filter(p => p !== L && p !== heir))].filter(p => canWed(w, p));
  };
  const out = [], theirs = eldest(familyOf(w, asked).filter(p => canWed(w, p)));
  const heads = new Set([lordOf(w, asker), heirOf(w, asker), lordOf(w, asked), heirOf(w, asked)]), isHead = p => heads.has(p);
  for (const a of order(asker)) for (const b of theirs) if (matchable(w, a, b, isHead)) out.push([a, b]);
  return out;
}
// Marries a (asking) and b (asked): the one who moves joins the other's house, and keeps the name they were born with.
export function match(w, a, b) {
  if (!a || !b || !matchable(w, a, b, p => head(w, p))) return false;
  w.opinionStamp = (w.opinionStamp | 0) + 1;
  const mover = whoMoves(w, a, b), host = mover === a ? b : a, from = mover.family;
  mover.family = host.family;
  mover.side = host.side;
  giveLeaning(w, mover);
  join(w, a, b);
  ensureHeir(w, from);
  const tied = host.family === 0 ? mover.bornOf : mover.bornOf === 0 ? host.family : null;
  if (tied > 0 && w.dip?.[tied]) delete w.dip[tied].betrayed;   // (a new marriage clears a betrayal)
  if (host.family > 0 && mover.bornOf > 0 && w.betrayed) delete w.betrayed[pairKey(host.family, mover.bornOf)];
  // (a vassal of your blood married into a great house is wed to it, as any vassal is: vassals.js)
  for (const q of [a, b]) if (tied > 0 && q.kind === 'vassal') q.wed = { house: tied, at: Math.round(w.time), spouse: q.spouse };
  return true;
}

// A vassal's match into house h: `spouse` (of that family) comes to the vassal's court and is of no family there, or,
// with none given (an old save), one is rolled. They age no more: only family members do.
export function courtSpouse(w, v, h, spouse = null) {
  const q = spouse || newKin(w, { f: null, sex: v.sex === 'f' ? 'm' : 'f', born: bornAt(w, 25), bornOf: h });
  Object.assign(q, { family: null, side: 0, born: null, span: null, parents: q.parents });
  delete q.leaning;
  join(w, v, q);
  v.wed = { ...(v.wed || { at: Math.round(w.time) }), house: h, spouse: q.pid };
  if (spouse) ensureHeir(w, h);
  return q;
}

// The living couples that join your house and house h.
const joins = (p, s, h) => p.family === 0 ? s.bornOf === h : p.family === h && s.bornOf === 0;
export function ties(w, h) {
  return w.people.filter(p => {
    if (!p.alive || !p.spouse || p.family === null || (p.family !== 0 && p.family !== h)) return false;
    const s = personOf(w, p.spouse);
    return !!s?.alive && joins(p, s, h);
  });
}
// A tie between your house and house h: a living couple, and no war since that betrayed it. With two houses given, the
// same between them, for a marriage made during the campaign (betrayals between two houses are kept in w.betrayed, by
// pair: V2-4a).
export const pairKey = (a, b) => `${Math.min(a, b)}:${Math.max(a, b)}`;
// A living couple joining families a and b, made during the campaign (`during`) or before it (a wedding day at or
// before 0). Only a campaign marriage binds two houses (ruled 2026-11-29): the older ones are family history.
const couple = (w, a, b, during) => w.people.some(p => {
  if (!p.alive || !p.spouse || (p.family !== a && p.family !== b) || (p.wedAt > 0) !== during) return false;
  const s = personOf(w, p.spouse);
  return !!s?.alive && s.bornOf === (p.family === a ? b : a);
});
// Kin by a marriage from before the campaign: a little warmth, no bar on war.
export const oldTie = (w, a, b) => a > 0 && b > 0 && a !== b && couple(w, a, b, false);
// The great house a husband or wife was born in, if not the one they live in: "born of House Varn".
export const bornElsewhere = (w, p) => (p.bornOf > 0 && p.family !== null && p.bornOf !== p.family && greatHouse(w.houses?.[p.bornOf]) ? w.houses[p.bornOf] : null);
export function married(w, a, b) {
  if (b === undefined || a === 0 || b === 0) {
    const h = b === undefined ? a : a || b;
    return !!h && greatHouse(w.houses?.[h]) && !w.dip?.[h]?.betrayed && ties(w, h).length > 0;
  }
  return a !== b && greatHouse(w.houses?.[a]) && greatHouse(w.houses?.[b]) && !w.betrayed?.[pairKey(a, b)] && couple(w, a, b, true);
}

// Two sides joined by a marriage made in play cannot go to war while the couple live (creator, 2026-11-30: "mariage
// makes war impossible, unless marriage tie dies").
export const joined = (w, i, j) => i !== j && (i === 0 || j === 0 ? !!married(w, i || j) : married(w, i, j));

// A match into a family with no house (rule 7): no tie, no opinion, but children. The house of p pays.
export function lesserMatch(w, p) {
  if (!canWed(w, p)) return { ok: false, why: p?.spouse ? 'They are wed already' : 'They cannot be matched now' };
  const H = w.houses[p.family];
  if (H.gold < T.lesserMatch) return { ok: false, why: `Needs ${T.lesserMatch} gold` };
  H.gold -= T.lesserMatch;
  const n = (p.matches = (p.matches || 0) + 1), sex = p.sex === 'f' ? 'm' : 'f';
  const years = Math.max(T.spouseMin, (age(w, p) ?? 30) + between(w, p.pid, K.matchAge + n, T.spouseGap));
  const q = newKin(w, { f: p.family, sex, born: bornAt(w, years), bornOf: 'lesser', k: K.matchName + n * 2 });
  q.side = p.side;
  join(w, p, q);
  return { ok: true, spouse: q };
}

// A husband or wife is gone: the one left may marry again. Says so if it ended your last tie with a house.
export function widow(w, p) {
  w.opinionStamp = (w.opinionStamp | 0) + 1;
  const s = p.spouse ? personOf(w, p.spouse) : null;
  if (!s) { p.spouse = null; return; }
  // (the houses this couple itself tied you to, asked while they are still a couple, whether or not one is dead already)
  const had = [p.bornOf, s.bornOf, p.family, s.family].filter((h, i, all) => typeof h === 'number' && h > 0 && all.indexOf(h) === i
    && !w.dip?.[h]?.betrayed && (joins(p, s, h) || joins(s, p, h)));
  p.spouse = s.spouse = null;
  delete s.dueAt;
  delete p.dueAt;
  for (const q of [p, s]) {
    const gone = q === p ? s : p;
    if (q.wed && q.wed.spouse === gone.pid) { q.wed = null; if (q.alive) q.memory?.push({ at: Math.round(w.time), text: `${firstName(gone.name)}, their spouse, died` }); }
  }
  const dead = !p.alive ? p : s;
  for (const h of had) {
    if (married(w, h)) continue;
    w.log?.(`With ${firstName(dead.name)} gone, nothing binds you to ${w.houses[h].name}.`, 1);
    w.hooks?.herald?.({ house: w.houses[h], person: dead, title: 'A tie is ended', text: `With ${firstName(dead.name)} gone, nothing binds you to ${w.houses[h].name}.` });
  }
}

// ---- death ----
// (What follows a lord's death is world/succession.js: the World calls it, lordDies.)

// The name a member of a great house takes as its lord, as the game has named heirs.
export const titleForLord = (w, p, short) => `${!isGrown(w, p) ? 'Young' : p.sex === 'f' ? 'Lady' : 'Lord'} ${firstName(p.name)} ${short}`;

// The north's king has no family until V3: another takes the name.
export function northKing(w, h, how) {
  const H = w.houses[h], old = lordOf(w, h);
  const king = addPerson(w, { name: `King ${pickOf(w, old.pid, K.name, NORTH_KINGS)} of ${H.short}`, side: h }, 'lord');
  old.alive = false;
  old.died = { at: Math.round(w.time), how };
  setHouseLord(w, h, king);
  return { old, heir: king, rel: 'kinsman' };
}

// A death in a family: `how` is 'age' here, or 'battle' (a lord fallen in a fight goes straight to succession.js).
function die(w, p, how) {
  const h = p.family, H = w.houses[h], me = lordOf(w, 0);
  const rel = h === 0 ? relationTo(w, p, me) : null, name = p.name;
  if (H && H.alive !== false && isLord(w, p)) return w.lordDies(h, how);
  const heir = H && H.alive !== false && isHeir(w, p), vassal = p.kind === 'vassal' && h === 0 && !p.gone;
  const ended = how === 'battle' ? 'fell in battle' : how === 'illness' ? 'died of a fever' : 'died, full of years';
  p.alive = false;
  p.hold = null;
  p.died = { at: Math.round(w.time), how };
  widow(w, p);
  if (h === 0) {
    w.log?.(`Your ${rel} ${name} ${how === 'battle' ? '' : 'has '}${ended}.`, 1);
    w.chron?.(`Your ${rel} ${name} ${ended}.`);
    if (vassal) w.kinDied?.(p, rel);
    else w.hooks?.herald?.({ house: w.houses[0], person: p, title: `${firstName(name)} ${how === 'battle' ? 'has fallen' : 'has died'}`, text: `Your ${rel} ${name} ${how === 'battle' ? '' : 'has '}${ended}.` });
  } else if (H) {
    if (w.knows?.(h)) w.log?.(`${name} of ${H.name} ${how === 'battle' ? '' : 'has '}${ended}.`, 2);
    if (heir) w.chron?.(`${name}, heir of ${H.name}, ${ended}.`);
  }
  if (H && H.alive !== false) ensureHeir(w, h);
}

// A child lost to a fever (events.js: a word about people you know).
export function dieOfFever(w, p) {
  if (p.alive) die(w, p, 'illness');
}

// A kin (or a vassal of the blood) killed in a fight (captains.js fates).
export function fallInBattle(w, p) {
  if (p.alive) die(w, p, 'battle');
}

// ---- the tick ----

// When your lord, your heir or a vassal of yours turns old, one line of news, once.
function warnOld(w, p) {
  if (p.oldSaid || band(w, p) !== 'old') return;
  const me = lordOf(w, 0), mine = p === me || (p.family === 0 && isHeir(w, p)) || (p.kind === 'vassal' && p.side === 0 && !p.gone);
  if (!mine) return;
  p.oldSaid = true;
  w.log?.(p === me ? 'You are old now.' : p.family === 0 && isHeir(w, p) ? `Your heir ${p.name} is old now.` : `${p.name} is old now.`, 1);
}

const childrenOf = (w, a, b) => w.people.filter(p => p.parents && p.parents.includes(a) && p.parents.includes(b));
function births(w) {
  for (const wife of w.people.slice()) {
    if (!wife.alive || wife.sex !== 'f' || !wife.spouse || wife.family === null || wife.born === null || !(wife.dueAt <= w.time)) continue;
    const mate = personOf(w, wife.spouse), H = w.houses[wife.family];
    if (!mate?.alive || mate.side !== wife.side || mate.family !== wife.family || !H || H.alive === false) continue;
    const a = age(w, wife);
    if (a < T.ADULT || a > T.fertileTo) continue;
    const n = (wife.dueN = (wife.dueN || 0) + 1);
    wife.dueAt = Math.round(w.time + between(w, wife.pid, K.gap + n, T.birthGap));
    const kids = childrenOf(w, mate.pid, wife.pid);
    if (kids.length >= T.childrenMax || familyOf(w, wife.family).length >= T.familyCap || roll(w, wife.pid, K.birth + n) >= T.birthChance) continue;
    const pid = w.personId, f = wife.family;
    const child = newKin(w, { f, sex: roll(w, pid, K.childSex) < 0.5 ? 'm' : 'f', born: Math.round(w.time), bornOf: f, parents: [mate.pid, wife.pid], k: K.childName });
    child.side = wife.side;
    const what = child.sex === 'f' ? 'daughter' : 'son';
    if (f === 0) {
      const who = isPlayerLord(w, wife) ? 'You have' : `${firstName(wife.name)} has`;
      const text = `${who} had a ${what}, ${child.name}.`;
      w.log?.(text, 1);
      w.chron?.(text);
      w.hooks?.herald?.({ house: H, person: child, title: 'A child is born', text });
    } else {
      if (w.knows?.(f)) w.log?.(`A ${what}, ${child.name}, is born to ${H.name}.`, 2);
      if (isHeir(w, child)) w.chron?.(`${child.name} was born, heir to ${H.name}.`);
    }
  }
}

// A house's steward seeks a match for its lord, or its heir, as you may for your own: into a lesser family, from its purse,
// keeping back what a call of its ban costs (`reserve(h)`).
function stewards(w, reserve) {
  for (const H of w.houses) {
    const h = H.index;
    if (!greatHouse(H) || h === 0 || H.alive === false) continue;
    const L = lordOf(w, h), heir = heirOf(w, h), a = L && age(w, L);
    const who = canWed(w, L) && a >= T.wedFrom && a <= T.wedUntil ? L : canWed(w, heir) ? heir : null;
    if (!who || H.gold < T.lesserMatch + (reserve?.(h) || 0)) continue;
    const r = lesserMatch(w, who);
    if (r.ok && w.knows?.(h)) w.log?.(`${who.name} of ${H.name} has married ${r.spouse.name}.`, 2);
  }
}

// Every five seconds of play (World.update): growing up, death from age, births, heirs and the houses' matches.
export function tickPeople(w, reserve = null) {
  for (const p of w.people.slice()) {
    if (!p.alive || p.family === null || p.family === undefined || p.born === null) continue;
    if (!p.grown && isGrown(w, p)) {
      p.grown = true;
      if (p.family === 0) {
        const text = `Your ${relationTo(w, p, lordOf(w, 0))} ${p.name} is grown.`;
        w.log?.(text, 1);
        w.chron?.(text);
        w.hooks?.herald?.({ house: w.houses[0], person: p, title: `${firstName(p.name)} is grown`, text: `${text} They may be given a place of yours, or matched.` });
      }
    }
    if (p.alive && age(w, p) >= p.span) die(w, p, 'age');
    else if (p.alive) warnOld(w, p);
  }
  // Captains and vassals age too (V2-6 rule 7).
  for (const p of w.people.slice()) {
    if (!p.alive || (p.family !== null && p.family !== undefined) || p.born === null || p.born === undefined || !agesAlone(w, p)) continue;
    if (age(w, p) >= p.span) { if (p.kind === 'vassal') w.vassalDies?.(p, 'age'); else w.captainDies?.(p); }
    else warnOld(w, p);
  }
  births(w);
  for (const H of w.houses) if (greatHouse(H) && H.alive !== false) ensureHeir(w, H.index);
  stewards(w, reserve);
}

// An old save's marriages (rule 9): a house that was `married` gets a real couple, your lord (or heir, or a cousin
// rolled for it) and one of theirs come to you; every wed vassal gets a husband or wife of that house at their court.
export function bringMarriages(w, dip) {
  (dip || []).forEach((d, h) => {
    if (!d) return;
    const was = d.married;
    delete d.married;
    const H = w.houses[h];
    if (!was || !h || !greatHouse(H) || H.alive === false) return;
    let mine = [lordOf(w, 0), heirOf(w, 0)].find(p => canWed(w, p));
    if (!mine) {
      const pid = w.personId;
      mine = newKin(w, { f: 0, sex: roll(w, pid, K.cousin) < 0.5 ? 'm' : 'f', born: bornAt(w, between(w, pid, K.cousin + 1, T.cousinAge)), bornOf: 0, k: K.cousin + 2 });
    }
    const want = mine.sex === 'f' ? 'm' : 'f', head = [lordOf(w, h), heirOf(w, h)];
    let theirs = eldest(familyOf(w, h).filter(p => p.sex === want && p.bornOf === h && canWed(w, p) && !head.includes(p)))[0];
    theirs ||= newKin(w, { f: h, sex: want, born: bornAt(w, between(w, w.personId, K.cousin + 3, T.cousinAge)), bornOf: h, k: K.cousin + 4 });
    Object.assign(theirs, { family: 0, side: 0 });
    delete theirs.leaning;
    join(w, mine, theirs);
    ensureHeir(w, h, true);
  });
  for (const v of w.people.slice()) if (v.kind === 'vassal' && v.wed && !v.spouse && !v.wed.broken && w.houses[v.wed.house]) courtSpouse(w, v, v.wed.house);
}

// A broken house's family flees the realm with its lord; those married into another house stay where they are.
export function houseFled(w, h) {
  for (const p of familyOf(w, h)) p.side = null;
}

// ---- faces ----

// The pictures of the common-born (assets/art/portraits/common/, delivered 2026-11-30): how many of each role there are,
// women's and men's. A shaman has one, man or woman.
export const COMMON_POOLS = { captain: { m: 4, f: 3 }, mage: { m: 2, f: 2 }, cleric: { m: 1, f: 1 }, wizard: { m: 1, f: 1 }, sorcerer: { m: 1, f: 1 }, sellsword: { m: 3, f: 1 }, jarl: { m: 2, f: 1 } };
export const COMMON_PORTRAITS = new Set(['common/shaman-1', ...Object.entries(COMMON_POOLS).flatMap(([role, pool]) => Object.entries(pool).flatMap(([sex, n]) => Array.from({ length: n }, (_, i) => `common/${role}-${sex}-${i + 1}`)))]);
// Which pool a common-born person is drawn from, or null. A mage's is their school's, kept if they are raised to lord;
// a knighted captain stays a captain to look at; the other vassal knights are drawn from the captains and the lesser
// families together, so that fewer share a face.
const commonRole = p => (p.magic ? (p.magic.north && p.magic.school === 'cleric' ? 'shaman' : p.magic.school || 'mage')
  : p.jarl ? 'jarl' : p.kind === 'captain' || p.knighted ? 'captain' : p.kind === 'vassal' ? 'knight' : p.kind === 'sellsword' ? 'sellsword' : null);
const knightPictures = sex => [...Array.from({ length: COMMON_POOLS.captain[sex] }, (_, i) => `common/captain-${sex}-${i + 1}`), `family/lesser-grown-${sex}-1`, `family/lesser-grown-${sex}-2`];
// The same picture every time, from their number alone (nothing drawn, nothing saved): those past the pool's end are
// shown mirrored.
function commonPicture(p, role = commonRole(p)) {
  if (role === 'shaman') return { key: 'common/shaman-1', mirrored: p.pid % 2 === 1 };
  const sex = p.sex === 'f' ? 'f' : 'm';
  if (role === 'knight') { const list = knightPictures(sex); return { key: list[p.pid % list.length], mirrored: Math.floor(p.pid / list.length) % 2 === 1 }; }
  const n = COMMON_POOLS[role]?.[sex];
  return n ? { key: `common/${role}-${sex}-${1 + (p.pid % n)}`, mirrored: Math.floor(p.pid / n) % 2 === 1 } : null;
}

// The pictures of those born to no painted house (assets/art/portraits/family/born-*): three pairs, a child and the same
// one grown.
export const BORN_PORTRAITS = new Set(['m', 'f'].flatMap(sex => [1, 2, 3].flatMap(n => ['child', 'grown'].map(age => `family/born-${sex}-${n}-${age}`))));
// Everyone has a face (creator, 2026-11-30): for whoever has no picture of their own house or calling, one from the
// existing sets by the same stable pick. The north's own go with the jarls; the old with the old; the rest with their
// pair, kept from child to grown.
export function sparePicture(w, p) {
  const role = commonRole(p) || (w.invader !== null && w.invader !== undefined && p.side === w.invader ? 'jarl' : null);
  if (role) return commonPicture(p, role);
  const b = band(w, p), sex = p.sex === 'f' ? 'f' : 'm';
  if (b === 'old') return { key: `family/old-${sex}-${1 + (p.pid % 2)}`, mirrored: p.pid % 4 > 1 };
  return { key: `family/born-${sex}-${1 + (p.pid % 3)}-${b === 'child' || b === 'infant' ? 'child' : 'grown'}`, mirrored: Math.floor(p.pid / 3) % 2 === 1 };
}

// The picture of a person: { key (a file under assets/art/portraits, or null for an infant's arms), heraldry (an infant's house),
// mirrored }. `ids`: the house ids by index. A second living member of a family with the same picture is shown mirrored; a
// third takes a lesser family's.
export function pictureOf(w, p) {
  if (p.portrait) return { key: p.portrait, mirrored: false };
  if (p.bornOf === null || p.bornOf === undefined) return sparePicture(w, p);
  const b = band(w, p);
  if (b === 'infant') { const arms = w.houses[p.family ?? p.side ?? 0]?.id; return arms ? { key: null, heraldry: arms, mirrored: false } : sparePicture(w, p); }
  const lesser = n => (b === 'old' || b === 'child' ? null : `family/lesser-${b}-${p.sex}-${n}`);   // (no lesser child or old picture)
  const base = b === 'old' ? `family/old-${p.sex}-${1 + (p.pid % 2)}` : p.bornOf === 'lesser' ? lesser(1 + (p.pid % 2)) : `family/${w.houses[p.bornOf]?.id}-${b}-${p.sex}`;
  const same = w.people.filter(q => q.alive && q.pid < p.pid && q.family === p.family && !q.portrait && q.bornOf === p.bornOf
    && q.sex === p.sex && band(w, q) === b && (b !== 'old' && p.bornOf !== 'lesser' || q.pid % 2 === p.pid % 2)).length;
  if (same === 0 && base) return { key: base, mirrored: false };
  if (same === 1 && base) return { key: base, mirrored: true };
  const other = lesser(1 + (p.pid % 2));
  return other ? { key: other, mirrored: false } : sparePicture(w, p);
}
