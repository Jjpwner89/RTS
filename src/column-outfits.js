// Approved regiment issue shared by the game and roadside Muster. A weight is a relative share of the rank.
import { TYPES } from './battle.js';

const materials=['none','leather','mail','plate'];
const village=['village-farmer','villager-1','revised-3','villager-3'];
const levyPlate={'plate-2':50,'plate-1':30,'frontier-2':20};
const archerPlate={'frontier-2':6,'europe-2':2,'plate-1':2};
const trainedPlate={'plate-1':4,'europe-2':3,'field-4':2,'frontier-2':1};
const pools={
  levy:[village,{'revised-2':3,'leather-1':1,'leather-4':1,'leather-3':1},
    {'mail-4':6,'closed-3':3,'mail-3':1},levyPlate],
  bow:[village,{'retinue-1':7,'leather-4':3},
    {'mail-4':5,'mail-5':4,'watch-3':1},archerPlate],
  horse:[['none-3','none-2','none-1'],['leather-5','leather-1','revised-2'],
    {'mail-6':3,'mail-3':3,'mail-1':3,'mail-2':1},['plate-1','europe-2','plate-2']],
  veteran:[['none-2','none-3','militia-2'],{'leather-6':6,'revised-2':3,'leather-5':1},
    {'mail-2':6,'mail-6':3,'retinue-4':1},trainedPlate],
  heavyHorse:[['none-2','none-3','militia-2'],['leather-4','leather-6','revised-2'],
    ['mail-2','mail-4','retinue-4','mail-6'],['europe-2','plate-1','field-4']],
  serjeant:[null,null,{'retinue-4':5,'mail-2':3,'closed-3':2},
    {'field-4':5,'europe-2':3,'plate-1':2}],
  heavyFoot:[null,null,{'closed-3':4,'mail-2':3,'closed-6':3},
    {'europe-1':4,'field-4':3,'europe-2':2,'plate-3':1}],
  yeoman:[null,['leather-5','watch-3'],{'mail-6':6,'mail-1':3,'mail-4':1},archerPlate],
  guard:[['none-3','none-2','revised-3'],['leather-6','revised-2','leather-4'],
    ['mail-2','mail-3','closed-6','mail-6'],['closed-4','house-1','europe-2','closed-2']],
  knight:[null,null,['closed-1','mail-6','mail-2'],['retinue-5','closed-5','europe-3','plate-3']],
  company:[null,['leather-6','leather-4','revised-2'],null,['closed-2','revised-1','closed-4','plate-2']],
  north:[['scouts-1','militia-3','none-2'],['revised-2','leather-3','leather-5'],
    ['north-1','north-2','north-3','retinue-6'],['frontier-2','house-3','plate-1']],
  raider:[['outlaw-1','outlaw-3','militia-3'],['outlaw-2','watch-1','revised-2'],
    ['mail-4','mail-1','mail-5'],['frontier-2','plate-1','europe-2']],
  civilian:[['village-farmer','villager-1','villager-2','villager-3','revised-3','village-maiden']],
  priest:[['house-5','house-4','orders-2','wizard-1']],seer:[['scouts-2','scouts-3','wizard-2']],
  noble:[null,null,['lords-1','closed-1','mail-2'],['europe-3','house-1','closed-5','lords-2']],
  jarl:[null,null,['lords-3','north-2','north-3'],['house-3','frontier-2','europe-3']],
};
const low=['bare','ridingcap','bare','bowcap'],hide=['russet','ironhood','ridingcap','madder'],
  ring=['brim','rider','ironhood','quilt'],steel=['visor','brim','rider','armet'];
const heads={
  levy:[low,hide,['brim','rider','ironhood'],steel],bow:[low,['bowcap','ridingcap'],['brim','ironhood','peat'],steel],
  horse:[low,hide,['rider','quilt','brim'],['rider','visor','armet','warhat']],
  veteran:[low,hide,ring,['warhat','visor','armet','brim']],heavyHorse:[low,hide,ring,['warhat','visor','armet']],
  serjeant:[null,null,['klapp','warhat','brim'],['warhat','lightclose','klapp']],
  heavyFoot:[null,null,['warhat','visor','bevor'],['armet','bevor','hound','lightclose']],
  yeoman:[null,['ridingcap','peat'],['ridingcap','bowcap','ironhood'],['rider','visor','brim']],
  guard:[low,hide,['rider','warhat','brim','lightclose'],['warhat','lightclose','hound','armet']],
  knight:[null,null,['tower','rider','lightclose'],['ashsteel','armet','grand','hound']],
  company:[low,hide,ring,['hound','bellows','warhat','barred']],
  north:[['bare','quilt','ridingcap'],['russet','ironhood','quilt'],['fjord','maskmail','rider','ironhood'],['fjord','lightclose','rider']],
  raider:[['issued','quilt','bare'],['ridingcap','bare','quilt'],ring,steel],
  civilian:[['issued','issued','bare','issued','bare','issued']],priest:[['chapter','scholarhood','issued','issued']],
  seer:[['issued','issued','scholarhood']],noble:[null,null,ring,['armet','lightclose','grand','rider']],
  jarl:[null,null,['issued','maskmail','fjord'],['rider','fjord','lightclose']]
};
// Shares across different materials are cosmetic. The campaign tracks protection per regiment.
const issue={
  hiredband:{none:2,leather:1},sellsword:{leather:1},hiredxbow:{leather:1},hiredmaa:{plate:1},hiredlance:{plate:1},northhire:{leather:2,mail:3},
  axeman:{leather:1,mail:3},javelin:{none:3,leather:2},'north-spear':{leather:2,mail:3},'north-archer':{none:1,leather:3},
  'north-lightcav':{leather:3,mail:2},'north-knight':{mail:1,plate:3},'north-maa':{mail:3,plate:2},'north-lord':{mail:1,plate:2},'north-mage':{none:1}
};
const baselines={
  spear:['levy',['spear','polearm','spear']],sword:['levy',['sword','messer','falchion']],
  archer:['bow',['long-bow','recurve-bow']],crossbow:['bow',['crossbow']],
  lightcav:['horse',['spear']],cav:['heavyHorse',['sword','messer']],knight:['knight',['lance']],
  maa:['heavyFoot',['sword','warhammer','mace']],serjeant:['serjeant',['spear','halberd','polearm']],
  yeoman:['yeoman',['long-bow','recurve-bow']],household:['guard',['sword','warrior-sword','messer']],
  sellsword:['company',['messer','sword','falchion']],hiredmaa:['company',['mace','sword','warhammer']],
  hiredxbow:['company',['crossbow']],hiredlance:['knight',['lance']],hiredband:['raider',['messer','axe','falchion']],
  northhire:['north',['two-handed-axe','bardiche']],axeman:['north',['bardiche','two-handed-axe']],
  javelin:['north',['javelin']],bandit:['raider',['messer','axe','falchion']],militia:['levy',['spear']],
  folk:['civilian',['pitchfork','axe']],villager:['civilian',['empty']],mage:['priest',['wizard-staff','cleric-staff']],
  magelord:['priest',['cleric-staff','wizard-staff']],hero:['noble',['sword','warrior-sword']],lord:['noble',['sword']],lady:['noble',['sword']]
};
export const columns=[];
function add(group,key,title,profile,extra={}){
  const [usual,weapons]=baselines[key];
  columns.push({id:extra.id||key,group,key,title:title||TYPES[key]?.name,profile:profile||usual,weapons,...extra});
}
add('Levy infantry','spear','Levy spearmen');add('Levy infantry','sword','Levy swordsmen');
add('Levy archers','archer','Levy bowmen');add('Levy archers','crossbow','Levy crossbows');
add('Horse','lightcav','Levy cavalry');add('Horse','cav');add('Horse','knight');
add('Trained and household','spear','Veteran spearmen','veteran',{id:'veteran-spear'});
add('Trained and household','sword','Veteran swordsmen','veteran',{id:'veteran-sword'});
for(const key of ['serjeant','yeoman','maa','household'])add('Trained and household',key);
for(const key of ['hiredband','sellsword','hiredxbow','hiredmaa','hiredlance','northhire'])add('Mercenary companies',key);
for(const key of ['axeman','javelin'])add('Norrhold',key);
for(const [key,title] of [['spear','Northern spears'],['archer','Northern bows'],['lightcav','Northern riders'],['knight','Northern knights'],['maa','Northern heavy foot'],['mage','Hearth shamans and frost seers'],['lord','Northern jarls']])
  add('Norrhold',key,title,key==='mage'?'seer':key==='lord'?'jarl':'north',{id:'north-'+key});
for(const key of ['ladder','ram','mangonel','trebuchet'])
  columns.push({id:key,key,title:TYPES[key].name,group:'Siege crews',profile:'civilian',weapons:['empty']});
for(const key of ['wardog','giant'])
  columns.push({id:key,key,title:TYPES[key].name,group:'Norrhold',native:true});
add('Village and road','villager','Farmers and townsfolk');add('Village and road','folk','Village militia (armed townsfolk)');
add('Village and road','militia','Militia spearmen');add('Village and road','bandit');
add('Court and orders','hero','Captains in the field');add('Court and orders','lord','Lord in the field');
add('Court and orders','lady','Lady in the field');add('Court and orders','mage','Mages on foot');add('Court and orders','magelord','Mounted mages');
export function levelsFor(c){
  if(issue[c.id])return ['issued'];
  if(c.native)return ['none'];
  return materials.filter((_,i)=>pools[c.profile][i]);
}
export const issueName=c=>Object.keys(issue[c.id]||{}).map(l=>l==='none'?'unarmored':l).join(' and ');
function looksAt(c,level){
  const i=materials.indexOf(level),pool=pools[c.profile][i];
  const bodies=Array.isArray(pool)?pool.map(id=>[id,1]):Object.entries(pool);
  const helmets=heads[c.profile][i],total=bodies.reduce((sum,[,weight])=>sum+weight,0);
  const shields=c.profile==='north'?['shield-a','shield-b']:['guard','company','knight','noble','heavyFoot'].includes(c.profile)?['shield-d','shield-c','shield-f']:c.profile==='serjeant'?['shield-e','shield-c','shield-d']:['shield-a','shield-c','shield-b'];
  const wearsShield=!!(TYPES[c.key]?.shield||TYPES[c.key]?.kit?.shields||['lord','lady'].includes(c.key));
  return bodies.map(([outfit,weight],n)=>{
    const local=outfit.startsWith('village-');
    let helmet=local?'issued':helmets[n%helmets.length];
    if(c.key==='militia'&&n===1)helmet='madder';
    let trim=null;
    if(c.profile==='north'&&!['north-1','north-2','field-3','house-3','frontier-2','scouts-1','retinue-6'].includes(outfit))trim='pelt';
    if(c.profile==='yeoman'&&level==='mail')trim='bowmantle';
    if(c.profile==='bow'&&level==='mail'&&outfit==='watch-3')trim='mailsleeves';
    return {outfit,helmet,trim,armour:level,weight:weight/total,
      weapon:c.id==='north-maa'?['bardiche','two-handed-axe'][n%2]:c.weapons[n%c.weapons.length],
      shield:wearsShield,shieldType:wearsShield?shields[n%shields.length]:'issued',
      female:outfit==='village-maiden'||c.key==='lady'||(!local&&['household','villager','folk'].includes(c.key)&&n%2===1)};
  });
}
export function kitsFor(c,level){
  if(c.native)return [{outfit:'issued',helmet:'issued',weapon:'issued',armour:'none',shield:false,weight:1}];
  if(!levelsFor(c).includes(level))throw Error(c.id+' cannot wear '+level);
  if(c.profile==='noble'&&level==='plate'){
    const alternates=['brim','hound','bevor','lightclose'];
    return looksAt(c,level).flatMap((kit,n)=>[kit,{...kit,helmet:alternates[n]}]);
  }
  return issue[c.id]?Object.entries(issue[c.id]).flatMap(([material,share])=>looksAt(c,material).map(v=>({...v,weight:v.weight*share}))):looksAt(c,level);
}
// Smooth weighted round robin: common bodies recur across files, and rare looks
// keep their share without standing in a separate clump at the back.
export function distribute(slots,variants,shuffle=false){
  const groups=variants.map(()=>[]),credit=variants.map(()=>0),total=variants.reduce((n,v)=>n+v.weight,0);
  const places=slots.slice();
  if(shuffle)for(let i=places.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [places[i],places[j]]=[places[j],places[i]];
  }
  for(const slot of places){
    let best=0;
    for(let i=0;i<credit.length;i++){
      credit[i]+=variants[i].weight;
      if(credit[i]>credit[best]+1e-10)best=i;
    }
    credit[best]-=total;groups[best].push(slot);
  }
  return groups;
}
