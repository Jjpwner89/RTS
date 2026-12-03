import { economyPolicy } from './economy-policy.js';
// A specific native training batch commits equipment and candidates while its
// lances are made. These reservations create neither people nor goods.
import { weaponKit, outfit, outfitKit } from '../economy.js';
export const boundedLances = () => !!economyPolicy()?.lanceDemand;
const amount = p => Math.max(0,p.eco?.stock?.lances || 0);
const ordinary = h => h?.ai && h.index!==0 && !h.bandit && !h.invader && h.alive!==false;
export const lanceReserve = (e,g) => boundedLances() ? (e.lanceOrder?.kit?.[g] || 0) : 0;
export const lanceAvailable = (e,g) => Math.max(0,(e.stock?.[g]||0)-lanceReserve(e,g)-(economyPolicy()?.sharedEquipment?(e.equipmentExports?.[g]||0):0));
export function lancePlan(w,h) {
  const orders=new Map(), targets=new Map(), incoming=new Map(), intents=new Map();
  const empty={orders,targets,incoming,intents,budget:0,projected:0,wanted:0,loose:0,travelling:0,make:0};
  if(!boundedLances() || !ordinary(h))return empty;
  const owned=p=>p.owner===h.index && p.eco?.buildings && !p.town;
  const safe=p=>owned(p) && !p.falling && !w.armies.some(a=>!a.gone&&a.siege===p);
  const sharing=!!economyPolicy()?.materialSharing;
  const stores=w.pois.filter(safe), producers=stores.filter(p=>economyPolicy()?.advancedRecipes&&p.eco.buildings.hall&&p.eco.buildings.weaponsmith);
  for(const a of w.armies)if(!a.gone&&a.side===h.index&&a.wagon?.house&&safe(a.wagon.to)){
    const p=a.wagon.to,n=Math.max(0,a.wagon.goods?.lances||0);
    incoming.set(p.id,(incoming.get(p.id)||0)+n);
  }
  const halls=w.pois.filter(p=>owned(p)&&p.eco.buildings.hall&&!p.eco.training)
    .sort((a,b)=>amount(b)+(incoming.get(b.id)||0)-amount(a)-(incoming.get(a.id)||0)||String(a.id).localeCompare(String(b.id)));
  let allocated=0,spent=0,projected=0,wanted=0;
  const futureMen=w.trainingCandidates(h,'hall',true).reduce((n,u)=>n+u.count,0);
  const available=stores.reduce((n,q)=>n+amount(q),0)+[...incoming.values()].reduce((a,b)=>a+b,0);
  const include=(p,o)=>{orders.set(p.id,o);intents.set(p.id,o.cost);allocated+=o.n;spent+=o.cost;projected+=o.n;wanted+=o.goods;};
  // An order survives competing workshop cycles, temporary wage pressure and a
  // march away. Capture, loss of its hall or a changed unit preference cancels it.
  for(const p of halls){
    const o=p.eco.lanceOrder;
    if(o?.side!==h.index || h.trait!=='hothead')continue;
    const pool=w.trainingPool(p,p.eco,h,'hall',true);
    if(!pool||pool.room<3)continue;
    if(economyPolicy()?.sharedEquipment&&Object.entries(o.kit).some(([g,n])=>(p.eco.equipmentExports?.[g]||0)>0&&pool.has(g)<n))continue;
    const canMake=sharing?producers.length:producers.includes(p);
    const supplied=canMake?Infinity:(sharing?Math.max(0,available-wanted):amount(p)+(incoming.get(p.id)||0))/weaponKit(o.key).lances;
    const n=Math.floor(Math.min(o.n,pool.room,Math.max(0,futureMen-allocated),supplied));
    if(n<3)continue;
    const kit=outfitKit(o.key,n,o.fit);delete kit.lances;
    include(p,{...o,n,goods:n*weaponKit(o.key).lances,kit,cost:o.cost*n/o.n});
  }
  for(const p of halls){
    if(orders.has(p.id)||!safe(p))continue;
    const pool=w.trainingPool(p,p.eco,h,'hall');if(!pool)continue;
    const {S,fee,room,men,kitN,has}=pool;
    const key=w.trainingKind(h,S,k=>kitN(k,'lances')),per=weaponKit(key).lances||0;
    if(!per)continue;
    const available=stores.reduce((n,q)=>n+amount(q),0)+[...incoming.values()].reduce((a,b)=>a+b,0);
    const canMake=sharing?producers.length:producers.includes(p);
    if(!canMake && (sharing?available:amount(p)+(incoming.get(p.id)||0))<3*per)continue;
    // The native preference must survive saving for its fee. Falling back to
    // cheaper foot elites here repeatedly spends the money needed for knights.
    // This intent makes no equipment order until that same fee is affordable.
    if(Math.min(S.batch,room,Math.max(0,men-(economyPolicy()?.sharedEquipment?0:allocated)),kitN(key,'lances'))>=3)intents.set(p.id,3*fee(key));
    const n=Math.floor(Math.min(S.batch,room,Math.max(0,men-(economyPolicy()?.sharedEquipment?0:allocated)),kitN(key,'lances'),Math.max(0,pool.gold-spent)/fee(key)));
    if(n<3)continue;
    const fit=outfit(key,n,has,'best',true);if(!fit)continue;
    const kit=outfitKit(key,n,fit);delete kit.lances;
    include(p,{side:h.index,key,n,goods:n*per,fit,kit,cost:n*fee(key)});
  }
  const spare=new Map(stores.map(p=>[p.id,Math.max(0,amount(p)+(incoming.get(p.id)||0)-(orders.get(p.id)?.goods||0))]));
  let make=0;
  for(const to of halls){
    const order=orders.get(to.id);if(!order||!safe(to))continue;
    let missing=Math.max(0,order.goods-amount(to)-(incoming.get(to.id)||0));
    for(const from of [...stores].sort((a,b)=>Math.hypot(a.x-to.x,a.z-to.z)-Math.hypot(b.x-to.x,b.z-to.z))){
      if(from===to||!sharing)continue;
      const take=Math.min(missing,Math.floor(spare.get(from.id)||0));
      spare.set(from.id,(spare.get(from.id)||0)-take);missing-=take;
      if(missing<=0)break;
    }
    if(missing<=0)continue;
    const producer=producers.filter(p=>sharing||p===to).sort((a,b)=>(a===to?-1:b===to?1:Math.hypot(a.x-to.x,a.z-to.z)-Math.hypot(b.x-to.x,b.z-to.z)))[0];
    if(producer){targets.set(producer.id,(targets.get(producer.id)??amount(producer))+missing);make+=missing;}
  }
  const saving=[...intents].filter(([id])=>!orders.has(id)).map(([,cost])=>cost);
  const budget=spent+(saving.length?Math.min(...saving):0);
  return {orders,targets,incoming,intents,budget,projected,wanted,loose:stores.reduce((n,p)=>n+amount(p),0),travelling:[...incoming.values()].reduce((a,b)=>a+b,0),make};
}
export function commitLanceOrders(w,h){
  if(!boundedLances())return;
  const plan=lancePlan(w,h);
  for(const p of w.pois)if(p.owner===h?.index&&p.eco?.buildings){
    const o=plan.orders.get(p.id);
    if(o)p.eco.lanceOrder=o;else delete p.eco.lanceOrder;
  }
  return plan;
}
// Candidate eligibility is shared with native training. A reservation protects
// only the actual batch, leaving all other men free for ordinary training.
export function reservedCandidates(w,h,except=null){
  const held=new Map(),others=new Map();if(!boundedLances()||!ordinary(h))return held;
  for(const p of w.pois){
    const o=p.eco?.lanceOrder;if(p.owner!==h.index||o?.side!==h.index)continue;
    const pool=w.trainingPool(p,p.eco,h,'hall',true);if(!pool)continue;
    let left=o.n;
    for(const u of [...pool.vets].sort((a,b)=>(b.xp||0)-(a.xp||0))){
      const n=Math.min(left,Math.max(0,u.count-(held.get(u)||0)));
      if(n>0){held.set(u,(held.get(u)||0)+n);if(p.id!==except)others.set(u,(others.get(u)||0)+n);left-=n;}if(!left)break;
    }
  }
  return others;
}
// The same town order governs candidate and fee reservations. After a treasury
// loss, the first affordable committed batch can still start.
export function reservedTrainingGold(w,h,except=null){
  if(!boundedLances())return 0;
  if(except===null)return lanceBudget(w,h);
  let gold=0;
  for(const p of w.pois){
    const o=p.eco?.lanceOrder;
    if(p.owner!==h?.index||o?.side!==h.index)continue;
    if(p.id===except)break;
    gold+=o.cost;
  }
  return gold;
}
export const lanceBudget=(w,h)=>boundedLances()?lancePlan(w,h).budget:0;
export function updateLanceTarget(w,p,h) {
  if(!ordinary(h)||p.owner!==h.index)delete p.eco.lanceOrder;
  const plan=commitLanceOrders(w,h);
  p.eco.lanceTarget=boundedLances()?(plan?.targets.get(p.id)||0):undefined;
}
