// Shared skinned outfits for the roadside, the campaign and the battlefield.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { horseCoat, coatColour, horseTack, saddleBlanket } from './horse-tack.js';
import { prepare } from './anim.js';
import { unitModel, VILLAGE_DYES } from './models.js';

const meshes=new Map();
let catalog=null;
try {
  const [pack, distance] = await Promise.all(['muster-kits.glb','field-detail.glb'].map(file =>
    new GLTFLoader().loadAsync(new URL('../assets/' + file,import.meta.url).href)));
  for (const asset of [pack, distance]) asset.scene.traverse(node=>{if(node.isMesh)meshes.set(node.name,node.geometry);});
  // Three of the imported boards store the wooden face in the hardware mesh.
  // Separate it once per distance so rims, bosses and handles keep their own metal and leather.
  const wood = {a:[56,32,16], c:[38,22,12], e:[64,50,29]};
  for (const [letter, rgb] of Object.entries(wood)) {
    const key='shield-'+letter, original=meshes.get('prop_'+key);
    if (!original || meshes.has('paint_'+key)) continue;
    const c=original.attributes.color, ix=original.index, face=[], hardware=[];
    const painted=i=>Math.abs(c.getX(i)*255-rgb[0])<1 && Math.abs(c.getY(i)*255-rgb[1])<1 && Math.abs(c.getZ(i)*255-rgb[2])<1;
    for (let j=0; j<(ix?.count??c.count); j+=3) {
      const indices=[j,j+1,j+2].map(i=>ix?ix.getX(i):i);
      (indices.filter(painted).length>=2?face:hardware).push(...indices);
    }
    if (!face.length) continue;
    const panel=original.clone();
    panel.setIndex(face);
    panel.setAttribute('color',new THREE.Uint8BufferAttribute(new Uint8Array(c.count*3).fill(194),3,true));
    original.setIndex(hardware);
    meshes.set('paint_'+key,panel);
  }
  catalog=pack.parser.json.asset.extras;
} catch(error) {
  console.warn('Muster field kits could not load.',error);
}
export const kitsAvailable=!!catalog;
export const fieldPresets=catalog?.presets||{};
const villageBodies={'village-farmer':['villager','Village farmer'], 'village-maiden':['person_f_maiden','Village woman']};
export const outfitName=id=>villageBodies[id]?.[1]||catalog?.outfits[id]||id;
export const equipmentLabel=kit=>[catalog.helmets[kit.helmet]||(kit.helmet==='bare'?'Bareheaded':'Outfit headwear'),catalog.weapons[kit.weapon],kit.shield&&catalog.shields[kit.shieldType]].filter(Boolean).join(' · ');
const presetsFor=key=>Object.values(fieldPresets).filter(p=>p.unit===key);
const looks={
  line:['mail-2','mail-1','mail-4','frontier-1','leather-1','none-2','europe-2','plate-2'],
  sword:['leather-4','leather-1','leather-2','leather-6','mail-3','mail-5','frontier-3','europe-2','plate-1'],
  heavy:['europe-1','europe-2','europe-3','plate-1','plate-2','plate-3','captains-1','captains-3','mail-6','frontier-2'],
  horse:['europe-3','plate-2','europe-1','leather-5','mail-6','captains-3','frontier-3'],
  north:['north-1','north-2','north-3','scouts-1','frontier-2','mail-4'],
  outlaw:['outlaw-3','outlaw-1','outlaw-2','leather-3','militia-1','none-3'],
  levy:['militia-1','militia-2','militia-3','none-1','none-2','villager-1','villager-2','leather-1'],
  ranged:['leather-6','captains-2','leather-4','mail-4','mail-5','none-2','frontier-1'],
  caster:['wizard-1','wizard-2','wizard-3','orders-1','orders-2','orders-3']
};
const roles={
  spear:'line',serjeant:'line',sword:'sword',sellsword:'sword',maa:'heavy',hiredmaa:'heavy',household:'heavy',
  cav:'horse',knight:'horse',hiredlance:'horse',lightcav:'horse',northhire:'north',villager:'levy',axeman:'north',javelin:'north',
  bandit:'outlaw',hiredband:'outlaw',folk:'levy',militia:'levy',archer:'ranged',yeoman:'ranged',
  crossbow:'ranged',hiredxbow:'ranged',mage:'caster',magelord:'caster',hero:'heavy',lord:'heavy',lady:'heavy'
};
const shieldRoles=new Set(['spear','sword','maa','knight','serjeant','sellsword','hiredxbow','hiredmaa','hiredlance','household','cav','lord','lady','hero']);
const fieldHelmets=[
  ['brim','guildhat','russet'],['ridingcap','bowcap','quilt'],['fjord','maskmail','rider'],
  ['bevor','warhat','visor'],['hound','klapp','rider'],['tower','sugarloaf','armet'],['bellows','armet','bevor'],['grand','hound','barred'],['bretache','rider','maskmail'],['scholarhood','chapter','ironhood'],['chestnut','madder','peat']
];
export function helmetsInRank(key,kit){
  if(!kit.mixed||kit.outfit==='issued')return [kit.helmet];
  const role=roles[key];
  const primary=kit.helmet==='issued'?Object.values(fieldPresets).find(p=>p.outfit===kit.outfit)?.helmet:kit.helmet;
  const group=fieldHelmets.find(ids=>ids.includes(primary))||
    (['heavy','horse'].includes(role)?fieldHelmets[4]:['ranged','outlaw','levy'].includes(role)?fieldHelmets[1]:fieldHelmets[0]);
  return [...new Set([kit.helmet,...group])].slice(0,3);
}
export function outfitsInRank(kit){
  if(!kit.varied||kit.outfit==='issued')return [kit.outfit];
  const base=Object.values(fieldPresets).find(p=>p.outfit===kit.outfit)?.baseBody||kit.outfit;
  const family=base.split('-')[0]+'-';
  return [...new Set([kit.outfit,...Object.keys(catalog.outfits).filter(id=>id.startsWith(family)&&id!==base)])].slice(0,3);
}
const weapons={
  line:['spear','polearm','halberd'], levy:['spear','javelin','polearm','pitchfork'],
  sword:['sword','messer','falchion','mace','warhammer','axe','warrior-sword','rogue-dagger'],heavy:['warhammer','mace','axe','messer','sword','falchion','warrior-sword'],
  outlaw:['falchion','messer','axe','mace','rogue-dagger'],north:['bardiche','two-handed-axe','halberd'],
  horse:['lance','spear'],caster:['wizard-staff','cleric-staff']
};
export function optionsFor(key) {
  const role=roles[key];
  if(!role||!catalog)return null;
  return {
    outfits:[...new Set([...presetsFor(key).map(p=>p.outfit),...looks[role],...Object.keys(catalog.outfits)])]
      .map(id=>[id,catalog.outfits[id]]),
    recommended:new Set([...presetsFor(key).map(p=>p.outfit),...looks[role]]),
    helmets:[...Object.entries(catalog.helmets),['bare','No helmet']],
    shields:shieldRoles.has(key)?Object.entries(catalog.shields||{}):[],
    weapons:(['archer','yeoman'].includes(key)?['long-bow','recurve-bow']:
      ['crossbow','hiredxbow'].includes(key)?['crossbow']:key==='javelin'?['javelin','spear']:key==='lightcav'?['spear']:weapons[role]||[])
      .filter(id=>catalog.weapons[id]).map(id=>[id,catalog.weapons[id]])
  };
}
const storage='rts.muster.field-kits.v1';
function readSaved(){
  try{return JSON.parse(localStorage.getItem(storage))||{};}catch{return {};}
}
const chosen=readSaved();
export function choiceFor(key) {
  const options=optionsFor(key),preset=presetsFor(key)[0];
  const input=chosen[key]||preset||{};
  const valid=(items,id,fallback)=>items?.some(([option])=>id===option)?id:fallback;
  return {
    outfit:valid(options?.outfits,input.outfit,'issued'),helmet:valid(options?.helmets,input.helmet,'issued'),
    weapon:valid(options?.weapons,input.weapon,'issued'),
    shieldType:valid(options?.shields,input.shieldType,'issued'), mixed:input.mixed===true,varied:input.varied===true,
    armour:['none','leather','mail','plate'].includes(input.armour)?input.armour:undefined,
    fixedHelm:input.fixedHelm===true,shield:input.shield!==false,helm:Number.isInteger(input.helm)?input.helm:0
  };
}
export function saveChoice(key,kit) {
  Object.assign(chosen,readSaved(),{[key]:{...kit}});
  try { localStorage.setItem(storage,JSON.stringify(chosen));return true; }catch{return false;}
}

function combine(sources,anim) {
  const pos=[],colors=[],joints=[],weights=[],shifts=[],indices=[],mailUV=[];
  for(const [geo,accept,dye,coat] of sources) {
    if(!geo)continue;
    const a=geo.attributes,p=a.bind||a.position,bones=a.aBones||a._bones,w=a.aWeights||a._weights;
    const remap=new Map(),ix=geo.index;
    function vertex(i) {
      if(remap.has(i))return remap.get(i);
      const n=pos.length/3;remap.set(i,n);
      pos.push(p.getX(i),p.getY(i),p.getZ(i));
      const shade = coat != null && coatColour(coat,a,i);
      if(shade)colors.push(...shade);
      else colors.push(a.color.getX(i)*(dye?.r??1),a.color.getY(i)*(dye?.g??1),a.color.getZ(i)*(dye?.b??1));
      mailUV.push(a._mailuv?.getX(i)??-16384,a._mailuv?.getY(i)??-16384);
      for(let k=0;k<4;k++){
        joints.push(bones.getComponent(i,k));weights.push(Math.round(255*w.getComponent(i,k)));
        shifts.push(a.aShift?.getComponent(i,k)||0);
      }
      return n;
    }
    for(let j=0;j<(ix?.count??p.count);j+=3){
      const tri=ix?[ix.getX(j),ix.getX(j+1),ix.getX(j+2)]:[j,j+1,j+2];
      if(!accept||accept(tri,bones,p,a))indices.push(vertex(tri[0]),vertex(tri[1]),vertex(tri[2]));
    }
  }
  const geometry=new THREE.BufferGeometry();geometry.setIndex(indices);
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(mailUV,2));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setAttribute('_bones',new THREE.Uint8BufferAttribute(joints,4));
  if(shifts.some(Boolean))geometry.setAttribute('_shift',new THREE.Float32BufferAttribute(shifts,4));
  geometry.setAttribute('_weights',new THREE.Uint8BufferAttribute(weights,4,true));
  prepare(geometry,anim);geometry.computeVertexNormals();return geometry;
}
export const fieldGear = new THREE.MeshLambertMaterial({vertexColors:true, flatShading:true, side:THREE.DoubleSide});
export const fieldSurface = fieldGear.clone();
fieldGear.map = new THREE.TextureLoader().load(new URL('../assets/muster-mail.png',import.meta.url).href);
fieldGear.map.wrapS = fieldGear.map.wrapT = THREE.RepeatWrapping;
fieldGear.userData.ringWeave = true;
const recent=new Map();
export function musterLook(key,kit,native,face,field=false) {
  if(!catalog||!native?.anim||!kit||kit.outfit==='issued'||!roles[key])return native;
  const id=[field,key,native.gear.uuid,kit.outfit,kit.helmet,kit.weapon,kit.shield,kit.shieldType,kit.armour,kit.trim,kit.female].join('|');
  const cached=recent.get(id)?.deref();
  if(cached)return cached;
  const ranged=['archer','yeoman','crossbow','hiredxbow','lightcav','javelin'].includes(key);
  // Preserve the game's mounted and handheld equipment in its clip slots. A replacement
  // weapon occupies the right-hand prop frame. Shields and quivers use separate slots.
  const officer=['lord','lady','hero'].includes(key);
  function equipment(tri,b,p,attributes){
    // A mounted lord's bannerman has a separate displacement and sometimes a second skeleton.
    // Keep the complete second rider and his horse, banner and hands.
    if(officer&&tri.every(i=>Math.abs(attributes.aShift?.getX(i)||0)>.1))return key!=='hero';
    const slots=tri.map(i=>b.getX(i));
    if(kit.weapon!=='issued'){
      const replace=['long-bow','recurve-bow'].includes(kit.weapon)?[25,30,31]:kit.weapon==='crossbow'?[24,32,33]:[24];
      if(slots.every(j=>replace.includes(j)))return false;
    }
    if((!kit.shield||kit.shieldType!=='issued')&&slots.every(j=>j===26))return false;
    return slots.every(j=>j>=24)||slots.every(j=>j===11||j===15)||
      (ranged&&tri.every(i=>b.getX(i)===5&&p.getZ(i)<-.103));
  }
  const villageSource=villageBodies[kit.outfit]&&unitModel(villageBodies[kit.outfit][0]);
  const baseAnim=native.anim;
  const carry=['spear','polearm','halberd','pitchfork','javelin'].includes(kit.weapon)?'spear':
    ['sword','messer','falchion','warrior-sword'].includes(kit.weapon)?'sword':kit.weapon;
  const weapon = carry==='spear'||carry==='sword'||carry==='lance'||carry==='crossbow' ? carry :
    ['long-bow','recurve-bow'].includes(carry)?'bow':carry.includes('axe')||carry==='bardiche'?'axe':baseAnim.weapon;
  const walk = ['Walk','Road_Walk','Trail_Walk'][(kit.outfit.charCodeAt(0)+kit.outfit.charCodeAt(kit.outfit.length-1))%3];
  const anim = {...baseAnim, walk, rig:villageSource?.anim.rig || (kit.female ? 'female' : baseAnim.rig), carry, weapon, shield:kit.shield};
  const look={anim,fieldKit:true};
  const details=field ? [['near',''],['field','Light'],['far','Far']] : [['near',''],['light','Light']];
  for(const [detail,suffix] of details)for(const part of ['gear','cloth']){
    // The world map only needs the distant mesh. Build each distance on first use.
    Object.defineProperty(look,part+suffix,{configurable:true,get(){
      const prop = id => {
        const name='prop_'+id, bow=['long-bow','recurve-bow','crossbow'].includes(id);
        return meshes.get(name+(field&&suffix?'_'+detail:bow?'_near':''));
      };
      const tag='_'+detail+'_'+part;
      const body=meshes.get('body_'+kit.outfit+tag);
      if(!villageSource&&!body&&part==='gear')throw new Error('Missing field outfit '+kit.outfit+tag);
      const original=Object.values(fieldPresets).find(p=>p.outfit===kit.outfit);
      const helmet=kit.helmet==='issued'?(original?'helm_'+original.helmet:'issued_'+kit.outfit):'helm_'+kit.helmet;
      const female=key==='lady'||kit.female;
      const sources=[[body,female?(tri,b)=>!tri.every(i=>b.getX(i)===7):null],[native[part+suffix],equipment]];
      if (baseAnim.horse && part === 'gear') {
        const coat = horseCoat(kit.outfit);
        sources[1][3]=coat;
        const horse=meshes.get('riding_horse_'+(detail==='light'?'field':detail));
        if(horse){
          sources[1][1]=(tri,b,p,at)=>equipment(tri,b,p,at) &&
            !tri.every(i=>b.getX(i)>=128 && !at.aShift?.getX(i) &&
              (Math.abs(at.color.getX(i)-45/255)<.01 || Math.abs(at.color.getX(i)-5/255)<.004));
          sources.push([horse,null,null,coat]);
        }
        sources.push([horseTack(detail,coat)]);
      }
      if(baseAnim.horse && part==='cloth'){
        sources[1][1]=(tri,b,p,at)=>equipment(tri,b,p,at) &&
          !(saddleBlanket(tri,b,p) && tri.every(i=>!at.aShift?.getX(i)));
        sources.push([horseTack(detail,horseCoat(kit.outfit),true)]);
      }
      if(villageSource){
        const human=(tri,b)=>tri.every(i=>b.getX(i)<24);
        if(part==='gear'){
          const villageDye=new THREE.Color(VILLAGE_DYES[kit.outfit==='village-farmer'?1:3]);
          sources.push([villageSource['gear'+suffix],human],
            [villageSource['cloth'+suffix],human,villageDye]);
        }
        // Native hands and head are already part of the original villager.
        sources[1][1]=(tri,b,p,at)=>tri.every(j=>b.getX(j)>=24)&&equipment(tri,b,p,at);
      }
      const covered=['tower','hound','bevor','warhat','armet','bellows','klapp','sugarloaf','grand','barred','lightclose','ashsteel'];
      if(!villageSource&&female&&part==='gear'&&!covered.includes(kit.helmet==='issued'?original?.helmet:kit.helmet))sources.push([(face||native)[part+suffix],(tri,b,p,at)=>
        tri.every(i=>b.getX(i)===7&&!(Math.abs(at.aShift?.getX(i)||0)>.1)&&(kit.helmet==='bare'||p.getY(i)<1.766))]);
      if(kit.trim)sources.push([meshes.get('trim_'+kit.trim+tag)]);
      if(part==='gear')sources.push([!villageSource&&meshes.get(helmet+tag)],[prop(kit.weapon)], [kit.shield&&prop(kit.shieldType)]);
      if(part==='cloth'&&kit.shield)sources.push([meshes.get('paint_'+kit.shieldType+(field&&suffix?'_'+detail:''))]);
      const value=combine(sources,look.anim);
      Object.defineProperty(look,part+suffix,{value});
      return value;
    }});
  }
  recent.set(id,new WeakRef(look));return look;
}
