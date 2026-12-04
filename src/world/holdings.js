import { economyPolicy } from './economy-policy.js';
import { ARMOUR_GOOD as LAB_ARMOUR_GOOD } from '../economy.js';
import { allocationOn, demandOn, equipmentTarget, raiseKinds } from './equipment.js';
import { lanceAvailable, lanceReserve } from './lances.js';
// The places you don't run yourself (rival holdings and free villages) keep a real
// economy, run on the village's own rules and building table: so many houses, farms,
// workshops and stores; people who work them, eat and settle; goods that pile up; and
// kit that becomes soldiers. It is kept as numbers rather than walking villagers, and a
// lord's steward runs a place less hard than you run a village you watch yourself.
// What a place holds can be spied on, and is what you find when you storm it.
import { forLife, SPEED, gearOf, BUILDINGS, fieldShare, YEAR_LEN, SEASON_LEN, seasonAt, untilSeason, BUY, weaponKit, outfit, outfitKit, GAME, FIREWOOD, REPUTE, settleRate, FEW, GLUT, priceShare, glut, saleGood } from '../economy.js';
import { TYPES } from '../battle.js';
import { constructionNeeds, stockTarget, smeltingChoice } from './industry.js';
// A steward's place keeps this many planks back from kit for its hall (your villages keep none back: economy.js).
const AI_PLANKS = 25;

const EFF = 0.4;            // share of a hard-driven village's output a steward gets
const EAT = 1 / 60;         // food per person per second, as in your villages
const STEWARD_MOOD = 52;    // a steward's village is middling content, never as eager as one you look after
const WORKING = 0.7;        // share of people who work; the rest are young, old or idle
// Rivals were paced on the gatherers' yields before pace B (2026-11-21). Your villagers now walk at
// half the speed and bring back more a trip (economy.js), but a steward's place counts no walking,
// so it keeps the old yield a second: the share of the new one it gets.
const OLD_YIELD = { woodcutter: 0.5, quarry: 0.5, mine: 4 / 9, hunter: 0.5, farm: 0.6, flax: 2 / 3 };
const BUILD_EVERY = 40;     // seconds between new buildings
const KEEP_HOUSING = 12;

// An experiment, switched off (specs/HOUSES.md "The seat"; world option lordSeat, tools/housesim --options): a house's lord runs
// his own seat as you run yours: its full output, and the mood of one of your villages at fair taxes (economy.js updateMood),
// which sets how fast newcomers come. Taxes are reckoned as before.
const effOf = e => (e.lord ? 1 : EFF);
export function lordMood(e) {
  const meals = (e.stock.food || 0) + (e.stock.bread || 0);
  let mood = 50 + (e.hungry ? -30 : meals >= e.pop * 2 ? 8 : 0) + ((e.stock.bread || 0) >= 1 ? 8 : 0)
    + (e.pop >= housing(e) ? -5 : 0) + (e.cold ? -12 : 0);
  for (const [k, n] of Object.entries(e.buildings)) {
    const m = BUILDINGS[k]?.mood;
    if (m) for (let i = 0; i < Math.min(3, n); i++) mood += m / (i + 1);
  }
  return Math.max(0, Math.min(100, mood));
}

// What a steward builds, in order, for the place's trade. After the list: houses and
// farms as needed, and a little of everything that is short.
const PLANS = {
  farming: ['farm', 'woodcutter', 'house', 'hunter', 'farm', 'house', 'quarry', 'storehouse', 'house', 'farm', 'carpenter', 'house', 'mill', 'farm', 'house', 'bakery', 'well', 'house'],
  military: ['farm', 'woodcutter', 'house', 'carpenter', 'quarry', 'mine', 'smelter', 'house', 'farm', 'weaponsmith', 'barracks', 'house',
    'carpenter', 'hunter', 'flax', 'ropemaker', 'bowyer', 'farm', 'house', 'woodcutter', 'mine', 'smelter', 'house', 'farm', 'weaponsmith', 'house'],
  trade: ['farm', 'woodcutter', 'house', 'market', 'storehouse', 'house', 'carpenter', 'farm', 'house', 'quarry', 'hunter', 'tanner', 'house', 'storehouse', 'farm', 'house', 'well', 'house'],
  production: ['farm', 'woodcutter', 'woodcutter', 'house', 'quarry', 'mine', 'house', 'smelter', 'carpenter', 'farm', 'house', 'storehouse',
    'mine', 'house', 'flax', 'ropemaker', 'farm', 'house', 'bowyer', 'house'],
};
// Once the plan is built, a place keeps adding to what it is known for, a little at a time.
const GROW = {
  farming: ['farm', 'mill', 'bakery', 'farm', 'well'],
  military: ['mine', 'smelter', 'carpenter', 'weaponsmith', 'woodcutter'],
  trade: ['market', 'carpenter', 'storehouse', 'farm', 'woodcutter'],
  production: ['mine', 'smelter', 'woodcutter', 'quarry', 'carpenter'],
};
// How big a place can grow: people and buildings, before its size factor.
const ROOM = { village: [100, 34], seat: [150, 50], crown: [240, 70] };
// How each kind of place leans.
const LEAN = {
  village: ['farming', 'farming', 'production', 'trade', 'military'],
  castle: ['military'], mine: ['production'], ford: ['trade', 'military'], monastery: ['farming'],
  market: ['trade'], crown: ['military', 'trade'],
};
export const WEALTH = [
  { name: 'poor', pop: 0.7, stock: 0.4, built: -3, guard: 0.7 },
  { name: 'modest', pop: 1, stock: 1, built: 0, guard: 1 },
  { name: 'wealthy', pop: 1.25, stock: 2.6, built: 3, guard: 1.1 },
];
export const FOCUS_NAMES = { farming: 'farms and families', military: 'arms and men', trade: 'trade and coin', production: 'timber, stone and iron' };

// Kit for the soldiers a place can raise, best first: the goods each man needs.
export const RAISE = ['sword', 'spear', 'archer', 'militia'];
export const kitOf = k => (TYPES[k].kit ? weaponKit(k) : {});

// ---- making a place ----

// `size` is the old headcount the realm was made with; `opts.seat` for a lord's seat.
export function seedEconomy(p, rand, { seat = false, crown = false, kindPop = 1 } = {}) {
  const leans = LEAN[p.kind] || LEAN.village;
  const focus = seat ? 'military' : leans[Math.floor(rand() * leans.length)];
  // Most places are modest; markets lean rich, mining villages and abbeys rarely poor.
  let roll = rand();
  if (p.kind === 'market') roll = 0.35 + roll * 0.65;
  if (seat || crown) roll = Math.max(roll, 0.5);
  const tier = roll < 0.28 ? 0 : roll < 0.8 ? 1 : 2, W = WEALTH[tier];
  const level = crown ? 3 : seat ? 2 : 1;
  const pop = Math.round(((seat ? 55 : 32) * kindPop + (crown ? 30 : 0)) * W.pop * (0.85 + rand() * 0.3));
  const [people, built] = ROOM[crown ? 'crown' : seat ? 'seat' : 'village'];
  const room = kindPop * (0.85 + tier * 0.15);
  const e = { pop, level, focus, wealth: tier, buildings: {}, stock: {}, gold: 0, planAt: 0, grown: 0, buildCd: rand() * BUILD_EVERY, arms: 0,
    raised: 0, maxPop: Math.round(people * room), maxBuilt: Math.round(built * room) };
  // An established place already has the start of its plan built, more if it is rich.
  const plan = PLANS[focus];
  const n = Math.max(3, Math.min(plan.length, 5 + level * 3 + W.built + Math.floor(rand() * 3)));
  for (const k of plan.slice(0, n)) add(e, k);
  e.planAt = n;
  // An abbey has its church, whatever else it has.
  if (p.kind === 'monastery' && !e.buildings.monastery) add(e, 'monastery');
  while (housing(e) < pop + 2) add(e, 'house');
  // Enough fields and hunters to feed them, as any steward would see to.
  const fed = () => labTune().seedFood ? Object.entries(e.buildings).reduce((sum,[k,n])=>{const G=BUILDINGS[k]?.gather;return sum+(G?.out?.food ? G.out.food*n*BUILDINGS[k].jobs*EFF/G.time*(OLD_YIELD[k]??1)*60:0);},0) : ((e.buildings.farm || 0) * 2 * 4 / 7 + (e.buildings.hunter || 0) * 2 * 3 / 10) * EFF * 60;
  while (fed() < pop * 1.15) add(e, 'farm');
  // Goods in its stores: something of everything it makes, much more if it is rich.
  const S = W.stock * (0.8 + rand() * 0.4);
  const put = (g, k) => { e.stock[g] = Math.round((e.stock[g] || 0) + k * S); };
  put('food', 60 + pop * 2); put('wood', 50); put('stone', 20);
  for (const k of Object.keys(e.buildings)) for (const g of outputs(k)) put(g, GOOD_HOARD[g] ?? 10);
  e.gold = Math.round((focus === 'trade' ? 120 : 30) * W.stock * (0.6 + rand() * 0.8) * (crown ? 3 : 1));
  // Walls: seats, castles and the royal city always; wealthy trading towns often go without.
  e.walls = crown || p.kind === 'castle' ? 'stone' : seat ? (tier === 2 ? 'stone' : 'wood')
    : focus === 'military' && rand() < 0.6 ? 'wood' : tier === 2 && focus !== 'trade' && rand() < 0.4 ? 'wood' : 'none';
  return e;
}

// How much of a good a place keeps around per building that makes it, as a start.
const GOOD_HOARD = { food: 40, wood: 40, stone: 30, ore: 20, iron: 10, planks: 20, shields: 8, leatherarmour: 6, spears: 6, swords: 4, bows: 4, arrows: 50,
  string: 10, flax: 15, feathers: 20, hides: 10, leather: 6, flour: 10, bread: 20 };

function add(e, k) { e.buildings[k] = (e.buildings[k] || 0) + 1; }
const B_count = (e, k) => e.buildings[k] || 0;
function outputs(k) {
  const B = BUILDINGS[k];
  if (B?.gather) return Object.keys(B.gather.out);
  if (B?.recipes) return [...new Set(B.recipes.filter(r => !r.off).flatMap(r => Object.keys(r.out)))];
  return [];
}
export const housing = e => KEEP_HOUSING + Math.round((e.buildings.house || 0) * BUILDINGS.house.housing * (1 + (e.homes || 0)));
export const builtCount = e => Object.values(e.buildings).reduce((n, k) => n + k, 0);

// ---- a steward's foresight (Orchestrator, 2026-11-23: houses went hungry once the fields lay fallow; "rivals play by the player's
// rules", so no gentler share, but the foresight of a good player) ----
function jobsOf(e) {
  let jobs = 0, food = 0, wood = 0;
  for (const [k, n] of Object.entries(e.buildings)) {
    const B = BUILDINGS[k], j = (B?.jobs || 0) * n;
    jobs += j;
    if (B?.gather?.out?.food) food += j;
    else if (B?.gather?.out?.wood) wood += j;
  }
  const up = 1 + (e.up || 0);   // (a level up: as many places again)
  return { jobs: jobs * up, food: food * up, wood: wood * up };
}
// The hands of a place with no job to go to (the run log's people without work).
export const spareHands = e => Math.max(0, Math.round(e.pop * WORKING - jobsOf(e).jobs));
// How a steward's hands fall on the work: the share of each kind of job that is manned. Evenly over every workplace; in a lean
// place (`lean`: hungry, or its year short as things stand) the farms and lodges are manned first, as your villages move hands to
// theirs (economy.js updateFoodHands), with one hand kept on wood for the hearths as yours keep a woodcutter, and the rest shared
// as before (Houses that thrive, 2026-11-28: spread evenly, farms stood four fifths empty and the house bought its food).
export function hands(e, lean) {
  const { jobs, food, wood } = jobsOf(e);
  const workers = e.pop * WORKING, even = jobs ? Math.min(1, workers / jobs) : 0;
  if (!lean || !food) return { food: even, wood: even, other: even };
  const onWood = Math.min(1, wood, workers), onFood = Math.min(food, workers - onWood), rest = jobs - food - wood;
  const spare = wood - onWood + rest, other = spare ? Math.min(1, (workers - onFood - onWood) / spare) : 0;
  return { food: onFood / food, wood: wood ? (onWood + other * (wood - onWood)) / wood : 0, other };
}
// Meals a second the place's food buildings bring in, with its fields at `share` of their summer work and its hands as `lean`
// puts them: the sums runEconomy makes.
export function foodRate(e, share, lean = false) {
  const B = e.buildings, sh = hands(e, lean).food;
  let r = 0;
  for (const [k, n] of Object.entries(B)) {
    const G = BUILDINGS[k]?.gather;
    if (!G?.out?.food) continue;
    let potential=n * BUILDINGS[k].jobs * effOf(e) * sh / G.time * (OLD_YIELD[k] ?? 1);
    if(labTune().wildlife && G.game) potential=Math.min(potential,GAME.regrow*6*n/GAME.take);
    r += G.out.food * potential * (G.node === 'field' ? share : 1);
  }
  return r;
}
// The stores as they will run over the next year, at today's people and buildings: the lowest they get, and the minute's meals a
// place wants left. `short` says the stores will not see it through (a winter, and the spring after it). The people only: men under
// arms eat what is over (feedMen), so a garrison never makes a place look short, keeps newcomers out or has its lord buy food
// (Houses that thrive, 2026-11-28: counting them closed 42 to 49% of places to newcomers).
export function ahead(e, now, lean = e.lean) {
  const eat = e.pop * EAT, safe = e.pop * EAT * 60;
  let m = (e.stock.food || 0) + (e.stock.bread || 0), low = m, at = now;
  const end = now + YEAR_LEN;
  while (at < end - 1e-6) {
    const to = Math.min(end, (Math.floor(at / 30) + 1) * 30);
    m += (foodRate(e, fieldShare(at), lean) - eat) * (to - at);
    low = Math.min(low, m);
    at = to;
  }
  return { low, safe, short: low < safe, eat };
}
// A place with a market buys food when the stores are short for the year and down to three minutes of meals, with the purse of its lord
// (its own strongbox if free), at the price your market asks and the same rise as it buys (economy.js BUY, the 'buy:food' glut).
export function buyFood(e, purse, now) {
  const r = BUILDINGS.market.recipes.find(x => x.buy && 'food' in x.out);
  if (!r || !e.buildings.market || !e.ahead?.short) return 0;
  if ((e.stock.food || 0) + (e.stock.bread || 0) > e.ahead.eat * 180) return 0;
  const price = r.buy / priceShare(e.glut ??= {}, 'buy:food', now);
  if (price > r.buy * BUY.most || (purse.gold || 0) < price) return 0;
  purse.gold -= price;
  glut(e.glut, 'buy:food', r.out.food, now);
  e.stock.food = (e.stock.food || 0) + r.out.food;
  globalThis.__econFlow?.(e,'buy','food',r.out.food);
  return r.out.food;
}

// ---- running it ----

// One step of `dt` seconds for place p. Returns gold made for its lord.
// `markets`, `mood`, `settle`: its lord's charters (charters.js); e.up and e.homes: a builder of cities' seat.
// `craft`: its lord's Observatory (world/schools.js craftBoost), on the Craft workshops' turns.
export function runEconomy(p, dt, { pace = 1, now = 0, markets = 0, mood = 0, settle = 0, craft = 0, granary = 1 } = {}) {
  const e = p.eco, s = e.stock, B = e.buildings;
  if(labTune().demandTargets||labTune().responsiveSmelting||labTune().materialSharing){e.industryCraft=craft;e.industryOwner=p.owner;}
  const reserve=labTune().demandTargets?stewardNeeds(e):{};
  // Looking ahead, every twenty seconds: the steward sees a winter coming (ahead) and builds, keeps and buys for it.
  e.now = now;
  if ((e.aheadAt ?? -1e9) + 20 <= now) {
    e.lean = !!e.hungry || ahead(e, now, false).short || (labTune().adaptive && ((s.food||0)+(s.bread||0)) < e.pop*4);   // short as things stand, shared evenly: man the food first
    e.ahead = ahead(e, now);                              // and the year as it will then be
    e.aheadAt = now;
  }
  // Who works: as many jobs as there are hands for (hands: food first in a lean place).
  // (a level up: twice the places and a quicker hand, as your buildings gain, economy.js jobs and SPEED)
  const manned = hands(e, e.lean || e.hungry), full = dt * effOf(e) * pace * (1 + (e.up || 0)) * SPEED[1 + (e.up || 0)], work = full * manned.other;
  // Gatherers. Hunters thin the game round the place, which breeds back slowly, as in yours.
  for (const [k, n] of Object.entries(B)) {
    const G = BUILDINGS[k]?.gather;
    if (!G) continue;
    let rate = n * BUILDINGS[k].jobs * full * (G.out.food ? manned.food : G.out.wood ? manned.wood : manned.other) / G.time * (OLD_YIELD[k] ?? 1);
    if (G.node === 'field') rate *= fieldShare(now);   // sowing, summer, harvest, fallow: the same rhythm as your villages (economy.js FIELD_SHARE)
    if (G.game) {
      if(labTune().wildlife) {
        const available=Math.min(1,(e.game??1)+dt*GAME.regrow);
        rate=Math.min(rate,available*6*n/GAME.take);
        e.game=Math.max(0,available-rate*GAME.take/(6*n));
      } else {
        e.game = Math.max(0, Math.min(1, (e.game ?? 1) + dt * GAME.regrow - rate * GAME.take / (6 * n)));
        rate *= Math.min(1, e.game / (GAME.take * (OLD_YIELD[k] ?? 1)));
      }
    }
    for (const [g, q] of Object.entries(G.out)) { const amount=q * rate * (g === 'food' && G.node === 'field' ? granary : 1); s[g] = (s[g] || 0) + amount; globalThis.__econFlow?.(e,'gather',g,amount); }   // (Full granary)
  }
  // Workshops take turns at whatever they can make that the place still wants.
  let gold = 0;
  for (const [k, n] of Object.entries(B)) {
    const R = BUILDINGS[k]?.recipes;
    if (!R) continue;
    // (as in your villages, planks are kept back for building before they go into kit)
    const list = R.filter(r => labRecipe(e,r) && Object.keys(r.out).every(g => (s[g] || 0) < labKeep(e,g,r))
      && (r.above === undefined || Object.entries(r.in).every(([g, q]) => (s[g] || 0) >= r.above + q))
      && (labTune().demandTargets
        ? !Object.entries(r.in).some(([g,q])=>!(g in r.out)&&(s[g]||0)<(reserve[g]||0)+(g==='planks'?AI_PLANKS:0)+q)
        : (!('planks' in r.in && !('planks' in r.out) && (s.planks || 0) < AI_PLANKS + r.in.planks + (e.wantHall ? BUILDINGS.hall.cost.planks : 0) + (e.wantSchool ? BUILDINGS[e.wantSchool].cost.planks : 0))
      // a place saving for its Academy or its castle keep keeps those goods (world/wyrd.js sets e.saveFor)
      && !(e.saveFor && Object.entries(e.saveFor).some(([g, q]) => g in r.in && !(g in r.out) && (s[g] || 0) < q + r.in[g]))))
      // its market, as yours, won't sell into a glut (economy.js GLUT)
      && (!r.gold || priceShare(e.glut, saleGood(r), now) >= GLUT.floor)
      // ... nor sell the food its year needs
      && !(r.gold && 'food' in r.in && ((e.ahead && e.ahead.low - e.ahead.safe < r.in.food) || ((labTune().reserve||0)>0 && ((s.food||0)+(s.bread||0))-r.in.food < e.pop*labTune().reserve)))
      && (!labTune().readyRecipes || Object.entries(r.in).every(([g,q])=>(s[g]||0)>=q)));
    if (!list.length) continue;
    for (const r of list) {
      let cycles = n * (BUILDINGS[k].jobs || 1) * work / r.time / list.length * (BUILDINGS[k].group === 'Craft' ? 1 + craft : 1);
      for (const [g, q] of Object.entries(r.in)) cycles = Math.min(cycles, Math.max(0,(s[g]||0)-(labTune().demandTargets&&!(g in r.out)?(reserve[g]||0)+(g==='planks'?AI_PLANKS:0):0))/q);
      if(labTune().leatherProgression && 'leatherarmour' in r.out) cycles=Math.min(cycles,Math.max(0,(s.leather||0)-labLeatherFloor(e))/r.in.leather);
      if(labTune().lanceDemand)for(const [g,q]of Object.entries(r.in))cycles=Math.min(cycles,Math.max(0,lanceAvailable(e,g)-(labTune().demandTargets&&!(g in r.out)?(reserve[g]||0)+(g==='planks'?AI_PLANKS:0):0))/q);
      if(labTune().lanceDemand&&r.out.lances)cycles=Math.min(cycles,Math.max(0,(e.lanceTarget||0)-(s.lances||0))/r.out.lances);
      if(demandOn())for(const[g,q]of Object.entries(r.out)){const target=equipmentTarget(e,g);if(target!==undefined)cycles=Math.min(cycles,Math.max(0,target-(s[g]||0))/q);}
      if (cycles <= 0) continue;
      if(labTune().leatherProgression && 'leatherarmour' in r.out)e._labBasicMade=(e._labBasicMade||0)+r.out.leatherarmour*cycles;
      for (const [g, q] of Object.entries(r.in)) { s[g] -= q * cycles; globalThis.__econFlow?.(e,r.gold?'sale':'craftIn',g,-q*cycles); }
      for (const [g, q] of Object.entries(r.out)) { s[g] = (s[g] || 0) + q * cycles; globalThis.__econFlow?.(e,'craftOut',g,q*cycles); }
      if (r.gold) { const g = saleGood(r); gold += r.gold * cycles * priceShare(e.glut, g, now) * (1 + markets); glut(e.glut ??= {}, g, r.in[g] * cycles, now); }
    }
  }
  // Eating: bread first. Hungry places lose people.
  let need = e.pop * EAT * dt;
  for (const g of ['bread', 'food']) { const k = Math.min(need, s[g] || 0); s[g] = (s[g] || 0) - k; need -= k; globalThis.__econFlow?.(e,'civFood',g,-k); }
  e.hungry = need > 0.01;
  // Hearths burn wood, a little for each house.
  const fire = ((B.house || 0) + 1) * FIREWOOD / 60 * dt;
  e.cold = (s.wood || 0) < fire;
  globalThis.__econFlow?.(e,'hearths','wood',-Math.min(s.wood||0,fire));
  s.wood = Math.max(0, (s.wood || 0) - fire);
  const _growth0=e.pop, _mood=(e.lord||labTune().dynamicMood ? lordMood(e) : STEWARD_MOOD)+mood;
  globalThis.__econState?.(e,{mood:_mood,settle,dt});
  // Newcomers on your villages' rules: spare food, mood and the place's name; houses only make room.
  // (the hungry die off no lower than six, and a place already smaller loses nobody to it)
  if (e.hungry) e.pop = Math.max(Math.min(6, e.pop), e.pop - dt / 60);
  // (and none comes to a place whose stores will not see the year through, as yours let nobody settle while hungry)
  if ((!e.hungry || e.pop < FEW) && e.pop < housing(e) && !(e.ahead?.short && e.pop >= FEW)) {
    const name = ['monastery', 'market', 'well'].reduce((n, k) => n + (B[k] ? REPUTE[k] : 0), 1 + (e.cold ? REPUTE.cold : 0));
    const larder = ((s.food || 0) + (s.bread || 0)) / Math.max(1, e.pop);
    e.pop = Math.min(housing(e), e.pop + dt / 60 * settleRate(larder, _mood, name, e.pop < FEW) * (1 + settle));
  }
  globalThis.__econFlow?.(e,e.pop>=_growth0?'arrivals':'starvation','people',e.pop-_growth0);
  // Building: one thing at a time, from its own goods.
  e.buildCd -= dt;
  if (e.buildCd <= 0) { e.buildCd = BUILD_EVERY; build(e); }
  e.level = Math.min(4, Math.max(e.level, 1 + Math.floor(builtCount(e) / 14)));
  return gold;
}

// A full place clears new ground, as your villages grow outward (Orchestrator, 2026-11-21:
// free villages froze at their caps). It costs the wood and stone of the work, and only a fed
// place does it; the ground is finite, twice what it started with. Room for buildings and for
// people grows together, so its limits are land and food, not a number fixed at the start.
const CLEAR = { wood: 60, stone: 30, built: 2, people: 6, upTo: 2 };
function clear(e) {
  const s = e.stock;
  globalThis.__econClear?.(e);
  if(labTune().freeExpansion) {
    if(builtCount(e)<(e.maxBuilt??40))return;
    e.maxBuilt=(e.maxBuilt??40)+CLEAR.built;
    e.maxPop=(e.maxPop??120)+CLEAR.people;
    return;
  }
  e.land0 ??= [e.maxBuilt ?? 40, e.maxPop ?? 120];
  const [built, people] = e.land0.map(n => n * (labTune().landFactor ?? CLEAR.upTo));
  if ((!labTune().clearHungry && (e.hungry || (s.food || 0) < e.pop * 1.5)) || ((e.maxBuilt ?? 40) >= built && (e.maxPop ?? 120) >= people)) return;
  if ((s.wood || 0) < CLEAR.wood || (s.stone || 0) < CLEAR.stone) return;
  s.wood -= CLEAR.wood; s.stone -= CLEAR.stone;
  globalThis.__econFlow?.(e,'land','wood',-CLEAR.wood);globalThis.__econFlow?.(e,'land','stone',-CLEAR.stone);
  // Neither goes past twice its start (QC: a place 2 below the cap ended at 226 people against 220).
  e.maxBuilt = Math.min(built, (e.maxBuilt ?? 40) + CLEAR.built);
  e.maxPop = Math.min(people, (e.maxPop ?? 120) + CLEAR.people);
}

// Whether hands wait for another `k`: a workplace is no use while the place already has more jobs than workers (your governor
// builds no more farms while food places stand open, governor.js). A farm or lodge is manned first when food is short (hands),
// so it counts against the food jobs only.
function handsFor(e, k) {
  const B = BUILDINGS[k];
  if (!B?.jobs) return true;
  const food = !!B.gather?.out?.food;
  let jobs = 0;
  for (const [q, n] of Object.entries(e.buildings)) if (!food || BUILDINGS[q]?.gather?.out?.food) jobs += (BUILDINGS[q]?.jobs || 0) * n;
  return jobs < e.pop * WORKING;
}
// Homes ahead of the people, as you build them, once they are two thirds full.
const wantsHomes = e => e.pop >= Math.min(housing(e) - 3, housing(e) * HOMES_AHEAD) && housing(e) < (e.maxPop ?? 120);

// A landed steward supplies a missing guard from the holding's own workers and stores.
const GUARD_TRADE = ['woodcutter', 'quarry', 'carpenter', 'mine', 'smelter', 'weaponsmith'];
function guardWorkshop(e) {
  if (!e.wantGuardArms || e.hungry || e.ahead?.short || (e.stock.food || 0) + (e.stock.bread || 0) < e.pop * 1.5) return null;
  const b = e.buildings;
  const makesBows = b.bowyer && b.ropemaker && b.flax && b.hunter && b.carpenter;
  const weapon = !makesBows && GUARD_TRADE.find(k => !b[k]);
  return weapon || ['hunter', 'tanner'].find(k => !b[k]) || null;
}

// What a steward builds next. A workplace nobody could man is not built (Houses that thrive, 2026-11-28: places filled their
// slots with farms, mills and bakeries at three and four jobs a worker): homes go up in its stead if they are wanted, or a
// building from further down the plan that needs no hands, or nothing.
export function nextBuild(e) {
  const k = steward(e);
  globalThis.__econIntent?.(e, k, !!k && !handsFor(e,k));
  // An established farming village can shift some time from its old workshops to its first arms trade.
  if (!k || handsFor(e, k) || k === guardWorkshop(e)) return k;
  if (wantsHomes(e)) return 'house';
  const plan = PLANS[e.focus] || PLANS.farming;
  return plan.slice(e.planAt).find(q => q !== 'house' && !BUILDINGS[q]?.jobs && !e.buildings[q]) ?? null;
}
function steward(e) {
  const s = e.stock, plan = PLANS[e.focus] || PLANS.farming;
  // A grown military place raises a knights' hall (as yours need a strong keep: level 3)
  // and trains elites there from its veterans (world.js trainAt). It saves the planks
  // for it, and the hall may stand beyond the usual count of buildings.
  e.wantHall = e.focus === 'military' && e.level >= 3 && !!e.buildings.barracks && !e.buildings.hall;
  const can = k => Object.entries(BUILDINGS[k].cost).every(([g, q]) => (s[g] || 0) >= q);
  if (e.wantHall && can('hall')) return 'hall';
  // A lode's steward digs it (world.js sets e.wantPit).
  if (e.wantPit && can('wyrdpit')) return 'wyrdpit';
  // The Academy, where its lord may lay one by the same rule as yours (world/wyrd.js academyRule sets e.wantAcademy).
  if (e.wantAcademy && can('academy')) return 'academy';
  // A school's great work, by the same rule (world/schools.js schoolWants sets e.wantSchool).
  if (e.wantSchool && can(e.wantSchool)) return e.wantSchool;
  // A house means to storm walls from here: a siege workshop first (siege.js).
  if (e.wantWorks && !e.buildings.siegeworks && can('siegeworks')) return 'siegeworks';
  // With a hall, the kit for its men: leather and mail, and horses.
  if (e.buildings.hall) for (const k of ['tanner', 'armourer', 'stable']) if (!e.buildings[k] && can(k)) return k;
  if (builtCount(e) >= (e.maxBuilt ?? 40)) { clear(e); return null; }
  const labNext=labPriority(e); if(labNext) return labNext;
  if (e.hungry || (s.food || 0) < e.pop * 1.5) return 'farm';
  // A winter the stores will not see through: a hunter's lodge (it feeds all year) while there is game, else another field.
  // (only while there are idle hands to work it: more fields on the same hands feed nobody)
  if (e.ahead?.short && Object.entries(e.buildings).reduce((n, [k, c]) => n + (BUILDINGS[k]?.jobs || 0) * c, 0) < e.pop * WORKING - 1) return (e.game ?? 1) > 0.5 && (e.buildings.hunter || 0) < 1 + Math.floor(e.pop / 70) ? 'hunter' : 'farm';
  if (e.cold && (B_count(e, 'woodcutter') < 1 + (e.buildings.house || 0) / 8)) return 'woodcutter';
  // (HOMES_AHEAD; Orchestrator, 2026-11-21: places ran at a quarter of their land, a house only going up when the last was full,
  // while men were drafted as fast as people came.)
  if (wantsHomes(e)) return 'house';
  const guard = guardWorkshop(e);
  if (guard) return guard;
  if(labTune().responsiveSmelting){const ironWork=smeltingChoice(e,stewardNeeds(e));if(ironWork!==null)return ironWork||null;}
  if (e.planAt < plan.length) return plan[e.planAt];
  if ((s.wood || 0) < 40) return 'woodcutter';
  // a little more of its trade, every other turn
  e.rests = (e.rests || 0) + 1;
  if (e.rests % 2) return null;
  const more = GROW[e.focus] || GROW.farming;
  const next = more[(e.grown || 0) % more.length];
  // (a second well adds nothing)
  if (next === 'well' && e.buildings.well) { e.grown = (e.grown || 0) + 1; return null; }
  return next;
}

function build(e) {
  const k = nextBuild(e), cost = BUILDINGS[k]?.cost;
  globalThis.__econBuild?.(e,k,!!cost && Object.entries(cost).every(([g,q])=>(e.stock[g]||0)>=q));
  const plan = PLANS[e.focus] || PLANS.farming, more = GROW[e.focus] || GROW.farming;
  if (!cost || !Object.entries(cost).every(([g, q]) => (e.stock[g] || 0) >= q)) {
    // Something it can't pay for yet: when growing, try the next thing on the list instead.
    if (cost && e.planAt >= plan.length && more[(e.grown || 0) % more.length] === k) e.grown = (e.grown || 0) + 1;
    return false;
  }
  for (const [g, q] of Object.entries(cost)) { e.stock[g] -= q; globalThis.__econFlow?.(e,'build',g,-q); }
  add(e, k);
  if (k === 'academy' || k === e.wantSchool) e.founded = k;   // (its wyrdstone is the side's to pay, its build time: world.js tickEconomy)
  if (e.planAt < plan.length) { if (plan[e.planAt] === k) e.planAt++; }
  else if (more[(e.grown || 0) % more.length] === k) e.grown = (e.grown || 0) + 1;
  return k;
}

// ---- kit and soldiers ----

// How many men the stores can arm, and with what.
export function kits(e) {
  let n = 0;
  const s = { ...e.stock };
  for (const k of raiseKinds(e)) {
    const kit = kitOf(k);
    const m = Math.floor(Math.min(...Object.entries(kit).map(([g, q]) => (s[g] || 0) / q)));
    if (m > 0) { n += m; for (const [g, q] of Object.entries(kit)) s[g] -= q * m; }
  }
  return n;
}

// Weapons for up to n men out of the stores, best kit first, for a cart to carry (supply.js
// houseRuns). Returns the goods.
export function takeKit(e, n) {
  const goods = {};
  for (const k of raiseKinds(e)) {
    const kit = Object.entries(kitOf(k));
    const m = kit.length ? Math.floor(Math.min(n, ...kit.map(([g, q]) => lanceAvailable(e,g) / q))) : 0;
    if (m <= 0) continue;
    for (const [g, q] of kit) { e.stock[g] -= q * m; goods[g] = (goods[g] || 0) + q * m; }
    n -= m;
  }
  return goods;
}

// Men who went home hungry are not drafted again for HUNGRY_HOLD seconds, unless a foe presses the place (Houses that thrive,
// 2026-11-28: they were drafted, went unfed, stood down and were drafted again every few seconds, 11,000 times in 80 minutes).
// A place also drafts nobody into a garrison that went unfed in the last FED_MEMORY seconds (five minutes: at two, drafts and stand-downs stayed a half higher; rivals.js mayDraft).
export const HUNGRY_HOLD = 300, FED_MEMORY = 300;
// A threat releases them only if it is new: not men who went hungry with that foe already at hand.
export const heldBack = (e, now, threatened = false) => (e.held || []).reduce((n, x) => n + (x.until > now && (!threatened || x.threatened) ? x.n : 0), 0);
const hold = (e, n, until, threatened) => { e.held = [...(e.held || []).filter(x => x.until > (e.now ?? 0)), { n, until, ...(threatened ? { threatened } : {}) }]; };

// Arms up to n men from the stores and the people, best kit first. A place keeps at
// least `keep` people at work, and those held back as above unless it is `threatened`. Returns [{ key, count }].
// Men raised from a tracked village take weapons, and armour and shields by their lord's
// rule for the racks (policy: 'best', 'elites' or 'none'), one level to each batch.
export function arm(e, n, keep = 12, policy = 'best', threatened = false) {
  if(allocationOn())return labEquippedArm(e,n,keep,threatened);
  const out = [];
  keep += heldBack(e, e.now ?? 0, threatened);
  for (const k of raiseKinds(e)) {
    if (n <= 0) break;
    const kit = kitOf(k);
    const m = Math.floor(Math.min(n, e.pop - keep, ...Object.entries(kit).map(([g, q]) => lanceAvailable(e,g) / q)));
    if (m <= 0) continue;
    // A level is worn once there is enough for ten men, so small batches match their regiments.
    const fit = allocationOn()?{armour:'none',shield:false}:outfit(k, Math.max(m, 10), g => Math.floor(lanceAvailable(e,g)), policy);
    for (const [g, q] of Object.entries(outfitKit(k, m, fit))) e.stock[g] = (e.stock[g] || 0) - q;
    globalThis.__econFlow?.(e,'draft','people',-m);
    e.pop -= m;
    e.raised = (e.raised || 0) + m;
    n -= m;
    out.push({ key: k, count: m, ...fit });
  }
  return out;
}

// Men under arms eat as they did at work (your soldiers are villagers and eat at the
// hearths): a house's garrison is fed from its place's stores. The people eat first
// (Orchestrator, 2026-11-21: as in your places): the garrison has only what is left once a
// meal for the people is kept back, as your villages keep one back when an army draws on
// them (supply.js spareFood). Returns how many went unfed.
export const PEOPLE_FIRST = 0.5;   // food a head
// How many of its room a house's place keeps at work when it arms men: nearly half for its
// guard, half before men go to its field army (Orchestrator, 2026-11-21: rival places
// ran at 40% of room, drafted down as fast as people settled, where a player who means to
// grow keeps most of his people working). Its vassal's places are yours and keep 40%.
// The floor sits below the share at which homes go up (HOMES_AHEAD): level with it, every new
// house raised the floor with it and no man was ever drafted (rivals stood at 140 men by minute
// 110 with 600 sets of kit in their stores, and the passive player was left alone).
export const AT_WORK = { guard: (economyPolicy()?.draftKeep ?? .5)-.05, field: economyPolicy()?.draftKeep ?? .5 };
export const HOMES_AHEAD = 0.65;
// How deep a house drafts is a judgement, not a floor (Orchestrator, 2026-11-21, after the
// Manager: you may levy every villager, so a fixed floor was a limit only the houses had). A
// place with no threat near keeps its workers (AT_WORK), even while its house arms or is at
// war far off. A place with an enemy host within a march (h.ai.pressed, rivals.js
// houseMind) drafts down to the last twelve while that lasts; so does a muster that is short,
// as deep as it needs, from the places nearest its target (World.raiseFromPeople). Men stand
// down to work once it is over.
export const keepAtWork = (e, deep, share = AT_WORK.field) => (deep ? 12 : Math.max(12, housing(e) * share));
export const pressedAt = (h, p) => !!h?.ai?.pressed?.includes(p.id);
// What a place can give away, to its men, its armies' carts or a ban's march, and leave its people's year safe: the stock over the lowest
// point the people reach in the next twelve months (ahead()), and never the half meal a head they eat first.
export function stewardSpare(e) {
  const A = ahead(e, e.now ?? 0), have = (e.stock.food || 0) + (e.stock.bread || 0);
  return Math.max(0, Math.min(have - e.pop * Math.max(PEOPLE_FIRST,labTune().reserve||0), A.low - A.safe));
}
export function feedMen(e, men, dt) {
  // The people first, and their year safe before the men eat: the men have what is over once the people's lowest point in the
  // next twelve months (the winter and the spring after it, ahead()) keeps a minute's meals, and never the
  // PEOPLE_FIRST food a head. Winter is five minutes of fallow fields: a garrison that ate the autumn's harvest left the people
  // hungry by midwinter.
  let need = men * EAT * dt, spare = stewardSpare(e);
  for (const g of ['bread', 'food']) { const k = Math.min(need, spare, e.stock[g] || 0); e.stock[g] = (e.stock[g] || 0) - k; need -= k; spare -= k; globalThis.__econFlow?.(e,'troopFood',g,-k); }
  return need / (EAT * dt);
}

// Up to n men go home to work, their whole kit back in the stores where they stand, weapons, shields and armour, as your
// disbanded men rack theirs (economy.js rackKit). Hired companies are not the house's people and are left alone. The plainest go first. Given the house's places, they go
// home to those that raised them (e.raised, men given and not yet back), as far as each
// has room (Orchestrator, 2026-11-21: not all into one village); the rest stay where they are.
// `only`: just the men of that unit. `until`: they went home hungry, and are held back till then (hold).
export function standDown(e, garrison, n, places = null, { only = null, until = null, threatened = false, dismiss = false, reserved = null } = {}) {
  let left = Math.floor(n), home = 0;
  // Soldiers for life never go to work (economy.js forLife). `dismiss`: the house can't pay or feed them, so
  // they may be let go from its service, last of all; else they stay.
  for (const u of only ? [only] : [...garrison].reverse().sort((a, b) => forLife(a) - forLife(b))) {
    if (left <= 0) break;
    if (u.until || !TYPES[u.key] || TYPES[u.key].engine || TYPES[u.key].giant || TYPES[u.key].merc) continue;
    if (forLife(u)) {
      if (!dismiss) continue;
      const gone = Math.min(u.count, left);
      u.count -= gone; left -= gone;   // (they leave with their kit: nobody joins the people)
      continue;
    }
    const k = Math.min(Math.max(0,u.count-(reserved?.get(u)||0)), left);
    u.count -= k; left -= k; home += k;
    for (const [g, q] of Object.entries(outfitKit(u.key, k, gearOf(u)))) e.stock[g] = (e.stock[g] || 0) + q;
  }
  for (const p of [...(places || [])].sort((a, b) => (b.eco.raised || 0) - (a.eco.raised || 0))) {
    const o = p.eco, back = Math.min(home, Math.floor(housing(o) - o.pop), Math.floor(o.raised || 0));
    if (back > 0) { globalThis.__econFlow?.(o,'returned','people',back); o.pop += back; o.raised -= back; home -= back; if (until) hold(o, back, until, threatened); }
  }
  globalThis.__econFlow?.(e,'returned','people',home);
  e.pop += home;
  if (until && home > 0) hold(e, home, until, threatened);
  for (let i = garrison.length - 1; i >= 0; i--) {
    const u = garrison[i];
    if (u.count > 0) continue;
    // (a named regiment stood down here: its remembered men came home, they did not fall, folk.js)
    if (u.called) e.stood = [...(e.stood || []).filter(name => name !== u.called), u.called].slice(-8);
    garrison.splice(i, 1);
  }
  return Math.floor(n) - left;
}

// ---- changing hands ----

// A village you ran becomes a holding as it stands: what was built and not burned, its
// people and what was left in its stores (the victors carry some of it off).
export function fromTown(t, { kept = 0.6, pop: stay = null } = {}) {
  const buildings = {};
  for (const b of t.buildings) if (b.state === 'active' && BUILDINGS[b.kind]) buildings[b.kind] = (buildings[b.kind] || 0) + 1;
  const stock = {};
  for (const [g, q] of Object.entries(t.stock || {})) if (q > 0) stock[g] = q * kept;
  const focus = (buildings.weaponsmith || 0) + (buildings.barracks || 0) >= 2 ? 'military' : buildings.market ? 'trade'
    : (buildings.mine || 0) + (buildings.smelter || 0) >= 2 ? 'production' : 'farming';
  const pop = stay ?? t.villagers.filter(v => v.state !== 'soldier').length * 0.7;
  const e = { pop, level: 1, focus, wealth: 1, buildings, stock, gold: 0, planAt: PLANS[focus].length, grown: 0, buildCd: BUILD_EVERY, arms: 0,
    raised: 0, maxPop: Math.max(100, Math.round(pop * 1.5)), maxBuilt: Math.max(34, Object.values(buildings).reduce((n, k) => n + k, 0) + 8),
    walls: wallsOf(t.battle.walls, 0) };
  e.level = Math.min(4, 1 + Math.floor(builtCount(e) / 14));
  if (t.keepBought) e.keepBought = t.keepBought;   // (a keep raised for gold stays raised: a city stays a city)
  e.wealth = worth(stock) > 1500 ? 2 : worth(stock) < 250 ? 0 : 1;
  return e;
}

// A town's walls for its numbers: stone if most of its wall is stone, wood if it has any.
function wallsOf(W, side) {
  const mine = [...W.pieces.filter(p => p.side === side && p.state !== 'site'), ...W.nodes.filter(n => n.side === side && n.tower && n.tower.state !== 'site').map(n => n.tower)];
  if (!mine.length) return 'none';
  return mine.filter(p => p.material === 'stone').length * 2 > mine.length ? 'stone' : 'wood';
}

// Burned buildings are gone from a place's tally.
export function burn(e, kinds) {
  for (const k of kinds) if (e.buildings[k] > 0) e.buildings[k]--;
}

// What is carried into a stormed or taken village: all its stores, whole.
export function stores(e) {
  return Object.fromEntries(Object.entries(e.stock).map(([g, q]) => [g, Math.floor(q)]).filter(([, q]) => q > 0));
}

// ---- what a spy sees ----

export function report(p, time) {
  const e = p.eco;
  const goods = Object.fromEntries(Object.entries(e.stock).map(([g, q]) => [g, Math.floor(q)]).filter(([, q]) => q >= 1));
  return { at: time, owner: p.owner, pop: Math.round(e.pop), wealth: e.wealth, focus: e.focus, walls: e.walls, buildings: { ...e.buildings },
    stock: goods, gold: Math.round(e.gold || 0), men: p.garrison.reduce((n, u) => n + u.count, 0), kits: kits(e) };
}

// A rough worth of what is in a place's stores, in gold, for comparing places.
const PRICE = { food: 0.6, wood: 0.5, stone: 0.6, ore: 0.8, iron: 3, planks: 1.2, shields: 4, leatherarmour: 4, spears: 4, swords: 8, bows: 5, arrows: 0.4,
  crossbows: 9, bolts: 0.5, mail: 12, armour: 20, horses: 15, lances: 6, string: 1, flax: 0.4, feathers: 0.2, hides: 1, leather: 2, flour: 0.8, bread: 1 };
export function worth(stock, gold = 0) {
  return Math.round(gold + Object.entries(stock).reduce((n, [g, q]) => n + q * (PRICE[g] ?? 1), 0));
}

// Local experiment controls; inert at their defaults.
const labTune = () => economyPolicy() || {};
function labKeep(e,g,r) {
  const target=equipmentTarget(e,g);if(target!==undefined)return target;
  if(labTune().lanceDemand&&g==='lances')return e.lanceTarget||0;
  if(labTune().demandTargets)return stockTarget(e,g,r,stewardNeeds(e));
  const base=r.keep ?? 400;
  if(!labTune().chainTargets) return base;
  let desired=e.saveFor?.[g] || 0;
  if(e.wantHall) desired=Math.max(desired,BUILDINGS.hall.cost[g]||0);
  if(e.wantSchool) desired=Math.max(desired,BUILDINGS[e.wantSchool].cost[g]||0);
  if(e.wantAcademy) desired=Math.max(desired,BUILDINGS.academy.cost[g]||0);
  return Math.max(base,desired);
}
function labLeatherFloor(e) {
  if(!labTune().leatherProgression) return 0;
  const target=labTune().basicArmourTarget??20, made=e._labBasicMade||0;
  if(made>=target || (made>=target/2 && ((e.stock.iron||0)>=8 || (e.stock.hides||0)<8))) e._labLeatherStage=true;
  return e._labLeatherStage ? (labTune().leatherReserve??12) : 0;
}
function labRecipe(e,r) {
  if(labTune().leatherProgression && 'leatherarmour' in r.out) {
    const floor=labLeatherFloor(e);
    if((e.stock.leatherarmour||0)>=(labTune().basicArmourTarget??20) || (e.stock.leather||0)<floor+2) return false;
  }
  if(labTune().armourInputs && e.buildings.armourer && 'leatherarmour' in r.out && (e.stock.leather||0)<4) return false;
  if(!r.off) return true;
  return !!labTune().advancedRecipes && !!e.buildings.hall && ['lances','crossbows','bolts'].some(g=>g in r.out);
}
function labPriority(e) {
  if(!labTune().adaptive) return null;
  const s=e.stock,B=e.buildings,meals=(s.food||0)+(s.bread||0);
  const foodJobs=Object.entries(B).reduce((n,[k,c])=>n+(BUILDINGS[k]?.gather?.out?.food ? BUILDINGS[k].jobs*c:0),0);
  // Build the bottleneck only when the current food workplaces already have hands.
  if((e.hungry||e.ahead?.short||meals<e.pop*4) && foodJobs<e.pop*WORKING-1) return 'farm';
  if((s.wood||0)<Math.max(60,((B.house||0)+1)*FIREWOOD*3) && handsFor(e,'woodcutter')) return 'woodcutter';
  // A chain needs every predecessor, not merely its final workshop.
  if((B.hall||B.armourer) && handsFor(e,'hunter')) {
    for(const k of ['hunter','tanner','mine','smelter','armourer']) if(!B[k]) return k;
  }
  return null;
}

export function stewardNeeds(e) {
  const plan = PLANS[e.focus] || PLANS.farming, more = GROW[e.focus] || GROW.farming;
  const next = e.hungry ? 'farm' : wantsHomes(e) ? 'house' : guardWorkshop(e) || plan[e.planAt] || more[(e.grown || 0) % more.length];
  return constructionNeeds(e, BUILDINGS[next]?.cost);
}


function labEquippedArm(e,n,keep,threatened){
 const out=[];keep+=heldBack(e,e.now??0,threatened);
 for(const k of raiseKinds(e))while(n>0){
  const kit=kitOf(k),has=g=>Math.floor(lanceAvailable(e,g));
  let m=Math.floor(Math.min(n,e.pop-keep,...Object.entries(kit).map(([g,q])=>has(g)/q)));
  if(m<=0)break;
  const fit=outfit(k,1,has,'best');
  if(fit.armour!=='none')m=Math.min(m,has(LAB_ARMOUR_GOOD[fit.armour]));
  if(fit.shield)m=Math.min(m,has('shields'));
  for(const[g,q]of Object.entries(outfitKit(k,m,fit)))e.stock[g]=(e.stock[g]||0)-q;
  globalThis.__econFlow?.(e,'draft','people',-m);e.pop-=m;e.raised=(e.raised||0)+m;n-=m;
  out.push({key:k,count:m,...fit});
 }
 return out;
}
