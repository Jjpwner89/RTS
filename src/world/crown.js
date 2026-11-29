// The crown costs deeds (specs/CROWN.md). The crown is won house by house, each by a deed in that house's own
// character or by beating it, and it ends in one fight for Kingsbridge.
//
// You press your claim once, from the rank of Duke, and every great house answers at once: it backs you, stands
// against you, or stands aside and names its deed. Those against league (diplomacy.js). When every house backs you or
// is broken and Kingsbridge is yours, you are crowned.
//
// State: w.crownBid = { at } once pressed (saved), and for each house one record, w.dip[h].claim =
// { stand, deed, done, broken, barred }: its stand as last answered, the deed it asks, { how: 'deed' | 'claim' |
// 'knee', at, place, warm } once done, whether its league host was broken, and whether its own deed is closed to you
// for good (you betrayed a marriage). claimStand(w, h) is the one reckoning of how a house stands: the confirm card,
// the answers card, the Claim box and the checks all read it.
import { FACTIONS, headcount, walledPlace } from './world.js';
import { menOf, warScore } from './warbook.js';
import { grudgeWeight, claimLeague } from './diplomacy.js';
import { workDone } from './works.js';

// Every number of the claim, in one table.
export const CROWN_T = {
  grudge: 15,              // a grudge against you heavier than this sets a house against you
  warTerm: 55,             // the war score at which "Acknowledge my claim" may be asked
  peace: 20 * 60,          // seconds of unbroken peace the merchant wants, from the great market's opening
  warm: 30,                // opinion for a walled place handed back at the peace, kept
  cold: 30,                // a backing house with an opinion of you under this sends die-hards to the pretender
  share: 0.4,              // the most of its garrisons a cold house sends
  smallest: 100,           // a pretender's host under this does not march
  march: 12 * 60,          // seconds the pretender has to reach Kingsbridge from setting out
  musters: 3,              // failed musters running that end a league under a pressed claim
  hostFloor: 30,           // a house with fewer men under arms than this can field no host to beat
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
    ask: 'Beat their great host in the field in a war',
    possible: (w, h) => menOf(w, h) >= CROWN_T.hostFloor,
    progress: (w, h) => `${w.atWar(0, h) ? 'At war' : 'Not at war'}. A great host is a third of their ${menOf(w, h)} men or more, beaten in one fight`,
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
    possible: (w, h) => w.dip[h].married || (!claimOf(w, h).barred && !(FACTIONS[h].grudges || []).some(g => g.kind === 'father' && !(g.by ?? 0))),
    met: (w, h) => w.dip[h].married && !w.atWar(0, h) && cathedralStands(w),
    progress: (w, h) => `Marriage: ${w.dip[h].married ? 'yes' : 'not yet'} · Cathedral: ${cathedralStands(w) ? 'yes' : 'not yet'}`,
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

// { stand: 'backs' | 'against' | 'broken' | 'aside', why, deed, words, ask, progress, done, pending }.
export function claimStand(w, h) {
  const d = w.dip[h], c = claimOf(w, h), war = w.atWar(0, h), key = deedOf(w, h), D = DEEDS[key];
  const out = { h, deed: key, words: D.words, ask: D.ask, done: c.done, pending: false, progress: '' };
  const say = (stand, why) => Object.assign(out, { stand, why });
  if (d.vassal) return say('backs', 'Sworn to you');
  if (c.broken) return say('broken', 'Their league was broken: they will not fight your claim');
  if (c.done && !war) return say('backs', c.done.how === 'claim' ? 'They acknowledged your claim at the peace' : c.done.how === 'knee' ? 'They bent the knee' : 'Your deed is done');
  out.pending = !!c.done;
  out.progress = c.done ? 'Done. It counts when this war ends' : D.progress(w, h);
  if (war) return say('against', 'At war with you');
  if (w.coalition?.members.includes(h)) return say('against', 'In a league against you');
  if (pressed(w) ? c.stand === 'against' : grudgeWeight(w, FACTIONS[h]) > CROWN_T.grudge) return say('against', pressed(w) ? 'Against your claim' : 'They hold too much against you');
  return say('aside', 'Waiting to see your deed');
}
export const STAND_WORDS = { backs: 'Backs you', against: 'Stands against you', broken: 'Broken', aside: 'Stands aside' };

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
  const rows = claimRows(w);
  w.crownBid = { at: Math.round(w.time) };
  for (const r of rows) Object.assign(claimOf(w, r.h), { stand: r.stand, deed: r.deed });
  w.log('You have pressed your claim to the crown.', 0);
  w.chron('You pressed your claim to the crown.');
  for (const r of rows) w.chron(`${r.H.name} ${r.stand === 'backs' ? 'backs your claim' : r.stand === 'against' || r.stand === 'broken' ? 'stands against your claim' : 'stands aside, and names its price'}.`);
  w.hooks.sound?.('crown'); // audio
  w.hooks.claim?.(answersCard(w));
  claimLeague(w, true);
  tickCrown(w);
  return { ok: true };
}

// ---- the cards ----

const row = r => ({ h: r.h, name: r.H.name, lord: r.H.lord, color: r.H.color, stand: r.stand, standWords: STAND_WORDS[r.stand],
  why: r.why, quote: r.stand === 'aside' ? r.words : '', ask: r.stand === 'aside' ? r.ask : '', progress: r.stand === 'aside' ? r.progress : '' });

export const confirmCard = w => ({ kind: 'confirm', title: 'Press your claim to the crown?',
  text: 'This is said once and cannot be taken back. The houses against you will league at once. Each house would answer you now:',
  rows: claimRows(w).map(row),
  yes: 'Press my claim', no: 'Not yet', run: () => pressClaim(w) });

export const answersCard = w => ({ kind: 'answers', title: 'The realm answers',
  text: 'You are crowned when every great house backs you or is broken, and Kingsbridge is yours.',
  rows: claimRows(w).map(row), yes: 'So be it' });

// ---- time ----

// Deeds that are met by standing facts, backing as it comes and goes, and the stands after pressing.
export function tickCrown(w) {
  if (!w.dip || w.crowned || w.part === 2) return;
  for (const H of greatHouses(w)) {
    const h = H.index, d = w.dip[h], c = claimOf(w, h);
    const key = deedOf(w, h);
    c.deed = key;
    if (!c.done && !c.broken && DEEDS[key].met?.(w, h)) deedDone(w, h, 'deed');
    // Backing follows the record: opinion never moves it.
    const stand = claimStand(w, h).stand, backs = stand === 'backs';
    if (backs !== d.backs) {
      d.backs = backs;
      if (backs && !d.vassal) {
        w.log(`${H.lord} backs your claim to the crown.`, 0);
        w.chron(`${H.lord} named you the rightful king.`);
        w.hooks.herald?.({ house: H, title: `${H.lord} backs your claim`, text: 'Another great house names you the rightful king.' });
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
  if (c.done) { if (how !== 'knee' && c.done.how === 'knee') c.done = { how, at: Math.round(w.time), ...more }; return; }
  c.done = { how, at: Math.round(w.time), ...more };
  if (how !== 'deed') return;
  const war = w.atWar(0, h);
  w.log(`You have done what ${H.lord} asked${war ? ': it counts when this war ends' : ''}.`, 0);
  w.chron(`You did what ${H.lord} asked for your claim.`);
  w.hooks.herald?.({ house: H, title: `${H.lord}'s deed is done`, text: `“${DEEDS[c.deed || deedOf(w, h)].words}” You have. ${war ? `When this war ends, ${H.name} will back your claim.` : `${H.name} will back your claim.`}` });
}

// Their great host beaten in the field (warbook.js 'host').
export function hostBeaten(w, h) {
  if (w.crowned || !w.dip?.[h]) return;
  if (deedOf(w, h) === 'host' && !claimOf(w, h).broken) { claimOf(w, h).deed = 'host'; deedDone(w, h, 'deed'); }
}
// A walled place of theirs taken by storm or siege (World.takePlace).
export function wallTaken(w, h, p) {
  if (w.crowned || !w.dip?.[h]) return;
  const H = FACTIONS[h];
  if (H.trait === 'turtler' && !claimOf(w, h).broken && !claimOf(w, h).done) { claimOf(w, h).deed = 'wall'; deedDone(w, h, 'deed', { place: p.id }); }
}
// A walled place won that way handed back at the peace (peace.js): they back you warmly.
export function handedBack(w, h, p) {
  const c = w.dip?.[h]?.claim;
  if (!c?.done || c.done.place !== p.id || c.done.warm) return;
  c.done.warm = true;
  w.dip[h].opinion = Math.min(100, w.dip[h].opinion + CROWN_T.warm);
  w.log(`${FACTIONS[h].lord} has ${p.name} back, and thinks the better of you for it.`);
}

// Whether house h keeps from making war on you for your claim's sake: it backs you, it was broken, or you have
// pressed your claim and it stands aside (it turns against you only if you declare war or break your word).
export function keepsPeace(w, h) {
  const H = FACTIONS[h];
  if (w.crowned || !w.dip?.[h] || h === 0 || !H || H.bandit || H.invader) return false;
  const d = w.dip[h], stand = d.claim?.stand;
  if (d.claim?.broken || d.backs) return true;
  return pressed(w) && stand === 'aside' && !w.atWar(0, h) && !w.coalition?.members.includes(h);
}

// You declared war on a house, which may break your word to it (diplomacy.js act 'war'): whatever it had given
// is withdrawn, and a marriage betrayed is closed to you for good.
export function warOn(w, h) {
  const d = w.dip[h], c = claimOf(w, h);
  if (d.married) { d.married = false; c.barred = true; }
  c.done = null;
}

// ---- what the screens show ----

// Whether the claim is yet something to show: pressed, or a duke with one to press, and not yet crowned.
export const claimShows = w => !w.crowned && w.part !== 2 && (pressed(w) || canPress(w).ok);
const WOULD = { backs: 'Would back you', against: 'Would stand against you', broken: 'Broken', aside: 'Would stand aside' };

// The Claim box of the Realm screen: each house, its stand and its deed. Before pressing, what each would answer now.
export function claimBox(w, { shield, ico }) {
  if (!claimShows(w)) return '';
  const rows = claimRows(w), done = rows.filter(r => r.stand === 'backs' || r.stand === 'broken').length;
  const chip = s => (s === 'backs' || s === 'broken' ? 'good' : s === 'against' ? 'bad' : 'warn');
  const head = pressed(w) ? `<p><b>${done} of ${rows.length}</b> houses backing you or broken · Kingsbridge ${w.crown.owner === 0 ? '<b class="good">yours</b>' : '<b class="warn">not yours</b>'}</p>`
    : '<p class="note">Not yet pressed. A deed done now still counts.</p>';
  return `<section class="box wide claim"><h4>${ico('crown')} Claim to the crown</h4>${head}${rows.map(r => `<div class="line house">${shield(r.H)}<span class="grow"><b style="color:${r.H.color}">${r.H.name}</b> <span class="chip ${chip(r.stand)}">${(pressed(w) ? STAND_WORDS : WOULD)[r.stand]}</span> <small>${r.H.lord}${r.stand === 'aside' ? '' : ` · ${r.why}`}</small>${
    r.stand === 'backs' || r.stand === 'broken' ? '' : `<br><small title="${r.ask}">“${r.words}”<br>${r.progress}</small>`}</span><span class="acts"><button data-act="house:${r.h}">Deal</button></span></div>`).join('')}${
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
  return r.stand === 'backs' || r.stand === 'broken' ? `Your claim: ${r.why.toLowerCase()}.` : `Their price for your claim: “${r.words}” ${r.progress}.`;
}
