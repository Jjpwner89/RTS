// Two plots, for what cannot be done openly (creator, 2026-11-30): accuse a vassal so they can be imprisoned, and have a
// lord killed. One plot a side at a time, a clock, a chance that comes from the two lords, and a real price if it is
// found out: a plot that fails is found. The great houses plot by the same rules, rarely; you hear of theirs only when
// one is found. Every number is in PLOT_T. w.plots[side] = { kind, target (pid), by (the plotting lord's pid), start,
// end, chance }. Dice are the people's own (people.js roll): a plot draws no w.rand.
import { FACTIONS } from './world.js';
import { lordOf, personOf, roll, firstName } from './people.js';
import { markOn, stale } from './opinion.js';
import { rivals, holdsOff } from './ties.js';
import { skill } from './lordsheet.js';
import { living, imprison, vassalRises } from './vassals.js';
import { truceBetween } from './peace.js';

export const PLOT_T = {
  // how long, the chance between two evenly matched, and the target's skill that guards against it (yours is diplomacy)
  accuse: { time: 360, base: 0.6, guard: 'diplomacy' },
  kill: { time: 540, base: 0.4, guard: 'prowess' },
  step: 0.08, min: 0.1, max: 0.85,       // the chance for each level of your lord over theirs, and its bounds
  found: -15, foundTarget: -30, fade: 3600,   // every lord's mark on a plotter found out, the target's own, and how long
  rises: 0.5,                            // the chance the target takes up arms
  // the houses: none before houseFrom; each time a house's court thinks, with a rival to hate, this chance of a plot;
  // none again for houseRest after one ends
  houseFrom: 1500, house: 0.006, schemer: 0.015, houseRest: 1800,
};
export const PLOTS = { accuse: 'Accuse', kill: 'Have killed' };

const mins = s => Math.max(1, Math.ceil(s / 60));
const great = H => !!H && !H.bandit && !H.invader && H.alive !== false;
// The house whose lord p is (yours 0), or null.
export const houseOf = (w, p) => {
  const h = p?.family;
  return h !== null && h !== undefined && great(w.houses[h]) && lordOf(w, h) === p ? h : null;
};
const isVassal = p => p?.kind === 'vassal' && p.side === 0 && !p.gone;
// What the target is called in lines about it, from your side.
const called = (w, p) => (p === lordOf(w, 0) ? 'your lord' : p.name);

// Why side `h` cannot set plot `kind` against `p` ('' if it can); null if it does not apply to them at all.
export function plotBar(w, h, kind, p) {
  const me = lordOf(w, h), H = w.houses[h];
  if (!PLOT_T[kind] || !p?.alive || p.gone || !me || !great(H) || p === me) return null;
  const vassal = isVassal(p), theirs = houseOf(w, p);
  // (your own blood is never plotted against by you)
  if (vassal && p.family === 0 && h === 0) return null;
  // (only a vassal can be accused: nobody else is yours to imprison; and a house has no vassals)
  if (kind === 'accuse' && !(h === 0 && vassal)) return null;
  if (kind === 'accuse' && p.prison) return null;
  if (!vassal && (theirs === null || theirs === h)) return null;
  if (h === 0 && theirs !== null && theirs > 0 && !w.knows(theirs)) return null;
  if (me.hold) return 'A prisoner plots nothing';
  const now = w.plots?.[h];
  if (now) return now.target === p.pid && now.kind === kind ? 'Under way' : 'You have a plot under way already';
  return '';
}

// The chance it works: your lord's diplomacy against the target's guard (a house lord's skill; a vassal's title).
export function plotChance(w, h, kind, p) {
  const T = PLOT_T[kind], theirs = houseOf(w, p);
  const guard = theirs !== null ? skill(w, theirs, T.guard) : 1 + (p.title || 0);
  const c = T.base + PLOT_T.step * (skill(w, h, 'diplomacy') - guard);
  return Math.round(Math.min(PLOT_T.max, Math.max(PLOT_T.min, c)) * 100) / 100;
}

// What a side's plots against `p` would be, for a card: [{ kind, ok, why, chance, time }].
export function plotChoices(w, h, p) {
  return Object.keys(PLOTS).flatMap(kind => {
    const bar = plotBar(w, h, kind, p);
    return bar === null ? [] : [{ kind, ok: !bar, why: bar, chance: plotChance(w, h, kind, p), time: PLOT_T[kind].time }];
  });
}

// The plot side h has under way: { kind, target (a person), left (seconds), chance }, or null.
export function plotOf(w, h = 0) {
  const P = w.plots?.[h];
  return P ? { kind: P.kind, target: personOf(w, P.target), left: Math.max(0, P.end - w.time), chance: P.chance } : null;
}

export function startPlot(w, h, kind, pid) {
  const p = personOf(w, pid), bar = plotBar(w, h, kind, p);
  if (bar === null || bar) return { ok: false, text: `${bar || 'No such plot can be laid'}.` };
  const T = PLOT_T[kind];
  (w.plots ||= {})[h] = { kind, target: p.pid, by: lordOf(w, h).pid, start: Math.round(w.time), end: Math.round(w.time + T.time), chance: plotChance(w, h, kind, p) };
  const text = `The plot is laid against ${p.name}: it comes to a head in ${mins(T.time)} min.`;
  if (h === 0) w.log(text, 0);   // (a house's plot is its secret)
  return { ok: true, text };
}

// You think better of it: nobody ever knew.
export function dropPlot(w, h = 0) {
  if (!w.plots?.[h]) return { ok: false, text: 'There is no plot to drop.' };
  delete w.plots[h];
  return { ok: true, text: 'The plot is let drop, and nobody the wiser.' };
}

// Whether the plot can still come to anything: the same plotter, and a target it still applies to.
function stands(w, h, P) {
  const p = personOf(w, P.target), me = lordOf(w, h);
  if (!me || me.pid !== P.by || me.hold || !p) return false;
  const was = w.plots[h];
  delete w.plots[h];
  const bar = plotBar(w, h, P.kind, p);
  w.plots[h] = was;
  return bar !== null;
}

// Every few seconds (World.update): a plot whose time has come works, or is found out.
export function tickPlots(w) {
  for (const key of Object.keys(w.plots || {})) {
    const h = +key, P = w.plots[key];
    if (!P) continue;
    if (!stands(w, h, P)) {
      delete w.plots[key];
      if (h === 0) w.log(`Your plot against ${personOf(w, P.target)?.name || 'them'} comes to nothing.`, 0);
      continue;
    }
    if (w.time < P.end) continue;
    delete w.plots[key];
    const H = w.houses[h];
    if (h && H.ai) H.ai.plotRest = w.time + PLOT_T.houseRest;
    const p = personOf(w, P.target), dice = roll(w, p.pid, 9100 + (w.plotCount = (w.plotCount || 0) + 1));
    if (dice < P.chance) works(w, h, P.kind, p);
    else foundOut(w, h, P.kind, p);
    stale(w);
    w.hooks?.court?.({ kind: 'plot', by: h, on: houseOf(w, p) ?? p.side, found: dice >= P.chance, at: w.time });
  }
}

function works(w, h, kind, p) {
  const name = p.name;
  if (kind === 'accuse') {
    imprison(w, p, 'Accused, and taken to your dungeon');
    const text = `The charge against ${name} holds. ${p.sex === 'f' ? 'She' : 'He'} is in your dungeon, and no other vassal can fault you for it.`;
    w.chron?.(`${name} was accused and imprisoned.`);
    w.hooks?.herald?.({ house: FACTIONS[0], person: p, title: `${firstName(name)} is taken`, text });
    return;
  }
  // (nobody can lay it at anyone's door: the world is only told they died)
  const theirs = houseOf(w, p);
  if (theirs !== null) w.lordDies(theirs, 'sudden');
  else w.vassalDies(p, 'sudden');
  if (h === 0) {
    w.log(`Your plot against ${name} has done its work. Nobody can lay it at your door.`, 0);
    w.hooks?.herald?.({ house: FACTIONS[0], person: p, title: `${firstName(name)} is dead`, text: `It is done. ${name} is dead, and nobody can lay it at your door.` });
  }
}

// Every lord thinks the less of a plotter found out; the target most, and may take up arms.
function foundOut(w, h, kind, p) {
  const L = lordOf(w, h), theirs = houseOf(w, p), her = p.sex === 'f' ? 'her' : 'him';
  const deed = kind === 'kill' ? `to have ${called(w, p)} killed` : `to bring a false charge against ${called(w, p)}`;
  const lords = [...w.houses.filter(great).map(H => lordOf(w, H.index)), ...living(w)];
  for (const o of lords) {
    if (!o || o === L || o === p) continue;
    markOn(w, o, L, PLOT_T.found, h === 0 ? `Found plotting against ${p.name}` : `Found plotting against ${p === lordOf(w, 0) ? 'my liege' : p.name}`, PLOT_T.fade);
  }
  markOn(w, p, L, PLOT_T.foundTarget, kind === 'kill' ? 'Plotted to kill me' : 'Plotted to have me taken', PLOT_T.fade, { slight: true, why: 'since the plot came out' });
  stale(w);
  if (h === 0) {
    const rose = rises(w, h, p, theirs);
    const text = `Your plot ${deed} is found out. Every lord thinks the less of you.${rose}`;
    w.log(text, 1);
    w.chron?.(`A plot of yours against ${p.name} was found out.`);
    w.hooks?.herald?.({ house: FACTIONS[0], person: p, title: 'Your plot is found out', text });
    return;
  }
  const H = FACTIONS[h];
  if (theirs === 0 || isVassal(p)) {
    const text = `A plot is found out: ${L.name} of ${H.name} meant ${deed}. Every lord thinks the less of ${L.sex === 'f' ? 'her' : 'him'}.`;
    w.log(text, 1);
    w.chron?.(`${L.name} was found plotting ${deed}.`);
    w.hooks?.herald?.({ house: H, person: L, title: 'A plot against you', text });
    return;   // (what you do about it is yours to choose)
  }
  const rose = rises(w, h, p, theirs);
  if (w.knows?.(h) || w.knows?.(theirs)) {
    const text = `${L.name} of ${H.name} is found to have plotted to have ${p.name} killed.${rose}`;
    w.log(text, 2);
    w.chron?.(text);
  } else if (rose) console.info(`[plots] ${H.name} is found out by ${her}${rose}`);
}

// The target may rise: a vassal rides to their own men; a house goes to war on the plotter. Returns the words for it.
function rises(w, h, p, theirs) {
  if (roll(w, p.pid, 9400 + w.plotCount) >= PLOT_T.rises) return '';
  if (isVassal(p)) {
    if (p.prison || p.landless) return '';
    vassalRises(w, p, 'Learned of your plot and rose against you');
    return ` ${p.name} rises against you.`;
  }
  const t = theirs;
  const truce = h === 0 ? w.time < (w.dip?.[t]?.truceUntil || 0) : truceBetween(w, t, h);
  if (w.atWar(t, h) || truce || holdsOff(w, t, h)) return '';
  w.declareWar(t, h);
  return w.atWar(t, h) ? ` ${FACTIONS[t].name} ${h === 0 ? 'goes to war on you' : `goes to war on ${FACTIONS[h].name}`}.` : '';
}

// A house's court, each time it thinks (court.js thinkCourt): rarely, against a lord it counts a rival.
export function thinkPlot(w, H) {
  const h = H.index, ai = H.ai;
  if (w.time < PLOT_T.houseFrom || w.plots?.[h] || w.time < (ai.plotRest || 0)) return;
  const L = lordOf(w, h);
  if (!L || L.hold) return;
  const lords = [...w.houses.filter(o => great(o) && o.index !== h).map(o => lordOf(w, o.index)), ...living(w).filter(v => v.family !== 0)];
  const foes = lords.filter(p => p && rivals(w, L, p) && plotBar(w, h, 'kill', p) === '');
  if (!foes.length) return;
  const n = (ai.plotN = (ai.plotN || 0) + 1);
  if (roll(w, L.pid, 12000 + n) >= (H.trait === 'schemer' ? PLOT_T.schemer : PLOT_T.house)) return;
  startPlot(w, h, 'kill', foes[Math.floor(roll(w, L.pid, 13000 + n) * foes.length)].pid);
}
