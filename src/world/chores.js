// Old chores fall away as you rise (specs/DELIGHT.md 4). One table says which events your steward answers
// for you and which lines leave Needs you, and from what rank, so it can be tuned here.
import { FACTIONS } from './world.js';

const RANKS = ['Reeve', 'Lord', 'Count', 'Duke', 'King'];
export const atLeast = (w, rank) => RANKS.indexOf(w.rank) >= RANKS.indexOf(rank);

// Small village matters: from `from`, away from your seat, your steward answers one whose dearest choice costs
// at most `share` of your purse, unless you asked to be asked (w.options.askVillage). `cost`: the gold of the
// dearest choice. Only events whose every choice stays inside the village are here: anything with a house, a
// vassal, a captain or a choice of war (the knight, the bandit chief, the toll, the pilgrims, the tournament,
// a whisper of treason, a company or the guard worn down, petitions, charters, the coronation) comes to you.
export const CHORES = {
  share: 0.2,
  events: {
    harvest: { from: 'Count', cost: 80 },
    fever: { from: 'Count', cost: 70 },
    fair: { from: 'Count', cost: 60 },
    collapse: { from: 'Count', cost: 60 },
    refugees: { from: 'Count', cost: 0 },
    'settlers-refugees': { from: 'Count', cost: 0 },
    'settlers-masons': { from: 'Count', cost: 0 },
    'settlers-foresters': { from: 'Count', cost: 0 },
  },
  // Needs you lines by kind (alerts.js). `from`: not listed from this rank; with `governed`, only for a village
  // a governor runs (it is the governor's job), and then for every village from `all`. A line with no kind here
  // (hosts, sieges, raids, risings, vassals about to turn, the treasury, hunger) is always listed.
  lines: {
    jobs: { from: 'Count', governed: true, all: 'Duke' },
    dry: { from: 'Count', governed: true, all: 'Duke' },   // worked-out quarries and mines, lodges with the game gone
    wood: { from: 'Duke' },
    built: { from: 'Duke' },
    court: { from: 'Duke' },   // vassals' feuds, and one waiting at your court for land
  },
};

// Whether a Needs you line of `kind`, about the village `town` (if any), is listed for you now.
export function listed(w, kind, town = null) {
  const L = CHORES.lines[kind];
  if (!L || !atLeast(w, L.from)) return true;
  if (!L.governed) return false;
  if (L.all && atLeast(w, L.all)) return false;
  return !(town && town.governor !== false);
}

export function stewardTakes(w, id, p) {
  const E = CHORES.events[id];
  if (!E || w.options?.askVillage || !atLeast(w, E.from)) return false;
  if (p === (FACTIONS[0].seat || w.home)) return false;
  return E.cost <= CHORES.share * (FACTIONS[0].gold || 0);
}

// The sensible answer to each: which choice (by its place on the card), and what the log says of it.
const stores = t => t.free('food') + t.free('bread');
const newcomers = (p, c) => {
  const n = c.label.match(/\((\d+) people|^Take (\d+) /);
  return n ? `Your steward took ${n[1] || n[2]} newcomers in at ${p.name}.` : `Your steward sent the newcomers on from ${p.name}: no room or bread to spare.`;
};
const ANSWERS = {
  harvest(w, p, can) {
    const t = p.town, share = Math.ceil(stores(t) * 0.4);
    // the granaries first while two minutes of meals would still be left, else grain bought in
    if (can(0) && t.population && (stores(t) - share) / t.population >= 2) return [0, `Your steward opened the granaries at ${p.name} through the blight: ${Math.min(share, t.free('food'))} food.`];
    if (can(1)) return [1, `Your steward bought grain for ${p.name} through the blight: 80 gold.`];
    return [2, `Your steward had no grain for ${p.name}: it tightens its belts through the blight.`];
  },
  fever: (w, p, can) => (can(0) ? [0, `Your steward sent a physician to the fever at ${p.name}: 70 gold.`] : [1, `Your steward had the sick houses at ${p.name} shut.`]),
  fair: (w, p, can) => (can(0) ? [0, `Your steward paid for the fair at ${p.name}: 60 gold.`] : [1, `Your steward let ${p.name} make its own fun.`]),
  collapse(w, p, can, choices) {
    if (can(0)) return [0, `Your steward had the miners at ${p.name} dug out: ${choices[0].label.match(/\((\d+ \w+)/)?.[1] || 'at a price'}.`];
    return [1, `Your steward had the gallery at ${p.name} sealed: there was nothing to dig with.`];
  },
};
// (newcomers' cards put the safe answer first: events.js)
const safeFirst = (w, p, can, choices) => { const i = can(0) ? 0 : choices.length - 1; return [i, newcomers(p, choices[i])]; };

// Answers event `id` at `p` out of its raw choices (events.js), pays what it costs, and says so in the log and
// the chronicle. Returns the line said.
export function stewardAnswers(w, id, p, choices) {
  const can = i => !!choices[i] && !!(typeof choices[i].ok === 'function' ? choices[i].ok() : choices[i].ok ?? true);
  const [i, line] = (ANSWERS[id] || safeFirst)(w, p, can, choices);
  choices[i].run();
  w.log(line);
  w.chron(line);
  return line;
}
