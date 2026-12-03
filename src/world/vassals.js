// Your vassals: lords you give a village to, from the rank of Lord. A vassal runs his
// village on the same rules as every place you don't run yourself (holdings.js), pays
// you a share of what it earns and sends a share of its men when you call the banners.
// He has his own mind, after Crusader Kings: an opinion of you made of reasons you can
// read, a temper, and something he wants. Kept as one opinion number, after Crusader
// Kings 2, with the reasons on hover.
//
// A vassal is a person (people.js); w.vassals is the people who are your vassals; a place he holds has p.vassal = his id. Each lord keeps a
// short list of what happened to him (memory), for the chronicle and the director later.
//
// Trouble among them, after Crusader Kings: two vassals may fall into a feud (v.feud = the
// other's id) and look to you to judge it; the discontented band into one faction
// (w.faction) with a demand, and rise if you refuse it. A vassal may be imprisoned
// (v.prison) and later pardoned, landless (v.landless) until you give him a village.
import { sweepCaptives } from './captains.js';
import { worksPride } from './works.js';
import { decreeOpinion, decreed } from './decrees.js';
import { PAINTED } from './events.js';
import { BUILDINGS } from '../economy.js';
import { dowryFor } from './diplomacy.js';
import { keepsPeace } from './crown.js';
import { tickClaims, grantClaim, claimWeight, claimOn, GREAT } from './claims.js';
import { addPerson, sexOf, firstName, courtSpouse, personOf, canWed, familyOf, lordOf, heirOf, relationTo, VASSAL_SURNAMES, giveYears, SUCCESSION_T, isGrown, married } from './people.js';
import { opinionOf, markOn, houseOpinion, sway } from './opinion.js';
import { blood, childHeld, holdsFaith, vassalRivals, betray, slighted, bond, makeRivals } from './ties.js';
import { diplomacyFrom, courtHonour } from './lordsheet.js';

export const DUES = [
  { name: 'Light', share: 0.15, mood: 10 },
  { name: 'Fair', share: 0.3, mood: 0 },
  { name: 'Heavy', share: 0.5, mood: -15 },
];
export const LEVIES = [
  { name: 'Light', share: 0.25, mood: 5 },
  { name: 'Fair', share: 0.45, mood: 0 },
  { name: 'Heavy', share: 0.7, mood: -10 },
];
export const COUNCIL = 3;           // seats at your table
export const GIFT = 100;
export const RECONCILE = 80;        // gold to make two feuding vassals shake hands
const FEUD_EVERY = 1200;            // a pair of vassals falls out about this often, one feud at a time
export const FACTION_ANGER = -10;   // at or below this a vassal joins a faction
export const ULTIMATUM = 180;       // seconds a faction of two or more waits before its demand
export const REFUSE = -25;          // below this they pay nothing and send nobody
export const HONOUR_EVERY = 600;    // a vassal can be honoured before your court this often
export const DEMAND_MIN = 30;       // gold a vassal must hold before you can demand some
export const FAVOURS = 2;                  // a vassal owes you at most this many favours
const WANT_KEPT = 900;              // a want met this long gives way to a new one
const CALL_AGAIN = 600;             // called to arms again sooner than this, they grumble
const PETITION_EVERY = [600, 900];  // seconds between petitions from your vassals
const AHEAD = 300;                  // how far outlook() looks

// What kind of man he is.
export const TEMPERS = {
  loyal: { name: 'loyal', base: 12, about: 'Keeps faith, and expects it kept.' },
  greedy: { name: 'greedy', base: 0, dues: 2, about: 'Counts every coin you take twice over.' },
  proud: { name: 'proud', base: -5, honour: 2, about: 'Lives on honours, and sulks without them.' },
  ambitious: { name: 'ambitious', base: -8, want: 2, about: 'Always wants more, and minds going without.' },
  content: { name: 'content', base: 6, about: 'Asks little and grumbles less.' },
};
// Titles you can raise a vassal to (2026-11-21, roadmap "titles as ambitions"): always one
// below your own rank, so a count makes barons and a duke or king makes counts. A title is
// kept for good, and it is a real trade (orchestrator's ruling, 2026-11-21, after Mount &
// Blade's fiefs): a titled vassal sends half again as many men to your banners but pays a
// quarter less in dues, their men count double in a faction against you (and stand twice
// as strong in their villages if it rises), and the rest mind harm done to them half again
// as much.
export const TITLES = [
  { name: 'Sir', lady: ['Lady', 'Dame'] },
  { name: 'Baron', lady: ['Baroness'], from: 'Count' },
  { name: 'Count', lady: ['Countess'], from: 'Duke' },
  // A king's great vassal (claims.js): twice the men, a quarter more dues, and a claim.
  { name: 'Duke', lady: ['Duchess'], from: 'King' },
];
const RANK_ORDER = ['Reeve', 'Lord', 'Count', 'Duke', 'King'];
const LADY = new Set(TITLES.flatMap(t => t.lady));
// The highest title you can give now (0: none).
export const titleCap = w => TITLES.reduce((n, t, i) => (t.from && RANK_ORDER.indexOf(w.rank) >= RANK_ORDER.indexOf(t.from) ? i : n), 0);
export const titleName = (v, k = v.title || 0) => LADY.has(v.name.split(' ')[0]) || (v.family === 0 && v.sex === 'f') ? TITLES[k].lady[0] : TITLES[k].name;
export const TITLED = { levy: 1.5, dues: 0.75, faction: 2, harm: 1.5 };
export const harmWeight = v => (v.title ? TITLED.harm : 1);
// A great vassal (claims.js GREAT) pays more, not less, and sends twice the men.
export const GREATED = { dues: 1.25, levy: 2 };
export const duesShare = v => DUES[v.dues].share * (v.title >= GREAT ? GREATED.dues : v.title ? TITLED.dues : 1);
export const levyShare = v => LEVIES[v.levy].share * (v.title >= GREAT ? GREATED.levy : v.title ? TITLED.levy : 1);

// Marriages (2026-11-21, roadmap "marriages as ambitions"): a vassal may want a match with one of the
// great houses. You arrange it and pay half the dowry; the house warms to you for as long as their kin
// is a content vassal of yours (KIN_WARMTH, at most two), and the vassal minds it badly when you go to
// war on their spouse's house (WAR_ON_KIN) and grieves if that house is broken.
export const KIN_WARMTH = 6;
export const WAR_ON_KIN = -15;
export const MATCH_WARM = 10;        // a house must like you at least this much to take a match
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const greatHouses = w => w.houses.slice(1, w.bandits);
// The houses that would take a match for your vassal now, and the gold your share costs.
// Their member who would marry vassal v: unwed, grown, of the other sex, born to the house, neither its lord nor heir.
export function bridegroom(w, h, v) {
  const head = [lordOf(w, h), heirOf(w, h)];
  return familyOf(w, h).filter(p => p.kind === 'kin' && p.sex !== v.sex && p.bornOf === h && !head.includes(p) && canWed(w, p))
    .sort((a, b) => a.born - b.born)[0] || null;
}
// (your own blood are matched as your family is, not as vassals are; with no `v`, the houses warm enough at all)
export const suitors = (w, v = null) => greatHouses(w).filter(H => H.alive && w.knows(H.index) && !w.atWar(0, H.index) && houseOpinion(w, H.index) >= MATCH_WARM
  && (!v || (!isKin(v) && !!bridegroom(w, H.index, v))));
export const matchCost = (w, h) => Math.round(dowryFor(w, h) / 2 / 25) * 25;
export const isWed = v => !!v.wed && !v.wed.broken;
// A vassal of your own blood: never in a faction, a rising, or on their spouse's house's side (V2-2 rule 5).
export const isKin = v => v.family === 0;
// The house a wed vassal won't march against: their spouse's, while you are at war with it (Orchestrator's
// ruling, 2026-11-21: a sharper bind, never a surprise: said on the prompt and in the call preview).
// The house a vassal will not march against: their spouse's, or one whose lord is their husband, wife or kin (K1).
export function boundHouse(w, v) {
  if (isWed(v)) return v.wed.house;
  const H = w.houses.find(H => H.index > 0 && !H.bandit && !H.invader && H.alive !== false && blood(v, lordOf(w, H.index)));
  return H ? H.index : null;
}
export const boundWords = (w, v, h) => (isWed(v) && v.wed.house === h ? 'their spouse\'s house' : 'their kin\'s house');
export const kinWar = (w, v) => { const h = boundHouse(w, v); return h && w.atWar(0, h) ? w.houses[h] : null; };
// Their opinion of you without the war on their kin: only a vassal already this sour rises with the house.
export const baseOpinion = (w, v, at) => risingOpinion(w, v, at) - (kinWar(w, v) ? WAR_ON_KIN : 0);

// ---- after a succession (specs/V2_6 rules 5.4 and 5.6) ----
// What a succession left on v's view of you that never counts toward a faction or a rising: the carried love or malice,
// and a cousin's strangeness.
function carriedPart(w, v, at = w.time) {
  const me = lordOf(w, 0), by = new Map();
  for (const m of v.marks || []) {
    if (m.of !== me?.pid || (m.kind !== 'carry' && m.kind !== 'stranger')) continue;
    const left = m.fade === Infinity ? 1 : Math.max(0, 1 - (at - m.at) / m.fade);
    if (left > 0) by.set(m.text, (by.get(m.text) || 0) + m.n * left);
  }
  return [...by.values()].reduce((n, x) => n + Math.round(x), 0);
}
// The grace after a succession: what is added back of their fall, in three steps (whole, half, a quarter), and how long
// the step in hand has left. { n, left }.
export function graceNow(w, v, at = w.time) {
  const g = v.grace, T = SUCCESSION_T;
  if (!g) return { n: 0, left: 0 };
  const dt = at - g.at;
  let end = T.graceFull, share = 1;
  if (dt >= end) { end += T.graceHalf; share = T.graceHalfShare; }
  if (dt >= end && share === T.graceHalfShare) { end += T.graceQuarter; share = T.graceQuarterShare; }
  return dt >= end ? { n: 0, left: 0 } : { n: Math.floor(g.n * share), left: end - dt };
}
// Their opinion as the faction, refusal and rising rules read it: without what a death carried over, with the grace.
export const risingOpinion = (w, v, at = w.time) => opinion(w, v, at).total - carriedPart(w, v, at) + graceNow(w, v, at).n;
// "Slow to rise, for your brother's sake (+12, 6 min)", or ''.
export function graceWords(w, v) {
  const G = graceNow(w, v);
  return G.n > 0 ? `Slow to rise, for ${v.grace.word ? `your ${v.grace.word}` : 'the old lord'}'s sake (+${G.n}, ${Math.max(1, Math.ceil(G.left / 60))} min)` : '';
}
// Content, landed vassals wed into a house: its warmth toward you (diplomacy.js).
export const kinWarmth = (w, h) => KIN_WARMTH * Math.min(2, living(w).filter(v => isWed(v) && v.wed.house === h && !v.landless && !v.refusing).length);

// What they want. Each is met or not; unmet, it weighs on them more as time passes. Once
// met for a while (WANT_KEPT) they are grateful for good and want something new. `how`
// says what you can do about it; `can` (if given) says whether you could give it at all,
// and a want you can't give is never picked.
export const WANTS = {
  land: { text: 'a second village', how: 'Grant them another of your villages', met: (w, v) => w.pois.filter(p => p.vassal === v.id).length >= 2 },
  seat: { text: 'a seat on your council', how: 'Seat them on your council', met: (w, v) => v.council },
  dues: { text: 'lighter dues', how: 'Set their dues to light', met: (w, v) => v.dues === 0 },
  peace: { text: 'peace with the great houses', how: 'Make peace with every house', met: w => ![...w.wars].some(k => k.startsWith('0:')) },
  glory: { text: 'a war to win glory in', how: 'Call them to arms, then take a place from a rival', met: (w, v, at = w.time) => at - (v.glory ?? -1e9) < 1200 },
  gold: { text: 'a gift of gold', how: 'Send them a gift', met: (w, v, at = w.time) => at - (v.gifted ?? -1e9) < 900 },
  marriage: { text: 'a marriage into a great house', how: 'Arrange a match with a house that is warm toward you', met: (w, v) => isWed(v) || !!v.spouse,
    can: (w, v) => !v.wed && !v.spouse && !v.landless && suitors(w, v).length > 0 },
  title: { text: 'a higher title', how: 'Raise them to a title', met: (w, v) => (v.title || 0) >= (v.titleAsked || 1),
    can: (w, v) => (v.title || 0) < titleCap(w) },
};
const wantable = (w, v, k) => !WANTS[k].can || WANTS[k].can(w, v);
function setWant(w, v, k) {
  v.want = k;
  v.wantSince = w.time;
  v.wantMet = null;
  if (k === 'title') v.titleAsked = (v.title || 0) + 1;
}

// What each is good at, and which seat of your council that suits.
export const KNACKS = {
  figures: { name: 'a head for figures', seat: 'steward' },
  war: { name: "a soldier's eye", seat: 'marshal' },
  tongue: { name: 'a smooth tongue', seat: 'envoy' },
};
// Your council: three seats, each doing one thing for the realm, in full when its holder
// has the knack for it and by half otherwise. A councillor refusing you does nothing.
export const SEATS = {
  steward: { name: 'Steward', knack: 'figures', full: 0.1, half: 0.05, does: n => `+${Math.round(n * 100)}% taxes from the villages you run` },
  marshal: { name: 'Marshal', knack: 'war', full: 0.25, half: 0.1, does: n => `Vassals send ${Math.round(n * 100)}% more men to your banners` },
  envoy: { name: 'Envoy', knack: 'tongue', full: 8, half: 4, does: n => `The great houses think ${n} better of you` },
};
// Who sits on your council: vassals, and your grown kin at court (V2-3 K2), who never refuse you.
export const seatedKin = w => (w.people || []).filter(p => p.alive && p.family === 0 && p.kind === 'kin' && p.council);
export const seatHolder = (w, k) => living(w).find(v => v.seat === k && v.council) || seatedKin(w).find(p => p.seat === k);
// A rival of theirs on your council (not `leaving`, whose seat they would take), or null: they will not sit beside them.
export const seatRival = (w, v, leaving = null) => [...living(w).filter(o => o.council), ...seatedKin(w)].find(o => o !== v && o !== leaving && vassalRivals(w, v, o)) || null;
export function seatPower(w, k) {
  const v = seatHolder(w, k), S = SEATS[k];
  return !v || v.refusing ? 0 : v.knack === S.knack ? S.full : S.half;
}

const FIRST = ['Aldous', 'Bertram', 'Cuthbert', 'Drogo', 'Edmund', 'Fulk', 'Godric', 'Hamon', 'Ivo', 'Jocelin', 'Lambert', 'Miles', 'Nigel',
  'Odo', 'Payn', 'Ralf', 'Simon', 'Turold', 'Walter', 'Alys', 'Beatrix', 'Cecily', 'Edith', 'Isolde', 'Matilda', 'Petronel'];
const COLORS = ['#b5654a', '#4a8fb5', '#8fae4a', '#b58f4a', '#7a5ab5', '#4ab59a', '#b54a7a', '#9a9a4a', '#5a6ab5', '#b5a04a'];

// `person`: someone already in the world (a captain knighted, or a kin of yours) who becomes the vassal, instead of a new one. The same
// draws are made either way, so what comes after is the same.
// `dice`: where the draws come from instead of the world's own (a dead vassal's heir: their own, V2-6).
export function makeVassal(w, p, person = null, { dice = null, favour = 20 } = {}) {
  const r = dice || (() => w.rand());
  // Names, and first names too, are not shared among the living, so no two read alike.
  const used = new Set(w.vassals.flatMap(v => v.gone ? [v.name] : [v.name, v.family === 0 ? firstName(v.name) : v.name.split(' ')[1]]));
  let name;
  for (let i = 0; i < 40 && (!name || used.has(name) || used.has(name.split(' ')[1])); i++) {
    const first = FIRST[Math.floor(r() * FIRST.length)];
    const lady = sexOf(first) === 'f';
    name = `${lady ? 'Lady' : 'Sir'} ${first} ${VASSAL_SURNAMES[Math.floor(r() * VASSAL_SURNAMES.length)]}`;
  }
  const tempers = Object.keys(TEMPERS), wants = Object.keys(WANTS).filter(k => wantable(w, person?.family === 0 ? person : { title: 0 }, k)), knacks = Object.keys(KNACKS);
  const fields = {
    id: (w.vassalId = (w.vassalId || 0) + 1), name, color: COLORS[(w.vassalId - 1) % COLORS.length],
    temper: tempers[Math.floor(r() * tempers.length)], want: wants[Math.floor(r() * wants.length)], title: 0,
    knack: knacks[Math.floor(r() * knacks.length)], seat: null, favours: 0,
    dues: 1, levy: 1, council: false, gold: 0, paid: 0, sent: 0, since: w.time, refusing: false,
    marks: person?.marks || [], memory: person?.memory || [],
  };
  // (a captain's own record turns into the vassal; they keep the sex they have)
  // (your own blood keep their name; a captain or mage knighted keeps theirs from the first line told of them)
  const own = person?.family === 0 ? person.name : person?.knighted ? `${person.sex === 'f' ? 'Dame' : 'Sir'} ${person.name}` : null;
  // (your own blood keep their knack, and a seat they held)
  const kept = person?.family === 0 ? { knack: person.knack || fields.knack, council: !!person.council, seat: person.council ? person.seat : null } : null;
  const v = person ? Object.assign(person, fields, { kind: 'vassal', side: 0 }, kept) : fields;
  if (own) v.name = own;
  setWant(w, v, v.want);
  if (!person) addPerson(w, v, 'vassal');
  giveYears(w, v, SUCCESSION_T.vassalAge);   // (vassals age, V2-6; a knighted captain keeps their own)
  remember(w, v, `Given ${p.name} by you`);
  mark(w, v, favour, `Given ${p.name}`, Infinity);
  return v;
}

export const vassalOf = (w, p) => (p?.vassal ? w.vassals.find(v => v.id === p.vassal) : null);
export const holdingsOf = (w, v) => w.pois.filter(p => p.vassal === v.id);
export const living = w => w.vassals.filter(v => !v.gone && !v.prison);
export const prisoners = w => w.vassals.filter(v => !v.gone && v.prison);

// Something he will remember of you for a while (or for good, with fade = Infinity): a mark like anyone's (opinion.js).
export function mark(w, v, n, text, fade = 900) {
  markOn(w, v, lordOf(w, 0), n, text, fade);
}
export function remember(w, v, text) {
  v.memory.push({ at: Math.round(w.time), text });
  if (v.memory.length > 20) v.memory.shift();
}

// Their opinion of you, and why: [[points, reason], ...], biggest first. `at` looks ahead:
// marks fade and unmet wants and feuds weigh more as time passes. (The sum is opinion.js's, as for anyone.)
export const opinion = (w, v, at = w.time) => opinionOf(w, v, lordOf(w, 0), at);

// What a seat on your council is worth to its holder.
export const seatWarmth = v => 15 * (TEMPERS[v.temper].honour || 1) + (v.seat && SEATS[v.seat]?.knack === v.knack ? 5 : 0);

// The reasons a vassal has for what they think of you, before what they remember (opinion.js adds those).
export function vassalReasons(w, v, at, add) {
  const T = TEMPERS[v.temper];
  const me = lordOf(w, 0);
  if (me && !isGrown(w, me)) add(-SUCCESSION_T.childLord, 'A child holds the lordship');
  add(T.base, `${T.name[0].toUpperCase()}${T.name.slice(1)} by nature`);
  add(DUES[v.dues].mood * (DUES[v.dues].mood < 0 ? T.dues || 1 : 1), `${DUES[v.dues].name} dues`);
  add(LEVIES[v.levy].mood, `${LEVIES[v.levy].name} levies`);
  // (a seat the old lord gave warms them for the new one only once it is confirmed: succession.js)
  if (v.council && !v.oldSeat) {
    add(15 * (T.honour || 1), `A seat on your council${v.seat ? ` as ${SEATS[v.seat].name.toLowerCase()}` : ''}`);
    if (v.seat && SEATS[v.seat].knack === v.knack) add(5, 'Trusted with what they do best');
  }
  const want = WANTS[v.want];
  if (want) {
    if (want.met(w, v, at)) add(10, `Has ${want.text}`);
    else add(-Math.min(12, (at - v.wantSince) / 60) * (T.want || 1), `Wants ${want.text}`);
  }
  // A war on their spouse's house, while it lasts.
  const bound = kinWar(w, v);
  if (bound) add(WAR_ON_KIN, `At war with ${bound.name}, ${boundWords(w, v, bound.index)}`);
  // A feud you leave unjudged weighs on them more as it goes on.
  const foe = v.feud && w.vassals.find(o => o.id === v.feud);
  if (foe) add(-Math.min(15, (at - v.feudSince) / 60), `Feuding with ${foe.name}, and you do nothing`);
  if (v.claim) add(claimWeight(w, v, at), `Claims ${claimOn(w, v)?.name || 'a place'} by right`);
  // The proud and the ambitious mind a peer who holds more than they do.
  if ((T.honour || T.want) && !v.landless) {
    const mine = holdingsOf(w, v).length, rival = living(w).filter(o => o !== v).map(o => [o, holdingsOf(w, o).length]).sort((a, b) => b[1] - a[1])[0];
    if (rival && rival[1] > mine) add(-6, `Envies ${rival[0].name}, who holds more`);
  }
  // A vassal grown strong beside you starts to think themselves your equal.
  const pw = powerOf(w, v);
  if (pw.share >= 0.4) add(-8, 'Strong enough to think themselves your equal');
}
// And after what they remember: what the great works and your decrees mean to them.
export function vassalPride(w, add) {
  for (const [text, n] of [...worksPride(w), ...decreeOpinion(w)]) add(n, text);
}

// Their men, people and purse, and their men as a share of yours (for boldness and factions).
// Your men are counted once per moment of game time; it walks every place and army.
let menAt = -1, menMine = 0;
export function yourMen(w) {
  if (menAt === w.time) return menMine;
  menAt = w.time;
  menMine = w.pois.filter(p => p.owner === 0 && !p.vassal).reduce((n, p) => n + (p.town ? p.town.garrison().reduce((k, r) => k + r.alive, 0) : (p.garrison || []).reduce((k, u) => k + u.count, 0)), 0)
    + w.armies.filter(a => a.side === 0 && !a.wagon && !a.gone).reduce((n, a) => n + a.units.reduce((k, u) => k + (u.vas === undefined ? u.count : 0), 0), 0);
  return menMine;
}
export function powerOf(w, v) {
  const held = holdingsOf(w, v);
  const men = held.reduce((n, p) => n + (p.garrison || []).reduce((k, u) => k + u.count, 0), 0)
    + w.armies.filter(a => !a.gone && a.side === 0).reduce((n, a) => n + a.units.reduce((k, u) => k + (u.vas === v.id ? u.count : 0), 0), 0);
  const people = held.reduce((n, p) => n + (p.eco?.pop || 0), 0);
  return { men, people: Math.round(people), gold: Math.floor(v.gold || 0), places: held.length, share: men / Math.max(20, yourMen(w)) };
}

// Five minutes ahead: where their opinion is heading, and the trouble it will bring.
export function outlook(w, v) {
  const now = opinion(w, v).total, soon = opinion(w, v, w.time + AHEAD).total;
  const risingNow = risingOpinion(w, v), risingSoon = risingOpinion(w, v, w.time + AHEAD);
  let warn = null;
  if (v.landless) warn = null;
  else if (holdsFaith(w, v)) warn = null;   // (a friend keeps faith, F1; so does one whose child you keep)
  else if (!isKin(v) && kinWar(w, v) && baseOpinion(w, v) <= FACTION_ANGER + 8) warn = `Will rise with ${kinWar(w, v).name}, ${boundWords(w, v, kinWar(w, v).index)}, while you are at war with it`;
  else if (!v.refusing && risingNow >= REFUSE && risingSoon < REFUSE) warn = 'Will stop paying dues within five minutes';
  else if (!isKin(v) && risingNow > FACTION_ANGER && risingSoon <= FACTION_ANGER) warn = 'Will be ripe to join a faction within five minutes';
  return { now, soon, trend: soon - now, warn };
}

// The faction against you, or the makings of one: who is in it, who is close, their men
// against yours, and when they will make their demand.
export function factionView(w) {
  const F = w.faction, ids = F?.members || [];
  const members = ids.map(id => w.vassals.find(o => o.id === id)).filter(Boolean);
  const close = landed(w).filter(v => !ids.includes(v.id) && risingOpinion(w, v) <= FACTION_ANGER + 8);
  const men = members.reduce((n, v) => n + powerOf(w, v).men * (v.title ? TITLED.faction : 1), 0);
  return { F, members, close, men, yours: yourMen(w), demandIn: F && !F.asked && members.length >= 2 ? Math.max(0, ULTIMATUM - (w.time - F.since)) : null };
}

// Forgotten marks are dropped, and a vassal who sours enough stops paying. Feuds start
// and burn out, and the discontented gather into a faction. dt: seconds since last time.
export function tickVassals(w, dt = 5) {
  // The departed and the imprisoned sit on no council.
  for (const v of w.vassals) if ((v.gone || v.prison) && (v.council || v.seat)) { v.council = false; v.seat = null; }
  // (nor kin who have died or married away from your court)
  for (const p of w.people) if (p.kind === 'kin' && p.council && (!p.alive || p.family !== 0)) { p.council = false; p.seat = null; }
  for (const v of living(w)) {
    // Older saves: a knack, a named seat for a councillor, no favours yet.
    v.knack ??= Object.keys(KNACKS)[v.id % 3];
    v.favours ??= 0;
    v.title ??= 0;
    if (v.council && !v.seat) v.seat = Object.keys(SEATS).find(k => !seatHolder(w, k)) || null;
    if (!v.council) { v.seat = null; v.oldSeat = false; }
    if (!holdingsOf(w, v).length && !v.landless) { v.gone = true; v.council = false; v.seat = null; continue; }
    // A want met long enough is a debt of thanks paid; they find something new to want.
    const want = WANTS[v.want];
    if (want?.met(w, v)) {
      v.wantMet ??= w.time;
      if (w.time - v.wantMet > WANT_KEPT) {
        mark(w, v, 8, `You gave them ${want.text}`, 2400);
        newWant(w, v);
      }
    } else v.wantMet = null;
    if (v.wed && !v.wed.broken && !w.houses[v.wed.house]?.alive) {
      v.wed.broken = true;
      mark(w, v, -6, `${w.houses[v.wed.house]?.name || 'Their spouse\'s house'} is broken`, 1800);
      remember(w, v, `Their spouse's house, ${w.houses[v.wed.house]?.name}, was broken`);
    }
    if (v.landless) continue;
    const o = risingOpinion(w, v), friend = holdsFaith(w, v);
    if (v.refusing && friend) { v.refusing = false; w.log(`${v.name} pays their dues again: ${childHeld(w, v) ? 'their child is with you' : 'they are your friend'}.`); }
    else if (!v.refusing && !friend && o < REFUSE) {
      v.refusing = true;
      remember(w, v, 'Stopped paying dues');
      w.log(`${v.name} is too aggrieved to pay you dues or send men.`, 1);
    } else if (v.refusing && o >= REFUSE + 8) {
      v.refusing = false;
      w.log(`${v.name} pays their dues again.`);
    }
    // Already aggrieved, and at war with their spouse's house: they take its side and rise with it.
    // The match alone never does this (baseOpinion leaves the war on their kin out).
    const K = kinWar(w, v);
    if (K && !isKin(v) && !friend && baseOpinion(w, v) <= FACTION_ANGER) defectToKin(w, v, K);
  }
  tickFeuds(w, dt);
  tickClaims(w);
  tickFaction(w);
  tickPetitions(w);
}

function defectToKin(w, v, K) {
  const held = holdingsOf(w, v);
  for (const p of held) {
    if (v.title) for (const u of p.garrison || []) u.count *= TITLED.faction;
    p.vassal = null; p.owner = K.index; p.free = null;
  }
  sweepCaptives(w);
  v.gone = true; v.council = false; v.seat = null; v.rebel = true;
  const bound = boundWords(w, v, K.index);
  remember(w, v, `Rose against you with ${K.name}, ${bound}`);
  for (const o of living(w)) mark(w, o, 8, 'Stood by you when others rose', 2400);
  w.log(`${v.name} takes ${K.name}'s side, ${bound}, and rises with it! ${held.map(p => p.name).join(', ')} now stand${held.length > 1 ? '' : 's'} for ${K.name}.`, 1);
  w.chron?.(`${v.name} rose against you with ${K.name}, ${bound}.`);
  w.hooks.herald?.({ house: { name: v.name, color: v.color }, title: 'A vassal takes their kin\'s side', text: `${v.name} will not stand against ${K.name}, ${bound}, and rises with it. ${held.map(p => p.name).join(', ')} now stand for ${K.name}.` });
}

function newWant(w, v) {
  const ok = Object.keys(WANTS).filter(k => k !== v.want && wantable(w, v, k));
  const left = ok.filter(k => !WANTS[k].met(w, v) || k === 'title');
  const pick = left.length ? left : ok;
  setWant(w, v, pick[Math.floor(w.rand() * pick.length)]);
  remember(w, v, `Came to want ${WANTS[v.want].text}`);
  w.log(`${v.name} now wants ${WANTS[v.want].text}.`);
}

// A good turn they will repay: an owed favour lets a demand or a harder bargain pass
// without bad blood.
export function owe(w, v, why) {
  bond(w, v, lordOf(w, 0), why[0].toUpperCase() + why.slice(1));   // (a favour kept: ties.js)
  if ((v.favours || 0) >= FAVOURS) return;
  v.favours = (v.favours || 0) + 1;
  remember(w, v, `Owes you a favour for ${why}`);
}

const landed = w => living(w).filter(v => !v.landless && holdingsOf(w, v).length);
const near = (w, a, b) => Math.min(...holdingsOf(w, a).flatMap(p => holdingsOf(w, b).map(q => Math.hypot(p.x - q.x, p.z - q.z))));

function tickFeuds(w, dt) {
  const vs = landed(w);
  for (const v of vs) {
    const foe = v.feud && w.vassals.find(o => o.id === v.feud);
    if (v.feud && (!foe || foe.gone || foe.prison || foe.landless)) { endFeud(w, v, null); continue; }
    if (foe) {
      // They raid each other's fields: both villages bleed people a little.
      for (const p of holdingsOf(w, v)) if (p.eco) p.eco.pop = Math.max(10, p.eco.pop * (1 - 0.0004 * dt));
      // Left long enough, a feud burns itself out.
      if (w.time - v.feudSince > 1500 && v.id < foe.id && w.rand() < dt / 600) { w.log(`${v.name} and ${foe.name} have tired of their feud.`); endFeud(w, v, foe); makeRivals(w, v, foe, 'since their feud'); }
    }
  }
  // One feud at a time, and a quiet spell after each; none under the king's peace.
  if (decreed(w, 'peace') || vs.some(v => v.feud) || vs.length < 2 || w.time - Math.max(0, ...w.vassals.map(v => v.feudSince ?? -1e9)) < FEUD_EVERY) return;
  for (const v of vs) {
    if (v.feud) break;
    const hot = TEMPERS[v.temper].want || TEMPERS[v.temper].honour ? 2 : 1;
    if (w.rand() >= dt / FEUD_EVERY * hot / vs.length) continue;
    const foe = vs.filter(o => o !== v).sort((a, b) => near(w, v, a) - near(w, v, b))[0];
    if (!foe) continue;
    const why = ['a boundary stone moved in the night', 'cattle driven off', 'an insult at your table', 'a marriage refused', 'a mill on a shared stream'][Math.floor(w.rand() * 5)];
    for (const [a, b] of [[v, foe], [foe, v]]) { a.feud = b.id; a.feudSince = w.time; remember(w, a, `Fell into a feud with ${b.name} over ${why}`); }
    w.log(`${v.name} and ${foe.name} are feuding over ${why}. They look to you to judge it.`, 1);
    w.hooks.herald?.({ house: { name: v.name, color: v.color }, title: 'A feud among your vassals', text: `${v.name} and ${foe.name} have fallen out over ${why}. Judge between them, or pay to reconcile them, before it sours them both.` });
  }
}

export function endFeud(w, v, foe) {
  v.feud = null;
  if (foe) foe.feud = null;
}

// The discontented band together. When two or more have waited long enough, they make a
// demand: lighter dues and levies, or, if those are light already, their freedom.
function tickFaction(w) {
  const F = w.faction;
  const angry = landed(w).filter(v => !isKin(v) && !holdsFaith(w, v) && risingOpinion(w, v) <= FACTION_ANGER);
  // (two rivals never stand in one faction: the later of them stays out, R1)
  const apart = ids => ids.reduce((kept, id) => { const v = w.vassals.find(o => o.id === id); return kept.some(k => vassalRivals(w, v, w.vassals.find(o => o.id === k))) ? kept : [...kept, id]; }, []);
  if (F) {
    F.members = apart(F.members.filter(id => { const v = w.vassals.find(o => o.id === id); return v && !v.gone && !v.prison && !holdsFaith(w, v) && risingOpinion(w, v) < FACTION_ANGER + 15; }));
    for (const v of angry) if (!F.members.includes(v.id) && !F.members.some(id => vassalRivals(w, v, w.vassals.find(o => o.id === id)))) { F.members.push(v.id); w.log(`${v.name} has joined the faction against you.`, 1); }
    if (F.members.length < 2) { if (!F.members.length || w.time - F.since > ULTIMATUM * 3) { w.faction = null; w.log('The faction among your vassals has broken up.'); } return; }
    if (!F.asked && w.time - F.since > ULTIMATUM) {
      F.asked = true;
      const vs = F.members.map(id => w.vassals.find(o => o.id === id));
      const c = claimant(w, vs), H = c && w.houses[c.house];
      F.demand = c ? 'king' : vs.every(v => v.dues === 0 && v.levy === 0) ? 'free' : 'dues';
      F.claimant = c?.house ?? null;
      w.hooks.offer?.({ house: { alive: true, name: 'Your vassals' }, title: 'Your vassals make a demand',
        text: c ? `${vs.map(v => v.name).join(', ')} will have ${H.lord} of ${H.name} (${c.why}) for their king in your place.\n\nGive way: ${plural(vs.length, 'vassal')} pay${vs.length > 1 ? '' : 's'} light dues and send light levies; ${H.name} becomes your ally (you could not war on it without betraying it); a gift of about ${kingGift(w)} gold to ${H.name}. No place is lost.\n\nRefuse: they rise, and ${vs.reduce((n, v) => n + holdingsOf(w, v).length, 0)} villages with ${vs.reduce((n, v) => n + powerOf(w, v).men, 0)} men go over to ${H.name}, which goes to war on you. The vassals who stood by you think the better of you (+8).`
          : `${vs.map(v => v.name).join(', ')} ${F.demand === 'free' ? 'demand to hold their villages free of you' : 'demand light dues and light levies for all of them'}. Refuse, and they rise.`,
        accept: () => w.factionAnswer(true), decline: () => w.factionAnswer(false) });
    }
    return;
  }
  const founders = apart(angry.map(v => v.id));
  if (founders.length >= 2) {
    w.faction = { members: founders, since: w.time, asked: false };
    w.log(`${founders.map(id => w.vassals.find(o => o.id === id).name).join(' and ')} have formed a faction against you.`, 1);
    w.hooks.sound?.('boom'); // audio
  }
}

// The king a faction would have in your place (2026-11-21, roadmap "a faction demanding a different
// king"): the house one of its members is wed into, else, once you are a duke and they are a real force
// (30% of your men), the strongest house they know. The house must be at peace with you and not your
// vassal. null: they ask for dues or freedom as before.
export const CLAIMANT_FORCE = 0.3;
// Giving way to a king-faction costs light dues and levies, an ally in their king's house, and a one-time
// gift to that house: about 15% of your purse (floor 100, to the nearest 50; never a place) (ruling, 2026-11-21).
export const KING_GIFT = 0.15;
export const kingGift = w => { const g = Math.max(0, Math.floor(w.houses[0].gold || 0)); return Math.min(g, Math.max(100, Math.round(g * KING_GIFT / 50) * 50)); };
export function claimant(w, members) {
  members = members.filter(v => !isKin(v));
  const ok = H => H && H.alive && w.knows(H.index) && !w.atWar(0, H.index) && !married(w, H.index) && !w.dip[H.index].vassal && !keepsPeace(w, H.index);   // (crown.js)
  const kin = members.filter(isWed).map(v => w.houses[v.wed.house]).filter(ok).sort((a, b) => houseOpinion(w, b.index) - houseOpinion(w, a.index))[0];
  if (kin) return { house: kin.index, why: 'the house one of them is wed into' };
  if (!['Duke', 'King'].includes(w.rank)) return null;
  const men = members.reduce((n, v) => n + powerOf(w, v).men * (v.title ? TITLED.faction : 1), 0);
  if (men < CLAIMANT_FORCE * yourMen(w)) return null;
  const best = greatHouses(w).filter(ok).sort((a, b) => w.strength(b.index) - w.strength(a.index))[0];
  return best ? { house: best.index, why: 'the strongest house they know' } : null;
}

// What one of a vassal's places earns this step is split between the vassal and you.
export function share(w, v, gold) {
  if (v.refusing) { v.gold += gold; return 0; }
  const yours = gold * duesShare(v);
  v.gold += gold - yours;
  v.paid += yours;
  return yours;
}

export const moodWord = n => n >= 50 ? 'Devoted' : n >= 25 ? 'Loyal' : n >= 5 ? 'Content' : n > -5 ? 'Neutral' : n > -10 ? 'Wary' : n > REFUSE ? 'Resentful' : 'Defiant';
export const moodColor = n => n >= 25 ? '#8fd16a' : n >= 5 ? '#c9d16a' : n > -10 ? '#e8c45a' : n > REFUSE ? '#e8904a' : '#ff6a5a';

// ---- dealing with a vassal (from the Realm screen and the place panel) ----

// How likely a vassal you arrest is to flee to their men and rise instead. One who still
// pays you comes quietly; a defiant one weighs their men against yours at your seat.
export function arrestOdds(w, v) {
  if (v.landless || isKin(v) || holdsFaith(w, v) || risingOpinion(w, v) >= REFUSE) return 0;
  const seat = w.home, mine = seat?.town ? seat.town.garrison().reduce((n, r) => n + r.alive, 0) : 0;
  const theirs = powerOf(w, v).men;
  return Math.max(0.1, Math.min(0.8, theirs / Math.max(1, theirs + mine)));
}

// What a gift does for a vassal (court.js giftPerson has taken the gold from you).
export function vassalGift(w, v) {
  const T = TEMPERS[v.temper];
  v.gold += GIFT;
  if (v.want === 'gold' && !WANTS.gold.met(w, v)) owe(w, v, 'a gift when they needed it');
  v.gifted = w.time;
  mark(w, v, 15 * (T.dues ? 1.5 : 1), 'Your gifts', 900);
  remember(w, v, `Received a gift of ${GIFT} gold`);
  return `${v.name} thanks you for the gift.`;
}

// What you can do for or to a vassal. Returns { ok, text } or null if `act` is not one of
// these (world.vassalAct handles dues, levies and feuds).
export function interact(w, v, act, arg) {
  const me = w.houses[0], T = TEMPERS[v.temper];
  if (act === 'claim') return grantClaim(w, v);
  if (act === 'honour') {
    const wait = (v.honoured ?? -1e9) + HONOUR_EVERY - w.time;
    if (wait > 0) return { ok: false, text: `Honoured lately: again in ${Math.ceil(wait / 60)} min` };
    v.honoured = w.time;
    // (more with your lord at court: their diplomacy)
    mark(w, v, 8 * (T.honour || 1) + courtHonour(w), 'Honoured before your court', 900);
    diplomacyFrom(w, 0, 'honour', v.pid, 'a vassal honoured');
    remember(w, v, 'Honoured before your court');
    // The proud among the rest mind being passed over.
    for (const o of living(w)) if (o !== v && TEMPERS[o.temper].honour) mark(w, o, -3, `You honoured ${v.name} over them`, 600);
    return { ok: true, text: `You raise ${v.name} before your court.` };
  }
  if (act === 'marry') {
    const h = +arg, H = w.houses[h], cost = H && matchCost(w, h);
    if (v.landless) return { ok: false, text: `${v.name} holds no land to bring to a match` };
    if (isWed(v) || v.spouse) return { ok: false, text: `${v.name} is wed already` };
    if (!H || !suitors(w, v).includes(H)) return { ok: false, text: `${H?.name || 'That house'} will not take a match now` };
    if (me.gold < cost) return { ok: false, text: `Needs ${cost} gold for your share of the dowry` };
    me.gold -= cost;
    H.gold += cost;
    v.wed = { house: h, at: w.time };
    courtSpouse(w, v, h, bridegroom(w, h, v));   // (a person of theirs comes to the vassal's court)
    sway(w, h, 8, 'Matched with your vassal');
    mark(w, v, 6, `Wed into ${H.name}`, Infinity);
    owe(w, v, 'a good match');
    for (const o of living(w)) if (o !== v && (TEMPERS[o.temper].honour || TEMPERS[o.temper].want)) mark(w, o, -3, `You made a match for ${v.name}`, 900);
    remember(w, v, `Wed into ${H.name}, a match you arranged`);
    w.log(`${v.name} is wed into ${H.name}.`, 1);
    w.chron?.(`${v.name} was wed into ${H.name}, a match arranged by your court.`);
    return { ok: true, text: `${v.name} weds into ${H.name}. ${H.lord} thinks the better of you.` };
  }
  if (act === 'title') {
    const k = (v.title || 0) + 1, cap = titleCap(w);
    if (v.landless) return { ok: false, text: `${v.name} holds no land to take a title from` };
    if (k > cap) return { ok: false, text: cap ? `As ${w.rank.toLowerCase()} you can raise no one above ${TITLES[cap].name.toLowerCase()}` : 'From the rank of count you can raise a vassal to a title' };
    const seat = holdingsOf(w, v)[0], was = v.name;
    v.title = k;
    diplomacyFrom(w, 0, 'vassal', v.pid, 'a vassal raised to a title');
    // (your own blood have no "Sir" to lose: "Aelis of Ashford" becomes "Lady Aelis of Ashford")
    const bare = v.family === 0 ? v.name.replace(/^(Sir|Lady|Dame|Baron|Baroness|Count|Countess|Duke|Duchess) /, '') : v.name.split(' ').slice(1).join(' ');
    v.name = `${titleName(v)} ${bare}`;
    mark(w, v, 10 * (T.honour || 1), `Raised to ${TITLES[k].name.toLowerCase()}`, Infinity);
    for (const o of living(w)) if (o !== v && (TEMPERS[o.temper].honour || TEMPERS[o.temper].want)) mark(w, o, -4, `You raised ${v.name} over them`, 900);
    remember(w, v, `Raised by you to ${titleName(v).toLowerCase()} of ${seat.name}`);
    w.log(`${was} is ${titleName(v)} of ${seat.name} now.`, 1);
    w.chron?.(`${was} was raised to ${titleName(v).toLowerCase()} of ${seat.name}.`);
    return { ok: true, text: `${was} kneels, and rises ${titleName(v)} of ${seat.name}.` };
  }
  if (act === 'demand') {
    const n = Math.floor((v.gold || 0) / 2);
    if (n < DEMAND_MIN) return { ok: false, text: `Their purse holds too little to ask for (${Math.floor(v.gold || 0)} gold)` };
    if (v.favours > 0) {
      v.favours--;
      v.gold -= n; me.gold += n;
      remember(w, v, `Paid you ${n} gold, as they owed you`);
      return { ok: true, text: `${v.name} pays ${n} gold without a word: they owed you.` };
    }
    if (opinion(w, v).total <= FACTION_ANGER) {
      markOn(w, v, lordOf(w, 0), -5, 'Asked for more than was owed', 900, { slight: true, why: 'since you pressed them for gold' });
      return { ok: false, text: `${v.name} refuses to pay you a coin more.` };
    }
    v.gold -= n; me.gold += n;
    mark(w, v, -15 * (T.dues ? 1.5 : 1), 'You demanded gold of them', 1800);
    remember(w, v, `Made to pay you ${n} gold`);
    return { ok: true, text: `${v.name} pays ${n} gold, with a sour face.` };
  }
  if (act === 'seat' || act === 'unseat') {
    if (act === 'unseat') {
      if (!v.council) return { ok: false, text: `${v.name} has no seat on your council` };
      v.council = false; v.seat = null;
      markOn(w, v, lordOf(w, 0), -10, 'Put off your council', 1200, { slight: true, why: 'since you put them off your council' });
      remember(w, v, 'Put off your council');
      return { ok: true, text: `${v.name} leaves your council.` };
    }
    if (!SEATS[arg]) return { ok: false, text: `No such council seat: ${arg}` };
    const was = seatHolder(w, arg);
    if (was === v && v.oldSeat) {
      v.oldSeat = false;
      remember(w, v, `Confirmed as your ${SEATS[arg].name.toLowerCase()}`);
      return { ok: true, text: `You confirm ${v.name} as your ${SEATS[arg].name.toLowerCase()}.` };
    }
    if (was === v) return { ok: false, text: `${v.name} is your ${SEATS[arg].name.toLowerCase()} already` };
    const beside = seatRival(w, v, was);
    if (beside) return { ok: false, text: `${v.name} will not sit with ${beside.name}` };
    if (was) { was.council = false; was.seat = null; markOn(w, was, lordOf(w, 0), -10, 'Put off your council', 1200, { slight: true, why: 'since you put them off your council' }); remember(w, was, `Put off your council for ${v.name}`); }
    const moved = v.council;
    v.council = true; v.seat = arg; v.oldSeat = false;
    remember(w, v, `Made your ${SEATS[arg].name.toLowerCase()}`);
    return { ok: true, text: `${v.name} is your ${SEATS[arg].name.toLowerCase()} now${was ? `, in place of ${was.name}` : moved ? '' : ''}.` };
  }
  if (act === 'grant') {
    const p = arg, c = w.canGrant(p);
    if (v.prison) return { ok: false, text: `${v.name} is in your dungeon` };
    if (!c.ok) return { ok: false, text: c.why };
    w.grant(p, v);
    owe(w, v, `the gift of ${p.name}`);
    return { ok: true, text: `${p.name} is held for you by ${v.name} now.` };
  }
  if (act === 'revoke') {
    if (!arg) return { ok: false, text: 'No such place' };
    if (arg.vassal !== v.id) return { ok: false, text: `${v.name} does not hold ${arg.name}` };
    // (a grant is taken back only from a vassal you hold prisoner: creator, 2026-11-30)
    if (!v.prison) return { ok: false, text: `Only from a vassal you hold prisoner: imprison ${v.name} first` };
    if (!w.revoke(arg)) return { ok: false, text: `${arg.name} is not yours to take back` };
    return { ok: true, text: `You take ${arg.name} back from ${v.name}.` };
  }
  if (act === 'pardon') {
    if (!w.pardon(v)) return { ok: false, text: `${v.name} is not in your dungeon` };
    owe(w, v, 'their pardon');
    return { ok: true, text: `${v.name} walks free, and waits at your court for land.` };
  }
  if (act === 'banish') {
    if (!v.prison) return { ok: false, text: `${v.name} is not in your dungeon` };
    // (what they still hold comes back to you with them gone, at the same cost with the others as taking it back)
    for (const p of holdingsOf(w, v)) w.revoke(p);
    v.prison = false; v.gone = true; v.banished = true;
    betray(w, lordOf(w, 0), v);
    slighted(w, v, lordOf(w, 0), 'since you banished them');
    remember(w, v, 'Banished from the realm');
    for (const o of living(w)) mark(w, o, -4, `You banished ${v.name}`, 1200);
    w.log(`${v.name} is put on the road out of the realm, and will not come back.`);
    return { ok: true, text: `${v.name} is banished.` };
  }
  if (act === 'arrest') {
    const odds = arrestOdds(w, v);
    if (!betray(w, lordOf(w, 0), v)) slighted(w, v, lordOf(w, 0), 'since you moved to arrest them');
    for (const o of living(w)) if (o !== v) mark(w, o, -10 * harmWeight(v), `You imprisoned ${v.name}`, 2400);
    if (odds && w.rand() < odds) {
      // Warned in time: they ride to their men and their villages close their gates to you.
      const held = vassalRises(w, v, 'Fled your guards and rose against you');
      w.log(`${v.name} was warned and fled your guards! ${held.map(p => p.name).join(', ')} stands against you now.`, 1);
      w.chron(`${v.name} fled arrest and rose against you.`);
      w.hooks.herald?.({ house: { name: v.name, color: v.color }, title: `${v.name} rises`, text: `Warned of your guards, ${v.name} rode to their own men. ${held.map(p => p.name).join(', ')} shuts its gates to you; take it back by force.` });
      w.hooks.sound?.('boom'); // audio
      return { ok: false, text: `${v.name} fled and rose against you.` };
    }
    imprison(w, v, 'Thrown into your dungeon');
    return { ok: true, text: `${v.name} is taken to your dungeon.` };
  }
  return null;
}

// A vassal alone against you: their villages close their gates. Returns the places.
export function vassalRises(w, v, memory) {
  const held = holdingsOf(w, v);
  for (const p of held) { p.vassal = null; p.owner = null; p.free = v.name; }
  sweepCaptives(w);
  v.gone = true; v.rebel = true; v.council = false; v.seat = null;
  if (v.feud) endFeud(w, v, w.vassals.find(o => o.id === v.feud));
  remember(w, v, memory);
  return held;
}

// Into your dungeon. Their places stay theirs, run by their household, until you take them back (act 'revoke').
export function imprison(w, v, memory) {
  const held = holdingsOf(w, v);
  v.prison = true; v.council = false; v.seat = null; v.refusing = false;
  if (v.feud) endFeud(w, v, w.vassals.find(o => o.id === v.feud));
  if (w.faction) w.faction.members = w.faction.members.filter(id => id !== v.id);
  remember(w, v, memory);
  w.log(`${v.name} is in your dungeon.${held.length ? ` ${held.map(p => p.name).join(', ')} ${held.length > 1 ? 'are' : 'is'} still theirs until you take ${held.length > 1 ? 'them' : 'it'} back.` : ''}`, 1);
}

// ---- petitions ----
// Now and then a vassal comes to your seat to ask something of you (shown as a choice).
const PETITIONS = {
  relief: {
    when: (w, v) => true,
    make: (w, v, p) => {
      const n = 60;
      return { title: `${v.name} asks for help`, text: `A lean year at ${p.name}: the stores are low before the harvest. ${v.name} asks you for ${n} gold to buy grain.`,
        choices: [
          { label: `Send ${n} gold`, ok: () => w.houses[0].gold >= n, why: () => `you have ${Math.floor(w.houses[0].gold)}`, need: () => w.houses[0].gold < n && `You no longer have ${n} gold to send`, run: () => { w.houses[0].gold -= n; v.gold += n; mark(w, v, 12, 'You helped them through a lean year', 1800); owe(w, v, 'your help in a lean year'); remember(w, v, 'Helped by you through a lean year'); return `${p.name} eats, and ${v.name} owes you for it.`; } },
          { label: 'They must manage', run: () => { mark(w, v, -8, 'You left them to go hungry', 1200); remember(w, v, 'Refused help in a lean year'); return `${v.name} goes home with nothing.`; } },
        ] };
    },
  },
  build: {
    when: (w, v) => v.gold >= 80,
    make: (w, v, p) => {
      // BUILDINGS keys only: the chapel is `monastery` (a made-up kind froze the map, 2026-11-21)
      const k = ['monastery', 'market', 'well'].find(b => !p.eco?.buildings?.[b]) || 'house';
      const what = { monastery: 'a chapel', market: 'a market', well: 'a well', house: 'new houses' }[k];
      return { title: `${v.name} asks leave to build`, text: `${v.name} would raise ${what} at ${p.name} from their own purse, and asks your leave.`,
        choices: [
          { label: 'Give your leave', need: () => v.gold < 60 && `${v.name} no longer has the 60 gold to build with`, run: () => { v.gold -= 60; if (p.eco?.buildings && BUILDINGS[k]) p.eco.buildings[k] = (p.eco.buildings[k] || 0) + 1; mark(w, v, 6, 'You let them build', 1200); remember(w, v, `Built ${what} at ${p.name}`); return `${v.name} builds ${what} at ${p.name}.`; } },
          { label: 'Forbid it', run: () => { mark(w, v, -6, 'You forbade them to build', 1200); return `${v.name} is told no.`; } },
        ] };
    },
  },
  banner: {
    when: (w, v) => TEMPERS[v.temper].honour || TEMPERS[v.temper].want,
    make: (w, v) => ({ title: `${v.name} asks an honour`, text: `${v.name} asks to carry your banner before the court at the next feast day. The others would see it.`,
      choices: [
        { label: 'Grant it', run: () => { mark(w, v, 10, 'Carried your banner', 1800); for (const o of living(w)) if (o !== v && (TEMPERS[o.temper].honour || TEMPERS[o.temper].want)) mark(w, o, -4, `You favoured ${v.name}`, 900); remember(w, v, 'Carried your banner before the court'); return `${v.name} carries your banner, and the court notices.`; } },
        { label: 'Refuse', run: () => { mark(w, v, -5, 'Refused an honour', 900); return `${v.name} bows stiffly.`; } },
      ] }),
  },
  thanks: {
    when: (w, v) => v.gold >= 120 && opinion(w, v).total >= 25,
    make: (w, v) => {
      const n = Math.round(v.gold / 3 / 10) * 10;
      return { title: `A gift from ${v.name}`, text: `${v.name} has had a good year, and sends you ${n} gold with their thanks.`,
        choices: [
          { label: `Take it gladly (+${n} gold)`, need: () => v.gold < n && `${v.name}'s purse no longer holds ${n} gold`, run: () => { v.gold -= n; w.houses[0].gold += n; mark(w, v, 3, 'You took their gift kindly', 900); return `${n} gold comes in from ${v.name}.`; } },
          { label: 'Send it back with your thanks', run: () => { mark(w, v, 10, 'You returned their gift', 1800); return `${v.name} is touched.`; } },
        ] };
    },
  },
};

function tickPetitions(w) {
  if (!w.hooks.choice) return;
  w.petitionAt ??= w.time + PETITION_EVERY[0];
  if (w.time < w.petitionAt) return;
  const seat = w.home;
  const vs = landed(w).filter(v => !v.refusing && w.time - v.since > 180);
  if (!seat?.town || seat.owner !== 0 || !vs.length) { w.petitionAt = w.time + 60; return; }
  w.petitionAt = w.time + PETITION_EVERY[0] + w.rand() * (PETITION_EVERY[1] - PETITION_EVERY[0]);
  const v = vs[Math.floor(w.rand() * vs.length)], p = holdingsOf(w, v)[0];
  const kinds = Object.entries(PETITIONS).filter(([, P]) => P.when(w, v));
  const [id, P] = kinds[Math.floor(w.rand() * kinds.length)];
  const ev = P.make(w, v, p);
  w.hooks.choice({ id: `petition-${id}`, from: v, image: PAINTED.has('petition') ? 'assets/art/events/petition.png' : null, at: seat, ...ev, choices: petitionChoices(w, v, id, ev) });
}

// Checked again when chosen: the purse or the vassal may have changed while it waited.
// A choice you can't take says why on its face; ok, why and label are read live, so taxes
// that come in while you read light a greyed choice back up.
export function petitionChoices(w, v, id, ev = PETITIONS[id].make(w, v, holdingsOf(w, v)[0])) {
  const val = f => typeof f === 'function' ? f() : f;
  return ev.choices.map(c => ({
    get ok() { return val(c.ok) ?? true; },
    get why() { return this.ok ? null : val(c.why) ?? null; },
    get label() { return this.why ? `${c.label} (${this.why})` : c.label; },
    run: () => {
      const why = v.gone ? `${v.name} is no longer your vassal` : v.prison ? `${v.name} is in your dungeon` : c.need?.();
      if (why) { console.warn(`[vassals] petition ${id} from ${v.name}: ${why}`); w.log(`${why}.`); return { ok: false, text: `${why}.` }; }   // campaign.js shows a refusal red
      const out = c.run(); w.log(out); return out;
    },
  }));
}
