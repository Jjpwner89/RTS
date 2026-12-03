import { economyPolicy } from './economy-policy.js';
import { commitLanceOrders, reservedCandidates } from './lances.js';
// Local, target-sized mobilization experiment. Uses real people, kit and marches.
import { power, headcount, unit, FACTIONS, armourPolicy, recruit, SKELETON } from './world.js';
import { arm, keepAtWork, pressedAt, housing, standDown } from './holdings.js';
import { mayDraft } from './rivals.js';
import { gearOf } from '../economy.js';
import { splitName } from './names.js';
export const selective = () => !!economyPolicy()?.selectiveMobilization;

// Preserve a headcount guard and select close to the requested combat strength.
// Rounding may exceed the request by at most one soldier, never by a regiment.
export function operationTake(list,want,keep=0,maxMen=Infinity) {
  const total=headcount(list),strength=power(list);
  let room=Math.max(0,Math.min(total-Math.ceil(keep),Math.floor(maxMen))),left=want;
  if(room<=0||!(want>0)||!(strength>0))return [];
  const ratio=Math.min(room/total,want/strength),chosen=new Map();
  for(const u of list){const n=Math.min(room,Math.floor(u.count*ratio));if(n>0){chosen.set(u,n);room-=n;left-=power([{...u,count:n}]);}}
  while(room>0&&left>1e-8){
    const next=list.filter(u=>(chosen.get(u)||0)<u.count).sort((a,b)=>Math.abs(power([{...a,count:1}])-left)-Math.abs(power([{...b,count:1}])-left))[0];
    if(!next)break;chosen.set(next,(chosen.get(next)||0)+1);room--;left-=power([{...next,count:1}]);
  }
  const out=[];
  for(const [u,n]of chosen){u.count-=n;const part={...u,count:n};splitName(u,part);out.push(part);}
  for(let i=list.length-1;i>=0;i--)if(list[i].count<=0)list.splice(i,1);
  return out;
}
export function operationSpare(w,p) { return power(operationTake(p.garrison.map(u=>({...u})),Infinity,w.keepHome(p))); }
export function operation(w,h) {
  const a=h.ai,o=a?.operation;if(!selective()||!o)return null;
  const S=w.byId[o.from];if(!S||S.owner!==h.index)return null;
  if(o.kind==='attack'&&(a.plan?.phase!=='muster'||a.plan.staging?.id!==o.from||a.plan.target?.id!==o.target||!w.canAttack(h.index,a.plan.target)))return null;
  if((o.kind==='meet'||o.kind==='defend')&&((o.kind==='meet'&&(a.meet?.host!=null||a.meet?.foe!==o.target))||!w.armies.some(x=>x.id===o.target&&!x.gone&&!x.retreating)))return null;
  if(o.kind==='alert'&&(!(a.alert?.until>w.time)||a.alert.at!==o.from))return null;
  return {...o,at:S};
}
export function operationBudget(w,h) { const o=operation(w,h);return o?budgetFor(w,h,o):null; }
export function budgetFor(w,h,description) {
  const o={...description,at:description.at||w.byId[description.from]};if(!o.at)return null;
  let coming=0,comingMen=0,allied=0,alliedHere=0;
  for(const a of w.armies){
    if(a.gone||a.retreating||a.wagon)continue;
    const ours=a.side===h.index&&(a.mode==='column'||a.hired)&&(a.target===o.at||a.path?.at(-1)===o.at);
    const ally=a.side!==h.index&&((o.kind==='attack'&&a.joins?.lead===h.index&&a.joins.to===o.target)||(o.kind==='meet'&&a.wing?.lead===h.index&&a.wing.foe===o.target));
    if(ours){coming+=power(a.units);comingMen+=headcount(a.units);}
    if(ally){allied+=power(a.units);if(a.at===o.at&&!a.path?.length)alliedHere+=power(a.units);}
  }
  const here=operationSpare(w,o.at);
  const freeMen=Math.max(0,(o.cap??Infinity)-Math.max(0,headcount(o.at.garrison)-w.keepHome(o.at))-comingMen);
  return {...o,here,coming,comingMen,allied,alliedHere,freeMen,remaining:Math.max(0,o.need-here-coming-allied,o.kind==='attack'&&allied>0&&here+coming<=0?power([unit('militia',1)]):0)};
}
function preview(w,h,p,deep=false,n=Infinity) {
  if(!p.eco?.buildings||!mayDraft(w,h,p,headcount(p.garrison)))return [];
  return arm({...p.eco,stock:{...p.eco.stock}},n,keepAtWork(p.eco,deep||pressedAt(h,p)),armourPolicy(h),pressedAt(h,p));
}
export function setOperation(w,h,description) {
  h.ai.operation=description?{...description,sources:[]}:null;
  let b=operationBudget(w,h);if(!b)return null;
  const safe=w.roadOf(h.index),froms=w.pois.filter(p=>p.owner===h.index&&p.eco?.buildings&&!p.falling&&!p.town&&(p===b.at||!pressedAt(h,p)))
    .map(p=>({p,d:p===b.at?0:w.route(p,b.at,safe).length})).filter(x=>Number.isFinite(x.d)).sort((a,c)=>a.d-c.d);
  let left=b.remaining;const ids=[b.at.id];
  for(const {p}of froms){
    if(left<=0)break;
    const potential=(p===b.at?0:operationSpare(w,p))+power(preview(w,h,p));
    if(potential<=0)continue;if(!ids.includes(p.id))ids.push(p.id);left-=potential;
  }
  h.ai.operation.sources=ids;
  return operationBudget(w,h);
}
export function operationSources(w,h) {
  const b=operationBudget(w,h);return b?(b.sources||[]).map(id=>w.byId[id]).filter(p=>p?.owner===h.index&&!p.falling&&(p===b.at||!pressedAt(h,p))):[];
}
export function unassignedNeed(w,h) {
  const b=operationBudget(w,h);if(!b)return 0;
  return b.freeMen<=0?0:Math.max(0,b.remaining-operationSources(w,h).filter(p=>p!==b.at).reduce((n,p)=>n+operationSpare(w,p),0));
}
export function raiseForOperation(w,h,at,n) {
  const b=operationBudget(w,h);if(!b||b.at!==at)return 0;
  let left=unassignedNeed(w,h),raised=0; n=Math.min(n,b.freeMen);
  for(const p of operationSources(w,h)){
    if(left<=0||raised>=n)break;
    const available=headcount(preview(w,h,p,false,Math.min(6,n-raised)));
    if(!available)continue;
    let count=available;
    for(let k=1;k<=available;k++)if(power(preview(w,h,p,false,k))>=left){count=k;break;}
    const units=arm(p.eco,count,keepAtWork(p.eco,pressedAt(h,p)),armourPolicy(h),pressedAt(h,p));
    for(const u of units)recruit(p.garrison,u.key,u.count,null,h,gearOf(u));
    left-=power(units);raised+=headcount(units);
  }
  if(raised)h.arms=Math.max(0,h.arms-raised);
  return raised;
}
export function releaseUnassigned(w,h,mine,calm) {
  commitLanceOrders(w,h);const reserved=reservedCandidates(w,h);
  const b=operationBudget(w,h),needed=new Set(b?.sources||[]);
  for(const p of mine){
    if(needed.has(p.id)||!calm(p))continue;
    const room=Math.max(0,Math.floor(housing(p.eco)-p.eco.pop))+mine.filter(q=>q!==p).reduce((n,q)=>n+Math.max(0,Math.min(Math.floor(housing(q.eco)-q.eco.pop),Math.floor(q.eco.raised||0))),0);
    const over=Math.min(6,room,headcount(p.garrison)-w.keepHome(p));
    if(over>0)standDown(p.eco,p.garrison,over,mine,{reserved});
  }
}
