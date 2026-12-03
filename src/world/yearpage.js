// The winter page (specs/DELIGHT.md 3): as each winter begins, the year is written as one page. It goes into
// the chronicle, and is offered as a card unless you ticked it off (w.options.noYearPage). Everything on it is
// read from the chronicle's own entries (some carry a tag: won, lost, battle, fallen, named) and from the
// world; the one thing kept for it is how many people and how much gold there were a year ago (w.yearStart).
import { FACTIONS } from './world.js';
import { SEASON_LEN, YEAR_LEN } from '../economy.js';
import { fallenSince } from './folk.js';

const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
export const yearName = at => { const y = Math.floor(at / YEAR_LEN); return `The ${ORDINALS[y] || `${y + 1}th`} year`; };

// Your people: those of the villages you run (soldiers among them) and of the places you hold by their numbers.
export const peopleOf = w => w.pois.reduce((n, p) => (p.owner !== 0 ? n : n + (p.town ? p.town.population : Math.round(p.eco?.pop || 0))), 0);
export const yearSnapshot = w => ({ at: Math.round(w.time), people: peopleOf(w), gold: Math.floor(FACTIONS[0].gold) });

// The steward's one line: how long the stores of your villages feed their people, against winter's length.
export function stewardStores(w) {
  const towns = w.pois.filter(p => p.owner === 0 && p.town && p.town.population > 0);
  if (!towns.length) return null;
  const meals = t => t.stores().reduce((n, b) => n + (b.store.food || 0) + (b.store.bread || 0), 0);
  const winter = Math.round(SEASON_LEN / 60), mins = Math.floor(towns.reduce((n, p) => n + meals(p.town), 0) / towns.reduce((n, p) => n + p.town.population, 0));
  const worst = towns.map(p => ({ p, mins: Math.floor(meals(p.town) / p.town.population) })).sort((a, b) => a.mins - b.mins)[0];
  const short = towns.length > 1 && worst.mins < winter ? `; ${worst.p.name} has ${worst.mins < 1 ? 'under a minute' : `only ${worst.mins}`}` : '';
  // ("Food for 19 of winter's 5 minutes" read as nonsense: more than winter wants is said as enough)
  const has = mins >= winter ? `Food for ${mins} minutes, enough to see out winter's ${winter}` : mins < 1 ? `Food for under a minute of winter's ${winter}` : `Food for ${mins} of winter's ${winter} minutes`;
  return `${has}${short}.`;
}

// The year's dead, with up to two of the remembered among them by name (folk.js).
function deadLine(fallen, [one, two]) {
  if (!fallen) return one ? [one, two].filter(Boolean).map(d => `${d.who} fell at ${d.place}.`).join(' ') : 'None of yours fell in battle.';
  return `${fallen} of yours fell in the fighting${one ? `, ${one.who} among them, at ${one.place}` : ''}${two ? `, and ${two.who} at ${two.place}` : ''}.`;
}
const list = names => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]);
const BATTLES = 6;   // battles told in full; any more are counted
// The same words twice over are told once: "Ashford was held against the outlaws, twice."
const told = texts => [...texts.reduce((m, t) => m.set(t, (m.get(t) || 0) + 1), new Map())].map(([t, n]) => (n > 1 ? t.replace(/\.?$/, n === 2 ? ', twice.' : `, ${n} times.`) : t)).join(' ');

// The page for the year since w.yearStart, without writing it.
export function yearPage(w) {
  const from = w.yearStart, now = yearSnapshot(w);
  const year = (w.chronicle || []).filter(e => e.at >= from.at && !e.page);
  const won = [...new Set(year.filter(e => e.won).map(e => e.won))], lost = [...new Set(year.filter(e => e.lost).map(e => e.lost))];
  const battles = year.filter(e => e.battle), fallen = Math.round(year.reduce((n, e) => n + (e.fallen || 0), 0));
  const named = year.filter(e => e.named).map(e => e.named);
  const lines = [
    ['Places', won.length || lost.length ? [won.length ? `Won: ${list(won)}.` : 'None won.', lost.length ? `Lost: ${list(lost)}.` : 'None lost.'].join(' ') : 'No place changed hands.'],
    ['Battles', battles.length ? `${told(battles.slice(-BATTLES).map(e => e.text))}${battles.length > BATTLES ? ` And ${battles.length - BATTLES} more before them.` : ''}` : 'No battle was fought.'],
    ['People and gold', `${from.people} people then, ${now.people} now. ${from.gold} gold then, ${now.gold} now.`],
    ['The dead', deadLine(fallen, fallenSince(w, from.at))],
    ...(named.length ? [['Named', `${list(named.map((n, i) => (i ? n.replace(/^The /, 'the ') : n)))} earned their name${named.length > 1 ? 's' : ''}.`]] : []),
  ];
  const stores = stewardStores(w);
  if (stores) lines.push(['The steward', stores]);
  return { title: yearName(w.time), lines, won, lost, battles: battles.length, fallen, named, then: { people: from.people, gold: from.gold }, now: { people: now.people, gold: now.gold } };
}

// Winter has begun: the page is written into the chronicle, and a new year is counted from here.
export function writeYear(w) {
  if (!w.yearStart) return null;
  const page = yearPage(w);
  (w.chronicle ||= []).push({ at: Math.round(w.time), text: `${page.title}, written as winter came.`, page: { title: page.title, lines: page.lines } });
  w.yearStart = yearSnapshot(w);
  return page;
}

const esc = t => t.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
// The page's body, the same on the card and in the book.
export const pageHtml = page => page.lines.map(([head, text]) => `<p><b>${head}.</b> ${esc(text)}</p>`).join('');
export const TICK = "Don't show the year each winter";
