import { selective, operation, operationBudget, budgetFor, operationSpare, operationTake, setOperation, operationSources, unassignedNeed, raiseForOperation, releaseUnassigned } from './mobilization.js';
// Mercenary companies: named bands with a captain and a set size, waiting for work at the
// market towns. Hiring one costs a price up front and wages every minute from the
// treasury; unpaid, they grumble, then desert, and deserters may take to the roads as
// bandits. They are not villagers and never work. Each company stationed in a village
// takes a little off its mood. Rival houses hire them on the same terms (the merchant
// house most readily), which gives their gold a use, and you can outbid a rival for one.
//
// A company's men are found by its name: regiments in your villages, units in garrisons
// and armies on the map.
import { FACTIONS, power, headcount, unit } from './world.js';
import { TYPES } from '../battle.js';
import { rng } from '../noise.js';
import { live } from './events.js';
import { wagesOf, wageFor } from './treasury.js';
import { rankOf, banCost } from './arriere.js';
import { chartered } from './charters.js';
import { addPerson, nameOf } from './people.js';
import { MARCH_LIVE, marchPace } from './march.js';

const NAMES = ['the Grey Company', 'the Black Lanterns', 'the Red Hounds', 'the Salt Brothers', 'the White Ash Company', 'the Ninefold',
  'the Hollow Crowns', 'the Iron Wake'];
const CAPTAINS = ['Bors Hale', 'Ysolt of the Marches', 'Cade Ferro', 'Old Garm', 'Wenna Holt', 'Tybalt Crane', 'Ansel Duro', 'Maud Ironside'];
// A company's name at the start of a sentence.
const Name = c => c.name[0].toUpperCase() + c.name.slice(1);
// What a company costs, the same for you and the houses (creator, 2026-11-22: mercenaries
// made the snowball "felt like I cheated"; 2026-11-23: "they should range from hired bandits
// to knights", "if you save up a lot of money you can get a big bonus, but you really feel
// it, but not all mercs are super expensive. i think the cap covers most of the merc rush
// problem"). A ladder of quality, each with its price a man up front and its wage a man a
// minute, which rise together: a cheap stopgap at the bottom, at the top a hammer you save
// for and whose wages drain you while it serves. For scale, your own men-at-arms are about
// 110 a man to kit and train and draw 1.5 a minute; knights draw 3.75. The rank cap (below)
// is what holds a rush back, not the price.
//   size: the men in a company of that kind; stay, away: minutes a free company is about on
//   the market, then off on other work (the dear ones are about less, so seldom on offer).
export const GRADES = {
  hiredband: { price: 12, wage: 0.75, size: [40, 60], stay: 20, away: 6 },
  sellsword: { price: 21, wage: 1, size: [40, 56], stay: 18, away: 8 },
  hiredxbow: { price: 24, wage: 1.25, size: [36, 50], stay: 15, away: 10 },
  hiredmaa: { price: 38, wage: 1.75, size: [30, 42], stay: 12, away: 16 },
  northhire: { price: 34, wage: 1.5, size: [30, 42], stay: 12, away: 16 },
  hiredlance: { price: 80, wage: 4.5, size: [18, 26], stay: 9, away: 25 },
};
export const PRICE = Object.fromEntries(Object.entries(GRADES).map(([k, g]) => [k, g.price]));   // gold per man, up front
export const WAGE = Object.fromEntries(Object.entries(GRADES).map(([k, g]) => [k, g.wage]));     // gold per man per minute (treasury.js WAGES)
// The market's eight companies, by kind: more of the cheap, one each of the dear.
const MARKET = ['hiredband', 'hiredband', 'sellsword', 'sellsword', 'hiredxbow', 'hiredxbow', 'hiredmaa', 'hiredlance'];
// How many companies a lord keeps by rank, as the household guard (world.js HOUSEHOLD_CAP):
// a reeve none (the first conquest is home-grown), a lord one, a count two, a duke three.
export const COMPANY_CAP = { Reeve: 0, Lord: 1, Count: 2, Duke: 3, King: 4 };
const UNPAID_GRUMBLE = 45, UNPAID_DESERT = 150;     // seconds behind with their pay
const REFORM = 1200;                                 // seconds before a company let go or deserted is hiring again (a year)
export const WEAK = 0.25;                                   // under this share of its size, its captain asks you what now
export const MOOD = -4;                              // a village's mood, per company in it

export function makeCompanies(w) {
  const markets = w.pois.filter(p => p.kind === 'market' || p.kind === 'ford' || p.kind === 'crown');
  const kinds = [...MARKET];
  for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(w.rand() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
  return [...NAMES.map((name,i)=>newCompany(w,i+1,name,CAPTAINS[i],kinds[i],markets)),northernCompany(w,markets)];
}

function newCompany(w,id,name,captainName,key,markets,rand=w.rand) {
  const grade=GRADES[key], size=Math.round(grade.size[0]+rand()*(grade.size[1]-grade.size[0]));
  const away=rand()<grade.away/(grade.stay+grade.away);
  const back=away?w.time+grade.away*60*rand():0;
  const captain=addPerson(w,{name:captainName,side:null},'sellsword');
  return {id,name,captainPid:captain.pid,key,size,men:size,home:markets[(id-1)%Math.max(1,markets.length)]?.id??null,
    employer:null,unpaid:0,grumbled:false,back,away,until:null};
}
function northernCompany(w,markets){
  // Adding a contract must not consume draws from the existing world-generation stream.
  return newCompany(w,9,'the Grey Fjord Oars','Runa Skeld','northhire',markets,rng(w.seed+6909));
}
function ensureCompanies(w){
  if(!w.companies){w.companies=makeCompanies(w);return;}
  // Original campaigns carry eight named contracts. Preserve their people, IDs and terms.
  if(w.companies.length===NAMES.length && NAMES.every(name=>w.companies.some(c=>c.name===name))){
    w.companies.push(northernCompany(w,w.pois.filter(p=>['market','ford','crown'].includes(p.kind))));
  }
}

// A free company is about on the market for a while, then off on other work for a while
// (GRADES stay and away, in minutes, give or take): what is on offer changes, and the dear
// companies are seldom there.
function roam(w, c) {
  const G = GRADES[c.key] || GRADES.sellsword;
  if (w.time < c.back) return;
  if (c.away) { c.away = false; c.until = null; }
  c.until ??= w.time + G.stay * 60 * (0.6 + 0.8 * w.rand());
  if (w.time < c.until) return;
  c.away = true;
  c.back = w.time + G.away * 60 * (0.6 + 0.8 * w.rand());
  c.until = null;
}

export const hirePrice = c => Math.round(c.size * PRICE[c.key]);
// What `side` pays for them: a merchant prince a quarter less (charters.js).
export const priceFor = (w, side, c) => Math.round(hirePrice(c) * (1 - (chartered(w, side, 'merchant')?.hire || 0)));
export const wage = c => Math.round(Math.max(c.men, 1) * WAGE[c.key] * 10) / 10;
// What a company asks to be paid once hired: it joins at full strength (hire, below).
export const fullWage = c => Math.round(c.size * WAGE[c.key] * 10) / 10;
const homeOf = (w, c) => w.byId[c.home] || null;
// The companies `side` keeps, and how many its lord's rank allows.
export function companyCap(w, side) {
  const rank = side === 0 ? w.rank : rankOf(w.pois.filter(p => p.owner === side && p.kind !== 'camp').length);
  return { have: (w.companies || []).filter(c => c.employer === side).length, cap: COMPANY_CAP[rank] || 0, rank };
}

// Can `side` hire company c now, and for how much?
export function offer(w, c, side) {
  const home = homeOf(w, c);
  if (c.employer === side) return { ok: false, why: 'Already yours' };
  if (w.time < c.back) return { ok: false, why: c.away ? `Away on other work, back in ${Math.ceil((c.back - w.time) / 60)} min` : `Regrouping for ${Math.ceil((c.back - w.time) / 60)} min` };
  if (home && home.owner !== null && home.owner !== side && w.atWar(side, home.owner)) return { ok: false, why: `${home.name} is held by your enemy` };
  const k = companyCap(w, side);
  if (k.have >= k.cap) return { ok: false, why: k.cap ? `A ${k.rank.toLowerCase()} keeps ${k.cap} ${k.cap > 1 ? 'companies' : 'company'}` : 'From the rank of Lord' };
  const outbid = c.employer !== null && c.employer !== undefined;
  const price = priceFor(w, side, c) * (outbid ? 2 : 1);
  if (FACTIONS[side].gold < price) return { ok: false, why: `Needs ${price} gold`, price, outbid };
  return { ok: true, price, outbid };
}

// Where the company's men are now: [{ at, units?, regs? }].
function find(w, c) {
  const out = [];
  for (const p of w.pois) {
    if (p.town) {
      const regs = p.town.battle.regs.filter(r => !r.gone && r.name === c.name && TYPES[r.T.key]?.merc);
      if (regs.length) out.push({ at: p, regs });
    }
    const units = (p.garrison || []).filter(u => u.name === c.name);
    if (units.length) out.push({ at: p, units, list: p.garrison });
  }
  for (const a of w.armies) {
    const units = a.units.filter(u => u.name === c.name);
    if (units.length) out.push({ at: a, units, list: a.units });
  }
  return out;
}
export function menOf(w, c) {
  return find(w, c).reduce((n, f) => n + (f.regs ? f.regs.reduce((k, r) => k + r.alive, 0) : headcount(f.units)), 0);
}

// Takes all of a company's men off the map; returns where most of them were.
function pull(w, c) {
  let where = null, most = 0;
  for (const f of find(w, c)) {
    const n = f.regs ? f.regs.reduce((k, r) => k + r.alive, 0) : headcount(f.units);
    if (n > most) { most = n; where = f.at; }
    if (f.regs) for (const r of f.regs) f.at.town.battle.disband(r);
    else for (const u of f.units) f.list.splice(f.list.indexOf(u), 1);
    // an army with nobody left in it is gone
    if (f.list && f.at.units === f.list && !f.list.length) w.removeArmy(f.at);
  }
  return { where, men: most };
}

// A company comes by roads its employer may pass (his own places and those at peace with him): a free village or an
// enemy's place in the road would stop it. With no such road it comes over country by back ways.
const safeFor = (w, side) => q => !w.canAttack(side, q);
// How long a company would be on its way from where it waits to place p (seconds), or 0 if it is already there.
export function marchTo(w, c, p, side = 0) {
  const home = homeOf(w, c);
  if (!home || home === p) return 0;
  const r = w.route(home, p, safeFor(w, side));
  const far = r.path.length && Number.isFinite(r.length) ? r.length : Math.hypot(home.x - p.x, home.z - p.z);
  return far / marchPace(w.march || MARCH_LIVE, [unit(c.key, c.size, c.name)]);
}

// Company c goes to `side`, for place p (a village of yours, or a rival's muster place). A company is hired where it
// waits and marches to you from there (creator, 2026-11-30: "i like the mercenary units marching out to you"; a hire
// at the last minute only helps if they are near, and the edge of the realm still has to be garrisoned). Its pay runs
// from the hire. One already at p, or with no road to it, is taken on at once.
export function hire(w, c, side, p) {
  const o = offer(w, c, side);
  if (!o.ok) return o;
  FACTIONS[side].gold -= o.price;
  if (o.outbid) {
    const was = c.employer;
    pull(w, c);
    w.log(`${Name(c)} have left ${FACTIONS[was].name} for ${side === 0 ? 'you' : FACTIONS[side].name}: outbid.`, side === 0 || was === 0 ? 1 : 2);
  }
  c.employer = side;
  if (side === 0) w.hooks.sound?.('coins'); // audio
  c.unpaid = 0;
  c.grumbled = false;
  c.men = c.size;
  const home = homeOf(w, c), secs = marchTo(w, c, p, side);
  if (secs > 0) {
    // (a house's company goes as a column, so its captains leave it be until it has come in)
    const a = w.spawnArmy(side, [unit(c.key, c.size, c.name)], home, Name(c), side === 0 ? 'march' : 'column');
    a.hired = true;   // on its way to its employer: it keeps itself until it reaches his lands (supply.js; creator, 2026-11-30)
    const road = w.order(a, p, safeFor(w, side));
    if (!road) Object.assign(a, { path: [p], target: p, at: null });   // over country, straight for the place
    const mins = Math.max(1, Math.round(secs / 60));
    if (side === 0) w.log(`${Name(c)}, ${c.size} ${TYPES[c.key].name.toLowerCase()} under ${nameOf(w, c.captainPid)}, have taken your gold at ${home.name} and march for ${p.name}${road ? '' : ' by back ways'}: about ${mins} minute${mins > 1 ? 's' : ''}.`, 0);
    return { ok: true, price: o.price, marching: true, from: home.name, mins };
  }
  if (p.town) {
    const a = w.rand() * Math.PI * 2;
    p.town.battle.addRegiment(0, c.key, Math.sin(a) * 30, Math.cos(a) * 30, a + Math.PI, { count: c.size, name: c.name });
    p.town.event?.(`${Name(c)}, ${c.size} ${TYPES[c.key].name.toLowerCase()} under ${nameOf(w, c.captainPid)}, have taken your gold.`);
  } else p.garrison.push(unit(c.key, c.size, c.name));
  return { ok: true, price: o.price };
}

// They leave service: dismissed, unpaid or their employer broken. Some take to the roads.
export function release(w, c, why) {
  const { where, men } = pull(w, c);
  const was = c.employer;
  if (was === 0 && why === 'unpaid') w.hooks.sound?.('mob'); // audio: they walk out
  c.employer = null;
  c.back = w.time + REFORM;
  c.away = false; c.until = null;
  c.men = c.size;
  if ((why === 'unpaid' || why === 'dismissed') && men >= 10 && where && w.rand() < (why === 'unpaid' ? 0.6 : 0.3)) {
    const p = where.links ? where : where.at || where.last;   // a place, or where an army stood
    if (p) {
      const a = w.spawnArmy(w.bandits, [unit('bandit', men, `${Name(c)} deserters`)], p, `${Name(c)} deserters`, 'raid');
      a.deserters = true;   // (they may settle into a hideout: outlaws.js)
      const target = w.pois.filter(q => q.owner === was && q !== p).sort((q, r) => Math.hypot(q.x - p.x, q.z - p.z) - Math.hypot(r.x - p.x, r.z - p.z))[0];
      if (target) w.order(a, target);
      w.log(why === 'unpaid' ? `${Name(c)} have deserted unpaid, and taken to the roads as bandits!` : `${Name(c)} have left your service, and taken to the roads as bandits!`, was === 0 ? 1 : 2);
      return;
    }
  }
  if (was === 0) w.log(why === 'unpaid' ? `${Name(c)} have deserted: you could not pay them.` : `${Name(c)} have left your service.`, why === 'unpaid' ? 1 : 0);
}

// A company of yours worn down to a handful: its captain asks to fill the ranks again (at
// the hiring price for the men missing), to be let go, or to serve on as it is.
export const refillPrice = (w, c) => Math.round(priceFor(w, c.employer, c) * Math.max(0, c.size - c.men) / c.size);
function askWeak(w, c) {
  const at = w.home?.owner === 0 && w.home.town ? w.home : w.pois.find(p => p.owner === 0 && p.town);
  if (!at || !w.hooks.choice) return;
  const price = refillPrice(w, c);
  const choices = [
    { label: `Fill the ranks (${price} gold, then ${fullWage(c)} gold a minute)`, ok: () => FACTIONS[0].gold >= refillPrice(w, c) && c.employer === 0, why: () => c.employer !== 0 ? 'They have left your service' : `Needs ${refillPrice(w, c)} gold`, run: () => {
      const cost = refillPrice(w, c), n = c.size - menOf(w, c);
      FACTIONS[0].gold -= cost;
      // the new men join the biggest part of the company
      const part = find(w, c).sort((x, y) => (y.regs ? y.regs.reduce((k, r) => k + r.alive, 0) : headcount(y.units)) - (x.regs ? x.regs.reduce((k, r) => k + r.alive, 0) : headcount(x.units)))[0];
      if (part?.regs) { const r = part.regs[0]; part.at.town.battle.addRegiment(0, c.key, r.cx, r.cz, r.angle || 0, { count: n, name: c.name }); }
      else if (part) part.list.push(unit(c.key, n, c.name));
      c.men = c.size;
      return `${n} new men join ${c.name} under ${nameOf(w, c.captainPid)}.`;
    } },
    { label: 'Let them go', run: () => { release(w, c, 'dismissed'); return `${Name(c)} take their pay and go.`; } },
    { label: 'Keep them as they are', run: () => `${Name(c)} serve on, ${c.men} strong.` },
  ];
  w.hooks.choice({ id: `company-${c.id}`, image: null, at, title: `${Name(c)} are down to ${c.men} men`,
    text: `${nameOf(w, c.captainPid)} reports that ${c.name} are down to ${c.men} of their ${c.size}, and still on your wages (${wage(c)} gold a minute). Fill the ranks again, or let them go?`,
    choices: choices.map(o => live(w, o)) });
}

// Your household guard worn down (Manager, 2026-11-21: the playtester's stood at 2 men):
// below a quarter of its strength in one of your villages, the same choice as a company.
// Filling hires the missing men at the keep's price, the survivors among them; letting
// them go sends them away: paid men, they do not become villagers.
export function tickHousehold(w) {
  const T = TYPES.household;
  for (const p of w.pois) {
    const t = p.town;
    if (p.owner !== 0 || !t || t.underAttack || t.hostile || !w.hooks.choice) continue;
    for (const r of t.battle.regs) {
      if (r.side !== 0 || r.T.key !== 'household' || r.gone || r.routing || r.askedWeak || r.alive < 1 || r.alive >= T.count * WEAK) continue;
      r.askedWeak = true;
      const price = () => (T.count - r.alive) * T.gold;
      w.hooks.choice({ id: `household-${p.id}-${r.id}`, image: null, at: p, title: `${r.name} at ${p.name}: ${r.alive} men left`,
        text: `Your ${r.name.toLowerCase()} at ${p.name} is down to ${r.alive} of its ${T.count}. Fill its ranks again, let the last of them go, or keep them as they are?`,
        choices: [
          // (the new men are armed from this village's racks in what the guard wears: economy.js fillGuard)
          { label: `Fill the ranks (${price()} gold and kit for ${T.count - r.alive} men, then ${wageFor([{ key: 'household', count: T.count }])} gold a minute)`, ok: () => t.guardFill(r).ok,
            why: () => t.guardFill(r).reason, run: () => {
            const c = t.fillGuard(r);
            return c.ok ? `${c.n} new men fill the ${r.name.toLowerCase()} at ${p.name}.` : { ok: false, text: `${c.reason}.` };
          } },
          { label: 'Let them go', ok: () => !r.gone, why: () => 'They are gone', run: () => { const n = r.alive; t.disband(r); return `${n} of the ${r.name.toLowerCase()} take their leave of ${p.name}.`; } },
          { label: 'Keep them as they are', run: () => `The ${r.name.toLowerCase()} serve on, ${r.alive} strong.` },
        ].map(o => live(w, o)) });
    }
  }
}

// Every few seconds: wages, grumbling, desertion, and companies cut to nothing.
export function tickCompanies(w, dt) {
  ensureCompanies(w);
  for (const c of w.companies) {
    if (c.employer === null || c.employer === undefined) { roam(w, c); continue; }
    const H = FACTIONS[c.employer];
    c.men = menOf(w, c);
    if (!H?.alive || c.men < 3) {
      if (c.employer === 0 && c.men < 3) w.log(`${Name(c)} are no more: too few left to call a company.`, 1);
      pull(w, c);   // its last men go too (stragglers, or a broken house's), not left standing unpaid under its name
      c.employer = null; c.back = w.time + REFORM * 2; c.away = false; c.until = null; c.men = c.size;
      continue;
    }
    if (c.employer === 0 && c.men < c.size * WEAK && !c.askedWeak) { c.askedWeak = true; askWeak(w, c); }
    if (c.men >= c.size * WEAK) c.askedWeak = false;
    const due = wage(c) * dt / 60;
    if (H.gold >= due) { H.gold -= due; c.unpaid = Math.max(0, c.unpaid - dt); if (!c.unpaid) c.grumbled = false; }
    else {
      H.gold = 0;
      c.unpaid += dt;
      if (c.unpaid >= UNPAID_GRUMBLE && !c.grumbled && c.employer === 0) { c.grumbled = true; w.log(`${nameOf(w, c.captainPid)} of ${c.name} wants paying, or they walk.`, 1); }
      if (c.unpaid >= UNPAID_DESERT) release(w, c, 'unpaid');
    }
  }
}

// What a side pays a minute: its soldiers' wages and its companies'.
export const wageBill = (w, side) => wagesOf(w, side).gold + (w.companies || []).filter(c => c.employer === side).reduce((n, c) => n + wage(c), 0);

// A rival with gold to spare, at war, hires a free company (the merchant house even at
// peace), the dearest on offer it can afford: as many as you could, one a think, while its purse pays the price and keeps a few
// minutes' pay in hand, and its `income` a minute still covers every wage it pays, the new
// company's too (Orchestrator, 2026-11-22: no house-only limit on how many).
export function rivalHire(w, h, muster, income = Infinity) {
  ensureCompanies(w);
  const required=selective()?unassignedNeed(w,h):Infinity;
  if(selective()&&(!(required>0)||operationBudget(w,h)?.at!==muster))return false;
  const merchant = h.trait === 'merchant';
  const atWar = FACTIONS.some(o => o.alive && !o.bandit && o !== h && w.atWar(h.index, o.index));
  if (!atWar && !merchant) return false;
  // the best on offer that it can pay for and keep paying: a rich house may hire lances
  const free=w.companies.filter(c=>c.employer===null&&offer(w,c,h.index).ok&&(!selective()||power([{key:c.key,count:c.size}])<=required&&c.size<=operationBudget(w,h).freeMen)).sort((a,b)=>selective()?power([{key:b.key,count:b.size}])-power([{key:a.key,count:a.size}]):hirePrice(b)-hirePrice(a));
  const paid = wageBill(w, h.index);   // its companies' wages too
  // (and its purse keeps the price of a call of its ban, arriere.js banCost)
  const c = free.find(c => h.gold > priceFor(w, h.index, c) + wage(c) * (merchant ? 4 : 8) + banCost(w, h) && paid + fullWage(c) <= income);
  if (!c) return false;
  hire(w, c, h.index, muster);
  if (muster.visible || w.knows(h.index)) w.log(`${h.name} has hired ${c.name} at ${muster.name}.`, 2);
  return true;
}

// Companies stationed in a village, for its mood.
export const companiesIn = (w, t) => (w.companies || []).filter(c => c.employer === 0
  && t.battle.regs.some(r => !r.gone && r.name === c.name && r.side === 0)).length;
