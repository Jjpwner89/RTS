// Death and succession (specs/V2_6_DEATH_AND_SUCCESSION.md). Every lord's death, yours and every great house's, by arms
// or by age, comes through succeed (World.lordDies). The realm is the house's: nothing of it is lost. What was the lord's
// own goes with them; the house's quarrels pass whole (people.js setHouseLord); of everything else others felt about the
// dead, and the dead about others, a quarter carries to the heir as a fading mark; and what was felt for what the house
// gave (lands, titles, seats) becomes one fading loyalty to the old lord (creator, 2026-11-30). Nobody rises because of a death:
// carried marks never count toward a faction, and each vassal's fall in opinion is forgiven for a while (the grace,
// vassals.js). Here and not in people.js, which the opinion model reads.
import { FACTIONS } from './world.js';
import { SUCCESSION_T, PEOPLE_T, personOf, lordOf, setHouseLord, ensureHeir, heirOf, relationTo, widow, titleForLord, northKing, firstName, isGrown, armyOf } from './people.js';
import { opinionOf, markOn, met, grudge, dropFathers, stale, GRUDGES, tooYoung } from './opinion.js';
import { grievanceWords } from './opinion-table.js';
import { makeRivals, blood, tieRecord } from './ties.js';
import { seatRiders, alight, leaveHosts } from './captains.js';
import { vassalOf, holdingsOf, living, endFeud, seatWarmth } from './vassals.js';
import { claimOf, pressed, deedOf, DEEDS } from './crown.js';
import { wardHome } from './court.js';
import { LEANING_NEWS } from './realm.js';
import { inherit } from './lordsheet.js';

const T = SUCCESSION_T;
const clamp = (n, k) => Math.max(-k, Math.min(k, n));
const cap = s => s[0].toUpperCase() + s.slice(1);
const him = p => (p.sex === 'f' ? 'her' : 'him');
const signed = n => (n > 0 ? `+${n}` : `−${-n}`);

// What the grievances among p's marks about q weigh in p's opinion now, summed as the opinion sums them.
function grievancePart(w, p, q) {
  const by = new Map();
  for (const m of p.marks || []) {
    if (m.of !== q.pid || !GRUDGES[m.kind]) continue;
    const left = m.fade === Infinity ? 1 : Math.max(0, 1 - (w.time - m.at) / m.fade);
    if (left > 0) by.set(m.text, (by.get(m.text) || 0) + m.n * left);
  }
  return [...by.values()].reduce((n, v) => n + Math.round(v), 0);
}
// An opinion without the grievances in it (those pass to the heir whole, so no wrong is counted twice).
const lessWrongs = (w, p, q) => opinionOf(w, p, q).total - grievancePart(w, p, q);

// What was felt for the dead because of what the house gave (a place granted, a title raised, a knighting, a seat) does
// not pass to the heir at full weight: it becomes one mark, loyalty to the old lord, that helps the heir at first and
// fades away over T.loyaltyFade (creator, 2026-11-30: "it fades, but there is the loyalty to your father buff that helps.
// you will have to handle succession").
const gave = m => m.kind === 'loyalty' || m.kind === 'holds' || /^(Given|Raised to|Knighted) /.test(m.text);
// What `holder` held toward `old` for what was given, taken out of their marks: what it weighs now.
function owedFor(w, holder, old) {
  let n = 0;
  for (const m of [...(holder.marks || [])]) {
    if (m.of !== old.pid || !gave(m)) continue;
    n += m.n * (m.fade === Infinity ? 1 : Math.max(0, 1 - (w.time - m.at) / m.fade));
    holder.marks.splice(holder.marks.indexOf(m), 1);
  }
  return n;
}

// A friendship is not broken by a death: the heir has the dead lord's friends (V2-6 "a succession does not break one").
function passFriends(w, D, N) {
  for (const t of [...(w.ties || [])]) {
    if (t.kind !== 'friend' || (t.a !== D.pid && t.b !== D.pid)) continue;
    const other = personOf(w, t.a === D.pid ? t.b : t.a);
    if (!other?.alive || other === N || blood(N, other) || tieRecord(w, N, other)) continue;
    [t.a, t.b] = N.pid < other.pid ? [N.pid, other.pid] : [other.pid, N.pid];
  }
}

// A vassal of your blood who succeeds you gives up their lordship: their places are your own again.
function giveUpLordship(w, N) {
  if (N.kind !== 'vassal' || N.gone) return;
  const held = holdingsOf(w, N), names = held.map(p => p.name).join(', ');
  const memory = [...(N.memory || [])];
  for (const p of held) if (!w.revoke(p, true)) console.warn(`[succession] ${p.name} could not be taken back from ${N.name}`);
  N.memory = memory;
  if (N.feud) endFeud(w, N, w.vassals.find(o => o.id === N.feud));
  if (w.faction) w.faction.members = w.faction.members.filter(id => id !== N.id);
  N.council = false; N.seat = null; N.refusing = false;
  if (names) w.chron?.(`${N.name} gave up ${names}'s lordship to take up yours.`);
}

// House h's lord is dead. how: 'battle' or 'age'; where: the place's name; by: the side whose arms did it (null: nobody's).
// Returns { old, heir, rel }: `rel` what the dead lord was to the new one.
export function succeed(w, h, how, where = null, { by = null } = {}) {
  const H = w.houses[h], D = lordOf(w, h);
  if (!H || !D) { console.warn(`[succession] house ${h} has no lord to succeed`); return null; }
  // (the north's king has no family until V3: another takes the name)
  if (H.invader) return northKing(w, h, how);
  const N = ensureHeir(w, h) || heirOf(w, h);
  if (!N) { console.warn(`[succession] ${H.name} has nobody to take the place of ${D.name}`); return null; }
  const cadet = !!N.cadet, was = H.lord, oldTrait = H.trait, oldDeed = h && w.dip[h] ? deedOf(w, h) : null;
  const word = relationTo(w, D, N), rel = ['father', 'mother', 'brother', 'sister', 'husband', 'wife'].includes(word) ? word : D.sex === 'f' ? 'kinswoman' : 'kinsman';
  // (a ward who inherits goes home at once, free: the child was the old lord's word)
  const heirWord = relationTo(w, N, D), away = N.ward ? N.ward.by : null, wasChild = !isGrown(w, N);

  // What everyone felt about the dead, and the dead about everyone, read while the dead still counts.
  const others = w.people.filter(p => p.alive && p !== D && p !== N && p.kind !== 'folk');
  const knew = others.filter(X => met(w, X, D) && !tooYoung(w, X)), known = others.filter(Y => met(w, D, Y));
  const vassals = h === 0 ? living(w).filter(v => v !== N).map(v => ({ v, op: opinionOf(w, v, D).total })) : [];
  // (what was felt for what was given is set aside first, so no share of it is carried a second time: your vassals' and
  // sworn lords' for your lord, a seat on your council with it; and a sworn house's lord's for you, which their heir has)
  const owed = [];
  if (h === 0) {
    for (const X of others) {
      const seat = X.kind === 'vassal' && !X.gone && X.council ? seatWarmth(X) : 0;
      if (seat) X.oldSeat = true;   // (the seat was the old lord's gift: it warms them again once you confirm it)
      const n = Math.round(owedFor(w, X, D) + seat);
      if (n > 0) owed.push({ X, n });
    }
  } else {
    const n = Math.round(owedFor(w, D, lordOf(w, 0)));
    if (n > 0) owed.push({ X: N, n, about: lordOf(w, 0) });
  }
  stale(w);
  const about = knew.map(X => ({ X, op: lessWrongs(w, X, D) }));
  const by_ = known.map(Y => ({ Y, op: lessWrongs(w, D, Y) }));

  // The old lord is gone.
  alight(w, D);
  leaveHosts(w, D);
  // (a lord of yours from before they had a name of their own, V2-7)
  if (h === 0 && D.name === 'You') D.name = `The ${D.sex === 'f' ? 'Lady' : 'Lord'} of ${(FACTIONS[0].seat || w.home)?.name || 'your house'}`;
  D.alive = false;
  D.hold = null;
  D.died = { at: Math.round(w.time), how, ...(where ? { where } : {}) };
  widow(w, D);

  // The heir takes their place.
  if (away !== null) {
    if (N.ward) wardHome(w, N);
    if (h === 0) w.hooks.herald?.({ house: FACTIONS[0], person: N, title: `${firstName(N.name)} comes home`, text: `${firstName(N.name)} comes home from ${FACTIONS[away]?.name || 'their keeping'}'s court to take up your house.` });
  }
  if (h === 0) giveUpLordship(w, N);
  N.kind = 'lord';
  if (h !== 0) N.name = titleForLord(w, N, H.short);
  setHouseLord(w, h, N);
  inherit(w, h, D, N);   // (the heir's sheet, and what they learned at the dead lord's side: lordsheet.js)
  const riding = armyOf(w, N.pid);
  if (riding) seatRiders(w, riding);
  passFriends(w, D, N);

  // The old lord's due, as loyalty to their memory: it fades.
  const memory = /^kins/.test(word) ? 'the old lord' : `your ${word}`;
  for (const { X, n, about: y } of owed) {
    if (X.alive) markOn(w, X, y || N, n, y ? 'What your house gave mine' : `Loyalty to ${memory}`, T.loyaltyFade, { kind: 'loyalty' });
  }

  // What carries over (rule 5).
  const carried = [];
  for (const { X, op } of about) {
    if (!X.alive) continue;
    const n = cadet ? -T.stranger : clamp(Math.round(op * T.carry), T.carryMax);
    if (!n) continue;
    markOn(w, X, N, n, cadet ? 'A stranger to us' : `${n > 0 ? 'Loved' : 'Hated'} your ${word}`, cadet ? T.strangerFade : T.carryFade, { kind: cadet ? 'stranger' : 'carry' });
    carried.push({ X, n });
  }
  for (const { Y, op } of by_) {
    const n = clamp(Math.round(op * T.heirCarry), T.carryMax);
    if (n && Y.alive) markOn(w, N, Y, n, n > 0 ? `My ${word} trusted you` : `My ${word}'s enemy`, T.carryFade, { kind: 'carry' });
  }
  stale(w);
  // The grace: what each vassal's opinion fell by (rule 5.6).
  const cooled = [];
  for (const { v, op } of vassals) {
    const fall = op - opinionOf(w, v, N).total;
    if (fall > 0 && v.alive && !v.gone) cooled.push({ v, fall });
    // (`word`: what the dead lord was to the new one, for the hover; none known: "the old lord")
    v.grace = fall > 0 ? { n: fall, at: w.time, of: D.sex, ...(/^kins/.test(word) ? {} : { word }) } : null;
  }

  ensureHeir(w, h);
  const heldBy = by !== null && by !== undefined && by !== h && !!w.houses[by] && !w.houses[by].bandit && !w.houses[by].invader;
  if (h !== 0) {
    H.mourning = w.time + (how === 'age' || how === 'sudden' ? PEOPLE_T.mournAge : T.mournBattle);
    if (heldBy) {
      if (by === 0) dropFathers(w, h);   // (this grudge for a father takes the place of any)
      grudge(w, h, 'father', where || 'the battle', by, { rel, his: N.sex === 'f' ? 'her' : 'his' });
    }
    sayHouse(w, h, { was, N, how, where, by, oldTrait, oldDeed });
  } else {
    if (heldBy) {
      // (your heir holds it against that house's lord, and they are rivals)
      const L = lordOf(w, by), text = grievanceWords('father', where || 'the battle', { rel, his: N.sex === 'f' ? 'her' : 'his' }, FACTIONS[by].short);
      if (L) {
        markOn(w, N, L, -GRUDGES.father.n, text, GRUDGES.father.fade, { kind: 'father', place: where || '' });
        makeRivals(w, N, L, `since ${text}`, { place: where });
      }
    }
    sayYours(w, { D, N, how, where, cadet, word, heirWord, carried, cooled, wasChild });
  }
  return { old: D, heir: N, rel };
}

// A great house's lord is dead: as it was told before, with the new lord's leaning when it changes, and the deed they ask
// of you if your claim is pressed and theirs is another.
function sayHouse(w, h, { was, N, how, where, by, oldTrait, oldDeed }) {
  const H = w.houses[h], fought = how !== 'age' && how !== 'sudden';
  const died = how === 'sudden' ? 'died suddenly' : 'died, full of years';
  const changed = H.trait !== oldTrait && LEANING_NEWS[H.trait];
  const news = changed ? `, and ${N.sex === 'f' ? 'she' : 'he'} is no ${oldTrait}: ${LEANING_NEWS[H.trait][0].toLowerCase()}${LEANING_NEWS[H.trait].slice(1)}` : '';
  const spot = where ? ` at ${where}` : '';
  const known = by === 0 || w.knows?.(h);
  if (known) {
    if (fought) w.log(`${was} has fallen${spot}! ${H.lord} takes up the banner of ${H.name}.`, 0);
    else w.log?.(`${was} has ${died}. ${H.lord} is lord of ${H.name} now.`, 2);
  }
  // (a lord dead of age is heralded whether you have met them or not, as before)
  if (known || !fought) {
    w.hooks.herald?.({ house: H, title: fought ? `${was} is dead` : `${was} has died`,
      text: `${fought ? `Fallen in battle${spot}.` : `${was} has ${died}.`} ${H.lord} is lord of ${H.name} now${news || (fought ? ', and the house is shaken' : '')}.` });
  }
  w.chron?.(fought ? `${was} fell${spot}, and ${H.lord} took up the banner of ${H.name}.` : `${was} ${died}. ${H.lord} is lord of ${H.name} now.`);
  const claim = w.dip[h] ? claimOf(w, h) : null;
  if (known && claim && pressed(w) && !claim.done && !claim.broken && deedOf(w, h) !== oldDeed) {
    w.hooks.herald?.({ house: H, title: `${H.lord} asks something else`, text: `${H.lord} asks something else for your claim: “${DEEDS[deedOf(w, h)].words}”` });
  }
}

// Your lord is dead: the big card, the log and the chronicle.
function sayYours(w, { D, N, how, where, cadet, word, heirWord, carried, cooled, wasChild }) {
  const name = firstName(N.name), spot = where ? ` at ${where}` : '';
  const ended = how === 'age' ? 'Died, full of years.' : how === 'sudden' ? 'Died suddenly.' : where ? `Struck down at ${where}.` : 'Struck down.';
  const heir = cadet ? `A cousin from the cadet line, ${name}, comes to take up your house. Nobody here knows ${him(N)}.`
    : `Your ${heirWord} ${N.name} is lord of your house now.${wasChild ? ` Until grown, ${N.sex === 'f' ? 'she' : 'he'} will not take the field.` : ''}`;
  // At most three lines: your vassals who cool most (they are the ones to watch), then at most one a house.
  const lines = cooled.slice().sort((a, b) => b.fall - a.fall).slice(0, 3).map(({ v, fall }) => `Your vassal ${v.name} cools toward you (${signed(-fall)})`);
  const heard = new Set(), theirs = cadet ? [] : carried.filter(({ X }) => !cooled.some(c => c.v === X));
  for (const { X, n } of theirs.sort((a, b) => Math.abs(b.n) - Math.abs(a.n) || (b.X.kind === 'lord') - (a.X.kind === 'lord'))) {
    const house = X.side ?? `family ${X.family}`;
    if (lines.length >= 3 || heard.has(house)) continue;
    heard.add(house);
    const who = X.kind === 'lord' ? w.houses[X.side]?.lord || X.name : X.kind === 'captain' ? `Captain ${X.name}` : X.name;
    lines.push(n > 0 ? `${who} loved your ${word}: warmer to you (${signed(n)})` : `${who} hated ${him(D)}: cold to you still (${signed(n)})`);
  }
  // (said as it is: the loyalty runs out)
  if (living(w).length) lines.push(`What your vassals felt for the lands, titles and seats ${D.sex === 'f' ? 'she' : 'he'} gave them is only loyalty to ${him(D)} now: it fades over ${Math.round(T.loyaltyFade / 60)} minutes. Win them again.`);
  const card = { title: `${D.name} is dead`, person: D, heir: N, ended, heirLine: heir, text: `${ended} ${heir}`, lines };
  const gone = how === 'age' ? 'has died, full of years' : how === 'sudden' ? 'has died suddenly' : `fell${spot}`;
  w.log(`${D.name} ${gone}. ${cap(cadet ? `a cousin, ${N.name},` : N.name)} takes up the lordship.`, 1);
  w.chron?.(`${D.name} ${how === 'sudden' ? 'died suddenly' : how === 'age' ? 'died, full of years' : `fell${spot}`}, and ${N.name} took up the lordship.`);
  if (w.hooks.succession) w.hooks.succession(card);
  else w.hooks.herald?.({ house: FACTIONS[0], person: D, title: card.title, text: [card.text, ...lines].join(' ') });
}
