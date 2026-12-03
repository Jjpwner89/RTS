import {retainHistoryDevelopment} from '../tools/wall-study/history.js';
import {retainedKeepTier} from './world/place-development.js';

export function developmentHistoryChecks(){
  const out=[];
  const house=(x,level=1)=>({kind:'house',x,z:30,level,angle:.3,style:2});
  const frame=(minute,pop,buildings,id='town')=>({minute,places:[{place:{id,name:id,eco:{pop,level:pop>=60?3:1,stock:{wood:17},buildings:{house:3}}},resources:{gold:90,food:25},walls:{length:10},layout:{v:2,keepLevel:1,buildings,nodes:[{x:90,z:20,tower:null},{x:100,z:20,tower:null}],pieces:[{a:0,b:1,material:'wood',gate:false,broken:true,paidCost:{wood:8}}],lanes:[{pts:[[0,0],[0,100]],width:6}],deposits:[{x:-50,z:80,kind:'rock'}]}}]});
  const early=frame(0,20,[house(30),house(50)]),grown=frame(15,65,[house(30),house(50),house(70)]),low=frame(30,10,[house(30),house(51),{kind:'bakery',x:50,z:30,level:1}]),rebuilt=frame(45,10,[house(51),house(50),house(70)]),future=frame(60,160,[house(30),house(51),house(50),house(70)]);
  low.places.push(frame(30,10,[house(30)],'other-town').places[0]);
  const raw={seed:73,history:[future,early,low,grown,rebuilt],events:[{event:'paid',cost:{wood:8}}],policy:{normalResources:true}},saved=JSON.stringify(raw),view=retainHistoryDevelopment(raw),at=m=>view.history.find(h=>h.minute===m).places[0].layout;
  if(JSON.stringify(raw)!==saved)out.push('historical presentation rewrote the archived data');
  if(at(0).buildings[0].level!==1||retainedKeepTier(at(0))!==1)out.push('a future tier leaked into the first snapshot');
  if(at(15).buildings.some(b=>b.level!==3)||retainedKeepTier(at(15))!==3)out.push('current growth thresholds were not applied to the observed snapshot');
  if(at(30).buildings[0].level!==3||retainedKeepTier(at(30))!==3)out.push('a surviving building or keep lost its attained tier after population fell');
  if(at(30).buildings[1].level!==1)out.push('a moved building inherited a tier from its former position');
  if(at(30).buildings[2].level!==1)out.push('a different building kind inherited the old building tier');
  if(at(45).buildings.some(b=>b.level!==1))out.push('a removed/rebuilt building inherited a tier across an intervening absence');
  if(retainedKeepTier(at(45))!==3||retainedKeepTier(at(60))!==5)out.push('keep history did not retain only the peak already observed');
  const other=view.history.find(h=>h.minute===30).places[1].layout;
  if(other.buildings[0].level!==1||retainedKeepTier(other)!==1)out.push('one town inherited another town’s tiers');
  if(retainedKeepTier(retainHistoryDevelopment({history:[early]}).history[0].places[0].layout)!==1)out.push('a separately loaded campaign inherited another run’s future');
  const withoutTiers=L=>{const copy=structuredClone(L);for(const key of ['keepLevel','keepShown','keepPeak','keepBought'])delete copy[key];for(const b of copy.buildings)delete b.level;return JSON.stringify(copy);};
  for(let i=0;i<raw.history.length;i++)for(let j=0;j<raw.history[i].places.length;j++){
    const original=raw.history[i].places[j],shown=view.history[i].places[j];
    if(original.layout===shown.layout||original.layout.buildings[0]===shown.layout.buildings[0])out.push('the presentation retained mutable archived layout objects');
    if(withoutTiers(original.layout)!==withoutTiers(shown.layout))out.push('historical tier retention changed geometry, materials, damage or invoices');
    if(original.place!==shown.place||original.resources!==shown.resources||original.walls!==shown.walls)out.push('historical presentation replaced raw economy or wall records');
  }
  if(view.events!==raw.events||view.policy!==raw.policy)out.push('historical presentation replaced raw campaign events or policy');
  if(JSON.stringify(retainHistoryDevelopment(view))!==JSON.stringify(view))out.push('historical tier retention is not repeatable');
  return out;
}
