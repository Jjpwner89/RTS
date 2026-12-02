import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {buildingModel,unitModel} from './models.js';
import {wheatWorkSpot} from './field-rows.js';
import {brushWheat} from './wheat-view.js';
import {villageJobs} from './village-jobs.js';
import {smithAnvilModel,stationObject,settlementProp,keepNames,trades,quarryStudy,layoutNames} from './settlement.js';
import {TREES} from './nature.js';
import {animGeometry,animMaterial,animDepthMaterial,setClip,clipOf,poseOf,propSlots,gaitSpeed} from './anim.js';

const $=id=>document.getElementById(id);
const renderer=new THREE.WebGLRenderer({canvas:document.querySelector('canvas'),antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();scene.background=new THREE.Color('#b7bfb0');scene.fog=new THREE.FogExp2('#bcc5bc',.0055);
const camera=new THREE.PerspectiveCamera(36,1,.04,260), controls=new OrbitControls(camera,renderer.domElement);
controls.maxPolarAngle=Math.PI*.485;controls.enableDamping=true;controls.minDistance=1.55;controls.maxDistance=87;
scene.add(new THREE.HemisphereLight('#f2f6ff','#8d9075',1.73));
const sun=new THREE.DirectionalLight('#fff0d7',2.35);
sun.position.set(-22,34,18);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-22,right:22,top:27,bottom:-20,near:.2,far:100});sun.shadow.normalBias=.035;scene.add(sun);
const stoneMat=new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true});
const mesh=(group,geo,mat,x=0,y=0,z=0)=>{
  const o=new THREE.Mesh(geo,mat);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;group.add(o);return o;
};
const backdrop=new THREE.Group();scene.add(backdrop);
let seed=837;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const ground=new THREE.PlaneGeometry(190,190,100,100).rotateX(-Math.PI/2), colors=[], gp=ground.attributes.position;
for(let i=0;i<gp.count;i++){
  const x=gp.getX(i),z=gp.getZ(i),r=Math.hypot(x,z);
  gp.setY(i,Math.max(0,r-16)*.035*(Math.sin(x*.16)+Math.cos(z*.2))-.055);
  const k=THREE.MathUtils.clamp((r-6+Math.sin(z*.7)*.6)/9,0,1);
  const c=new THREE.Color('#a19370').lerp(new THREE.Color('#778364'),k).multiplyScalar(.95+rand()*.09);
  colors.push(c.r,c.g,c.b);
}
ground.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));ground.computeVertexNormals();const soil=new THREE.TextureLoader().load(new URL('../assets/textures/earth.jpg',import.meta.url).href);
soil.wrapS=soil.wrapT=THREE.RepeatWrapping;soil.repeat.set(72,72);soil.anisotropy=4;
const groundMat=stoneMat.clone();
groundMat.onBeforeCompile=shader=>{
  shader.uniforms.earthGrain={value:soil};
  shader.vertexShader='varying vec2 yardUV;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n yardUV=position.xz*.42;');
  shader.fragmentShader='varying vec2 yardUV; uniform sampler2D earthGrain;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb*=.80+.51*dot(texture2D(earthGrain,yardUV).rgb,vec3(.3,.5,.2));');
};
mesh(backdrop,ground,groundMat).castShadow=false;
for(let i=0;i<40&&TREES;i++){
  const kind=['oak','birch','pine','willow'][i%4],source=TREES[kind].near[i%TREES[kind].near.length],g=source.clone();
  const c=g.attributes.color,leaf=g.attributes.aLeaf,tint=new THREE.Color(['#718059','#7c8f62','#596a55','#7c876b'][i%4]);
  for(let v=0;v<c.count;v++)if(leaf.getX(v))c.setXYZ(v,c.getX(v)*tint.r,c.getY(v)*tint.g,c.getZ(v)*tint.b);
  const a=rand()*6.28,r=29+rand()*34;
  const o=mesh(backdrop,g,stoneMat,Math.cos(a)*r,-.25,Math.sin(a)*r);o.scale.setScalar(.72+rand()*.85);o.rotation.y=a;
}
for(let i=0;i<65;i++){
  const a=rand()*6.28,r=11+rand()*18;
  const g=settlementProp(['BushBerries_1','Rock_Moss_2','Plant_2','TreeStump_Moss','WoodLog_Moss'][i%5]);
  if(g){const o=mesh(backdrop,g,stoneMat,Math.cos(a)*r,-.02,Math.sin(a)*r);o.scale.setScalar(.42+rand()*.91);o.rotation.y=a;}
}

const names={keep:'Keep',...Object.fromEntries(Object.entries(trades).map(([id,list])=>[id,list[0]])),market:'Market',storehouse:'Storehouse'};
const proposals={smith:'Forge · draw out a billet',saw:'Carpenter · cut a board',hoist:'Quarry · treadwheel hoist'};
const jobChoices=Object.fromEntries(Object.entries(villageJobs).filter(([id])=>!['weaponsmith','carpenter'].includes(id)).map(([id,[,label]])=>['job-'+id,label]));
const motions={...proposals,...jobChoices};
const selector=$('building');
for(const [label,choices] of [['Buildings',names],['Work in motion',proposals],['Village jobs',jobChoices]]){
  const group=document.createElement('optgroup');group.label=label;
  for(const [key,label] of Object.entries(choices))group.append(new Option(label,key));
  selector.append(group);
}
const url=new URL(location.href), requested=url.searchParams.get('work')||url.searchParams.get('building');
let id=(requested in names||requested in motions)?requested:'keep',level=Number(url.searchParams.get('level'))||3;
let layout=url.searchParams.get('layout')==='2'?1:0;
let comparing=url.searchParams.get('compare')==='1',current,frame=()=>{},elapsed=0,paused=false,target=new THREE.Vector3(),offset=new THREE.Vector3();
function setCamera(){controls.target.copy(target);camera.position.copy(target).add(offset);controls.update();}
function cuboid(group,x,y,z,w,h,d,color) {
  const m=new THREE.MeshLambertMaterial({color});return mesh(group,new THREE.BoxGeometry(w,h,d),m,x,y,z);
}
// Find the working end from the same posed tool that is drawn in the villager's hand.
function contact(geo,rig,clipName){
  const clip=clipOf(rig,clipName),slot=propSlots()[clipName==='Saw'?'SAW':'HAMMER'],bones=geo.attributes.aBones,ids=[];
  for(let i=0;i<bones.count;i++)if(bones.getX(i)===slot)ids.push(i);
  let lowest={y:Infinity};
  for(let f=0;f<clip.frames;f++){
    const p=poseOf(geo,rig,clipName,'Idle',f,ids);
    for(const i of ids)if(p[3*i+1]<lowest.y)lowest={x:p[3*i],y:p[3*i+1],z:p[3*i+2],phase:f/clip.frames};
  }
  return lowest;
}
function workScene(group,mode){
  const forge=mode==='smith',look=unitModel('villager'),name=forge?'Hammer':'Saw',rig=look.anim.rig,clip=clipOf(rig,name);
  const hit=contact(look.gear,rig,name),turn=forge?.36:Math.PI,co=Math.cos(turn),sn=Math.sin(turn);
  const bx=forge?1.68:1.22,bz=forge?4.39:3.77,by=hit.y;
  const worker=new THREE.Object3D();worker.position.set(bx-co*hit.x-sn*hit.z,0,bz+sn*hit.x-co*hit.z);worker.rotation.y=turn;worker.updateMatrix();
  const actors=[look.gear,look.cloth].map((g,i)=>{
    const m=new THREE.InstancedMesh(animGeometry(g,1),animMaterial(stoneMat),1);
    m.setMatrixAt(0,worker.matrix);m.setColorAt(0,new THREE.Color(i?'#827651':'#ffffff'));
    m.customDepthMaterial=animDepthMaterial(false);m.castShadow=true;m.frustumCulled=false;group.add(m);return m;
  });
  // Use the actual contact height for the review fixture. A normal production anvil is part of the live smithy.
  const rigging=new THREE.Group();group.add(rigging);
  if(forge){const anvil=mesh(rigging,smithAnvilModel(),stoneMat,bx,by-.76,bz);anvil.rotation.y=turn;}
  else{
    cuboid(rigging,bx,by-.14,bz,2.2,.18,.45,'#91704a');
    for(const dx of [-1,1])cuboid(rigging,bx+dx*.73,(by-.23)/2,bz,.17,by-.23,.35,'#594633');
  }
  const billet=cuboid(rigging,bx,by-(forge?.04:.013),bz,forge?.44:1.44,.08,forge?.13:.27,forge?'#e48a47':'#c39760');
  let loose;
  if(!forge)loose=cuboid(rigging,bx-.13,by,bz,.25,.082,.27,'#c39760');
  const particles=[];
  for(let i=0;i<(forge?10:7);i++){
    const o=cuboid(rigging,bx,by,bz,.018,forge?.05:.022,.018,forge?'#ffcd76':'#ddbb86');
    particles.push(o);
  }
  const glow=new THREE.PointLight('#ff9c4e',0,2);glow.position.set(bx,by+.13,bz);rigging.add(glow);
  target.set(bx,1.32,bz);offset.set(forge?-2.42:-2.65,1.26,3.26);
  return t=>{
    const u=t/(clip.frames/clip.fps),phase=(u-hit.phase+1000)%1;
    for(const m of actors){setClip(m.geometry,0,clip,t);m.geometry.attributes.aAnim.needsUpdate=true;}
    const flash=Math.exp(-phase*(forge?24:12));
    if(forge){
      billet.material.emissive.setRGB(.43+flash*.56,.105+flash*.18,.019);
      glow.intensity=flash*1.5;
      billet.rotation.y=.13*Math.sin(2*Math.PI*Math.max(0,phase-.45)/.55);
    }else{
      const pass=((u-hit.phase+3000)%3)/3,drop=THREE.MathUtils.clamp((pass-.7)/.25,0,1);
      loose.position.set(bx-.18-drop*.2,by-.72*drop*drop,bz+drop*.1);
      loose.rotation.z=drop*1.17;billet.position.x=bx+.73;
    }
    particles.forEach((o,i)=>{
      const age=phase*(forge?2.2:1.12)-i*.016;o.visible=age>=0&&age<.47;
      if(!o.visible)return;
      const a=i*2.399,v=.4+(i%4)*.12;
      o.position.set(bx+Math.cos(a)*age*v,by+.017+(forge?1.3:.23)*age-2.9*age*age,bz+Math.sin(a)*age*v);
      o.rotation.z=i+age*4;
    });
  };
}
// A treadwheel provides its own gearing: one turn hauls the circumference of the small drum.
function hoistScene(group){
  const wheel=new THREE.Group(),axleY=1.81,radius=1.57,drum=.22;
  wheel.position.set(-.39,axleY,.4);group.add(wheel);
  const rod=(parent,a,b,width,color)=>{
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),v=end.clone().sub(start);
    const m=cuboid(parent,0,0,0,width,v.length(),width,color);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());
    m.position.copy(start.lerp(end,.5));return m;
  };
  const round=(parent,x,y,z,r,length,color,segments=16)=>{
    const m=mesh(parent,new THREE.CylinderGeometry(r,r,length,segments),new THREE.MeshLambertMaterial({color}),x,y,z);
    m.rotation.z=Math.PI/2;return m;
  };
  for(const x of [-1.38,.60]){
    for(const s of [-1,1])rod(group,[x,.12,.4+s*1.28],[x,axleY+.29,.4],.19,'#735238');
    cuboid(group,x,.1,.4,.35,.2,2.85,'#594734');
  }
  for(let n=0;n<30;n++){
    const a=n*Math.PI/15,b=(n+1)*Math.PI/15;
    const y=Math.cos(a)*radius,z=Math.sin(a)*radius;
    const nextY=Math.cos(b)*radius,nextZ=Math.sin(b)*radius;
    for(const x of [-.69,.69])rod(wheel,[x,y,z],[x,nextY,nextZ],.15,'#735136');
    const plank=cuboid(wheel,0,y,z,1.46,.114,.31,n%3?'#99734d':'#876343');
    plank.rotation.x=a;
    if(n%5===0){
      // Leave the near side open so the tread and the worker remain visible.
      rod(wheel,[-.69,0,0],[-.69,y,z],.15,'#75583e');
    }
  }
  round(wheel,0,0,0,.145,2.8,'#5c4531');
  round(wheel,1.33,0,0,drum,.61,'#796141');
  for(let i=0;i<7;i++)round(wheel,1.09+i*.075,0,0,drum+.02,.046,'#a28e67');
  for(const z of [-.88,2.03])rod(group,[1.01,.10,z],[1.01,3.87,.46],.24,'#755437');
  rod(group,[1.01,3.77,-.62],[1.01,4.23,3.08],.24,'#8e6845');
  rod(group,[1.01,1.8,.41],[1.01,4.13,2.59],.17,'#745237');
  round(group,1.01,3.81,.48,.2,.22,'#5a4c3c');
  round(group,1.01,4.16,2.97,.2,.22,'#5a4c3c');
  rod(group,[.97,axleY,.63],[.97,4.00,.5],.044,'#8e7b59');
  rod(group,[.97,4.00,.5],[.97,4.35,2.97],.044,'#8e7b59');
  const load=new THREE.Group();group.add(load);load.position.set(.97,.34,3.11);
  cuboid(load,0,0,0,.95,.50,.71,'#aaa18d');
  for(const x of [-.36,.36]){
    cuboid(load,x,-.013,0,.054,.53,.73,'#75674e');
    rod(load,[x,.25,0],[0,.58,0],.045,'#8e7b59');
  }
  const rope=cuboid(group,.97,2,3.11,.042,1,.042,'#8e7b59');
  const person=unitModel('villager'),rig=person.anim.rig,clip=clipOf(rig,'Walk'),rest=clipOf(rig,'Stand');
  const operator=[person.gear,person.cloth].map((g,i)=>{
    const m=new THREE.InstancedMesh(animGeometry(g,1),animMaterial(stoneMat),1);
    m.setColorAt(0,new THREE.Color(i?'#6e7153':'#fff'));m.frustumCulled=false;
    m.castShadow=true;m.customDepthMaterial=animDepthMaterial(false);group.add(m);return m;
  });
  target.set(.15,1.92,1.32);offset.set(7.31,2.59,6.17);
  const actor=new THREE.Object3D(),pace=gaitSpeed(rig,'Walk')||1.3;
  return t=>{
    const period=18,stage=t%period,travel=7.5,omega=.86,cap=omega*travel;
    const rise=stage<travel,fall=stage>=9&&stage<9+travel;
    const theta=rise?stage*omega:stage<9?cap:fall?(travel-(stage-9))*omega:0;
    wheel.rotation.x=theta;
    load.position.y=.34+drum*theta;
    const bottom=load.position.y+.58,top=4.16;
    rope.scale.y=top-bottom;rope.position.y=(top+bottom)/2;
    actor.position.set(-.39,axleY-Math.sqrt(radius*radius-.72*.72)+.095,1.12);
    actor.rotation.y=rise?0:fall?Math.PI:stage<9?(stage-travel)/1.5*Math.PI:(1-(stage-9-travel)/1.5)*Math.PI;
    actor.updateMatrix();
    for(const m of operator){
      m.setMatrixAt(0,actor.matrix);m.instanceMatrix.needsUpdate=true;
      setClip(m.geometry,0,rise||fall?clip:rest,(rise?stage:fall?stage-9:t)*omega*radius/pace);
      m.geometry.attributes.aAnim.needsUpdate=true;
    }
  };
}

// A review figure uses the same rig, tools, station and clip as a worker in town.
function jobScene(group,kind,field){
  const look=unitModel('villager'),rig=look.anim.rig,name=villageJobs[kind][0],clip=clipOf(rig,name);
  const bodies=[look.gear,look.cloth].map((g,i)=>{
    const o=new THREE.InstancedMesh(animGeometry(g,1),animMaterial(stoneMat),1);
    o.setColorAt(0,new THREE.Color(i?'#897754':'#ffffff'));o.castShadow=true;o.frustumCulled=false;
    o.customDepthMaterial=animDepthMaterial(false);group.add(o);return o;
  });
  const station=stationObject(kind,stoneMat);
  if(station)group.add(station);
  const prop=(n,x,y,z,h)=>{const g=settlementProp(n);if(g){const o=mesh(group,g,stoneMat,x,y,z);o.scale.setScalar(h);return o;}};
  if(['quarry','mine','wyrdpit','clearer'].includes(kind)){
    const stone=mesh(group,new THREE.IcosahedronGeometry(.60,1),new THREE.MeshLambertMaterial({color:kind==='mine'?'#866244':kind==='wyrdpit'?'#709d94':'#88877a',flatShading:true}),-.04,.16,.86);
    stone.scale.set(1.12,.86,1);
  }else if(kind==='woodcutter'){
    const trunk=mesh(group,new THREE.CylinderGeometry(.19,.26,2.24,9),new THREE.MeshLambertMaterial({color:'#675239'}),-.07,1.12,.75);
    for(const s of [-1,1]){const branch=cuboid(group,s*.15,1.83,.74,.10,.75,.12,'#675239');branch.rotation.z=-s*.49;}
    prop('WoodLog_Moss',1.30,.01,.01,.43);
  }else if(kind==='flax'){
    for(let row=0;row<3;row++){
      cuboid(group,-.05,.018,.65+row*.38,2.48,.065,.23,'#786041');
      if(row>0)for(let j=0;j<7;j++)prop('Wheat_3',-.96+j*.31,0,.66+row*.38,.68);
    }
  }else if(kind==='hunter')prop('BushBerries_1',.87,0,.55,.98);
  else if(kind==='builder'||kind==='armourer'){
    const at=contact(look.gear,rig,'Hammer');
    const colour=kind==='armourer'?'#656968':'#997448';
    cuboid(group,at.x,at.y*.5,at.z,.42,at.y,.40,'#684c35');
    cuboid(group,at.x,at.y-.04,at.z,kind==='armourer'?.50:1.3,.08,.28,colour);
  }
  const walking=name==='CarryWalk',actor=new THREE.Object3D();
  target.set(0,1.04,.31);offset.set(2.48,1.12,3.00);
  const plot={x:0,z:0,angle:0}, at=kind==='farm'?wheatWorkSpot(plot,3,1,1.8):null;
  if(at){
    actor.position.set(at.x,0,at.z);actor.rotation.y=at.yaw;
    target.set(at.x,.94,at.z-.43);offset.set(3.80,1.82,2.18);
  }
  if(walking){target.set(0,1,.17);offset.set(3.54,1.55,3.85);prop('Bags',1.50,0,.86,.67);}
  return t=>{
    if(walking){
      const radius=1.28,w=(gaitSpeed(rig,'CarryWalk')||1.15)/radius,a=t*w;
      actor.position.set(radius*Math.sin(a),0,radius*(Math.cos(a)-1));
      actor.rotation.y=a+Math.PI/2;
    }
    actor.updateMatrix();
    for(const o of bodies){o.setMatrixAt(0,actor.matrix);o.instanceMatrix.needsUpdate=true;setClip(o.geometry,0,clip,t);o.geometry.attributes.aAnim.needsUpdate=true;}
    const phase=t*clip.fps/clip.frames;
    station?.userData.pose?.(phase,rig);
    if(at)brushWheat(field.geometry,buildingModel('farm'),plot,[{spot:at,phase}]);
  };
}

function panelWidth(){return Math.min(innerWidth*.40,document.querySelector('.panel').getBoundingClientRect().right+14);}
function frameCanvas(){
  if(comparing)camera.setViewOffset(innerWidth,innerHeight,-panelWidth()/2,0,innerWidth,innerHeight);
  else camera.clearViewOffset();
}
function compareLevels(count){
  const row=new THREE.Group();current.add(row);
  let width=0,top=0;
  for(let i=1;i<=count;i++){
    const g=buildingModel(i===1&&id!=='keep'?id:id+'.'+i,layout);
    g.computeBoundingBox();
    const o=mesh(row,g,stoneMat);o.rotation.y=.29;
    const bounds=new THREE.Box3().setFromObject(o);
    o.position.x=width-bounds.min.x; width+=bounds.max.x-bounds.min.x+2.75;
    top=Math.max(top,bounds.max.y);
  }
  width-=2.75;row.position.x=-width/2;
  const scale=Math.min(1,52/width);row.scale.setScalar(scale);row.position.x*=scale;
  const halfHeight=Math.max(top*scale*.75,width*scale/(2*camera.aspect*(1-panelWidth()/innerWidth))*1.13);
  const distance=halfHeight/Math.tan(camera.fov*Math.PI/360);
  target.set(0,top*scale*.43,0);
  offset.set(0,distance*.32,Math.max(distance,distance*.96+5));
}

function rebuild(){
  if(current){
    scene.remove(current);current.traverse(o=>{if(o.userData.plantedField)o.geometry.dispose();else if(o.isInstancedMesh){o.geometry.dispose();o.material.dispose();o.customDepthMaterial?.dispose();}else if(o.isMesh&&o.material!==stoneMat){o.geometry.dispose();o.material.dispose();}});
  }
  current=new THREE.Group();scene.add(current);selector.value=id;
  const motion=id in motions,levels=id==='keep'?5:3;
  level=Math.max(1,Math.min(levels,Math.round(level)||1));
  comparing=comparing&&!motion;frameCanvas();
  for(const prop of backdrop.children)prop.visible=!comparing||prop.geometry===ground||prop.position.z<-16;
  $('compare').hidden=motion;$('compare').setAttribute('aria-pressed',String(comparing));
  $('compare').textContent=comparing?'Single level':'Compare levels';
  $('layouts').hidden=motion;
  if(!motion){$('layout').replaceChildren(...layoutNames[id].map((n,i)=>new Option(n,i)));$('layout').value=String(layout);}
  $('levels').hidden=motion;$('pause').hidden=!motion;$('tiers').replaceChildren();
  for(let i=1;i<=levels;i++){
    const b=document.createElement('button');b.textContent=i;b.setAttribute('aria-pressed',String(!comparing&&i===level));b.onclick=()=>{comparing=false;level=i;rebuild();};$('tiers').append(b);
  }
  const job=id.startsWith('job-')?id.slice(4):null;
  const key=job?({wyrdpit:'wyrd.working',builder:'carpenter',clearer:'quarry'}[job]||job):({smith:'weaponsmith',saw:'carpenter',hoist:'quarry'})[id]||id;
  const stage=job?1:motion?2:level;
  const g=id==='hoist'?quarryStudy():buildingModel(stage===1&&key!=='keep'?key:key+'.'+stage,motion?0:layout)||buildingModel(key);
  if(!g)throw Error('Missing building '+key);
  const building=mesh(current,job==='farm'?g.clone():g,stoneMat);
  if(job==='farm'){building.position.y=-.10;building.userData.plantedField=true;}
  else if(job){g.computeBoundingBox();building.position.set(-.7,0,-g.boundingBox.max.z-2.25);}
  if(id==='hoist')building.position.set(-2.42,0,-2.86);
  g.computeBoundingBox();
  if(id==='keep'&&!comparing){
    const top=g.boundingBox.max.y;
    cuboid(current,0,top-.65,0,.095,5.8,.095,'#574630');
    const cloth=new THREE.PlaneGeometry(2.61,1.22,8,2),p=cloth.attributes.position;
    for(let i=0;i<p.count;i++){
      const u=p.getX(i)+1.305;p.setXYZ(i,u,p.getY(i)-.12*u,Math.sin(u*2.2)*.17);
    }
    cloth.computeVertexNormals();mesh(current,cloth,new THREE.MeshLambertMaterial({color:'#883e39',side:THREE.DoubleSide}),0,top+1.52,0);
  }
  const h=g.boundingBox.max.y,w=g.boundingBox.max.x-g.boundingBox.min.x,d=g.boundingBox.max.z-g.boundingBox.min.z;
  if(comparing){
    current.remove(building);compareLevels(levels);frame=()=>{};
  }else if(motion){frame=job?jobScene(current,job,building):id==='hoist'?hoistScene(current):workScene(current,id);elapsed=0;paused=false;$('pause').textContent='Pause motion';}
  else{
    target.set(0,h*.42,0);const r=Math.max(h*.79,w*.71,d*.72);offset.set(r*1.57,r*.79,r*2.12);frame=()=>{};
  }
  $('name').textContent=comparing?names[id]:motion?motions[id]:id==='keep'?keepNames[level-1]:trades[id]?.[level-1]||names[id];
  $('detail').textContent=comparing?'Levels 1–'+levels+' from left to right, at the same scale.':job?'Village work · '+(villageJobs[job][0]==='CarryWalk'?'carrying supplies':'at work'):motion?({smith:'Hot iron turns between blows.',saw:'A short offcut falls on the third pass.',hoist:'The worker turns the wheel to raise and lower a block of stone.'})[id]:(names[id]+' · Level '+level+' of '+levels);
  $('status').textContent='Drag to orbit · Scroll to zoom';
  const query=new URLSearchParams(motion?{work:id}:{building:id,level});if(!motion&&layout)query.set('layout','2');if(comparing)query.set('compare','1');history.replaceState(null,'','?'+query);
  setCamera();document.body.dataset.ready=id;
}
$('layout').onchange=()=>{layout=Number($('layout').value);rebuild();};
selector.onchange=()=>{id=selector.value;rebuild();};
$('reset').onclick=setCamera;
$('compare').onclick=()=>{comparing=!comparing;rebuild();};
$('pause').onclick=()=>{paused=!paused;$('pause').textContent=paused?'Resume motion':'Pause motion';};
function size(){renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;frameCanvas();camera.updateProjectionMatrix();}
onresize=()=>{size();if(comparing)rebuild();};size();rebuild();let last=performance.now();
renderer.setAnimationLoop(now=>{
  if(!paused)elapsed+=Math.min(.08,(now-last)/1000);last=now;frame(elapsed);controls.update();renderer.render(scene,camera);
});
