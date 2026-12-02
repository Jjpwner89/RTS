import {hoistCycle} from './work-yards.js';
// A worker only plays a work loop while the economy has them at their task.
export const villageJobs={
  woodcutter:['Chop','Woodcutter · fell timber'],quarry:['Pickaxe','Quarry worker · cut stone'],
  mine:['Pickaxe','Iron miner · break ore'],wyrdpit:['Pickaxe','Wyrdstone miner · work the seam'],
  hunter:['Scout','Hunter · watch the treeline'],farm:['Hoe','Farmer · hoe the field'],flax:['PullFlax','Flax grower · pull stems'],
  carpenter:['Saw','Carpenter · saw a board'],bowyer:['Saw','Bowyer · cut a stave'],
  weaponsmith:['Hammer','Blacksmith · draw out a billet'],armourer:['Hammer','Armourer · shape plate'],
  ropemaker:['Twist','Ropemaker · lay flax cord'],smelter:['Bellows','Smelter · pump the bellows'],
  tanner:['Scrape','Tanner · scrape a hide'],mill:['Quern','Miller · turn the quern'],
  bakery:['Knead','Baker · knead dough'],stable:['Feed','Groom · fill the hay rack'],
  market:['Weigh','Merchant · weigh goods'],storehouse:['CarryWalk','Storehouse hauler · carry a sack'],
  keep:['CarryWalk','Keep porter · carry supplies'],builder:['Hammer','Builder · drive pegs'],clearer:['Pickaxe','Labourer · clear rubble']
};
export function jobClip(v,town){
  if(v.state==='build'&&v.site){
    if(v.site.state==='ruined')return 'Pickaxe';
    if(v.site.progress<town.delivered(v.site)-1e-6)return 'Hammer';
  }
  if(v.state!=='work'||!v.job||v.task?.kind==='haul')return null;
  if(v.task?.spot?.hoist && v.task.phase==='gather')return hoistCycle(v.job.hoistTime||0).moving?'Walk':'Idle';
  if(v.job.kind==='farm' && v.task?.spot && Math.hypot(v.x-v.task.spot.x,v.z-v.task.spot.z)>.12)return null;
  const gathering=v.job.B.gather && (v.task?.phase==='gather'||v.task?.phase==='tend');
  return gathering || (v.atDoor&&v.job.recipe) ? villageJobs[v.job.kind]?.[0] : null;
}
