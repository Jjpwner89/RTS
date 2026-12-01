// The three schools (specs/V3_4_THE_THREE_SCHOOLS.md): a plain Mage becomes a cleric, a wizard or a sorcerer once, for
// good, at a great work of his side's (the Cathedral, the Observatory, the Conclave). Everything of the spec that is not
// a building (economy.js BUILDINGS), a panel or a line of the HUD is here. A school building's own record is kept on its
// place, p.school[kind] = { side, take, pid, ready }, as the Academy's is, so it is the same for a village of yours and
// anyone's holding. A mage in training has p.magic.training = { school, kind, place, left } and waits in that place.
import { SCHOOL_T } from './schooltable.js';
import { BUILDINGS } from '../economy.js';
import { SPELLS } from '../spells.js';
import { reached, lordly, popOf, academiesOf, academyStands } from './wyrd.js';
import { personOf, held, hurtLeft, armyOf, hostOfRider, fightOf } from './people.js';
import { mageLevel, waitingAt, mageWord, BASICS, MAGE_T, xpFor } from './mages.js';

export { SCHOOL_T };

// The campaign's words for each school (the battle's looks and spell lists are spells.js SCHOOLS).
export const SCHOOLS = {
  mage: { name: 'Mage', plural: 'Mages', building: 'academy', colour: '#9a8a6c', glyph: '' },
  cleric: { name: 'Cleric', plural: 'Clerics', building: 'cathedral', colour: '#e9d9a0', glyph: '☀' },
  wizard: { name: 'Wizard', plural: 'Wizards', building: 'observatory', colour: '#4a72d8', glyph: '★' },
  sorcerer: { name: 'Sorcerer', plural: 'Sorcerers', building: 'conclave', colour: '#8a5ab8', glyph: '◉' },
};
// The three, in the order they take new mages and their buttons stand.
export const SCHOOL_KEYS = ['cleric', 'wizard', 'sorcerer'];
export const KINDS = SCHOOL_KEYS.map(s => SCHOOLS[s].building);   // cathedral, observatory, conclave
export const schoolOfKind = kind => SCHOOL_KEYS.find(s => SCHOOLS[s].building === kind) || null;
export const schoolOf = m => m?.magic?.school || 'mage';
export const schoolWord = m => mageWord(m);
const spellName = k => SPELLS[k]?.name || k;
// "keeps Firebolt, forgets Mend and Wither"
export const forgets = school => BASICS.filter(k => k !== 'bolt' && k !== SCHOOL_T.keeps[school]);
export const priceWords = school => `keeps ${spellName(SCHOOL_T.keeps[school])}, forgets ${forgets(school).map(spellName).join(' and ')}`;

const words = m => (m.sex === 'f' ? ['she', 'her', 'her'] : m.sex === 'm' ? ['he', 'his', 'him'] : ['they', 'their', 'them']);
const townOf = p => (p.town && !p.town.hostile ? p.town : null);
const ecoOf = p => (p.town ? p.town.hostile?.eco || null : p.eco || null);

// ---- the buildings ----

// A building of this kind there, standing or building.
export function holds(p, kind) {
  const t = townOf(p);
  if (t) return t.buildings.some(b => b.kind === kind && b.state !== 'ruined');
  return (ecoOf(p)?.buildings?.[kind] || 0) > 0;
}
// Finished and able to work (a house's takes as long to raise as yours).
export function stands(w, p, kind) {
  if (kind === 'academy') return academyStands(w, p);
  const t = townOf(p);
  if (t) return t.buildings.some(b => b.kind === kind && b.state === 'active');
  if (p.town) return false;   // being fought over
  return (p.eco?.buildings?.[kind] || 0) > 0 && (p.school?.[kind]?.ready || 0) <= w.time;
}
const ofSide = (w, side, kind) => w.pois.filter(p => p.owner === side && holds(p, kind));
const standingOf = (w, side, kind) => w.pois.filter(p => p.owner === side && stands(w, p, kind));
export const hasAcademy = (w, side) => academiesOf(w, side).some(p => academyStands(w, p));

// Why side may not lay this great work's first stone at p, or null (town.greatRule; a house's steward). The village of
// 100 is economy.js canPlace's, as for any great building. (Your own Cathedral's rule stays works.js cathedralRule.)
export function schoolRule(w, p, side, kind) {
  if (!lordly(w, side)) return 'Not your village';
  const rank = kind === 'cathedral' ? SCHOOL_T.cathedralRank : SCHOOL_T.rank;
  if (!reached(w, side, rank)) return `From the rank of ${rank}`;
  if (!hasAcademy(w, side)) return 'Needs an Academy in your realm';
  if (ofSide(w, side, kind).length) return `Your realm has its ${BUILDINGS[kind].name}`;
  return null;
}

export function schoolDone(w, p, kind) {
  const [title, text, chron] = kind === 'observatory'
    ? [`An Observatory at ${p.name}`, 'Its lenses turn on the sky tonight. Mages sent here come out as wizards, and every workshop in your lands works faster for its tables.', `The Observatory at ${p.name} was opened.`]
    : [`A Conclave at ${p.name}`, 'Its doors are shut, and what is said behind them stays there. Mages sent here come out as sorcerers, and your spies hear more in every court.', `The Conclave at ${p.name} first met.`];
  w.hooks.sound?.('bells'); // audio
  w.log(`The ${BUILDINGS[kind].name} at ${p.name} is finished.`);
  w.chron(chron);
  w.hooks.herald?.({ house: w.houses[0], title, text });
}

// The side's standing buildings of a school, each with its place; none without an Academy (there are no new mages).
export function schoolAt(w, side, school) {
  const kind = SCHOOLS[school]?.building;
  if (!kind || kind === 'academy' || !lordly(w, side) || !hasAcademy(w, side)) return [];
  return standingOf(w, side, kind).map(p => ({ p, kind }));
}

export const craftBoost = (w, side) => (lordly(w, side) && standingOf(w, side, 'observatory').length ? SCHOOL_T.craft : 0);
export const conclaveOf = (w, side) => side !== null && side !== undefined && lordly(w, side) && standingOf(w, side, 'conclave').length > 0;

// ---- schooling ----

export function schoolState(p, kind) {
  const S = ((p.school ||= {})[kind] ||= { side: p.owner, take: false, pid: null });
  if (S.side !== p.owner) Object.assign(S, { side: p.owner, take: false, pid: null });
  return S;
}
// The mage in training in that building now, or null.
export function inTraining(w, p, kind) {
  const pid = p.school?.[kind]?.pid, m = pid ? personOf(w, pid) : null;
  return m && m.alive && m.magic?.training?.place === p.id && m.magic.training.kind === kind ? m : null;
}
export const timeLeft = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;

// Why this mage may not be schooled there now: the first reason that holds, as { ok, why }.
export function canSchool(w, pid, { p, kind }) {
  const m = personOf(w, pid), no = why => ({ ok: false, why });
  if (!m?.magic || !m.alive) return no('No such mage');
  if (schoolOf(m) !== 'mage' || m.magic.north) return no(`Already a ${schoolWord(m)}`);
  const army = armyOf(w, pid), host = hostOfRider(w, pid);
  if (army) return no(`Rides with ${army.name}`);
  if (held(w, m) !== null) return no(`Held at ${w.byId[m.hold.at]?.name || 'an enemy place'}`);
  const mend = hurtLeft(w, m);
  if (mend > 0) return no(`Mending: ${Math.ceil(mend / 60)} min`);
  if (m.walking) return no(`On the road to ${w.byId[m.walking.to]?.name || 'a muster'}`);
  if (fightOf(w, pid)) return no(`In the fighting at ${fightOf(w, pid).name}`);
  if (m.magic.training) return no(`Being schooled: ${timeLeft(m.magic.training.left)} left`);
  if (m.kind !== 'mage') return no('Holds land now: a lord goes to no school');
  if (!waitingAt(w, m)) return no(host ? `Rides with ${host.name}` : 'Not waiting anywhere');
  if (m.side !== p.owner || !stands(w, p, kind) || !hasAcademy(w, m.side)) return no(`No ${BUILDINGS[kind].name} in your realm`);
  const busy = inTraining(w, p, kind);
  if (busy) return no(`Schooling ${busy.name}: ${timeLeft(busy.magic.training.left)} left`);
  if (w.houses[m.side].gold < SCHOOL_T.fee) return no(`Needs ${SCHOOL_T.fee} gold`);
  return { ok: true };
}

const move = (w, pid, to) => {
  for (const q of w.pois) if (q !== to && q.riders?.includes(pid)) q.riders = q.riders.filter(x => x !== pid);
  if (!to.riders?.includes(pid)) (to.riders ||= []).push(pid);
};

// The one way a mage is schooled: every button and toggle, and the houses.
export function schoolMage(w, pid, building) {
  const check = canSchool(w, pid, building);
  if (!check.ok) return check;
  const { p, kind } = building, m = personOf(w, pid), school = schoolOfKind(kind);
  w.houses[m.side].gold -= SCHOOL_T.fee;
  move(w, pid, p);
  // (V3-5 rule 9: the side's second, fourth... of a school takes its other path)
  const before = w.people.filter(q => q.side === m.side && q !== m && (q.magic?.school === school || q.magic?.training?.school === school)).length;
  m.magic.path = (school === 'wizard' || school === 'sorcerer') && before % 2 ? 'alt' : 'main';
  m.magic.training = { school, kind, place: p.id, left: SCHOOL_T.time };
  delete m.magic.homeless;
  schoolState(p, kind).pid = pid;
  return { ok: true };
}

// Your plain mages free and waiting anywhere: the highest level first, then the longest made (rule 12).
export const plainWaiting = (w, side) => w.people.filter(m => m.alive && m.kind === 'mage' && m.side === side && schoolOf(m) === 'mage' && !m.magic.north
  && !m.magic.training && held(w, m) === null && !hurtLeft(w, m) && !m.walking && !armyOf(w, m.pid) && !fightOf(w, m.pid) && waitingAt(w, m))
  .sort((a, b) => mageLevel(b) - mageLevel(a) || a.magic.made.at - b.magic.made.at || a.pid - b.pid);
export const nextPlain = (w, side) => plainWaiting(w, side)[0] || null;

const FIRST_WORDS = {
  cleric: ['walks out of the Cathedral in white', 'a cleric\'s spell: healing, wards or blessings'],
  wizard: ['walks out of the Observatory with frost on {pos} sleeves', 'a wizard\'s spell: fire, frost, earth or lightning'],
  sorcerer: ['walks out of the Conclave, and nobody heard {obj} go', 'a sorcerer\'s spell: curses, fear or control'],
};
function finish(w, m, p) {
  const T = m.magic.training, school = T.school, keep = SCHOOL_T.keeps[school];
  m.magic.school = school;
  m.magic.training = null;
  // (he forgets the other two basics, and what he had made of them: rule 12)
  const gone = new Set(forgets(school));
  m.magic.spells = ['bolt', keep, ...m.magic.spells.filter(k => !BASICS.includes(k))];
  for (const k of gone) { if (m.magic.casts) delete m.magic.casts[k]; if (m.magic.forms) delete m.magic.forms[k]; }
  if (m.magic.ahead) m.magic.ahead = m.magic.ahead.filter(k => !gone.has(k));
  if (p.school?.[T.kind]?.pid === m.pid) p.school[T.kind].pid = null;
  (m.memory ||= []).push({ at: Math.round(w.time), text: `Schooled as a ${school} at ${p.name}` });
  if (m.memory.length > 20) m.memory.shift();
  if (m.side !== 0) return;
  w.log(`${m.name} is a ${school} now, schooled at the ${BUILDINGS[T.kind].name} of ${p.name}.`);
  const first = ((w.firstSchool ||= {})[m.side] ||= {});
  if (first[school]) return;
  first[school] = { at: Math.round(w.time), pid: m.pid };
  const [sub, pos, obj] = words(m), [walk, learns] = FIRST_WORDS[school];
  w.hooks.sound?.('bells'); // audio
  w.hooks.herald?.({ house: w.houses[0], person: m, title: `Your first ${school}`, text: `${m.name} ${walk.replace('{pos}', pos).replace('{obj}', obj)}. Each level ${sub} ${sub === 'they' ? 'gain' : 'gains'} now brings ${learns}.` });
}

// The training ends with nothing: the fee is gone, he stays a plain Mage where he is.
function lose(w, m, p) {
  const T = m.magic.training;
  m.magic.training = null;
  delete m.magic.path;
  if (p?.school?.[T.kind]?.pid === m.pid) p.school[T.kind].pid = null;
  if (m.side === 0) w.log(`${m.name}'s schooling at ${p?.name || 'the school'} is lost with the town.`, 1);
}

// The world's five-second tick, beside the Academy's.
export function tickSchools(w, dt) {
  for (const m of w.people) {
    const T = m.magic?.training;
    if (!T) continue;
    const p = w.byId[T.place];
    if (!m.alive) { m.magic.training = null; if (p?.school?.[T.kind]?.pid === m.pid) p.school[T.kind].pid = null; continue; }
    if (!p || p.owner !== m.side || held(w, m) !== null) { lose(w, m, p); continue; }
    if (p.town?.hostile) continue;   // (being fought over: it waits)
    if (!stands(w, p, T.kind)) { lose(w, m, p); continue; }
    T.left -= dt;
    if (T.left <= 1e-6) finish(w, m, p);
  }
  takeNew(w);
  goHomeLater(w);
}

// "Take new mages": every building of yours with it on, and every house's, takes the next plain mage, in turn.
export function takeNew(w) {
  for (const H of w.houses) {
    const side = H?.index;
    if (side === undefined || side === null || !lordly(w, side) || !hasAcademy(w, side)) continue;
    const open = KINDS.flatMap((kind, i) => standingOf(w, side, kind).map(p => ({ p, kind, i })))
      .filter(b => !b.p.town?.hostile && (side !== 0 || schoolState(b.p, b.kind).take));
    if (!open.length) continue;
    const turn = (w.schoolTurn ||= {});
    for (let n = 0; n < open.length; n++) {
      // (the next after the one that took last, in the order Cathedral, Observatory, Conclave)
      const after = turn[side] ?? -1;
      const b = [...open].sort((x, y) => ((x.i - after - 1 + KINDS.length) % KINDS.length) - ((y.i - after - 1 + KINDS.length) % KINDS.length))
        .find(x => !inTraining(w, x.p, x.kind));
      const m = b && nextPlain(w, side);
      if (!m || !schoolMage(w, m.pid, b).ok) break;
      turn[side] = b.i;
    }
  }
}

// ---- study, and going home ----

// Whether place q teaches m while he waits there (rule 18): a standing building of his school, held by his side.
export const studiesAt = (w, m, q) => q.owner === m.side && stands(w, q, SCHOOLS[schoolOf(m)].building);
// His school's place: where he waits if that is one, else the first there is.
export function studyPlace(w, m) {
  const list = w.pois.filter(q => studiesAt(w, m, q));
  return list.find(q => q.riders?.includes(m.pid)) || list[0] || null;
}
// The line on his page and Muster row.
export function studyWords(w, m) {
  if (m.magic.training) return `Being schooled at ${w.byId[m.magic.training.place]?.name}: ${timeLeft(m.magic.training.left)} left`;
  const q = waitingAt(w, m);
  if (q && studiesAt(w, m, q)) {
    const level = mageLevel(m), mins = Math.max(1, Math.ceil((xpFor(level + 1) - m.magic.xp) / MAGE_T.studyXp));
    return `Studying at the ${BUILDINGS[SCHOOLS[schoolOf(m)].building].name}, ${q.name}: ${level < MAGE_T.studyTop ? `level ${level + 1} in about ${mins} min (study stops at level ${MAGE_T.studyTop}; fighting does not)` : `level ${MAGE_T.studyTop} is as far as study goes: only fighting teaches more`}`;
  }
  const [sub, pos] = words(m);
  return `Not at ${pos} school: ${sub} ${sub === 'they' ? 'grow' : 'grows'} only by fighting`;
}

// A host of yours into garrison, or disbanded: each mage who rode with it goes to his school at once (rule 19).
export function magesHome(w, pids) {
  let gone = 0, one = null;
  for (const pid of pids || []) {
    const m = personOf(w, pid);
    if (!m?.magic || !m.alive || m.kind !== 'mage' || m.side !== 0 || held(w, m) !== null || armyOf(w, pid)) continue;
    const to = studyPlace(w, m);
    if (!to) { m.magic.homeless = true; continue; }
    delete m.magic.homeless;
    if (to.riders?.includes(pid)) continue;
    move(w, pid, to);
    gone++;
    one = m;
  }
  if (gone) w.log(gone === 1 ? `${one.name} has gone home to ${words(one)[1]} school.` : `${gone} mages have gone home to their schools.`);
}
// One whose school had no building to go to goes the tick one stands again.
function goHomeLater(w) {
  const waiting = w.people.filter(m => m.alive && m.magic?.homeless && m.side === 0);
  if (!waiting.length) return;
  for (const m of waiting) if (armyOf(w, m.pid) || hostOfRider(w, m.pid)) delete m.magic.homeless;
  const ready = waiting.filter(m => m.magic.homeless && !hurtLeft(w, m) && !m.walking && studyPlace(w, m));
  if (ready.length) magesHome(w, ready.map(m => m.pid));
}

// Who waits at a place, as a Conclave's spy names them (rule 16): "Captain Hale (3)", "Maud of Ashford, wizard (2)".
export function riderLines(w, p) {
  return (p.riders || []).map(pid => personOf(w, pid)).filter(q => q?.alive && !q.hold).map(q => (q.magic ? `${q.name}, ${schoolWord(q)} (${mageLevel(q)})`
    : q.kind === 'captain' ? `Captain ${q.name} (${q.level || 1})` : q.name));
}

// ---- what a school's building says (rule 13) ----

const whereIs = (w, m) => (m.magic.training ? `schooling at ${w.byId[m.magic.training.place]?.name}` : held(w, m) !== null ? 'held' : hurtLeft(w, m) ? 'mending' : m.walking ? 'on the road'
  : waitingAt(w, m)?.name || armyOf(w, m.pid)?.name || hostOfRider(w, m.pid)?.name || 'a lord on their land');
export function schoolView(w, p, kind) {
  const side = p.owner, school = schoolOfKind(kind), S = schoolState(p, kind), busy = inTraining(w, p, kind);
  const mine = w.people.filter(m => m.alive && m.side === side && schoolOf(m) === school && m.magic && !m.magic.north).sort((a, b) => mageLevel(b) - mageLevel(a));
  const next = nextPlain(w, side), check = next ? canSchool(w, next.pid, { p, kind }) : { ok: false, why: busy ? `Schooling ${busy.name}: ${timeLeft(busy.magic.training.left)} left` : 'No mage is waiting' };
  return {
    plural: SCHOOLS[school].plural, count: mine.length, waiting: plainWaiting(w, side).length, take: S.take,
    list: mine.map(m => `${m.name}, level ${mageLevel(m)}, ${whereIs(w, m)}`).join('\n'),
    // (the tick is every five seconds: the clock shown runs between them)
    training: busy ? `Schooling ${busy.name}: ${timeLeft(busy.magic.training.left - Math.max(0, 5 - (w.ecoClock || 0)))} left` : null,
    ok: check.ok, why: check.why || '', boost: kind === 'observatory' && craftBoost(w, side) ? Math.round(SCHOOL_T.craft * 100) : 0,
    next: next ? `${next.name}, level ${mageLevel(next)}. ${words(next)[0] === 'they' ? 'They' : words(next)[0] === 'she' ? 'She' : 'He'} will forget ${forgets(school).map(spellName).join(' and ')}.` : '',
    shown: kind !== 'cathedral' || hasAcademy(w, side),
  };
}
export function toggleTake(w, p, kind) { const S = schoolState(p, kind); S.take = !S.take; if (S.take) takeNew(w); }

// A plain mage of yours, and each school as a choice (rule 14): which building, the fee, and why not.
export function schoolChoices(w, m) {
  return SCHOOL_KEYS.map(school => {
    const kind = SCHOOLS[school].building, spots = schoolAt(w, m.side, school);
    const spot = spots.find(b => canSchool(w, m.pid, b).ok) || spots[0] || null;
    const check = spot ? canSchool(w, m.pid, spot) : { ok: false, why: hasAcademy(w, m.side) ? `No ${BUILDINGS[kind].name} in your realm` : 'Needs an Academy in your realm' };
    return { school, kind, spot, ok: check.ok, why: check.why || '', price: priceWords(school) };
  });
}
export const pronouns = m => words(m);

// ---- the houses, by the same rules ----

// The school building a house wants next (rule 22), or null: the first by its lord's leaning, the second and third once
// it has SCHOOL_T.aiMore mages.
export function houseSchool(w, side) {
  const H = w.houses[side];
  if (side === 0 || !lordly(w, side) || !hasAcademy(w, side)) return null;
  const has = KINDS.filter(k => ofSide(w, side, k).length);
  const first = SCHOOL_T.byLeaning[H.trait] || SCHOOL_T.aiOrder[0];
  if (!has.length) return first;
  if (w.people.filter(m => m.alive && m.magic && !m.magic.north && m.side === side).length < SCHOOL_T.aiMore) return null;
  return [first, ...SCHOOL_T.aiOrder.filter(k => k !== first)].find(k => !has.includes(k)) || null;
}
// Before a house's place runs its tick (world.js tickEconomy): e.wantSchool, on the one place that can take it.
export function schoolWants(w, p, side) {
  const e = p.eco, kind = houseSchool(w, side);
  delete e.wantSchool;
  if (!kind || schoolRule(w, p, side, kind)) return;
  const seat = w.houses[side].seat;
  const can = q => q.owner === side && q.eco && !q.town && popOf(q) >= 100;
  const spot = seat && can(seat) ? seat : w.pois.filter(can).sort((a, b) => popOf(b) - popOf(a))[0];
  if (spot === p) e.wantSchool = kind;
}
// After it: a school building founded takes as long to raise as yours.
export function schoolBuilt(w, p, side) {
  const e = p.eco, kind = e.founded;
  if (!KINDS.includes(kind)) return;
  delete e.founded;
  delete e.wantSchool;
  Object.assign(schoolState(p, kind), { side, ready: w.time + BUILDINGS[kind].build });
  w.log(`${w.houses[side].name} has laid the first stone of ${kind === 'observatory' ? 'an Observatory' : `a ${BUILDINGS[kind].name}`} at ${p.name}.`, 1);
  (w.schoolsFounded ||= []).push({ side, kind, p: p.id, at: Math.round(w.time) });
}
