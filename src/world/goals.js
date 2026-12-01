// The steps of a campaign, one at a time: from a reeve with one village to the crown.
// Each goal is ticked when the realm shows it done, and stays ticked. `w.goals` counts how
// far down the list the campaign has got, and is saved with it. Arming is the one step a later
// one never ticks (specs/FIRST_HOUR.md rule 4: it was never taught): `w.armed` holds its tick.

const mine = w => w.pois.filter(p => p.owner === 0);
const towns = w => mine(w).filter(p => p.town).map(p => p.town);
const has = (w, kind) => towns(w).some(t => t.buildings.some(b => b.kind === kind && b.state === 'active'));
// The opening tells you when you are safe (creator, 2026-11-20): while every great house is
// still settling its own lands, none of them will march on you. The outlaw bands will
// (QC, 2026-11-21: the tips said nobody would), so while one is still to come, say so and
// say what to do.
import { FACTIONS, headcount, roughly } from './world.js';
import { KINDS } from './realm.js';
import { waveLine, campsStanding } from './north.js';
import { inHomeland } from './homeland.js';
import { stageOf, outlawsToCome, OUTLAWS } from './rivals.js';
import { BUILDINGS, GOODS, LEVY_KINDS, listCost } from '../economy.js';
import { turnOutWords } from './scout.js';
import { greatHouses, resolvedHouses, pretenderHost } from './crown.js';

const bands = w => outlawsToCome(w)
  ? ` ${w.options?.aggression === 'gentle' ? 'A small band of outlaws' : 'Outlaw bands'} will come for your stores, though: when a band reaches the village, muster the militia, or send the men you have armed at it (select them, press Attack and click the outlaws).` : '';
const calm = w => (FACTIONS.filter(h => h.index && h.alive && !h.bandit && !h.invader).every(h => stageOf(h) === 0)
  ? ' The great houses are all still settling their own lands: none will march on you yet.' : ' Some great house is reaching beyond its own lands now: keep men at home.') + bands(w);

// The next concrete step of a goal, for the line on the village screen (the scout, 2026-11-28:
// the Goals panel is on the world map only, and almost all of the early play is in the village).
// Read from the village as it stands; `t` is your home village.
const built = (t, kind) => t?.buildings.find(b => b.kind === kind && b.state !== 'ruined');
const toBuild = (t, kind) => {
  const B = BUILDINGS[kind], b = built(t, kind), name = B.name.toLowerCase();
  if (b) return b.state === 'site' ? `The ${name} is going up` : null;
  return `Build a ${name} (${B.group} tab, ${listCost(B.cost)})`;
};
const held = (w, n) => `${mine(w).length} of ${n} places: march on the next from the World map (M)`;
const arm = (w, t) => {
  if (!t) return 'Build a barracks in one of your villages';
  const b = built(t, 'barracks');
  if (b?.state === 'site') return 'The barracks is going up';
  // a barracks alone arms nobody: call men up, or make what they need first
  if (b) return LEVY_KINDS.some(k => t.levyCheck(k, b).ok) ? 'Select the barracks and call up a levy' : `No arms for a levy yet. ${armsLine()}`;
  // what its cost still lacks, and the building that makes it
  for (const [g, n] of Object.entries(BUILDINGS.barracks.cost)) {
    if (t.free(g) >= n) continue;
    const kind = g === 'planks' ? 'carpenter' : g === 'stone' ? 'quarry' : null;
    return (kind && toBuild(t, kind)) || `Saving ${g} for a barracks: ${Math.max(0, Math.floor(t.free(g)))} of ${n}`;
  }
  return toBuild(t, 'barracks');
};
// The first chain of arms in one line, from the recipe table.
const makes = good => {
  const B = Object.values(BUILDINGS).find(B => B.recipes?.some(r => !r.buy && r.out[good]));
  return { name: B.name.toLowerCase(), from: Object.keys(B.recipes.find(r => !r.buy && r.out[good]).in).map(g => GOODS[g].name.toLowerCase()) };
};
export const armsLine = () => `A ${makes('spears').name} makes spears from ${makes('spears').from.join(' and ')}; a ${makes('shields').name} makes shields.`;
// Done only by raising or training men (QC, 2026-11-28: a barracks alone ticked it and nobody was armed): a
// levy raised anywhere, men drilled or trained, at home or in the field, or called up from the countryside
// (the folk who turn out to defend their homes are no levy).
const levy = u => !!u.levy && u.levy !== 'folk';
const levyRaised = w => w.armies.some(a => a.side === 0 && !a.gone && !a.wagon && a.units.some(levy))
  || towns(w).some(t => t.battle.regs.some(r => r.side === 0 && !r.gone && levy(r)));

// Ten spearmen before the second outlaw band (creator, 2026-11-30: "the early goals should tell the player"). Levied
// spearmen (and serjeants) of yours, in your villages or on the road; the villagers who turn out are no spearmen.
export const SPEARS_WANTED = 10;
const spearman = key => key === 'spear' || key === 'serjeant';
export const spearmen = w => towns(w).reduce((n, t) => n + t.battle.regs.filter(r => r.side === 0 && !r.gone && levy(r) && spearman(r.T?.key)).reduce((k, r) => k + (r.alive || 0), 0), 0)
  + w.armies.filter(a => a.side === 0 && !a.gone && !a.wagon).reduce((n, a) => n + a.units.filter(u => levy(u) && spearman(u.key)).reduce((k, u) => k + u.count, 0), 0);
// The second band has set out and is gone again (or its hour is long past): the goal's time is over.
export const secondBandGone = w => ((w.outlaws?.wave ?? 0) >= OUTLAWS.length || w.time > OUTLAWS.at(-1).at + OUTLAWS.at(-1).spread)
  && !w.armies?.some(a => a.outlaws && !a.gone) && !w.home?.town?.underAttack;
const bandIn = w => {
  const secs = OUTLAWS.at(-1).at - (w.time || 0);
  return (w.outlaws?.wave ?? 0) >= OUTLAWS.length ? 'it is on the road' : secs > 90 ? `about ${Math.round(secs / 60)} minutes` : 'any moment';
};

// How many great houses back you or are broken, and the stand at Kingsbridge as the goals say it (crown.js).
const houseCount = w => ({ done: resolvedHouses(w).length, of: greatHouses(w).length });
function standLine(w) {
  const S = w.crownBid?.stand, a = pretenderHost(w);
  if (a) { const n = headcount(a.units); return { next: `${a.kingName}'s host is coming: ${n} men`, tip: `${a.kingName}'s host, ${n} men, is coming. Beat them or turn them back, wherever you meet them, and hold Kingsbridge until you do.` }; }
  if (S?.held && !S.over) return { next: `${S.name} holds Kingsbridge: take it back`, tip: `${S.name} holds Kingsbridge. Take it back and they are beaten.` };
  const n = houseCount(w), left = n.of - n.done;
  if (left) return { next: `${left} house${left > 1 ? 's' : ''} still to win or break`, tip: `${left} house${left > 1 ? 's' : ''} still to win or break: see the Claim box.` };
  return { next: w.crown.owner === 0 ? 'Hold Kingsbridge' : 'Take Kingsbridge', tip: w.crown.owner === 0 ? 'Hold Kingsbridge.' : 'Kingsbridge must be yours.' };
}

export const GOALS = [
  { text: 'Go to Ashford: double-click it on the map.', short: 'Go to Ashford', next: () => 'Double-click it on the World map (M)', tip: 'M brings you back here.', done: (w, s) => s.visited },
  { text: 'Feed your people: build a woodcutter and a farm.', short: 'Feed your people', next: (w, t) => toBuild(t, 'woodcutter') || toBuild(t, 'farm') || 'Both are up', tip: w => `Food comes first: the larder lasts a few minutes, game near the village runs out, and a farm's first crop takes time to come in. A hunter's lodge feeds them meanwhile. Wood is short: choose between woodcutters, houses and farms.${calm(w)}`, done: w => has(w, 'woodcutter') && has(w, 'farm') },
  // `own`: ticked only by being done itself, never because a later step was reached.
  { text: 'Arm them: build a barracks and raise men.', short: 'Arm your people', own: true, next: arm, tip: w => `${armsLine()} Men arm from the barracks racks or your stores.${w.rank === 'Reeve' ? '' : ' Gold hires sellswords at the keep.'} A palisade (Walls tab) slows raiders meanwhile.`, done: w => levyRaised(w) },
  // (`own` too: it is done by doing it, and passes nothing; `spears`: it has until the band comes)
  { text: 'Arm ten spearmen before the second outlaw band comes.', short: 'Arm ten spearmen', own: true, spears: true,
    next: (w, t) => `${spearmen(w)} of ${SPEARS_WANTED} spearmen. Second band: ${bandIn(w)}`,
    tip: w => `A bigger band of outlaws comes about ${Math.round(OUTLAWS.at(-1).at / 60)} minutes in (${bandIn(w)}). Ten spearmen will see it off with hardly a loss: have a weaponsmith make spears, then select the barracks and call up spearmen.`,
    done: w => spearmen(w) >= SPEARS_WANTED },
  // (after the arms: a village of 25 with nobody under arms is told to arm before it is told to grow. The creator, 2026-11-30:
  // the barracks goal came up at the end of year one, after the raids had already come)
  { text: 'Grow Ashford to 30 people.', short: 'Grow to 30 people', next: (w, t) => {
    if (!t) return null;
    const n = `${t.population} of 30`, d = t.settlers();
    if (t.housing < 30 && t.population >= t.housing - 1) return `${n}: ${t.buildings.some(b => b.kind === 'house' && b.state === 'site') ? 'a house is going up' : `build a house (Village tab, ${listCost(BUILDINGS.house.cost)})`}`;
    const why = d.limit && d.limit.why[0].toLowerCase() + d.limit.why.slice(1);
    return `${n}: ${d.block ? why : why ? `newcomers come slowly, as ${why}` : 'newcomers are on their way'}`;
  }, tip: w => `Newcomers come for spare food, a good mood and the village's name (a well, a market, a chapel, safe roads); houses only make room, and their hearths burn wood.${calm(w)}`, done: w => towns(w).some(t => t.population >= 30) },
  { text: 'March out and take a free village.', short: 'Take a free village', next: w => w.armies.some(a => a.side === 0 && !a.gone && !a.wagon) ? 'On the World map (M), click a free village and press March' : 'Select your men here and press March out', tip: 'Muster your men from the map, then click a village and press March on its card (or right-click it).', done: w => mine(w).length >= 2 },
  { text: 'Become a count: hold five places.', short: 'Hold five places', next: w => held(w, 5), tip: 'Rival houses will notice you now. Keep men at home, make friends, or build walls (the Walls tab in a village: palisades, towers and gates).', done: w => mine(w).length >= 5 },
  // Count and Duke (Duke batch, 2026-11-21): the climb's last steps name the rank's tools.
  { text: 'Become a duke: hold eleven places.', short: 'Hold eleven places', next: w => held(w, 11), tip: "Gold wins free places now: march an army up to one and choose Treat with them. Muster a host to gather your villages', vassals' and countryside's men as one army, and bring rams and ladders to walled places.", done: w => mine(w).length >= 11 || !!w.crowned },
  // The crown costs deeds (specs/CROWN.md): press the claim, win the houses or break them, then hold the city.
  { text: 'Press your claim to the crown.', short: 'Press your claim', next: () => 'Your realm panel on the World map (M), or The crown, on the Realm door', tip: 'Every house that does not back you takes the field against you. Deeds count only if done first. Press early and the whole realm comes at once; press late and fewer do, and cold backers send die-hards.', done: w => !!w.crownBid || !!w.crowned },
  { text: 'Win the houses or break them.', short: 'Win the houses or break them', next: w => (houseCount(w).done < houseCount(w).of ? `${houseCount(w).done} of ${houseCount(w).of} with you or broken: see the Claim box` : 'Take Kingsbridge: march on it from the World map (M)'),
    tip: w => `${houseCount(w).done} of ${houseCount(w).of} houses back you or are broken. Break the league's host to break its houses; any house can be brought to it by war or by its knee.`, done: w => !!w.crownBid?.stand || !!w.crowned },
  { text: 'Hold Kingsbridge and be crowned.', short: 'Hold Kingsbridge', next: w => standLine(w).next, tip: w => standLine(w).tip, done: w => !!w.crowned },
];

// ---- the first neighbour (specs/FIRST_HOUR.md rule 1) ----
// An optional goal beside the main one: a free place near home, with its strength, before any
// march. It comes once the village is fed, or by minute seven if it isn't yet, and goes when
// the place is anyone's or you are a Lord. `w.neighbour` is its place, saved with the campaign.
export const NEIGHBOUR_BY = 420;
// The free places worth a first look: those a march reaches without passing through anyone
// else's, near ones first; of those not much further than the nearest, the least held.
export function pickNeighbour(w) {
  if (!w.home) return null;
  const free = w.pois.filter(p => p.owner === null && p.kind !== 'camp' && p.kind !== 'crown' && headcount(p.garrison) > 0)
    .map(p => ({ p, ...w.route(w.home, p, q => q.owner === 0) }));
  let open = free.filter(o => o.path.length && Number.isFinite(o.length));
  if (!open.length) open = free.map(o => ({ p: o.p, ...w.route(w.home, o.p) })).filter(o => o.path.length && Number.isFinite(o.length));
  if (!open.length) return null;
  const near = Math.min(...open.map(o => o.length));
  return open.filter(o => o.length <= near * 1.6).sort((a, b) => headcount(a.p.garrison) - headcount(b.p.garrison) || a.length - b.length)[0].p;
}
const menAt = p => (p.visible ? headcount(p.garrison) : p.known?.men ?? headcount(p.garrison));
// (outlaws can empty a place's garrison: its people would still turn out, so no "about 0 men")
const neighbourWords = (w, p) => `${p.name}, a free ${KINDS[p.kind].name.toLowerCase()}, ${menAt(p) ? `about ${menAt(p)} men` : 'its garrison gone'}${turnOutWords(w, p)}`;
// The goal as it stands, or null.
export function neighbourGoal(w) {
  const p = w.neighbour && w.byId[w.neighbour];
  if (!p || p.owner !== null || w.rank !== 'Reeve') return null;
  return { place: p, men: menAt(p), text: `Look at your neighbours: ${neighbourWords(w, p)}.` };
}
// Chooses it when its time comes, once a campaign, and tells of it.
export function updateNeighbour(w) {
  if (w.neighbour !== undefined || w.rank !== 'Reeve' || w.part === 2) return;
  if ((w.goals ?? 0) < 2 && w.time < NEIGHBOUR_BY) return;
  const p = pickNeighbour(w);
  if (!p) { console.warn('[goals] no free place with a road from home to point at'); w.neighbour = null; return; }
  w.neighbour = p.id;
  // what travellers say of it: the place and its strength are known before any march
  if (!p.visible) { p.seen = true; p.known = { owner: null, men: headcount(p.garrison), level: p.eco?.level ?? null, at: w.time - 1 }; }  // (a second old: "seen a moment ago", not "in sight now")
  w.log(`Travellers speak of ${neighbourWords(w, p)}. Look at it when you like, from your goals.`);
}

// Part 2, after the crowning: the game's own win rule (World.checkEnd) is that Norrhold has no place and no army
// left. What it still has, for the goals panel and the Realm screen (nothing before the crowning).
export function northState(w) {
  if (w.part !== 2 || w.invader === undefined) return null;
  const places = w.pois.filter(p => p.owner === w.invader), armies = w.armies.filter(a => !a.gone && !a.wagon && a.side === w.invader);
  const camp = p => p.kind === 'warcamp';
  return {
    places: places.length, of: w.pois.filter(p => p.beyond).length,
    camps: campsStanding(w).length, campsOf: w.pois.filter(p => p.beyond && camp(p)).length,
    armies: armies.length, men: [...places.map(p => p.garrison), ...armies.map(a => a.units)].reduce((n, u) => n + headcount(u), 0),
  };
}
export function northGoals(w) {
  const n = northState(w);
  if (!n) return null;
  const men = n.men ? `about ${roughly(n.men).toLocaleString('en-US')} men` : 'no men';
  const home = inHomeland(w);
  return [{ text: home ? 'Take the Winter Throne.' : 'Drive Norrhold back through the Gate.', done: !n.places && !n.armies,
    tip: `${waveLine(w)} ${home ? 'The north is beaten when the Winter Throne falls.' : 'With every war camp broken and the Gate taken, the way into Norrhold opens.'} Places they hold: ${n.places}. Their host: ${men}${n.armies ? `, ${n.armies} ${n.armies === 1 ? 'army' : 'armies'} on the march` : ''}.` }];
}

// Ticks off what is done; returns the goal to announce, if any (at most one).
// A later goal done passes the ones before it, so a lord who held two villages before the
// thirtieth person isn't asked for him again (Manager, 2026-11-21: the Count test save toasted
// "Feed your people" twice, with two different next goals). Arming alone waits to be done
// itself, and passes nothing. Only the furthest goal finished is told; the ones it passes are
// ticked quietly. A world with no goals counted yet (a new or test campaign, an old save) is
// set quietly, without a toast for everything it already holds.
export function goalNow(w) {
  if (w.options?.quest) return null;   // (a feature quest keeps its own goals: quests.js)
  const n = northState(w);
  if (n) return n.places || n.armies ? { title: inHomeland(w) ? 'Take the Winter Throne' : 'Drive Norrhold back', next: waveLine(w) } : null;
  const g = GOALS[goalAt(w)];
  if (!g || w.part === 2) return null;
  return { title: g.short, next: g.next(w, w.home?.town) || '' };
}

const ARM = GOALS.findIndex(g => g.own), SPEARS = GOALS.findIndex(g => g.spears);
// The ten spears passed by before they were had (a later goal got there first, or the band's time went): kept in the
// save's options, so it is not shown as done.
const spearsOwed = w => !!w.options?.spearsOwed;
// The step shown now: arming, if the campaign has gone past it unarmed; the ten spears, if passed by with the band
// still to come; else the first not passed.
export const goalAt = w => (!w.armed && (w.goals ?? 0) > ARM ? ARM : spearsOwed(w) && !secondBandGone(w) ? SPEARS : w.goals ?? 0);
export const goalDone = (w, i) => (i === ARM ? !!w.armed : i < (w.goals ?? 0) && !(i === SPEARS && spearsOwed(w)));

export function updateGoals(w, seen) {
  if (w.options?.quest) return [];
  const quiet = w.goals === undefined, from = w.goals ?? 0;
  let last = -1;
  for (let i = from; i < GOALS.length; i++) if (!GOALS[i].own && GOALS[i].done(w, seen)) last = i;
  w.goals = Math.max(from, last + 1);
  // arming ticks itself, and an old save with nothing said of it is set quietly
  const armedNow = !w.armed && GOALS[ARM].done(w, seen), armQuiet = quiet || w.armed === undefined;
  w.armed = !!w.armed || armedNow;
  if (w.goals === ARM && w.armed) w.goals++;
  const spearsNow = updateSpears(w, from, seen);
  if (last >= from && !quiet) return [GOALS[last]];
  if (armedNow && !armQuiet) return [GOALS[ARM]];
  return spearsNow && !quiet ? [GOALS[SPEARS]] : [];
}

// The ten spears tick when they are had; the goal is passed by, unticked, once the band's time is over. True if they
// were done just now.
function updateSpears(w, from, seen) {
  if (w.goals < SPEARS) return false;
  const owed = spearsOwed(w), fresh = from <= SPEARS;
  if (!fresh && !owed) return false;   // already done, or from a campaign that was past it
  const had = GOALS[SPEARS].done(w, seen);
  if (had) {
    if (owed) delete w.options.spearsOwed;
    if (w.goals === SPEARS) w.goals++;
    return true;
  }
  if (w.goals > SPEARS) { if (w.options) w.options.spearsOwed = true; }
  else if (w.armies && secondBandGone(w)) { w.goals++; if (w.options) w.options.spearsOwed = true; }
  return false;
}
