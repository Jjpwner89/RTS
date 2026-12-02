// Outfit proposals for the roadside review. Unit keys, armour and weapons still
// belong to battle.js. Each column samples only the chosen material.
import { TYPES } from './battle.js';

const materials=['none','leather','mail','plate'];
const bodyPools={
  levy:[
    ['none-1','militia-1','none-3','revised-3'],
    ['revised-2','leather-1','leather-4','leather-3'],
    ['mail-4','mail-1','closed-3','mail-3'],
    ['plate-1','frontier-2','plate-2','europe-2']],
  bow:[
    ['none-2','militia-2','none-1'],['leather-4','retinue-1','watch-3'],
    ['mail-4','mail-5','mail-6'],['plate-1','europe-2','frontier-2']],
  horse:[
    ['none-3','none-2','none-1'],['leather-5','leather-1','revised-2'],
    ['mail-6','mail-3','mail-1'],['plate-1','europe-2','plate-2']],
  veteran:[
    ['none-2','none-3','militia-2'],['leather-4','leather-6','revised-2'],
    ['mail-2','mail-4','retinue-4','mail-6'],['europe-2','plate-1','field-4','frontier-2']],
  yeoman:[
    ['none-2','revised-3','militia-1'],['retinue-1','leather-5','watch-3','leather-4'],
    ['mail-4','mail-6','mail-5','mail-1'],['plate-1','europe-2','frontier-2']],
  guard:[
    ['none-3','none-2','revised-3'],['leather-6','revised-2','leather-4'],
    ['mail-2','mail-3','closed-6','mail-6'],['closed-4','house-1','europe-2','closed-2']],
  knight:[
    [],[],['closed-1','mail-6','mail-2'],['retinue-5','closed-5','europe-3','plate-3']],
  company:[
    ['outlaw-3','none-2','militia-2'],['leather-6','leather-4','revised-2'],
    ['closed-1','mail-2','frontier-3','mail-6'],['closed-2','revised-1','closed-4','plate-2']],
  north:[
    ['scouts-1','militia-3','none-2'],['revised-2','leather-3','leather-5'],
    ['north-1','north-2','north-3','retinue-6'],['frontier-2','house-3','plate-1']],
  raider:[
    ['outlaw-1','outlaw-3','militia-3'],['outlaw-2','watch-1','revised-2'],
    ['mail-4','mail-1','mail-5'],['frontier-2','plate-1','europe-2']],
  civilian:[['revised-3','villager-1','villager-2','villager-3']],
  priest:[['house-5','house-4','orders-2','wizard-1']],
  seer:[['scouts-2','scouts-3','wizard-2']],
  noble:[[],[],['lords-1','closed-1','mail-2'],['house-1','closed-5','europe-3']],
  jarl:[[],[],['lords-3','north-2','north-3'],['house-3','frontier-2','europe-3']],
};
const low=['bare','ridingcap','bowcap','bare'], hide=['russet','ironhood','ridingcap','madder'],
  ring=['brim','rider','ironhood','quilt'], steel=['visor','brim','rider','armet'];
const headPools={
  levy:[low,hide,ring,steel],bow:[low,['ridingcap','bowcap','ironhood'],['ridingcap','brim','ironhood'],steel],
  horse:[low,hide,['rider','quilt','brim'],['rider','visor','armet','warhat']],
  veteran:[low,hide,['brim','ironhood','rider','quilt'],['warhat','visor','armet','brim']],
  yeoman:[low,['bowcap','ridingcap','ironhood'],['ridingcap','bowcap','ironhood','brim'],['rider','visor','brim']],
  guard:[low,hide,['rider','warhat','brim','lightclose'],['warhat','lightclose','hound','armet']],
  knight:[[],[],['tower','rider','lightclose'],['ashsteel','armet','grand','hound']],
  company:[low,hide,['tower','lightclose','quilt','brim'],['hound','bellows','warhat','barred']],
  north:[['bare','quilt','ridingcap'],['russet','ironhood','quilt'],['fjord','maskmail','bretache','ironhood'],['bretache','fjord','lightclose']],
  raider:[['issued','quilt','bare'],['ridingcap','bare','quilt'],ring,steel],
  civilian:[['bare','issued','bare','ridingcap']],priest:[['chapter','scholarhood','issued','issued']],
  seer:[['issued','issued','scholarhood']],noble:[[],[],ring,['lightclose','armet','grand']],
  jarl:[[],[],['issued','maskmail','fjord'],['bretache','fjord','lightclose']]
};
const baselines={
  spear:['levy',['spear','polearm','spear']],sword:['levy',['sword','messer','falchion']],
  archer:['bow',['long-bow','recurve-bow']],crossbow:['bow',['crossbow']],
  lightcav:['horse',['spear','lance']],cav:['veteran',['sword','messer']],knight:['knight',['lance']],
  maa:['veteran',['sword','warhammer','mace']],serjeant:['veteran',['spear','halberd','polearm']],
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
add('Village and road','villager','Farmers and townsfolk');add('Village and road','folk');
add('Village and road','militia');add('Village and road','bandit');
add('Court and orders','hero','Captains in the field');add('Court and orders','lord','Lord in the field');
add('Court and orders','lady','Lady in the field');add('Court and orders','mage','Mages on foot');add('Court and orders','magelord','Mounted mages');
export function levelsFor(c){
  if(c.native)return ['none'];
  if(['knight','maa'].includes(c.key))return ['mail','plate'];
  return materials.filter((_,i)=>bodyPools[c.profile][i]?.length);
}
export function kitsFor(c,level){
  if(c.native)return [{outfit:'issued',helmet:'issued',weapon:'issued',armour:'none',shield:false}];
  const i=materials.indexOf(level);
  if(!levelsFor(c).includes(level))throw Error(c.id+' cannot wear '+level);
  const bodies=bodyPools[c.profile][i],heads=headPools[c.profile][i];
  const shields=c.profile==='north'?['shield-a','shield-b']:['guard','company','knight','noble'].includes(c.profile)?['shield-d','shield-c','shield-f']:['shield-a','shield-c','shield-b'];
  const wearsShield=!!(TYPES[c.key]?.shield||TYPES[c.key]?.kit?.shields||['lord','lady'].includes(c.key));
  return bodies.map((outfit,n)=>{
    let helmet=heads[n%heads.length];
    if(c.key==='militia'&&n===1)helmet='madder';
    const trim=c.profile==='north'&&!['north-1','north-2','field-3','house-3','frontier-2','scouts-1','retinue-6'].includes(outfit)?'pelt':
      c.profile==='yeoman'&&level==='mail'?'bowmantle':null;
    return {outfit,helmet,trim,armour:level,weapon:c.id==='north-maa'?['bardiche','two-handed-axe'][n%2]:c.weapons[n%c.weapons.length],
      shield:wearsShield,shieldType:wearsShield?shields[n%shields.length]:'issued',
      female:c.key==='lady'||(['household','villager','folk'].includes(c.key)&&n%2===1)};
  });
}
