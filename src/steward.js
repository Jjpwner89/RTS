// The steward's word (specs/ECONOMY.md 6, 2026-11-28): the one thing holding a village back, from its own numbers, in
// plain words. Causes are weighed worst first and only the top one is said; it never acts. One reckoning for the
// village panel and Realm > Villages. stewardWord(town) -> { cause, rank, text, at: [buildings to look at] }.
import { GOODS, madeBy, holdOf, kindMany, derived, BUILDINGS } from './economy.js';

const name = g => GOODS[g].name.toLowerCase();
const cap = s => s[0].toUpperCase() + s.slice(1);
const active = (t, f) => t.buildings.filter(b => b.state === 'active' && f(b));
// "the tanner", "3 tanners": of the first one's kind.
const these = list => {
  const same = list.filter(b => b.kind === list[0].kind);
  return same.length === 1 ? `the ${same[0].B.name.toLowerCase()}` : `${same.length} ${kindMany(same[0].kind)}`;
};
const one = list => list.filter(b => b.kind === list[0].kind).length === 1;
// All of a good the village holds that could go somewhere: not what already lies at a building site.
const held = (t, g) => t.holders().reduce((n, b) => n + (b.state === 'site' ? 0 : b.store[g] || 0), 0)
  + t.villagers.reduce((n, v) => n + (v.load?.g === g ? v.load.n : 0), 0);

function attack(t) {
  return t.underAttack ? { text: 'Under attack: see to the raiders first', at: [] } : null;
}

// 1. Hunger, or under two minutes of food in the stores, and why.
function food(t) {
  const pop = t.population;
  if (!pop || !(t.starving || t.larder < 2)) return null;
  const makers = active(t, b => b.B.gather?.out?.food), manned = makers.filter(b => !b.paused && !b.dry && b.workers.length);
  const fields = makers.filter(b => b.B.gather.node === 'field'), hunting = manned.filter(b => b.B.gather.node !== 'field');
  const yard = Math.floor(t.yardMeals()), open = t.openFood(), resting = fields.length && !(t.fieldShare() > 0);
  const why = !makers.length ? 'nothing here grows or hunts food. Build a farm'
    : yard >= Math.max(10, pop / 2) ? (t.farMeals() ? `${yard} meals lie at farms ${t.farMeals()} m from a store. Build a storehouse beside them (Village tab, ${BUILDINGS.storehouse.cost.wood} wood)` : `${yard} meals lie at the farms, not in the stores. Haulers must bring them in`)
    : resting && !hunting.length ? "the fields rest till spring and nobody hunts. A hunter's lodge or a market's food would help"
    : resting ? `the fields rest till spring, and the hunters bring too little for ${pop} mouths`
    : !manned.length ? (makers.every(b => b.dry) ? 'the game is hunted out and nothing else grows food' : 'no hands are working the farms')
    : manned.some(b => b.ripeAt > t.time) ? 'the first crop is still coming'
    : open ? `${open} place${open === 1 ? '' : 's'} at the farms and lodges ${open === 1 ? 'has' : 'have'} no hands`
    : manned.reduce((n, b) => n + t.feeds(b.B), 0) < pop ? `too few farms for ${pop} mouths. Build more`
    : t.seenIncome(t.fieldShare()) < pop ? `the farms and lodges are bringing in less than ${pop} mouths eat`
    : 'the stores are only now filling again';
  const larder = t.larder >= 1 ? `${Math.floor(t.larder * 10) / 10} min` : 'under a minute';
  return { text: `${t.starving ? 'Hungry' : `Food for ${larder}`}: ${why}`, at: makers.length ? makers : [t.keep] };
}

function cold(t) {
  if (!t.coldNow) return null;
  const cutters = active(t, b => b.kind === 'woodcutter');
  return { text: `Cold hearths: no wood to burn${cutters.length ? '' : '. Build a woodcutter'}`, at: cutters.length ? cutters : [t.keep] };
}

function misery(t) {
  if (!(t.mood < 30)) return null;
  const worst = [...(t.moodWhy || [])].filter(([n]) => n < 0).sort((a, b) => a[0] - b[0])[0];
  return { text: `The people are unhappy${worst ? `: ${worst[1]}` : ''}`, at: [t.keep] };
}

// 2. Beds full.
function room(t) {
  if (t.population < t.housing) return null;
  const going = t.buildings.filter(b => b.state === 'site' && b.B.housing);
  return { text: `No room: every bed is taken${going.length ? '; a house is going up' : '. Build a house'}`, at: going.length ? going : [t.keep] };
}

// 3. A workshop stopped for want of an input the village hasn't got (one merely not yet carried over is no want).
function input(t) {
  const wants = new Map(), keeps = new Map(t.holders().map(b => [b, t.wants(b)]));
  // What can reach a workshop: what it holds and has coming, and what the others can part with. Leather a tanner keeps
  // back for its own armour is not on offer.
  const reach = (b, g) => (b.store[g] || 0) + (b.incoming[g] || 0) + t.holders().reduce((n, o) => n + (o === b ? 0 : t.spare(o, g, keeps)), 0);
  for (const b of active(t, b => b.B.recipes && b.kind !== 'market' && !b.paused && b.workers.length && !b.recipe)) {
    const wanted = t.wantedRecipes(b);
    if (!wanted.length || wanted.some(r => Object.entries(r.in).every(([g, n]) => reach(b, g) >= n))) continue;
    const g = Object.entries(wanted[0].in).find(([g, n]) => reach(b, g) < n)[0];
    (wants.get(g) || wants.set(g, []).get(g)).push(b);
  }
  if (!wants.size) return null;
  const [g, stopped] = [...wants].sort((a, b) => b[1].length - a[1].length)[0];
  const manned = active(t, b => b.B.recipes && !b.paused && b.workers.length && !stopped.includes(b));
  // A second-step recipe eating it (the tanners turning the leather into armour).
  const uses = b => derived(b.kind).map(i => [i, b.B.recipes[i]]).find(([i, r]) => g in r.in && !b.off.has(i) && (b.recipe === r || t.wantedRecipes(b).includes(r)))?.[1];
  const eaters = manned.filter(uses);
  if (eaters.length) {
    const out = name(Object.keys(uses(eaters[0]).out)[0]), making = eaters.some(b => b.recipe === uses(b));
    return { text: `Short of ${name(g)}: ${these(eaters)} ${one(eaters) ? 'is' : 'are'} ${making ? 'making' : 'set to make'} ${out}`, at: eaters };
  }
  const makes = r => !r.buy && r.out[g] !== undefined;
  const makers = active(t, b => b.B.gather?.out?.[g] !== undefined || !!b.B.recipes?.some(makes));
  if (!makers.length) return { text: `Short of ${name(g)}: nothing here makes it (${madeBy(g) || 'bought at a market'})`, at: stopped };
  const on = b => !b.B.recipes || b.B.recipes.some((r, i) => makes(r) && !b.off.has(i));
  const working = makers.filter(b => !b.paused && !b.dry && b.workers.length && on(b));
  if (!working.length) {
    const why = makers.every(b => !on(b)) ? `${these(makers)} ${one(makers) ? 'has' : 'have'} it switched off`
      : makers.every(b => b.dry) ? `${these(makers)} ${one(makers) ? 'has' : 'have'} nothing left to work`
      : `nobody is working ${these(makers)}`;
    return { text: `Short of ${name(g)}: ${why}`, at: makers };
  }
  // Another kind of workshop drawing on it now.
  const others = manned.filter(b => b.recipe && !b.recipe.gold && g in b.recipe.in);
  if (others.length) return { text: `Short of ${name(g)}: ${these(others)} ${one(others) ? 'is' : 'are'} using it too`, at: others };
  return { text: `Short of ${name(g)}: ${these(stopped)} ${one(stopped) ? 'waits' : 'wait'} on ${these(working)}`, at: working };
}

// 4. A building site held up for a good there is none of.
function site(t) {
  const waits = new Map();
  for (const b of t.buildings) {
    if (b.state !== 'site') continue;
    const g = Object.entries(b.B.cost).find(([g, n]) => n - (b.store[g] || 0) - (b.incoming[g] || 0) >= 1 && held(t, g) < 1)?.[0];
    if (g) (waits.get(g) || waits.set(g, []).get(g)).push(b);
  }
  if (!waits.size) return null;
  const [g, list] = [...waits].sort((a, b) => b[1].length - a[1].length)[0];
  const what = list.length === 1 ? `The ${list[0].B.name.toLowerCase()} site waits` : `${list.length} building sites wait`;
  return { text: `${what} for ${name(g)}: there is none (${madeBy(g) || 'bought at a market'})`, at: list };
}

// 5. A yard or workshop full of its own goods, with no carrier coming.
function piling(t) {
  const outs = b => Object.keys(b.B.gather?.out || Object.assign({}, ...b.B.recipes.map(r => r.out)));
  const full = active(t, b => (b.B.gather || (b.B.recipes && b.kind !== 'market')) && outs(b).some(g => (b.store[g] || 0) >= holdOf(g) && !(b.reserved[g] > 0)));
  if (!full.length) return null;
  const where = full.length === 1 ? `the ${full[0].B.name.toLowerCase()}` : `${full.length} yards and workshops`;
  return { text: `Goods pile up at ${where}: haulers can't keep up. A storehouse close by helps`, at: full };
}

// A village's people with nothing to do.
export const idleHands = t => t.villagers.filter(v => v.state === 'idle' && !v.job && !v.task && !v.site).length;

// 6. More than a fifth of the hands with nothing to do.
function idle(t) {
  const n = idleHands(t), hands = t.atWork;
  if (!hands || n <= hands / 5) return null;
  return { text: `${n} of ${hands} hands have nothing to do. Give them somewhere to work`, at: [t.keep] };
}

// 7. Nobody new is coming, by the same reckoning as the goal line's (QC, 2026-11-28: it said the village ran
// well while the goal said growth had stalled).
function growth(t) {
  const d = t.settlers?.();
  return d?.block ? { text: `Nobody new is coming: ${d.block}`, at: [t.keep] } : null;
}

// Worst first (an attack, cold hearths and an unhappy village are troubles too: it never says all is well over one).
const CAUSES = { attack, food, cold, misery, room, input, site, piling, idle, growth };

export function stewardWord(t) {
  let rank = 0;
  for (const [cause, look] of Object.entries(CAUSES)) {
    const found = look(t);
    if (found) return { cause, rank, ...found };
    rank++;
  }
  return { cause: 'well', rank, text: 'The village runs well', at: [] };
}
