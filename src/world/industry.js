// Shared material budgets for steward production, construction and house deliveries.
// Quantities come from the normal recipes and actual projects; nothing grants goods.
import { BUILDINGS, FIREWOOD, SPEED } from '../economy.js';

export function constructionNeeds(e, nextCost = {}) {
  const need = {}, include = cost => { for (const [g,n] of Object.entries(cost || {})) need[g] = Math.max(need[g] || 0, n); };
  include(nextCost); include(e.saveFor);
  if (e.wagonNeeds && e.wagonNeeds.side === e.industryOwner) include(e.wagonNeeds.cost);
  const wanted = [
    (e.wantHall || (e.focus === 'military' && e.level >= 3 && e.buildings.barracks)) && 'hall',
    e.wantPit && 'wyrdpit', e.wantAcademy && 'academy', e.wantSchool,
    e.wantWorks && 'siegeworks',
  ];
  for (const k of wanted) if (k && !e.buildings[k]) include(BUILDINGS[k]?.cost);
  return need;
}
export function stockTarget(e, g, recipe, needs = {}) {
  const base = recipe.keep ?? 400;
  const producers = Object.entries(e.buildings).reduce((n,[k,c]) => n + ((BUILDINGS[k]?.recipes || []).some(r => !r.off && !r.gold && !r.buy && g in r.out) ? c : 0), 0);
  const consumers = Object.entries(e.buildings).reduce((n,[k,c]) => n + ((BUILDINGS[k]?.recipes || []).some(r => !r.off && !r.gold && !r.buy && g in r.in) ? c : 0), 0);
  // Explicit material targets grow with the industry using or making them. Equipment
  // recipes without a material target retain their normal stock policy.
  const working = recipe.keep === undefined ? base : base * Math.max(1, producers, consumers);
  return Math.max(working, (needs[g] || 0) + (g === 'planks' ? 25 : 0) + base);
}
export function inputRates(e, needs = {}, enabled = r => !r.off) {
  const rates = {}, scale = (e.lord ? 1 : .4) * (1 + (e.up || 0)) * SPEED[1 + (e.up || 0)] * 60;
  for (const [k,n] of Object.entries(e.buildings)) {
    const B = BUILDINGS[k];
    const recipes = (B?.recipes || []).filter(r => enabled(r) && !r.gold && !r.buy && Object.keys(r.out).every(g => (e.stock[g] || 0) < stockTarget(e,g,r,needs)));
    for (const r of recipes) for (const [g,q] of Object.entries(r.in)) {
      const perMinute = n * (B.jobs || 1) * scale * (B.group === 'Craft' ? 1 + (e.industryCraft || 0) : 1) / r.time / recipes.length;
      rates[g] = (rates[g] || 0) + q * perMinute;
    }
  }
  return rates;
}
export function materialNeeds(e, needs = {}, minutes = 4) {
  const result = { ...needs }, rates = inputRates(e,needs);
  for (const [g,n] of Object.entries(rates)) if (g !== 'food' && g !== 'bread') result[g] = (result[g] || 0) + n * minutes;
  result.wood = (result.wood || 0) + ((e.buildings.house || 0) + 1) * FIREWOOD * minutes;
  result.planks = (result.planks || 0) + 25;
  return result;
}
export function smeltingChoice(e, needs = {}) {
  const B = e.buildings, s = e.stock, recipe = BUILDINGS.smelter.recipes[0];
  if ((s.iron || 0) >= stockTarget(e,'iron',recipe,needs)) return null;
  const scale = (e.lord ? 1 : .4) * (1 + (e.up || 0)) * SPEED[1 + (e.up || 0)] * 60;
  const craft = 1 + (e.industryCraft || 0), oneSmelter = scale * BUILDINGS.smelter.jobs / recipe.time * craft;
  const mine = BUILDINGS.mine, oreRate = (B.mine || 0) * mine.jobs * scale / mine.gather.time * (4/9) * mine.gather.out.ore;
  const demand = inputRates(e,needs).iron || 0;
  const wantsIron = demand > 0 || (needs.iron || 0) > (s.iron || 0);
  const desired = Math.max(demand, oreRate / recipe.in.ore, wantsIron ? oneSmelter : 0);
  if (!desired) return null;
  // With ore waiting, add the processor before another mine. Fuel and ordinary
  // construction costs still have to be available; nextBuild checks available hands.
  if ((s.ore || 0) >= recipe.in.ore && (B.smelter || 0) * oneSmelter < desired - 1e-8) {
    const hearths = ((B.house || 0) + 1) * FIREWOOD * 40 / 60;
    if ((s.wood || 0) < BUILDINGS.smelter.cost.wood + hearths + recipe.in.wood) {
      const cutter=BUILDINGS.woodcutter, woodRate=(B.woodcutter||0)*cutter.jobs*scale/cutter.gather.time*.5*cutter.gather.out.wood;
      const woodNeed=(inputRates(e,needs).wood||0)+((B.house||0)+1)*FIREWOOD+oneSmelter*recipe.in.wood;
      // false means wait for fuel from sufficient capacity; do not fall through
      // to the ordinary mine-building sequence while ore is already waiting.
      return woodRate < woodNeed - 1e-8 ? 'woodcutter' : false;
    }
    return 'smelter';
  }
  if (wantsIron && (s.ore || 0) < recipe.in.ore && oreRate < desired * recipe.in.ore - 1e-8) return 'mine';
  return null;
}
