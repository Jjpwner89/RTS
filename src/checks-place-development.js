import {layoutOf,rememberDevelopment,layPlace,remember,rebuild,grownLevels,keepLevelFor} from './world/places.js';
import {retainDevelopment,retainedKeepTier} from './world/place-development.js';
import {snapshot,loadGame} from './world/save.js';
import {arm,fromTown} from './world/holdings.js';
import {keepLevel,BUILDINGS} from './economy.js';
import {WorldView} from './world/worldview.js';
import {wallCleanupFixture} from './checks-wall-cleanup.js';
import {priceProject,beginWallProject,tickWalls} from './world/walling.js';
const sameBuilding=(a,b)=>a.kind===b.kind&&a.x===b.x&&a.z===b.z;
const lost=(before,after)=>before.buildings.filter(b=>after.buildings.some(q=>sameBuilding(b,q)&&(q.level||1)<(b.level||1)));

export function developmentEntitlementChecks(){
 const out=[],raw={buildings:[],keepPeak:5,keepBought:0},low={pop:20,level:1,buildings:{}};
 if(retainedKeepTier(raw)!==3)out.push('a population peak counted as an unbought great keep');
 retainDevelopment(raw,low);
 if(raw.keepBought!==0||raw.keepShown!==3)out.push('retention bought a great keep without population growth or a purchase');
 for(const fixed of [4,5]){
  const town={buildings:[],keepLevel:fixed,keepPeak:1,keepBought:0};grownLevels(town,low);
  if(town.keepBought!==0||town.keepLevel!==fixed)out.push('a fixed keep silently bought housing or changed tier');
 }
 const p={kind:'village',eco:{...low},mem:{keepLevel:1,keepShown:1,keepPeak:4,keepBought:1}};
 if(keepLevelFor(p)!==4)out.push('a stale fixed keep overrode its attained, paid tier');
 const L={buildings:[{kind:'house',x:30,z:0,level:1}],keepShown:1};
 retainDevelopment(L,{pop:100,level:3,buildings:{house:1}});
 retainDevelopment(L,low);
 if(retainedKeepTier(L)!==4||L.keepBought!==1||L.buildings[0].level!==3)out.push('existing abstract growth did not retain its attained tiers');
 return out;
}

export async function placeDevelopmentChecks(make,FACTIONS){
 const out=[],w=make(),p=w.pois.find(p=>p.owner>0&&p.eco?.buildings),e=p.eco;
 p.mem=structuredClone(layoutOf(p));e.pop=160;e.level=3;e.buildCd=10000;
 Object.assign(e.stock,{food:100000,wood:10000,stone:10000,spears:1000,shields:1000,bows:1000,swords:1000});
 // The ordinary campaign tick must remember an unvisited town BEFORE drafting.
 w.tickHoldings(0);
 const peak=structuredClone(layoutOf(p)),economy=JSON.stringify(e),gold=FACTIONS[p.owner].gold;
 if(retainedKeepTier(peak)!==5||peak.keepShown===undefined||peak.buildings.some(b=>!BUILDINGS[b.kind]?.hall&&!BUILDINGS[b.kind]?.great&&b.kind!=='keep'&&b.level!==3))out.push('an unvisited town failed to pin attained tiers');
 rememberDevelopment(p);
 if(JSON.stringify(e)!==economy||FACTIONS[p.owner].gold!==gold)out.push('recording tiers changed the abstract economy or treasury');
 const drafted=arm(e,Math.floor(e.pop)-20,12,'none').reduce((n,u)=>n+u.count,0);
 if(!drafted||e.pop>=30)out.push('the draft regression did not lower civilian population');
 const low=layoutOf(p);
 if(retainedKeepTier(low)!==5||lost(peak,low).length)out.push('drafting downgraded an existing keep or building');
 const saved=JSON.parse(JSON.stringify(snapshot(w))),loaded=loadGame(saved,w.hooks),q=loaded.pois.find(q=>q.id===p.id);
 if(retainedKeepTier(layoutOf(q))!==5||lost(peak,layoutOf(q)).length)out.push('save/load lost attained tiers');
 loaded.overseer=()=>FACTIONS[q.owner];
 const seen=loaded.viewTown(q);
 if(!seen||keepLevel(seen.town)!==5||lost(peak,remember(seen.town,0,loaded.time)).length)out.push('a read-only visit downgraded the town');
 const seenAgain=loaded.viewTown(q);
 if(!seenAgain||keepLevel(seenAgain.town)!==5)out.push('reopening the same place lost its keep tier');
 loaded.cede(q,0);
 if(!q.town||keepLevel(q.town)!==5||lost(peak,remember(q.town,0,loaded.time)).length)out.push('ownership transfer lost developed structures');
 loaded.stopRunning(q);
 if(retainedKeepTier(layoutOf(q))!==5||lost(peak,layoutOf(q)).length)out.push('returning to an abstract holding lost attained tiers');
 // Actual attained player tier is capped by purchases, even at a population peak of150.
 const t=loaded.home.town;t.keepPeak=5;t.keepBought=0;t.keepLevel=0;
 const originalPop=t.villagers.length;
 const unbought=remember(t,0,loaded.time),unboughtEco={...fromTown(t,{kept:1}),pop:20};
 if(unbought.keepShown!==3)out.push('remember stored potential population tier instead of the visible player keep');
 retainDevelopment(unbought,unboughtEco);
 if(unbought.keepBought||unbought.keepShown!==3||t.villagers.length!==originalPop)out.push('handing off an unbought player keep minted an upgrade or people');
 return out;
}

export async function developmentDuringWallsChecks(make,FACTIONS){
 const out=[],w=make(),F=wallCleanupFixture(),p=w.pois.find(p=>p.owner>0&&p.eco?.buildings),h=FACTIONS[p.owner];
 p.mem=structuredClone(F.base);p.kind='village';p.seed=F.p.seed;p.seat=undefined;p.wallManaged=true;
 Object.assign(p.eco,{pop:20,level:1,buildings:{house:1},stock:{wood:10000,stone:10000,food:100000},hungry:false,cold:false,walling:null});h.gold=10000;w.armies=[];
 const project=priceProject(F.project);if(!beginWallProject(w,h,p,project))return ['wall fixture failed to start'];
 const signature=p.eco.walling.signature,walls=JSON.stringify([p.mem.nodes,p.mem.pieces]);
 const context={wallsOf:()=>''};p.visible=true;const mapKey=WorldView.prototype.lookKey.call(context,p);
 p.eco.pop=100;p.eco.level=3;rememberDevelopment(p);
 if(JSON.stringify([p.mem.nodes,p.mem.pieces])!==walls||p.eco.walling.signature!==signature)out.push('development moved or repriced paid wall construction');
 if(WorldView.prototype.lookKey.call(context,p)===mapKey)out.push('the world map did not invalidate a changed tier');
 p.eco.pop=20;tickWalls(w,p,100000);
 if(p.eco.walling||p.eco.wallLast?.kind!=='ward')out.push('a tier change cancelled the paid wall job');
 if(retainedKeepTier(layoutOf(p))!==4||layoutOf(p).buildings[0].level!==3)out.push('wall completion overwrote attained development');
 return out;
}
