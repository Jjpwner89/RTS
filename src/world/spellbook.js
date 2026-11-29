// What a mage of the campaign knows and how he comes to it (specs/V3_5_SPELL_TREES.md rules 4 to 13). A level opens a
// pick; a spell cast often enough is ready for one of three forms, for good; a side may leave both to its school's path.
// Nothing here ever stops the game or waits on anyone: a mage with a choice owed fights with what he knows. Everything
// a mage knows is on p.magic: spells, casts (counted by the battle), forms, ahead (forms chosen before they were
// ready), path. The side's: w.realmForms[side][spell] and w.byPath (yours; a house always goes by the path).
import { SPELLS, TREES, LEARN, UPG, PATHS, PATH_FORMS, FORMS, MAGIC_SET, placeOf, spellNumbers } from '../spells.js';
import { isMage, mageLevel, mageWord, BASICS } from './mages.js';
import { personOf } from './people.js';

const name = k => SPELLS[k]?.name || k;
const schoolOf = m => m.magic.school || 'mage';
const remember = (w, m, text) => { (m.memory ||= []).push({ at: Math.round(w.time), text }); if (m.memory.length > 20) m.memory.shift(); };
// Every mage who learns: alive, and none of the north's (theirs are fixed when they are made: specs/V3_6 rule 18).
const learners = (w, side = null) => w.people.filter(m => m.alive && isMage(m) && !m.magic.north && (side === null || m.side === side));

// ---- learning ----

export const picks = m => Math.max(0, Math.min(mageLevel(m), LEARN.top) - 1);
export const learned = m => m.magic.spells.filter(k => !BASICS.includes(k)).length;
export const owed = m => (!isMage(m) || m.magic.north ? 0 : Math.max(0, picks(m) - learned(m)));

// Why he may not learn k now, or ''.
export function whyNotLearn(m, k) {
  const at = placeOf(k);
  if (!at || at.school !== schoolOf(m)) return schoolOf(m) === 'mage' ? 'A plain Mage learns nothing: school them first' : 'Another school’s';
  if (m.magic.spells.includes(k)) return 'Known';
  const before = at.tier > 1 ? TREES[at.school][at.branch][at.tier - 2] : null;
  if (before && !m.magic.spells.includes(before)) return `After ${name(before)}`;
  if (at.tier === 3 && mageLevel(m) < LEARN.thirdAt) return `From level ${LEARN.thirdAt}`;
  return '';
}
// What is open to him now: the next spell of each branch of his school.
export const learnable = m => Object.values(TREES[schoolOf(m)] || {}).flat().filter(k => !whyNotLearn(m, k));

// The one way a spell is learned: the page, "Teach all", the path and the houses.
export function learnSpell(w, pid, k, { by = 'hand' } = {}) {
  const m = personOf(w, pid), no = why => ({ ok: false, why });
  if (!m?.magic || !m.alive) return no('No such mage');
  if (m.magic.north) return no('The north’s mages learn nothing');
  if (!owed(m)) return no('No spell to choose');
  const why = whyNotLearn(m, k);
  if (why) return no(why);
  m.magic.spells.push(k);
  remember(w, m, `Learned ${name(k)}`);
  if (m.side === 0 && by === 'hand') w.log(`${m.name} has learned ${name(k)}.`);
  return { ok: true };
}
// Your mages of a school who may learn k now.
export const mayLearn = (w, side, k) => learners(w, side).filter(m => owed(m) > 0 && !whyNotLearn(m, k));
export function teachAll(w, side, k) {
  const list = mayLearn(w, side, k);
  const n = list.filter(m => learnSpell(w, m.pid, k, { by: 'all' }).ok).length;
  if (side === 0 && n) w.log(`${n} ${n === 1 ? 'mage has' : 'mages have'} learned ${name(k)}.`);
  return n;
}

// ---- a spell's form ----

export const castsOf = (m, k) => m.magic.casts?.[k] || 0;
export const castsNeeded = k => UPG.casts[placeOf(k)?.tier || 1];
// The form in force: chosen, and no longer only "ahead".
export const formOf = (m, k) => (m.magic.ahead?.includes(k) ? null : m.magic.forms?.[k] || null);
// What the battle is told: only the forms in force.
export const formsOf = m => Object.fromEntries(Object.keys(m.magic?.forms || {}).filter(k => formOf(m, k)).map(k => [k, m.magic.forms[k]]));
export const readyFor = (m, k) => k !== 'bolt' && !m.magic.north && m.magic.spells.includes(k) && !formOf(m, k) && castsOf(m, k) >= castsNeeded(k);
export const readyList = m => (isMage(m) && !m.magic.north ? m.magic.spells.filter(k => readyFor(m, k)) : []);
const formName = f => FORMS[f]?.name || f;

// The one way a form is chosen. Before the spell is ready it is kept ahead and takes hold when it is.
export function upgradeSpell(w, pid, k, form, { by = 'hand' } = {}) {
  const m = personOf(w, pid), no = why => ({ ok: false, why });
  if (!m?.magic || !m.alive) return no('No such mage');
  if (m.magic.north) return no('The north’s mages take no forms');
  if (k === 'bolt' || !m.magic.spells.includes(k)) return no('They do not know it');
  if (!['potent', 'wide', 'swift'].includes(form)) return no('No such form');
  if (formOf(m, k)) return no('Chosen for good');
  const ready = castsOf(m, k) >= castsNeeded(k);
  (m.magic.forms ||= {})[k] = form;
  m.magic.ahead = (m.magic.ahead || []).filter(o => o !== k);
  if (!ready) { m.magic.ahead.push(k); return { ok: true, ahead: true }; }
  took(w, m, k, by);
  // The first form you choose for a spell is your realm's: every mage whose same spell is ready takes it at once.
  if (m.side === 0 && by === 'hand') {
    const R = ((w.realmForms ||= {})[0] ||= {});
    if (!R[k]) {
      R[k] = form;
      for (const o of learners(w, 0)) if (o !== m && readyFor(o, k) && !o.magic.forms?.[k]) upgradeSpell(w, o.pid, k, form, { by: 'realm' });
    }
  }
  return { ok: true };
}
function took(w, m, k, by) {
  remember(w, m, `${name(k)} became ${formName(m.magic.forms[k])}`);
  if (m.side !== 0 || by === 'path') return;
  w.log(`${m.name}'s ${name(k)} is ${formName(m.magic.forms[k])} now${by === 'realm' ? ', as your realm’s' : ''}.`);
}

// What a form of a spell does, in numbers, for the button's hover.
export function formWords(k, form) {
  const live = MAGIC_SET.live, S = spellNumbers({ ...live, form }, k), P = spellNumbers(live, k), n = v => +v.toFixed(1);
  const bits = [];
  for (const [f, word] of [['dmg', 'damage'], ['tick', 'damage a second'], ['dps', 'damage a second a man'], ['heal', 'health a man'], ['wallDmg', 'to walls'], ['men', 'men'], ['jumps', 'leaps'], ['spreads', 'regiments'], ['length', 'm long']]) if (P[f] && S[f] !== P[f]) bits.push(`${n(S[f])} ${word}`);
  if (P.area && S.area !== P.area) bits.push(`a ${n(S.area)} m circle`);
  if (S.wide === 'spread' && S.spread) bits.push(`and those within ${S.spread} m`);
  if (!bits.length) bits.push(`effect ×${FORMS[form].effect}`);
  if (S.mana !== P.mana) bits.push(`${Math.round(S.mana)} mana`);
  if (S.cd !== P.cd) bits.push(`every ${n(S.cd)} s`);
  return `${formName(form)}: ${bits.join(', ')}`;
}

// ---- the path ----

// The next spell his school's path would take: the first of its order open to him, else the first open in the tree's.
export function pathNext(m) {
  const P = PATHS[schoolOf(m)];
  if (!P || !owed(m)) return null;
  const order = (m.magic.path === 'alt' && P.alt) || P.main, open = learnable(m);
  return order.find(k => open.includes(k)) || open[0] || null;
}
export const pathForm = k => PATH_FORMS[k] || 'swift';
export const byPath = (w, side) => (side === 0 ? !!w.byPath : true);
export function toggleByPath(w) { w.byPath = !w.byPath; tickSpellbook(w); }

// Every pick and form waiting, made by the path, for one side. Returns what was done.
function takePath(w, side) {
  const who = new Set(), words = [];
  let forms = 0;
  for (const m of learners(w, side)) {
    for (let k = pathNext(m); k && learnSpell(w, m.pid, k, { by: 'path' }).ok; k = pathNext(m)) { who.add(m); words.push(`${m.name}: ${name(k)}`); }
    for (const k of readyList(m)) {
      const form = m.magic.forms?.[k] || (side === 0 && w.realmForms?.[0]?.[k]) || pathForm(k);
      if (upgradeSpell(w, m.pid, k, form, { by: 'path' }).ok) { forms++; words.push(`${m.name}: ${name(k)} ${formName(form)}`); }
    }
  }
  return { mages: who.size, forms, words };
}

// The world's tick (wyrd.js, with the Academy's): forms chosen ahead take hold, the realm's form follows to whoever is
// ready, a side on the path takes everything waiting, and the first pick any mage of yours ever has is told once.
export function tickSpellbook(w) {
  const sides = new Set();
  for (const m of learners(w)) {
    sides.add(m.side);
    for (const k of [...(m.magic.ahead || [])]) if (castsOf(m, k) >= castsNeeded(k)) { m.magic.ahead = m.magic.ahead.filter(o => o !== k); took(w, m, k, 'hand'); }
  }
  for (const side of sides) {
    if (side === null || side === undefined) continue;
    if (byPath(w, side)) {
      const done = takePath(w, side);
      if (side === 0 && (done.mages || done.forms)) {
        w.log(`By the path: ${[done.mages ? `${done.mages} ${done.mages === 1 ? 'mage' : 'mages'} learned new spells` : '', done.forms ? `${done.forms} ${done.forms === 1 ? 'spell' : 'spells'} took a form` : ''].filter(Boolean).join(', ')}.`);
        w.pathDone = done.words.slice(0, 12);
      }
    } else if (side === 0) {
      for (const m of learners(w, 0)) for (const k of readyList(m)) { const f = w.realmForms?.[0]?.[k]; if (f && !m.magic.forms?.[k]) upgradeSpell(w, m.pid, k, f, { by: 'realm' }); }
    }
  }
  if (!w.spellAsked && !w.byPath) {
    const m = learners(w, 0).find(o => owed(o) > 0 && learnable(o).length);
    if (m) w.spellAsked = { pid: m.pid, at: Math.round(w.time) };
  }
}

// ---- what the pages say ----

// "1 spell to choose · Fireball is ready to upgrade", or ''.
export function choiceWords(w, m) {
  if (!isMage(m) || m.side !== 0 || m.magic.north || w.byPath) return '';
  const bits = [], n = schoolOf(m) === 'mage' ? 0 : Math.min(owed(m), learnable(m).length), ready = readyList(m);
  if (n) bits.push(`${n} ${n === 1 ? 'spell' : 'spells'} to choose`);
  if (ready.length) bits.push(ready.length === 1 ? `${name(ready[0])} is ready to upgrade` : `${ready.length} spells are ready to upgrade`);
  return bits.join(' · ');
}
export const choosing = w => learners(w, 0).filter(m => choiceWords(w, m));
// For the Academy's panel: who waits, and one line a spell that can be taught to several at once.
export function academyChoices(w) {
  const list = choosing(w), lines = [];
  for (const k of Object.values(TREES).flatMap(t => Object.values(t).flat())) {
    const n = mayLearn(w, 0, k).length;
    if (n > 1) lines.push({ k, n, school: placeOf(k).school, text: `${n} ${placeOf(k).school}s may learn ${name(k)}: teach all` });
  }
  return { waiting: list.length, first: list[0]?.pid ?? null, who: list.map(m => `${m.name}, ${mageWord(m)}: ${choiceWords(w, m)}`).join('\n'), teach: lines, byPath: !!w.byPath, done: (w.pathDone || []).join('\n') };
}
