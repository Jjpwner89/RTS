import { economyPolicy } from './economy-policy.js';
import { lanceAvailable } from './lances.js';
// Shared equipment decisions. Real goods, existing troop preferences.
import { keepAtWork, pressedAt } from './holdings.js';
import { TYPES, value } from '../battle.js';
import { formRegiments, power, BUILDINGS, ARMOUR_GOOD, gearOf, canShield, outfitKit, weaponKit, DRILLED, trainsAt } from '../economy.js';
import { banPer } from './arriere.js';
import { banMen } from './ban.js';
import { rankOf } from './arriere.js';
import { unname } from './names.js';
export const allocationOn=()=>!!economyPolicy()?.sharedEquipment;
export const demandOn=()=>!!economyPolicy()?.equipmentDemand;
export const ordinary=h=>!!h?.ai&&h.index!==0&&!h.bandit&&!h.invader&&h.alive!==false;
export const usable=u=>u.count>0&&!!TYPES[u.key]?.kit&&!TYPES[u.key]?.merc&&!TYPES[u.key]?.engine&&!TYPES[u.key]?.person;
const elite=u=>!!u.elite||u.key==='knight'||u.key==='maa';
const regular=u=>usable(u)&&!elite(u)&&!DRILLED[u.key]&&u.key!=='household';
const bodyGoods=['armour','mail','leatherarmour','shields'];
const contexts=new WeakMap();
export const EQUIPMENT_GOODS=['armour','mail','leatherarmour','shields','swords','spears','bows','arrows','crossbows','bolts','horses'];
// These are the existing pickKind preferences, now also used by real-store recruitment.
export const MIX={
 raider:['spear','archer','lightcav','sword'], builder:['spear','archer','spear','sword'],
 turtler:['spear','crossbow','archer','spear'], schemer:['spear','archer','sword','spear'],
 merchant:['spear','crossbow','sword','sword'], hothead:['spear','cav','cav','sword']
};
const mix=h=>MIX[h?.trait]||MIX.builder;
const add=(a,b,n=1)=>{for(const[g,q]of Object.entries(b))a[g]=(a[g]||0)+q*n;return a;};
const unitsOf=(w,h)=>[
 ...w.pois.filter(p=>p.owner===h.index).flatMap(p=>[...(p.garrison||[]),...(p.ban?.units||[])]),
 ...w.armies.filter(a=>!a.gone&&!a.wagon&&a.side===h.index).flatMap(a=>[...(a.units||[]),...(a.wounded||[])])
].filter(usable);
const safe=(w,p,h)=>ordinary(h)&&p.owner===h.index&&p.eco?.buildings&&!p.town&&!p.falling&&!w.armies.some(a=>!a.gone&&(a.siege===p||a.at===p&&a.side!==h.index));
export function localLists(w,p,h){
 if(!safe(w,p,h))return [];
 return [p.garrison,p.ban?.units,...w.armies.filter(a=>!a.gone&&!a.wagon&&a.side===h.index&&a.at===p&&!a.path?.length&&!a.battle&&!a.siege).map(a=>a.units)].filter(Boolean);
}
function priority(a,b){
 return Number(elite(b))-Number(elite(a))||Number(!!DRILLED[b.key])-Number(!!DRILLED[a.key])||(b.xp||0)-(a.xp||0)||value(b.key)-value(a.key)||(b.battles||0)-(a.battles||0);
}
function replaceParts(list,u,parts){
 if(!parts.length)return;
 let winner=0;for(let i=1;i<parts.length;i++)if(parts[i].count>parts[winner].count)winner=i;
 for(let i=0;i<parts.length;i++)if(i!==winner)unname(parts[i]);
 // Preserve the original record for references such as current reservations.
 Object.assign(u,parts[winner]);parts[winner]=u;
 list.splice(list.indexOf(u),1,...parts);
}
export function releaseArmour(w,p,h){
 const e=p.eco;
 for(const list of localLists(w,p,h))for(const u of list)if(usable(u)){
  const f=gearOf(u);if(f.armour!=='none')add(e.stock,{[ARMOUR_GOOD[f.armour]]:u.count});
  if(f.shield)add(e.stock,{shields:u.count});
  u.armour='none';u.shield=false;
 }
}
export function distributeArmour(w,p,h,onlyElites=false){
 const quota=armourClaims(w,h).get(p)||{};
 const present={...p.eco.stock};
 for(const u of localLists(w,p,h).flat().filter(usable)){const f=gearOf(u);if(f.armour!=='none')add(present,{[ARMOUR_GOOD[f.armour]]:u.count});}
 // Keep a usable lower tier while the claimed upgrade is still on another rack or cart.
 quota.mail=(quota.mail||0)+Math.max(0,(quota.armour||0)-Math.floor(present.armour||0));
 quota.leatherarmour=(quota.leatherarmour||0)+Math.max(0,(quota.mail||0)-Math.floor(present.mail||0));

 const e=p.eco,entries=localLists(w,p,h).flatMap(list=>list.filter(u=>usable(u)&&(!onlyElites||elite(u))).map(u=>({list,u}))).sort((a,b)=>priority(a.u,b.u));
 // Caller may run this on equipped men as a standalone refit.
 for(const{u}of entries){const f=gearOf(u);if(f.armour!=='none')add(e.stock,{[ARMOUR_GOOD[f.armour]]:u.count});if(f.shield)add(e.stock,{shields:u.count});u.armour='none';u.shield=false;}
 for(const{u,list}of entries){
  const parts=[];let left=u.count;
  for(const armour of ['plate','mail','leather','none']){
   const g=ARMOUR_GOOD[armour],n=armour==='none'?left:Math.min(left,Math.floor(e.stock[g]||0),quota[g]||0);if(!n)continue;
   if(g){e.stock[g]-=n;quota[g]-=n;}
   const shields=canShield(u.key)?Math.min(n,Math.floor(e.stock.shields||0),quota.shields||0):0;
   if(shields){e.stock.shields-=shields;quota.shields-=shields;parts.push({...u,count:shields,armour,shield:true});}
   if(n>shields)parts.push({...u,count:n-shields,armour,shield:false});
   left-=n;if(!left)break;
  }
  replaceParts(list,u,parts);
 }
}
const composition=(h,n)=>{const out={},m=mix(h);for(let i=0;i<Math.floor(n);i++)out[m[i%m.length]]=(out[m[i%m.length]]||0)+1;return out;};
export function equipmentPlan(w,h){
 const owned={},wanted={},counts={},places=w.pois.filter(p=>p.owner===h.index&&p.eco?.buildings&&!p.town),all=unitsOf(w,h);
 let men=0,ordinaryMen=0,shields=0;
 for(const p of places){
  add(owned,p.eco.stock);
  for(const slot of ['training','drilling']){const t=p.eco[slot];if(t){const kit=outfitKit(t.key,t.n,t);add(owned,kit);add(wanted,weaponKit(t.key),t.n);men+=t.n;if(canShield(t.key))shields+=t.n;}}
 }
 for(const u of all){add(owned,outfitKit(u.key,u.count,gearOf(u)));men+=u.count;if(canShield(u.key))shields+=u.count;if(regular(u)){ordinaryMen+=u.count;counts[u.key]=(counts[u.key]||0)+u.count;}else add(wanted,weaponKit(u.key),u.count);}
 for(const a of w.armies)if(!a.gone&&a.side===h.index&&a.wagon)add(owned,a.wagon.goods||{});
 const rank=rankOf(places.filter(p=>p.kind!=='camp').length);
 let future=0;const futureAt={};
 for(const p of places){
  const workers=Math.max(0,Math.floor(p.eco.pop-keepAtWork(p.eco,pressedAt(h,p))));
  futureAt[p.id]=workers+(p.eco.buildings.barracks?Math.max(0,banPer(w,h.index,rank)-banMen(w,p)):0);
  future+=futureAt[p.id];
 }
 // Spare kit covers actual recruitable civilians as well as standing men and ban.
 // Native offensive planning reads h.arms before it chooses an operation; an
 // operation-only stock target would therefore wait forever for its own output.
 // Prospective hall candidates replace ordinary soldiers; they are not extra people.
 let projectedKnights=0;
 if(h.trait==='hothead'){
  const hall=places.find(p=>p.eco.buildings.hall&&!p.eco.training);
  if(hall){const pool=w.trainingPool(hall,hall.eco,h,'hall',true);
   if(pool)projectedKnights=Math.max(0,Math.floor(Math.min(pool.S.batch,pool.room,pool.men,pool.gold/pool.fee('knight'))));
  }
 }
 const desired=composition(h,Math.max(0,ordinaryMen+future-projectedKnights));
 for(const[k,n]of Object.entries(desired))add(wanted,weaponKit(k),n);
 if(projectedKnights)add(wanted,weaponKit('knight'),projectedKnights);
 // Every eligible person can eventually wear plate, including the ban. Lower tiers
 // cover the same people while the chain catches up, rather than duplicate armies.
 const total=men+future;
 wanted.armour=total;wanted.mail=Math.max(0,total-(owned.armour||0));
 wanted.leatherarmour=Math.max(0,total-(owned.armour||0)-(owned.mail||0));
 wanted.shields=shields+Object.entries(composition(h,future)).reduce((n,[k,q])=>n+(canShield(k)?q:0),0);
 const deficits=Object.fromEntries(EQUIPMENT_GOODS.map(g=>[g,Math.max(0,(wanted[g]||0)-(owned[g]||0))]));
 return {owned,wanted,deficits,desired,counts,men,future,futureAt,projectedKnights};
}
export function updateEquipment(w,p,h,keep){
 if(!ordinary(h)){
  // A captured estate no longer makes kit to meet its former house's orders.
  contexts.delete(p.eco);
  delete p.eco.equipmentTargets;
  delete p.eco.equipmentRaise;
  return;
 }
 contexts.set(p.eco,{w,p,h});p.eco.equipmentKeep=keep;
 if(!demandOn())return;
 const plan=equipmentPlan(w,h),targets={};
 for(const g of EQUIPMENT_GOODS){
  const producers=w.pois.filter(q=>q.owner===h.index&&q.eco?.buildings&&!q.town&&Object.entries(q.eco.buildings).some(([k,n])=>n>0&&BUILDINGS[k]?.recipes?.some(r=>g in r.out)));
  targets[g]=(p.eco.stock[g]||0)+(plan.deficits[g]||0)/Math.max(1,producers.length);
 }
 // Worn or distant mail satisfies outfits, but cannot feed this armourer's
 // plate recipe. Keep one real recipe input per workshop while an upgrade is
 // wanted; existing training/export reservations remain unavailable to crafting.
 for(const [k,n] of Object.entries(p.eco.buildings))for(const r of BUILDINGS[k]?.recipes||[]){
  if(n<=0||r.off||r.gold||r.buy||!Object.keys(r.out).some(g=>targets[g]>(p.eco.stock[g]||0)))continue;
  for(const[g,q]of Object.entries(r.in))if(EQUIPMENT_GOODS.includes(g)){
   const held=Math.max(0,(p.eco.stock[g]||0)-lanceAvailable(p.eco,g));
   targets[g]=Math.max(targets[g]||0,held+n*q);
  }
 }
 p.eco.equipmentTargets=targets;
 p.eco.equipmentRaise=Object.keys(plan.desired).sort((a,b)=>((plan.desired[b]||0)-(plan.counts[b]||0))-((plan.desired[a]||0)-(plan.counts[a]||0)));
}
export const equipmentTarget=(e,g)=>demandOn()?e.equipmentTargets?.[g]:undefined;
export const raiseKinds=e=>demandOn()&&e.equipmentRaise?[...new Set([...e.equipmentRaise,'sword','spear','archer','militia'])]:['sword','spear','archer','militia'];
export function rearmAt(w,p,h){
 if(!demandOn()||!safe(w,p,h))return;
 const plan=equipmentPlan(w,h),current={...plan.counts},desired=composition(h,Object.values(current).reduce((a,b)=>a+b,0));
 for(const list of localLists(w,p,h))for(const u of [...list]){
  if(!regular(u))continue;
  const parts=[],old=u.key;let left=u.count;
  for(const key of Object.keys(desired)){
   const surplus=Math.max(0,(current[old]||0)-(desired[old]||0)),short=Math.max(0,desired[key]-(current[key]||0));
   if(key===old||!surplus||!short)continue;
   const cost=weaponKit(key),refund=weaponKit(old);
   const n=Math.floor(Math.min(left,surplus,short,...Object.entries(cost).map(([g,q])=>q>(refund[g]||0)?lanceAvailable(p.eco,g)/(q-(refund[g]||0)):Infinity)));
   if(n<=0)continue;
   add(p.eco.stock,refund,n);add(p.eco.stock,cost,-n);
   parts.push({...u,key,count:n,...(!u.called?{name:TYPES[key].name}:{})});left-=n;current[old]-=n;current[key]=(current[key]||0)+n;
  }
  if(parts.length){if(left)parts.push({...u,count:left});replaceParts(list,u,parts);}
 }
}
export function allocationBegin(w,p,h){
 if(!allocationOn()||!safe(w,p,h)){if(p.eco)delete p.eco.equipmentExports;return;}
 releaseArmour(w,p,h);distributeArmour(w,p,h,true);exportClaims(w,p,h);
}
export function allocationEnd(w,p,h){
 if(!allocationOn()||!safe(w,p,h)){if(p.eco)delete p.eco.equipmentExports;return;}
 // Release first so a change from a shielded to an unshielded weapon returns it.
 releaseArmour(w,p,h);rearmAt(w,p,h);distributeArmour(w,p,h);
 for(const list of localLists(w,p,h))formRegiments(list);
 exportClaims(w,p,h);
}
export function equipmentNeeds(w,h,p){
 if(!allocationOn()||!ordinary(h))return {};
 const claim=armourClaims(w,h).get(p)||{},local=localLists(w,p,h).flat().filter(usable),issued={};
 for(const u of local){const f=gearOf(u);if(f.armour!=='none')add(issued,{[ARMOUR_GOOD[f.armour]]:u.count});if(f.shield)add(issued,{shields:u.count});}
 const need=Object.fromEntries(bodyGoods.map(g=>[g,Math.max(0,(claim[g]||0)-(issued[g]||0))]));
 if(demandOn()){
  const plan=equipmentPlan(w,h),desired=composition(h,local.filter(regular).reduce((n,u)=>n+u.count,0)+(plan.futureAt[p.id]||0)),weapons={},held={};
  for(const[k,n]of Object.entries(desired))add(weapons,weaponKit(k),n);
  for(const u of local.filter(regular))add(held,weaponKit(u.key),u.count);
  for(const g of ['swords','spears','bows','arrows','crossbows','bolts','horses'])need[g]=Math.max(0,(weapons[g]||0)-(held[g]||0));
 }
 return need;
}

export function armourClaims(w,h){
 const places=w.pois.filter(p=>safe(w,p,h)),pool={},claims=new Map(places.map(p=>[p,{}])),entries=[];
 for(const p of places){
  for(const g of bodyGoods)pool[g]=(pool[g]||0)+(p.eco.stock[g]||0);
  for(const list of localLists(w,p,h))for(const u of list)if(usable(u)){
   const f=gearOf(u);if(f.armour!=='none')add(pool,{[ARMOUR_GOOD[f.armour]]:u.count});if(f.shield)add(pool,{shields:u.count});entries.push({p,u});
  }
 }
 for(const a of w.armies)if(!a.gone&&a.side===h.index&&a.wagon?.house&&claims.has(a.wagon.to))for(const g of bodyGoods)pool[g]=(pool[g]||0)+(a.wagon.goods?.[g]||0);
 for(const{p,u}of entries.sort((a,b)=>priority(a.u,b.u))){
  const claim=claims.get(p);let left=u.count;
  for(const g of ['armour','mail','leatherarmour']){const n=Math.min(left,Math.floor(pool[g]||0));pool[g]=(pool[g]||0)-n;claim[g]=(claim[g]||0)+n;left-=n;}
  if(canShield(u.key)){const n=Math.min(u.count,Math.floor(pool.shields||0));pool.shields=(pool.shields||0)-n;claim.shields=(claim.shields||0)+n;}
 }
 return claims;
}
export function exportClaims(w,p,h){
 const all=armourClaims(w,h),claim=all.get(p)||{},issued={},remote={};
 const worn=q=>{const out={};for(const u of localLists(w,q,h).flat().filter(usable)){const f=gearOf(u);if(f.armour!=='none')add(out,{[ARMOUR_GOOD[f.armour]]:u.count});if(f.shield)add(out,{shields:u.count});}return out;};
 add(issued,worn(p));
 for(const[q,want]of all)if(q!==p){
  const held={...q.eco.stock};add(held,worn(q));
  for(const a of w.armies)if(!a.gone&&a.side===h.index&&a.wagon?.house&&a.wagon.to===q)add(held,a.wagon.goods||{});
  for(const g of bodyGoods)remote[g]=(remote[g]||0)+Math.max(0,(want[g]||0)-(held[g]||0));
 }
 p.eco.equipmentExports=Object.fromEntries(bodyGoods.map(g=>[g,Math.min(remote[g]||0,Math.max(0,Math.floor(p.eco.stock[g]||0)-Math.max(0,(claim[g]||0)-(issued[g]||0))))]));
}
