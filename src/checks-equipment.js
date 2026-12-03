// Independent scratch-world regressions for shared equipment.
// Call inside checks.js's scratch/withScratchHouses wrapper. No save slot or live world is used.
import * as E from './world/equipment.js';
import * as H from './world/holdings.js';
import * as L from './world/lances.js';
import * as S from './world/supply.js';
import * as B from './world/ban.js';
import * as M from './world/mobilization.js';
import { outfitKit, gearOf } from './economy.js';
import { AI_ECONOMY } from './world/economy-policy.js';

const unit=(key,count,armour='none',extra={})=>({key,count,armour,shield:false,xp:2,...extra});
const clone=x=>JSON.parse(JSON.stringify(x));
function demand(value){globalThis.__ECON_CONFIG={...globalThis.__ECON_CONFIG,equipmentDemand:value};}
function fixture(make,FACTIONS,n=1){
 const w=make(),h=FACTIONS.find(h=>h.index>0&&!h.bandit&&!h.invader&&h.ai),original=w.pois.find(p=>p.owner===h.index&&p.eco?.buildings);
 if(!original)throw Error('No ordinary holding in scratch world');
 const ps=Array.from({length:n},(_,i)=>({...original,id:'equipment-check-'+i,name:'Equipment check '+i,x:i*100,z:0,town:null,kind:'village',falling:false,ban:null,banState:null,seat:undefined,links:[],
  eco:{pop:100,level:1,focus:'production',buildCd:1e9,maxPop:10000,maxBuilt:10000,planAt:26,grown:0,raised:0,glut:{},buildings:{house:20,hall:1,weaponsmith:1},
   stock:{food:1e6,wood:1000,stone:1000,iron:1000,planks:1000,swords:100,spears:100,shields:100,horses:100,mail:100,armour:0,leatherarmour:100,lances:0,bows:100,arrows:1000,crossbows:100,bolts:1000,string:1000}},
  garrison:[unit('spear',6)]}));
 ps.forEach((p,i)=>p.links=ps.filter((q,j)=>Math.abs(j-i)===1));
 w.pois=ps;w.byId=Object.fromEntries(ps.map(p=>[p.id,p]));w.armies=[];w.time=100;w.wars.clear();w.leagues=[];w.coalition=null;w.rand=()=>.999;w.duesOf=()=>1e4;w.keepHome=()=>0;w.companies=[];
 h.seat=ps[0];h.gold=1e5;h.wagons=2;h.arms=100;h.trait='hothead';h.alive=true;h.ai={stage:1,cartAt:0,purse:{income:1e4,bill:0},pressed:[],plan:null};
 return {w,h,ps,p:ps[0]};
}
function inventory(x){
 const out={},add=o=>{for(const[g,n]of Object.entries(o||{}))out[g]=(out[g]||0)+n;};
 for(const p of x.ps){add(p.eco.stock);for(const u of [...p.garrison,...(p.ban?.units||[])])add(outfitKit(u.key,u.count,gearOf(u)));for(const k of ['training','drilling']){const t=p.eco[k];if(t)add(outfitKit(t.key,t.n,t));}}
 for(const a of x.w.armies.filter(a=>!a.gone)){if(a.wagon)add(a.wagon.goods);else for(const u of [...(a.units||[]),...(a.wounded||[])])add(outfitKit(u.key,u.count,gearOf(u)));}
 return Object.fromEntries(Object.entries(out).filter(([,v])=>Math.abs(v)>1e-8).sort(([a],[b])=>a.localeCompare(b)));
}
const check=(ok,message)=>{if(!ok)throw Error(message);};
const same=(a,b,message)=>check(JSON.stringify(a)===JSON.stringify(b),message);
const bodyEmpty=p=>Object.assign(p.eco.stock,{armour:0,mail:0,leatherarmour:0,shields:0});
function cycle(x){for(const p of x.ps){E.allocationBegin(x.w,p,x.h);E.updateEquipment(x.w,p,x.h,H.keepAtWork(p.eco));L.updateLanceTarget(x.w,p,x.h);x.w.trainAt(p,p.eco,x.h,0,'hall');E.allocationEnd(x.w,p,x.h);}}
function deliver(x,c){for(let k=0;k<1000&&!c.gone;k++)S.moveWagon(x.w,c,1);check(c.gone,'Cart did not finish');}

export function equipmentChecks(make,FACTIONS){
 const had=Object.prototype.hasOwnProperty.call(globalThis,'__ECON_CONFIG'),old=globalThis.__ECON_CONFIG,problems=[];
 const run=(name,fn)=>{try{globalThis.__ECON_CONFIG={...AI_ECONOMY,sharedEquipment:true,equipmentDemand:false};fn();}catch(e){problems.push(name+': '+e.message);}};
 try{
  run('Generic industry callers do not enter faction allocation',()=>{
   for(const h of [undefined,{index:1},{index:0,ai:{}},{index:1,ai:{},bandit:true},{index:1,ai:{},invader:true}])
    same(E.equipmentNeeds({armies:[]},h,{}),{},'Nonordinary caller requested faction equipment');
  });
  run('Disabled or captured allocation clears stale export reservations',()=>{
   const x=fixture(make,FACTIONS);const before=clone(x.p.eco.stock);
   for(const fn of [E.allocationBegin,E.allocationEnd]){
    globalThis.__ECON_CONFIG={...globalThis.__ECON_CONFIG,sharedEquipment:false};x.p.eco.equipmentExports={mail:6};fn(x.w,x.p,x.h);
    check(!x.p.eco.equipmentExports,'Disabled allocation retained exports');
    globalThis.__ECON_CONFIG={...globalThis.__ECON_CONFIG,sharedEquipment:true};x.p.owner=0;x.p.eco.equipmentExports={mail:6};fn(x.w,x.p,x.h);
    check(!x.p.eco.equipmentExports,'Changed ownership retained exports');x.p.owner=x.h.index;
   }
   same(x.p.eco.stock,before,'Clearing stale reservations changed physical goods');
  });
  run('Elite-first mixed armour conservation',()=>{
   const x=fixture(make,FACTIONS);x.p.garrison=[unit('spear',10,'plate',{called:'Named Spears',name:'Named Spears',plain:'Spears',home:x.p.id,until:999}),unit('maa',4,'mail',{elite:true})];bodyEmpty(x.p);
   const before=inventory(x);E.allocationEnd(x.w,x.p,x.h);same(inventory(x),before,'Equipment changed');
   check(x.p.garrison.filter(u=>u.key==='maa'&&u.armour==='plate').reduce((n,u)=>n+u.count,0)===4,'Elites did not receive plate');
   check(x.p.garrison.filter(u=>u.called).length===1,'Named regiment identity duplicated');
   const stable=clone(x.p.garrison);E.allocationEnd(x.w,x.p,x.h);same(clone(x.p.garrison),stable,'Repeated allocation churns');
  });
  run('Reclaimed armour uses a real cart',()=>{
   const x=fixture(make,FACTIONS,2),[p,q]=x.ps;p.garrison=[unit('spear',6,'plate')];q.garrison=[unit('maa',6,'none',{elite:true})];
   for(const t of x.ps){t.eco.buildings={house:20};bodyEmpty(t);}
   const before=inventory(x);for(const t of x.ps)E.allocationEnd(x.w,t,x.h);const c=S.houseRuns(x.w,x.h);
   check(c?.wagon.goods.armour===6,'No six-plate shipment');same(inventory(x),before,'Cart loading changed inventory');check(q.garrison[0].armour==='none','Plate teleported');
   deliver(x,c);E.allocationEnd(x.w,q,x.h);same(inventory(x),before,'Arrival changed inventory');check(q.garrison[0].armour==='plate','Recipient not refitted');
  });
  run('Mail retained while plate is remote',()=>{
   const x=fixture(make,FACTIONS,2),[p,q]=x.ps;p.garrison=[unit('spear',6,'plate')];q.garrison=[unit('maa',6,'mail',{elite:true})];for(const t of x.ps){bodyEmpty(t);t.eco.buildings={house:20};}
   const before=inventory(x);for(const t of x.ps)E.allocationEnd(x.w,t,x.h);same(inventory(x),before,'Interim armour changed inventory');check(q.garrison.every(u=>u.armour==='mail'),'Remote claim stripped usable mail');
  });
  run('Separate local halls share fees without sharing candidates twice',()=>{
   const x=fixture(make,FACTIONS,2);for(const p of x.ps){E.allocationBegin(x.w,p,x.h);E.updateEquipment(x.w,p,x.h,H.keepAtWork(p.eco));}
   const q=L.commitLanceOrders(x.w,x.h);check(q.orders.size===2&&q.projected===12,'Two local six-man pools did not produce two orders');
  });
  run('Existing elites versus pending order makes progress',()=>{
   const x=fixture(make,FACTIONS,2),[p,q]=x.ps;q.garrison=[unit('maa',6,'none',{elite:true})];for(const t of x.ps)bodyEmpty(t);Object.assign(p.eco.stock,{mail:6,shields:6,lances:6});
   p.eco.lanceOrder={side:x.h.index,key:'knight',n:6,goods:6,fit:{armour:'mail',shield:true},kit:{mail:6,horses:6,swords:6,shields:6},cost:900};
   for(let i=0;i<4;i++){cycle(x);x.h.ai.cartAt=0;const c=S.houseRuns(x.w,x.h);if(c)deliver(x,c);x.w.time+=60;}
   check(x.ps.some(t=>t.eco.training?.n||t.garrison.some(u=>u.elite&&u.armour!=='none')),'Export and training reservations deadlocked');
  });
  run('Worn veteran kit funds real training once',()=>{
   const x=fixture(make,FACTIONS);x.h.trait='builder';x.p.garrison=[unit('spear',6,'mail')];bodyEmpty(x.p);x.p.eco.stock.shields=6;
   const before=inventory(x),gold=x.h.gold;cycle(x);check(x.p.eco.training?.key==='maa'&&x.p.eco.training.n===6,'Veterans did not train');check(x.h.gold===gold-360,'Wrong training fee');same(inventory(x),before,'Training created or lost kit');
  });
  run('Temporary ban cannot become permanent trainees',()=>{
   for(const sharedEquipment of [true,false])for(const mark of [{until:999},{home:'home'},{until:999,home:'home'}]){globalThis.__ECON_CONFIG.sharedEquipment=sharedEquipment;const x=fixture(make,FACTIONS);x.h.trait='builder';x.p.garrison=[unit('spear',6,'mail',mark)];cycle(x);check(!x.p.eco.training,'Called ban became permanent elites');check(x.p.garrison.reduce((n,u)=>n+u.count,0)===6,'Called men lost');}
  });
  run('Local veteran training and fresh recruitment coexist',()=>{
   demand(true);const x=fixture(make,FACTIONS);x.h.trait='builder';x.p.eco.pop=1000;x.w.keepHome=()=>6;
   const before=inventory(x),pop=x.p.eco.pop,gold=x.h.gold;
   x.w.tickEconomy(x.p,0,{gold:1,pop:1,arms:1},x.p.eco,x.h);
   check(x.p.eco.training?.key==='maa'&&x.p.eco.training.n===6,'Six local veterans did not start training');
   check(x.p.garrison.reduce((n,u)=>n+u.count,0)===6,'Fresh recruits did not replace trainees in the same tick');
   check(x.p.eco.pop===pop-6&&x.h.gold===gold-360,'Recruitment or training used the wrong people/fee');
   same(inventory(x),before,'Parallel training and recruitment changed total physical kit');
  });
  run('Ordinary refits leave committed knight kit available',()=>{
   demand(true);const x=fixture(make,FACTIONS);x.p.garrison=[unit('spear',12)];
   x.p.eco.stock.horses=6;x.p.eco.lanceOrder={side:x.h.index,key:'knight',n:6,goods:6,fit:{armour:'mail',shield:true},kit:{mail:6,horses:6,swords:6,shields:6},cost:900};
   const before=inventory(x);E.rearmAt(x.w,x.p,x.h);
   check(x.p.eco.stock.horses===6&&!x.p.garrison.some(u=>u.key==='cav'),'Refitting ordinary cavalry spent committed knight horses');
   check(x.p.garrison.some(u=>u.key==='sword'),'Unrelated refit was blocked by a knight order');
   same(inventory(x),before,'Reserved refit changed physical kit');
   delete x.p.eco.lanceOrder;E.rearmAt(x.w,x.p,x.h);
   check(x.p.garrison.some(u=>u.key==='cav'),'Released horses stayed unavailable');same(inventory(x),before,'Released refit changed physical kit');
  });
  run('Worn mail does not starve the plate production chain',()=>{
   demand(true);const x=fixture(make,FACTIONS);x.h.trait='builder';x.p.garrison=[];x.p.eco.buildings={house:20,armourer:1};
   x.p.eco.pop=H.keepAtWork(x.p.eco);for(const g of E.EQUIPMENT_GOODS)x.p.eco.stock[g]=0;
   x.p.eco.stock.leather=1000;
   x.w.armies=[{side:x.h.index,units:[unit('spear',6,'mail')],wounded:[],at:null,path:[x.p]}];
   const before=clone(x.p.eco.stock),plan=E.equipmentPlan(x.w,x.h);
   check(plan.deficits.mail===0&&plan.deficits.armour===6,'Fixture did not isolate issued-mail saturation');
   E.updateEquipment(x.w,x.p,x.h,H.keepAtWork(x.p.eco));
   check(E.equipmentTarget(x.p.eco,'mail')>=1,'No real local plate input planned');
   for(let i=0;i<180;i++){x.p.eco.pop=H.keepAtWork(x.p.eco);E.updateEquipment(x.w,x.p,x.h,H.keepAtWork(x.p.eco));H.runEconomy(x.p,1,{now:x.w.time+i});}
   const plate=x.p.eco.stock.armour,mail=x.p.eco.stock.mail;
   check(plate>0,'No plate made while all existing mail was worn elsewhere');
   check(x.w.armies[0].units[0].armour==='mail','Marching soldiers were stripped remotely');
   check(Math.abs(before.iron-x.p.eco.stock.iron-(mail+2*plate)*2)<1e-6,'Plate chain did not pay real iron');
   check(Math.abs(before.leather-x.p.eco.stock.leather-(mail+2*plate))<1e-6,'Plate chain did not pay real leather');
   // Once everyone and every prospective recruit has plate, do not keep making
   // an intermediate input without a downstream use.
   x.p.eco.pop=H.keepAtWork(x.p.eco);x.p.eco.stock.armour=6;
   E.updateEquipment(x.w,x.p,x.h,H.keepAtWork(x.p.eco));
   check(E.equipmentTarget(x.p.eco,'mail')===x.p.eco.stock.mail,'Plate input target remained after upgrades were covered');
  });
  run('Useful crossbow reserves precede recruitment without feeding a glut',()=>{
   demand(true);const x=fixture(make,FACTIONS);x.h.trait='merchant';x.p.garrison=[];x.p.eco.pop=1000;x.p.eco.stock.crossbows=0;
   E.updateEquipment(x.w,x.p,x.h,H.keepAtWork(x.p.eco));
   check(E.equipmentTarget(x.p.eco,'crossbows')>0,'No spare crossbows planned for actual prospective recruits');
   x.p.eco.stock.crossbows=2000;E.updateEquipment(x.w,x.p,x.h,H.keepAtWork(x.p.eco));
   H.runEconomy(x.p,60,{now:x.w.time});
   check(x.p.eco.stock.crossbows===2000,'Existing crossbow glut continued growing');
  });
  run('Shared weapons move even with no manufacturing deficit',()=>{
   demand(true);const x=fixture(make,FACTIONS,2),[p,q]=x.ps;x.h.trait='merchant';p.garrison=[unit('sword',12)];q.garrison=[];
   for(const t of x.ps){t.eco.buildings={house:20};t.eco.pop=H.keepAtWork(t.eco);for(const g of E.EQUIPMENT_GOODS)t.eco.stock[g]=0;}
   Object.assign(q.eco.stock,{crossbows:3,bolts:30,spears:3});for(const t of x.ps){E.updateEquipment(x.w,t,x.h,H.keepAtWork(t.eco));E.allocationEnd(x.w,t,x.h);}
   check(E.equipmentPlan(x.w,x.h).deficits.crossbows===0,'Fixture should have sufficient faction crossbows');const c=S.houseRuns(x.w,x.h);check(c?.wagon.to===p&&(c.wagon.goods.crossbows||c.wagon.goods.spears),'Existing weapons not shared');
  });
  run('Field draft armour matches available inventory before marching',()=>{
   const x=fixture(make,FACTIONS);x.h.trait='builder';x.p.garrison=[];Object.assign(x.p.eco.stock,{armour:20,mail:0,leatherarmour:0,shields:20,swords:20,spears:0});x.p.eco.pop=1000;
   x.h.ai.alert={at:x.p.id,until:1e5};x.h.ai.operation={kind:'alert',from:x.p.id,target:'foe',need:10,sources:[x.p.id]};E.allocationEnd(x.w,x.p,x.h);
   const before=inventory(x),n=M.raiseForOperation(x.w,x.h,x.p,10);check(n>0,'No field draft');check(x.p.garrison.every(u=>u.armour==='plate'&&u.shield),'Field recruits left naked');same(inventory(x),before,'Field draft kit changed');
  });
  run('Player vassal keeps best available equipment',()=>{
   const x=fixture(make,FACTIONS);x.p.owner=0;x.p.vassal='qc-v';x.w.vassalShare=()=>.5;x.p.garrison=[];Object.assign(x.p.eco.stock,{armour:100,shields:100,mail:0,leatherarmour:0});
   const out=x.w.vassalDraft({id:'qc-v'},x.p);check(out.length&&out.every(u=>u.armour==='plate'&&u.shield),'Vassal draft lost available armour');
  });
  run('Readiness precedes operations and drafting replaces potential slots',()=>{
   demand(true);const x=fixture(make,FACTIONS);x.h.trait='builder';x.p.eco.buildings={house:20};x.p.eco.pop=1000;
   const before=clone({pop:x.p.eco.pop,stock:x.p.eco.stock,units:x.p.garrison});E.updateEquipment(x.w,x.p,x.h,H.keepAtWork(x.p.eco));const q=E.equipmentPlan(x.w,x.h);
   check(q.future===Math.floor(x.p.eco.pop-H.keepAtWork(x.p.eco))&&q.future>0,'No pre-plan readiness');same(clone({pop:x.p.eco.pop,stock:x.p.eco.stock,units:x.p.garrison}),before,'Planning mutated goods or people');
   const out=H.arm(x.p.eco,6,H.keepAtWork(x.p.eco));x.p.garrison.push(...out);const after=E.equipmentPlan(x.w,x.h);
   check(after.future===q.future-6&&after.men===q.men+6,'Potential and standing slots counted twice');check(after.wanted.armour===q.wanted.armour,'Draft doubled armour demand');
  });
  run('No cavalry demand means no extra horses',()=>{
   demand(true);const x=fixture(make,FACTIONS);x.h.trait='builder';x.p.garrison=[];x.p.eco.buildings={house:20,stable:1};x.p.eco.stock.horses=0;
   E.updateEquipment(x.w,x.p,x.h,H.keepAtWork(x.p.eco));H.runEconomy(x.p,60000,{now:x.w.time});check(x.p.eco.stock.horses===0,'Unused horses manufactured');
  });

  run('New ban requires ten genuinely spare body pieces',()=>{
   for(const body of [{armour:0,mail:0,leatherarmour:0},{armour:4,mail:3,leatherarmour:2}]){
    const x=fixture(make,FACTIONS,2);x.p.garrison=[];x.p.ban={units:[]};x.p.eco.buildings={house:20,barracks:1};x.p.eco.banClock=0;Object.assign(x.p.eco.stock,body);
    const before=inventory(x);check(!B.aiArm(x.w,x.p,x.p.eco,'Count',0),'Under-equipped new ban enrolled');same(inventory(x),before,'Refused enrolment spent kit');
   }
  });
  run('Mixed spare armour enrols ten without making kit',()=>{
   const x=fixture(make,FACTIONS,2);x.p.garrison=[];x.p.ban={units:[]};x.p.eco.buildings={house:20,barracks:1};x.p.eco.banClock=0;Object.assign(x.p.eco.stock,{armour:9,mail:1,leatherarmour:0,shields:4});
   const before=inventory(x),pop=x.p.eco.pop;check(B.aiArm(x.w,x.p,x.p.eco,'Count',0),'Ten mixed suits refused');
   check(x.p.ban.units.filter(u=>u.armour==='plate').reduce((n,u)=>n+u.count,0)===9&&x.p.ban.units.filter(u=>u.armour==='mail').reduce((n,u)=>n+u.count,0)===1,'Incorrect mixed outfit');
   same(inventory(x),before,'Mixed enrolment changed equipment total');check(x.p.eco.pop===pop,'Enrolment changed civilian population');
  });
  run('New ban cannot borrow armour temporarily released by existing men',()=>{
   const x=fixture(make,FACTIONS,2);x.h.trait='builder';x.w.keepHome=()=>10;x.p.garrison=[unit('spear',10,'plate')];x.p.ban={units:[]};x.p.eco.buildings={house:20,barracks:1};x.p.eco.banClock=0;bodyEmpty(x.p);
   x.ps[1].garrison=[];bodyEmpty(x.ps[1]);const before=inventory(x);x.w.tickEconomy(x.p,0,{gold:1,pop:1,arms:1},x.p.eco,x.h);
   check(x.p.ban.units.length===0,'Existing troop armour enabled new ban');check(x.p.garrison.filter(u=>u.armour==='plate').reduce((n,u)=>n+u.count,0)===10,'Existing plate stripped');same(inventory(x),before,'Zero-time enrolment check changed kit');
  });

 } finally {if(had)globalThis.__ECON_CONFIG=old;else delete globalThis.__ECON_CONFIG;}
 return problems;
}
