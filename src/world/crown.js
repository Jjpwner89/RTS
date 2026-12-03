// The crown costs deeds (specs/CROWN.md). The crown is won house by house, each by a deed in that house's own
// character or by beating it, and it ends in one fight for Kingsbridge.
//
// You press your claim once, from the rank of Duke, and every great house answers at once: it backs you (your vassal,
// or its deed done before) or it takes the field against you, and those league (diplomacy.js). When every house backs
// you or is broken and Kingsbridge is yours, you are crowned.
//
// State: w.crownBid = { at } once pressed (saved), and for each house one record, w.dip[h].claim =
// { stand, deed, done, broken, barred }: its stand as last answered, the deed it asks, { how: 'deed' | 'claim' |
// 'knee', at, place, warm } once done, whether its league host was broken, and whether its own deed is closed to you
// for good (you betrayed a marriage). claimStand(w, h) is the one reckoning of how a house stands: the confirm card,
// the answers card, the Claim box and the checks all read it.
import { splitName } from './names.js';
import { FACTIONS, headcount, walledPlace, mergeInto } from './world.js';
import { makeCaptain, ridersOfArmy, alight, board } from './captains.js';
import { married } from './people.js';
import { houseOpinion, holdsGrievance, unsway, stale, WORDS } from './opinion.js';
import { MARCH_LIVE } from './march.js';
import { leagueTrain, trainHeld } from './siege.js';
import { menOf, warScore } from './warbook.js';
import { claimLeague, tickLeague } from './diplomacy.js';
import { trialOffer, trialOff } from './trial.js';
import { workDone } from './works.js';

// Every number of the claim, in one table.
export const CROWN_T = {
  warTerm: 55,             // the war score at which "Acknowledge my claim" may be asked
  peace: 20 * 60,          // seconds of unbroken peace the merchant wants, from the great market's opening
  warm: 30,                // opinion for a walled place handed back at the peace, kept
  cold: 30,                // a backing house with an opinion of you under this sends die-hards to the pretender
  share: 0.4,              // the most of its garrisons a cold house sends
  smallest: 100,           // a pretender's host under this does not march
  march: 12 * 60,          // seconds the pretender has to reach Kingsbridge from setting out
  musters: 3,              // failed musters running that end a league under a pressed claim
  camp: 8 * 60,            // seconds the pretender camps before walls without getting in before his host breaks up
  // The trial of arms, a hothead's or a raider's deed (trial.js).
  trial: {
    gather: 6 * 60,          // seconds from the challenge to the appointed time
    rest: 20 * 60,           // and before it may be asked again after you did not come, or lost
    respect: 20,             // their opinion of you when you win, kept
    refused: -10,            // ... and when you do not come
    offer: 100,              // a house with fewer men under arms than this in all has no trial: its deed is the war term
    floor: 0.8,              // the host it tries for, as a share of your muster, counted once when the challenge is accepted
    half: 0.5,               // at least this of every garrison comes
    most: 0.8,               // and never more than this of any
    truce: 300,              // the truce of honour after the battle (the creator's exception: trial.js)
    near: 40,                // an army this near the field is at it
  },
};

const ORDER = ['Reeve', 'Lord', 'Count', 'Duke', 'King'];

// The living great houses.
export const greatHouses = w => FACTIONS.filter(H => H.index !== 0 && !H.bandit && !H.invader && H.alive);
export const pressed = w => !!w.crownBid;
// A house's record of your claim.
export const claimOf = (w, h) => (w.dip[h].claim ||= { stand: null, deed: null, done: null, broken: false });

// ---- the deeds ----

const placesOf = (w, h) => w.pois.filter(p => p.owner === h && p.kind !== 'camp');
export const cathedralStands = w => w.pois.some(p => p.owner === 0 && p.town?.buildings.some(b => b.kind === 'cathedral' && b.state === 'active'));
// Seconds of unbroken peace with house h since the great market opened (0 while it is shut or you are at war).
export function marketPeace(w, h) {
  if (!workDone(w, 'market') || w.atWar(0, h)) return 0;
  return Math.max(0, w.time - Math.max(w.works.marketAt ?? w.time, w.dip[h].peaceAt ?? 0));
}
// The other houses backing you by a deed or the war term (never by the knee alone).
const byDeed = (w, h) => { const c = claimOf(w, h); return !!c.done && c.done.how !== 'knee' && !c.broken && !w.atWar(0, h); };
export const deedBackers = (w, but) => greatHouses(w).filter(H => H.index !== but && byDeed(w, H.index));
// Houses that could still come to back you that way.
const couldBack = (w, but) => greatHouses(w).filter(H => {
  const c = claimOf(w, H.index);
  return H.index !== but && !c.broken && !(w.dip[H.index].vassal && (!c.done || c.done.how === 'knee'));
});

// Each temper's deed: its words in its lord's voice, what is asked, and how far you are. `possible` is false where
// this world no longer allows it: the house then names the war term.
export const DEEDS = {
  host: {
    words: 'Beat me in the field and I\'ll follow a better soldier.',
    ask: 'A trial of arms: meet all their strength in one battle, by appointment (Meet them in the field)',
    // (a house with all its strength under CROWN_T.trial.offer has no trial: its deed is the war term)
    possible: (w, h) => w.trial?.h === h || menOf(w, h) >= CROWN_T.trial.offer,
    progress: (w, h) => {
      const S = w.trial, c = claimOf(w, h);
      if (S?.h === h && !S.over) return `${S.men} of theirs ${S.due > w.time ? `at ${S.field.name} in ${Math.ceil((S.due - w.time) / 60)} min` : `wait at ${S.field.name}`}`;
      if (c.rest > w.time) return `You may ask again in ${Math.ceil((c.rest - w.time) / 60)} min`;
      return w.atWar(0, h) ? 'Make peace first, then ask for the field' : 'Not yet asked';
    },
  },
  wall: {
    words: 'Take one of my walls. Then I\'ll believe you can hold a kingdom.',
    ask: 'Take one of their walled places by storm or siege (hand it back at the peace and they back you warmly)',
    possible: (w, h) => placesOf(w, h).some(walledPlace),
    progress: (w, h) => { const l = placesOf(w, h).filter(walledPlace).map(p => p.name); return `${w.atWar(0, h) ? 'At war' : 'Not at war'}. Their walls: ${l.slice(0, 4).join(', ') || 'none'}`; },
  },
  marriage: {
    words: 'Kings build. Show me what you have built, and bind our houses.',
    ask: 'A marriage with their house, and a cathedral standing in your lands',
    possible: (w, h) => married(w, h) || (!claimOf(w, h).barred && !holdsGrievance(w, h, 'father')),
    met: (w, h) => married(w, h) && !w.atWar(0, h) && cathedralStands(w),
    progress: (w, h) => `Marriage: ${married(w, h) ? 'yes' : 'not yet'} · Cathedral: ${cathedralStands(w) ? 'yes' : 'not yet'}`,
  },
  market: {
    words: 'Open the roads to trade, and keep them open.',
    ask: `The great market of Kingsbridge open, and ${CROWN_T.peace / 60} minutes of unbroken peace with them since`,
    possible: () => true,
    met: (w, h) => marketPeace(w, h) >= CROWN_T.peace,
    progress: (w, h) => (!workDone(w, 'market') ? 'The great market is shut (hold Kingsbridge, mend its walls, reopen it)'
      : w.atWar(0, h) ? 'The market is open. The peace starts again when this war ends'
        : `The market is open · peace for ${Math.floor(marketPeace(w, h) / 60)} of ${CROWN_T.peace / 60} min`),
  },
  two: {
    words: 'I back winners. Be one.',
    ask: 'Two other houses backing you by their deeds or by the war term (a bent knee does not count)',
    possible: (w, h) => couldBack(w, h).length >= 2,
    met: (w, h) => !w.atWar(0, h) && deedBackers(w, h).length >= 2,
    progress: (w, h) => `${Math.min(2, deedBackers(w, h).length)} of 2 houses`,
  },
  war: {
    words: 'There is nothing you can do for me. Make me, if you can.',
    ask: `Bring them to it by war: a war score of ${CROWN_T.warTerm}, then Acknowledge my claim`,
    possible: () => true,
    progress: (w, h) => (w.atWar(0, h) ? `War score ${Math.round(warScore(w, 0, h))} of ${CROWN_T.warTerm}` : 'Not at war'),
  },
};
export const TEMPER_DEED = { hothead: 'host', raider: 'host', turtler: 'wall', builder: 'marriage', merchant: 'market', schemer: 'two' };

// The deed house h asks of you now: its own, or the war term where its own cannot be done in this world.
export function deedOf(w, h) {
  const c = claimOf(w, h);
  if (c.done?.how === 'deed' && c.deed) return c.deed;
  const own = TEMPER_DEED[FACTIONS[h].trait];
  return own && DEEDS[own].possible(w, h) ? own : 'war';
}

// ---- how a house stands ----

// { stand: 'backs' | 'against' | 'broken', why, deed, words, ask, progress, done, pending }. Before the claim is
// pressed this is what each house would answer: a deed done is remembered and protects nothing. At the press a house
// backs you only if it is your vassal, knelt, or had its deed done while at peace with you; every other house takes
// the field. From then on a house comes over only by its league host broken, the war term or its knee.
export function claimStand(w, h) {
  const d = w.dip[h], c = claimOf(w, h), war = w.atWar(0, h), key = deedOf(w, h), D = DEEDS[key], set = pressed(w);
  const out = { h, deed: key, words: D.words, ask: D.ask, done: c.done, pending: false, progress: '' };
  const say = (stand, why) => Object.assign(out, { stand, why });
  if (d.vassal) return say('backs', 'Sworn to you');
  if (c.broken) return say('broken', 'Their league was broken: they will not fight your claim');
  // (a house married to you cannot take the field against you, so once the claim is said it stands aside: people.js joined)
  if (set && c.aside && married(w, h)) return say('backs', 'Joined to you by marriage: they will not fight your claim');
  if (c.done && !war && (!set || c.stand === 'backs' || c.done.how !== 'deed'))
    return say('backs', c.done.how === 'claim' ? 'They acknowledged your claim at the peace' : c.done.how === 'knee' ? 'They bent the knee' : 'Your deed is done');
  if (set) {
    out.progress = war ? `War score ${Math.round(warScore(w, 0, h))} of ${CROWN_T.warTerm}` : 'Not at war';
    return say('against', war ? 'At war with you' : 'Against your claim');
  }
  out.pending = !!c.done;
  out.progress = c.done ? 'Done, but you are at war with them: make peace before you press, or it does not count' : D.progress(w, h);
  return say('against', war ? 'At war with you' : 'Their price is not paid');
}
export const STAND_WORDS = { backs: 'Backs you', against: 'Stands against you', broken: 'Broken' };

// Why the war term may not be asked of a house, or null.
export function acknowledgeBar(w, h) {
  const c = claimOf(w, h);
  if (c.broken) return 'Their league was broken: they will not fight your claim';
  if (w.dip[h].vassal || (c.done && (!pressed(w) || c.stand === 'backs'))) return 'They have given you their word already';
  return null;
}

// The houses and how each stands, for the cards and the box.
export const claimRows = w => greatHouses(w).map(H => ({ H, ...claimStand(w, H.index) }));
export const resolvedHouses = w => claimRows(w).filter(r => r.stand === 'backs' || r.stand === 'broken');

// ---- pressing ----

export function canPress(w) {
  if (w.crowned || w.part === 2) return { ok: false, why: 'You are crowned' };
  if (pressed(w)) return { ok: false, why: 'Your claim is pressed' };
  if (ORDER.indexOf(w.rank) < ORDER.indexOf('Duke')) return { ok: false, why: 'From the rank of Duke (eleven places)' };
  return { ok: true };
}

// Pressed once, and never taken back. Every house answers at once.
export function pressClaim(w) {
  const can = canPress(w);
  if (!can.ok) return can;
  // (a trial still set is off, and your own first move ends the truce of honour for you)
  trialOff(w, 'you pressed your claim');
  w.honour = null;
  tickLeague(w);
  const rows = claimRows(w).map(r => (married(w, r.h) ? { ...r, stand: 'backs', why: 'Joined to you by marriage: they will not fight your claim' } : r));
  w.crownBid = { at: Math.round(w.time) };
  // (d.backs set here, so the answers card says it once and no herald repeats it)
  for (const r of rows) { Object.assign(claimOf(w, r.h), { stand: r.stand, deed: r.deed, aside: !!married(w, r.h) }); w.dip[r.h].backs = r.stand === 'backs'; }
  w.log('You have pressed your claim to the crown.', 0);
  w.chron('You pressed your claim to the crown.');
  for (const r of rows) w.chron(`${r.H.name} ${r.stand === 'backs' ? 'backs your claim' : 'stands against your claim'}.`);
  w.hooks.sound?.('crown'); // audio
  w.hooks.claim?.(answersCard(w));
  claimLeague(w, true);
  tickCrown(w);
  return { ok: true };
}

// ---- the cards ----

// (before the press, a house not with you shows its price: what could still be done first)
const row = before => r => { const price = before && r.stand === 'against'; return { h: r.h, name: r.H.name, lord: r.H.lord, color: r.H.color, stand: r.stand, standWords: (before ? WOULD : STAND_WORDS)[r.stand],
  why: r.why, quote: price ? r.words : '', ask: price ? (r.pending ? r.progress : r.ask) : '' }; };

export const confirmCard = w => (tickLeague(w), { kind: 'confirm', title: 'Press your claim to the crown?',
  text: `This is said once and cannot be taken back. Every house that does not back you will take the field against you. A deed not done by now cannot be done after.${w.trial && !w.trial.over ? ' Pressing now calls off the trial of arms.' : ''}`,
  rows: claimRows(w).map(row(true)),
  yes: 'Press my claim', no: 'Not yet', run: () => pressClaim(w) });

export const answersCard = w => ({ kind: 'answers', title: 'The realm answers',
  text: 'You are crowned when every great house backs you or is broken, and Kingsbridge is yours.',
  rows: claimRows(w).map(row(false)), yes: 'So be it' });

// ---- time ----

// Deeds that are met by standing facts, backing as it comes and goes, and the stands after pressing.
export function tickCrown(w) {
  if (!w.dip || w.crowned || w.part === 2) return;
  for (const H of greatHouses(w)) {
    const h = H.index, d = w.dip[h], c = claimOf(w, h);
    const key = deedOf(w, h);
    c.deed = key;
    if (!pressed(w) && !c.done && !c.broken && DEEDS[key].met?.(w, h)) deedDone(w, h, 'deed');
    // Backing follows the record: opinion never moves it. Until the claim is pressed only a vassal's counts.
    const stand = claimStand(w, h).stand, backs = pressed(w) ? stand === 'backs' : !!d.vassal;
    if (backs !== d.backs) {
      d.backs = backs;
      if (backs && !d.vassal) {
        w.log(`${H.lord} backs your claim to the crown.`, 0);
        w.chron(`${H.lord} named you the rightful king.`);
        // (said once: not again when the deed or the peace that won them has just been told)
        if (w.time - (c.done?.at ?? -Infinity) > 3) w.hooks.herald?.({ house: H, title: `${H.lord} backs your claim`, text: 'Another great house names you the rightful king.' });
      } else if (!backs && !d.vassal) w.log(`${H.lord} no longer backs your claim.`, 1);
    }
    if (pressed(w)) c.stand = stand;
  }
}
// A house you have just made war on takes its place in the league against your claim at once.
export function turned(w) {
  tickCrown(w);
  claimLeague(w);
  tickCrown(w);
}

// ---- deeds done ----

// A deed is done (or the war term taken, or a knee bent): recorded where it happens. One done in a war counts
// when that war ends, in any peace.
export function deedDone(w, h, how, more = {}) {
  const H = FACTIONS[h];
  if (!H || h === 0 || H.bandit || H.invader || w.crowned || !w.dip?.[h]) return;
  const c = claimOf(w, h);
  // (deeds are done before the claim is pressed; after it, only the war term and the knee bring a house over)
  if (how === 'deed' && (pressed(w) || c.done)) return;
  if (c.done && c.stand === 'backs') return;
  c.done = { ...c.done, how, at: Math.round(w.time), ...more };
  if (how !== 'deed' || more.respect) return;   // (a trial won is heralded by its own: trial.js)
  const war = w.atWar(0, h);
  w.log(`You have done what ${H.lord} asked: they will back you when you press your claim.`, 0);
  w.chron(`You did what ${H.lord} asked for your claim.`);
  w.hooks.herald?.({ house: H, title: `${H.lord}'s deed is done`, text: `“${DEEDS[c.deed || deedOf(w, h)].words}” You have. ${war ? `Once this war ends, ${H.name} will back your claim when you press it.` : `${H.name} will back your claim when you press it.`} Make war on them before then and it is lost.` });
}

// A walled place of theirs taken by storm or siege (World.takePlace).
export function wallTaken(w, h, p) {
  if (w.crowned || pressed(w) || !w.dip?.[h]) return;
  const H = FACTIONS[h];
  if (H.trait === 'turtler' && !claimOf(w, h).broken && !claimOf(w, h).done) { claimOf(w, h).deed = 'wall'; deedDone(w, h, 'deed', { place: p.id }); }
}
// A walled place won that way handed back at the peace (peace.js): they back you warmly.
export function handedBack(w, h, p) {
  const c = w.dip?.[h]?.claim;
  if (!c?.done || c.done.place !== p.id || c.done.warm) return;
  c.done.warm = true;   // (opinion.js: a standing reason from now on)
  stale(w);
  w.log(`${FACTIONS[h].lord} has ${p.name} back, and thinks the better of you for it.`);
}

// ---- the pretender, the stand and the crowning ----

const ENGINES = new Set(['ram', 'ladder', 'mangonel', 'trebuchet']);
const BANNER = '#7a2f55';
const GATHER = 9 * 60;   // (a muster this many seconds' march off, or nearer, so the twelve minutes are a fair bound)
const list = xs => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs[0]);
const resolved = w => claimRows(w).every(r => r.stand === 'backs' || r.stand === 'broken');
const say = (w, who, title, text) => w.hooks.herald?.({ house: { name: who, lord: who, color: BANNER }, title, text });

export const pretenderHost = w => w.armies.find(a => !a.gone && a.pretender) || null;
const fighting = w => w.pois.find(p => p.town?.attackers.some(g => g.pretender && !g.truce && !g.leaving)) || null;

// The die-hards of the houses that back you coldly: of each, (30 − opinion) / 100 of its garrisons, at most two men
// in five. [{ H, p, n }], counting foot only (they take no engines).
export function dieHards(w) {
  const out = [];
  for (const H of greatHouses(w)) {
    const warmth = houseOpinion(w, H.index);
    if (claimStand(w, H.index).stand !== 'backs' || warmth >= CROWN_T.cold) continue;
    const share = Math.min(CROWN_T.share, (CROWN_T.cold - warmth) / 100);
    for (const p of w.pois) {
      if (p.owner !== H.index || p.town) continue;
      const n = Math.floor(headcount(p.garrison.filter(u => !ENGINES.has(u.key))) * share);
      if (n > 0) out.push({ H, p, n });
    }
  }
  return out;
}
// Takes `n` foot out of a garrison, from its last companies first.
function draw(garrison, n) {
  const out = [];
  for (let i = garrison.length - 1; i >= 0 && n > 0; i--) {
    const u = garrison[i];
    if (ENGINES.has(u.key)) continue;
    const k = Math.min(n, u.count);
    u.count -= k; n -= k;
    const part = { ...u, count: k };
    splitName(u, part);
    out.push(part);
    if (!u.count) garrison.splice(i, 1);
  }
  return out;
}

// Every house resolved and Kingsbridge yours: the pretender rises, once. Under a hundred men nobody comes.
function rise(w) {
  const bid = w.crownBid, picked = dieHards(w), total = picked.reduce((n, x) => n + x.n, 0), K = w.crown;
  if (total < CROWN_T.smallest) {
    bid.stand = { none: true, over: true, men: total };
    if (total) {
      w.chron('The die-hards stayed home.');
      say(w, 'The realm', 'The die-hards stay home', `Only ${total} men would march against you, and so none do.`);
    }
    return crown(w);
  }
  // They muster at the furthest of their places that a march from can still reach the city in good time.
  // They take the engines their houses have standing by, where a march slowed by them still arrives in time.
  const houses_ = [...new Set(picked.map(x => x.H.index))];
  const dist = p => Math.hypot(p.x - K.x, p.z - K.z) / (w.winter ? 0.85 : 1);
  const engined = trainHeld(w, houses_) && picked.some(x => dist(x.p) / MARCH_LIVE.engine <= GATHER);
  const far = p => dist(p) / (engined ? MARCH_LIVE.engine : MARCH_LIVE.foot);
  const places = picked.map(x => x.p).sort((a, b) => far(b) - far(a));
  const S = places.find(p => far(p) <= GATHER) || places.at(-1);
  const units = [], from = {};
  for (const x of picked) {
    const got = draw(x.p.garrison, x.n);
    from[x.H.short] = (from[x.H.short] || 0) + headcount(got);
    mergeInto(units, got);
  }
  const coldest = [...new Set(picked.map(x => x.H))].sort((a, b) => houseOpinion(w, a.index) - houseOpinion(w, b.index))[0];
  const c = makeCaptain(w, w.bandits);
  Object.assign(c, { level: 3, king: true });   // (king: no other host takes them on)
  const men = headcount(units);
  const train = engined ? leagueTrain(w, houses_, K) : [];
  mergeInto(units, train);
  const a = w.spawnArmy(w.bandits, units, S, `${c.name}'s host`, 'assault');
  for (const p of ridersOfArmy(w, a)) alight(w, p);
  board(w, a, c);
  Object.assign(a, { pretender: true, kingName: c.name, at: null, path: [K], target: K });
  bid.stand = { name: c.name, captain: c.id, kin: coldest.lord, men, from, at: S.id, since: w.time, held: false, over: false };
  const mins = Math.max(1, Math.round(far(S) / 60)), houses = list(Object.keys(from));
  w.log(`${c.name} claims the crown: ${men} men march from ${S.name} on Kingsbridge.`, 1);
  w.chron(`${c.name}, a cousin of ${coldest.lord}, claimed the crown and marched on Kingsbridge with ${men} men.`);
  say(w, c.name, `${c.name} claims the crown`, `The die-hards of ${houses} will not have you. ${men} of their men march from ${S.name}${train.length ? ` with ${train.length} siege engine${train.length > 1 ? 's' : ''}` : ''} on Kingsbridge under ${c.name}, a cousin of ${coldest.lord}: about ${mins} minute${mins > 1 ? 's' : ''} away. Beat them or turn them back, wherever you meet them, and hold Kingsbridge until you do.`);
  w.hooks.sound?.('warcry'); // audio
  w.updateVision?.();
}

// The pretender is beaten, turned back or has broken up.
// The pretender killed in a fight (captains.js fates): the same end as their host beaten.
export function pretenderBeaten(w) {
  if (w.crownBid?.stand && !w.crownBid.stand.over) beaten(w, 'beaten');
}
function beaten(w, how) {
  const S = w.crownBid.stand;
  S.over = true;
  const c = (w.captains || []).find(c => c.id === S.captain);
  if (c) { c.alive = false; c.died ||= { at: Math.round(w.time), how: 'broken' }; }
  const [title, text] = how === 'hunger' ? [`${S.name}'s host breaks up`, `${S.name}'s men could not get into Kingsbridge and have nothing left to eat: they have gone their ways.`]
    : how === 'broke up' ? [`${S.name}'s host breaks up`, `${S.name} could not bring their men to Kingsbridge in time, and they have gone their ways.`]
    : [`${S.name} is beaten`, `The die-hards are beaten, and ${S.name} claims nothing now.`];
  w.log(text, 0);
  w.chron(how === 'hunger' ? `${S.name}'s host broke up from hunger before Kingsbridge.` : how === 'broke up' ? `${S.name}'s host broke up short of Kingsbridge.` : `The pretender ${S.name} was beaten.`, { battle: how === 'beaten' || how === 'turned back' });
  say(w, S.name, title, text);
  w.hooks.sound?.('fanfare'); // audio
}

// The stand: it ends when the pretender's host is beaten or turned back, wherever it is met.
function tickStand(w) {
  const S = w.crownBid.stand, K = w.crown, host = pretenderHost(w);
  if (host) {
    if (host.retreating) { w.removeArmy(host); return beaten(w, 'turned back'); }
    // (while the city is not yours there is no stand: the twelve minutes start again when it is)
    if (K.owner !== 0) S.since = w.time;
    else if (w.time - S.since > CROWN_T.march) { w.removeArmy(host); return beaten(w, 'broke up'); }
    // (a host that has fought on the road goes on to the city)
    if (!host.halted && !host.path.length && host.at !== K && !w.encounter) Object.assign(host, { at: null, path: [K], target: K });
    return;
  }
  if (fighting(w)) return;
  // The city taken, they hold it: take it back and they are beaten.
  if (K.owner === w.bandits && headcount(K.garrison) > 0) {
    if (!S.held) {
      S.held = true;
      w.log(`${S.name} holds Kingsbridge. Take it back.`, 1);
      say(w, S.name, `${S.name} holds Kingsbridge`, `The die-hards have the city. Take it back, and ${S.name} is beaten.`);
    }
    return;
  }
  beaten(w, w.pois.some(p => p.town?.attackers.some(g => g.pretender && g.starved)) ? 'hunger' : 'beaten');
}

// A backer or a broken house holding Kingsbridge hands it to you, as by terms.
function handOver(w) {
  const K = w.crown, h = K.owner;
  if (h === null || h === 0 || !w.dip[h] || !greatHouses(w).some(H => H.index === h) || w.atWar(0, h) || K.town?.hostile || K.town?.underAttack) return;
  const H = FACTIONS[h];
  w.cede(K, 0);
  w.log(`${H.lord} hands you Kingsbridge.`, 0);
  w.hooks.herald?.({ house: H, title: `${H.lord} gives you Kingsbridge`, text: 'Every house has answered. The royal city is yours.' });
}

// Once your claim is pressed: when every great house backs you or is broken and Kingsbridge is yours, the pretender
// rises, and when they are beaten you are crowned.
export function crownStep(w) {
  const bid = w.crownBid;
  if (!bid || w.crowned || w.part === 2 || w.winner !== null || w.encounter) return;
  if (bid.stand && !bid.stand.over) return tickStand(w);
  if (!resolved(w)) return;
  if (w.crown.owner !== 0) return handOver(w);
  if (w.crown.town?.hostile || w.crown.town?.underAttack || w.crown.falling) return;
  return bid.stand ? crown(w) : rise(w);
}

// You are crowned: by deeds where more of the houses came to you for what you did than by the sword.
export function crown(w) {
  if (w.crowned) return;
  let deeds = 0, sword = 0;
  for (const H of FACTIONS.filter(H => H.index && !H.bandit && !H.invader)) {
    const c = w.dip[H.index]?.claim;
    if (H.alive && !c?.broken && c?.done?.how === 'deed') deeds++;
    else sword++;
  }
  const L = w.coalition;
  if (L?.members.length) {
    for (const a of w.armies) if (!a.gone && a.league && !a.retreating) w.retreat(a);
    w.coalition = { members: [], since: L.since, rest: w.time };
  }
  w.crowned = true; w.winner = 0; w.victory = deeds > sword ? 'deeds' : 'sword';
  if (w.crownBid) w.crownBid.crowned = Math.round(w.time);
  w.chron(w.victory === 'deeds' ? 'The great houses named you king for what you had done, and you were crowned at Kingsbridge.' : 'Kingsbridge was yours, and the houses that would not follow you were beaten or broken: you were crowned.');
  w.hooks.ended(w.winner);
}

// Whether house h keeps from making war on you for your claim's sake: only once it is pressed, and only a house that
// backs you or was broken. Before that every house behaves by its ordinary rules.
export function keepsPeace(w, h) {
  const H = FACTIONS[h];
  if (w.crowned || !pressed(w) || !w.dip?.[h] || h === 0 || !H || H.bandit || H.invader) return false;
  return !!(w.dip[h].claim?.broken || w.dip[h].backs);
}

// You declared war on a house, which may break your word to it (diplomacy.js act 'war'): whatever it had given
// is withdrawn, and a marriage betrayed is closed to you for good.
export function warOn(w, h) {
  const d = w.dip[h], c = claimOf(w, h);
  c.done = null;
  unsway(w, h, WORDS.trialWon);   // (their respect for a trial won goes with the rest of what you had done for them)
}

// ---- what the screens show ----

// Whether the claim is yet something to show: pressed, or a duke with one to press, and not yet crowned.
export const claimShows = w => !w.crowned && w.part !== 2 && (pressed(w) || canPress(w).ok);
const WOULD = { backs: 'Will back you', against: 'Would take the field against you', broken: 'Broken' };

// The Claim box of the Realm screen: each house, its stand and its deed. Before pressing, what each would answer now.
export function claimBox(w, { shield, ico }) {
  if (!claimShows(w)) return '';
  const rows = claimRows(w), done = rows.filter(r => r.stand === 'backs' || r.stand === 'broken').length;
  const chip = s => (s === 'backs' || s === 'broken' ? 'good' : pressed(w) ? 'bad' : 'warn');
  const head = pressed(w) ? `<p><b>${done} of ${rows.length}</b> houses backing you or broken · Kingsbridge ${w.crown.owner === 0 ? '<b class="good">yours</b>' : '<b class="warn">not yours</b>'}</p>`
    : '<p class="note">Not yet pressed. Every house that does not back you will take the field against you; deeds count only if done first.</p>';
  return `<section class="box wide claim"><h4>${ico('crown')} Claim to the crown</h4>${head}${rows.map(r => `<div class="line house">${shield(r.H)}<span class="grow"><b style="color:${r.H.color}">${r.H.name}</b> <span class="chip ${chip(r.stand)}">${(pressed(w) ? STAND_WORDS : WOULD)[r.stand]}</span> <small>${r.H.lord} · ${r.why}</small>${
    r.stand === 'backs' || r.stand === 'broken' ? '' : !pressed(w) && r.deed === 'host' && !r.done ? `<br><small title="${r.ask}">“${r.words}”<br>${r.progress}</small><br><button data-act="trial:${r.h}"${(o => (o.ok ? '' : ` disabled title="${o.why}"`))(trialOffer(w, r.h))}>Meet them in the field</button>` : pressed(w) ? `<br><small title="Break the league's host, win a war score of ${CROWN_T.warTerm} and have them acknowledge your claim, or take their knee">${r.progress}</small>` : `<br><small title="${r.ask}">“${r.words}”<br>${r.progress}</small>`}</span><span class="acts"><button data-act="house:${r.h}">Deal</button></span></div>`).join('')}${
    pressed(w) ? '' : '<p class="acts-row"><button data-act="press">Press your claim to the crown</button></p>'}</section>`;
}

// The map's realm panel: the button, or how the claim stands.
export function claimLine(w) {
  if (!claimShows(w)) return '';
  if (!pressed(w)) return '<button data-act="pressclaim" class="wide">Press your claim to the crown</button>';
  const rows = claimRows(w), done = rows.filter(r => r.stand === 'backs' || r.stand === 'broken').length;
  return `<button data-act="claimbox" class="wide" title="Open the Claim box">Your claim: ${done} of ${rows.length} houses backing you or broken</button>`;
}

// A house's panel: its price for your claim, from the rank of Duke.
export function houseClaimLine(w, h) {
  if (!claimShows(w) || !FACTIONS[h].alive) return '';
  const r = claimStand(w, h);
  if (r.stand !== 'against') return `Your claim: ${r.why.toLowerCase()}${pressed(w) || w.dip[h].vassal ? '' : '. They will back you when you press it'}.`;
  return pressed(w) ? `Against your claim: break the league's host, or bring them to it by war (${r.progress.toLowerCase()}).` : `Their price for your claim: “${r.words}” ${r.progress}.`;
}
