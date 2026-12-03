import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {buildingModel,unitModel} from './models.js';
import {treadHeight} from './hoist-feet.js';
import {chosenLayout,workPlace,bankMount,hoistCycle} from './work-yards.js';
import {fieldRows,wheatWorkSpot} from './field-rows.js';
import {brushWheat} from './wheat-view.js';
import {villageJobs} from './village-jobs.js';
import {stationObject,settlementProp,trades,quarryFrame,quarryHoist,layoutNames} from './settlement.js';
import {keepNames,keepBounds} from './keep-yard.js';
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

const names={keep:'Keep',chapel:'Chapel',cathedral:'Cathedral',...Object.fromEntries(Object.entries(trades).map(([id,list])=>[id,list[0]])),market:'Market',storehouse:'Storehouse'};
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
let layout=url.searchParams.has('layout')?Number(url.searchParams.get('layout')==='2'):chosenLayout(id);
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
// The full-building view and close-up put the worker on the same mark used in town.
function jobScene(group,kind,building,level,winch=false){
  const b={x:0,z:0,angle:0,kind,level},look=unitModel('villager'),rig=look.anim.rig;
  const name=winch?'Walk':villageJobs[kind][0],clip=clipOf(rig,name),walking=name==='CarryWalk';
  const field=kind==='farm'||kind==='flax',place=field?wheatWorkSpot(b,fieldRows(b).length-1,1,1.8):workPlace(b);
  const yard=place&&(kind!=='quarry'||winch)?place:{
    x:kind==='woodcutter'?-3.60:kind==='keep'?1.1:3.28,z:kind==='woodcutter'?2.63:kind==='keep'?6.4:3.66,yaw:kind==='woodcutter'?-Math.PI/2:Math.PI
  };
  const root=new THREE.Group();group.add(root);
  root.position.set(yard.x,0,yard.z);root.rotation.y=yard.yaw;
  const bodies=[look.gear,look.cloth].map((g,i)=>{
    const o=new THREE.InstancedMesh(animGeometry(g,1),animMaterial(stoneMat),1);
    o.setColorAt(0,new THREE.Color(i?'#897754':'#ffffff'));o.castShadow=true;o.frustumCulled=false;
    o.customDepthMaterial=animDepthMaterial(false);root.add(o);return o;
  });
  const station=stationObject(kind,stoneMat);if(station)root.add(station);
  const prop=(n,x,y,z,h)=>{const g=settlementProp(n);if(g){const o=mesh(root,g,stoneMat,x,y,z);o.scale.setScalar(h);return o;}};
  if(!winch&&['quarry','mine','wyrdpit','clearer'].includes(kind)){
    const stone=mesh(root,new THREE.IcosahedronGeometry(.73,1),new THREE.MeshLambertMaterial({color:kind==='mine'?'#866244':kind==='wyrdpit'?'#709d94':'#88877a',flatShading:true}),-.04,.12,.97);
    stone.scale.set(1.12,.86,1);
  }else if(kind==='woodcutter'){
    const g=TREES?.birch.near[0]?.clone()?.scale(.80,.80,.80);
    if(g){
      const col=g.attributes.color,leaf=g.attributes.aLeaf,green=new THREE.Color('#81925d');
      for(let i=0;i<col.count;i++)if(leaf.getX(i))col.setXYZ(i,col.getX(i)*green.r,col.getY(i)*green.g,col.getZ(i)*green.b);
      mesh(root,g,stoneMat,.04,0,1.06).userData.ownedGeometry=true;
    }
  }else if(kind==='hunter')prop('BushBerries_1',.73,0,.95,.91);
  else if(kind==='builder'){
    const at=contact(look.gear,rig,'Hammer');
    cuboid(root,at.x,at.y*.5,at.z,.42,at.y,.40,'#684c35');cuboid(root,at.x,at.y-.04,at.z,1.3,.08,.28,'#997448');
  }
  const actor=new THREE.Object3D();
  const h=winch?1.75:1.16;
  target.set(yard.x,h,yard.z-.10);
  if(field)offset.set(3.80,1.82,2.18);
  else if(winch){target.set(bankMount.x,1.69,bankMount.z+1.0);offset.set(6.15,2.60,4.70);}
  else if(kind==='market')offset.set(-3.6,2.55,-4.8);
  else if(kind==='smelter'){target.set(yard.x,.96,yard.z-.38);offset.set(3.65,.93,1.91);}
  else if(kind==='woodcutter')offset.set(3.6,1.35,3.6);
  else offset.set(3.55,1.70,4.75);
  return t=>{
    let active=clip,clock=t;
    if(walking){
      // Carry a sack down the loading approach, turning at the apron and the stack.
      const speed=gaitSpeed(rig,'CarryWalk')||1.15,dist=t*speed%5.6,going=dist<2.8;
      actor.position.z=-(going?dist:5.6-dist);actor.rotation.y=going?Math.PI:0;
    }else if(winch){
      const cycle=hoistCycle(t);actor.rotation.y=cycle.yaw;
      active=cycle.moving?clip:clipOf(rig,'Idle');clock=t*.86*1.57/(gaitSpeed(rig,'Walk')||1.3);
      actor.position.y=treadHeight(rig,cycle.moving?'Walk':'Idle',clock,cycle.yaw);
    }
    actor.updateMatrix();
    for(const o of bodies){o.setMatrixAt(0,actor.matrix);o.instanceMatrix.needsUpdate=true;setClip(o.geometry,0,active,clock);o.geometry.attributes.aAnim.needsUpdate=true;}
    const phase=t*clip.fps/clip.frames;station?.userData.pose?.(phase,rig);
    if(kind==='farm')brushWheat(building.geometry,buildingModel('farm'+(level>1?'.2':'')),b,[{spot:place,phase}]);
  };
}
function panelWidth(){return Math.min(innerWidth*.40,document.querySelector('.panel').getBoundingClientRect().right+14);}
function frameCanvas(){
  if(comparing)camera.setViewOffset(innerWidth,innerHeight,-panelWidth()/2,0,innerWidth,innerHeight);
  else camera.clearViewOffset();
}
function compareBuildings(keys){
  const row=new THREE.Group();current.add(row);
  let width=0,top=0;
  for(const key of keys){
    const g=buildingModel(key,layout);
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
    scene.remove(current);current.traverse(o=>{if(o.userData.ownedGeometry)o.geometry.dispose();else if(o.isInstancedMesh){o.geometry.dispose();o.material.dispose();o.customDepthMaterial?.dispose();}else if(o.isMesh&&o.material!==stoneMat){o.geometry.dispose();o.material.dispose();}});
  }
  current=new THREE.Group();scene.add(current);selector.value=id;
  const motion=id in motions,levels=id==='keep'?5:id==='cathedral'?1:3;
  level=Math.max(1,Math.min(levels,Math.round(level)||1));
  if(layoutNames[id]?.length===1)layout=0;
  comparing=comparing&&!motion;frameCanvas();
  const ring=(id==='keep'||id==='job-keep')?keepBounds(level):null;
  for(const prop of backdrop.children){
    const {x,z}=prop.position;
    const inCourt=ring && x>ring[0].x-1 && x<ring[2].x+1 && z>ring[0].z-1 && z<ring[2].z+1;
    prop.visible=prop.geometry===ground || (comparing?z<-16:!inCourt);
  }
  $('compare').hidden=motion;$('compare').setAttribute('aria-pressed',String(comparing));
  $('compare').textContent=id==='cathedral'?(comparing?'Cathedral alone':'Compare with chapel'):(comparing?'Single level':'Compare levels');
  $('layouts').hidden=motion||layoutNames[id]?.length===1;
  if(!motion){$('layout').replaceChildren(...layoutNames[id].map((n,i)=>new Option(n,i)));$('layout').value=String(layout);}
  $('levels').hidden=motion||levels===1;$('pause').hidden=!motion;$('tiers').replaceChildren();
  $('tiers').classList.toggle('ranks',id==='keep');
  for(let i=1;i<=levels;i++){
    const b=document.createElement('button');b.textContent=id==='keep'?i+'  '+keepNames[i-1]:i;b.setAttribute('aria-pressed',String(!comparing&&i===level));b.onclick=()=>{comparing=false;level=i;rebuild();};$('tiers').append(b);
  }
  const job=id.startsWith('job-')?id.slice(4):({smith:'weaponsmith',saw:'carpenter',hoist:'quarry'})[id]||null;
  const key=job?({wyrdpit:'wyrd.working',builder:'carpenter',clearer:'quarry'}[job]||job):id;
  const stage=motion?(id==='hoist'?3:Math.min(level,3)):level;
  const chosen=motion?chosenLayout(key):layout;
  let g=buildingModel(stage===1&&key!=='keep'?key:key+'.'+stage,chosen);
  for(let l=stage-1;l>1&&!g;l--)g=buildingModel(key+'.'+l,chosen);
  g ||= buildingModel(key,chosen);
  if(!g)throw Error('Missing building '+key);
  const live=!comparing&&(motion||layout===chosenLayout(key));
  const bank=key==='quarry' && stage>=2 && chosen===1 && live;
  const building=mesh(current,job==='farm'?g.clone():bank?quarryFrame(g):g,stoneMat);
  if(job==='farm'){building.position.y=-.10;building.userData.ownedGeometry=true;}
  if(job==='flax')building.position.y=-.10;
  const wheel=bank?quarryHoist(stoneMat):null;if(wheel)current.add(wheel);
  g.computeBoundingBox();
  if(id==='keep'&&!comparing){
    const seat=g.userData.flagSeat,top=seat.y;
    cuboid(current,seat.x,top-.65,seat.z,.095,5.8,.095,'#574630');
    const cloth=new THREE.PlaneGeometry(2.61,1.22,8,2),p=cloth.attributes.position;
    for(let i=0;i<p.count;i++){
      const u=p.getX(i)+1.305;p.setXYZ(i,u,p.getY(i)-.12*u,Math.sin(u*2.2)*.17);
    }
    cloth.computeVertexNormals();mesh(current,cloth,new THREE.MeshLambertMaterial({color:'#883e39',side:THREE.DoubleSide}),seat.x,top+1.52,seat.z);
  }
  const h=g.boundingBox.max.y,w=g.boundingBox.max.x-g.boundingBox.min.x,d=g.boundingBox.max.z-g.boundingBox.min.z;
  if(comparing){
    const keys=id==='cathedral'?['chapel.3','cathedral']:Array.from({length:levels},(_,i)=>i===0&&id!=='keep'?id:id+'.'+(i+1));
    current.remove(building);compareBuildings(keys);frame=()=>{};
  }else{
    const showJob=job || (live && id!=='keep' && villageJobs[id]?id:null);
    const driving=bank && id!=='job-quarry';
    const animate=showJob?jobScene(current,showJob,building,stage,driving):null;
    frame=t=>{animate?.(t);wheel?.userData.pose(driving?t:0);};
    elapsed=0;paused=false;$('pause').hidden=!animate;$('pause').textContent='Pause motion';
    if(!motion){
      target.set(0,h*.38,.27);const r=Math.max(h*.81,w*.73,d*.74);offset.set(r*1.44,r*.99,r*2.13);
      if(id==='keep'){const top=Math.max(h,g.userData.flagSeat.y+2.33);target.y=top*.42;const r=Math.max(top*.88,w*.74,d*.76);offset.set(r*1.44,r*1.02,r*2.14);}
      if(id==='storehouse'||id==='weaponsmith'){target.z+=.72;offset.multiplyScalar(1.12);}
      if(id==='woodcutter'){target.set(-1.45,2.60,.75);offset.set(5.3,4.40,12.1);}
    }
  }
  if(id==='cathedral'){
    $('name').textContent=comparing?'Parish chapel and cathedral':'Cathedral';
    $('detail').textContent=comparing?'Fully upgraded chapel on the left · Both at the same scale':'Realm great work';
  }else{
    $('name').textContent=comparing?names[id]:motion?motions[id]:id==='keep'?keepNames[level-1]:layoutNames[id][layout];
    $('detail').textContent=comparing?'Levels 1–'+levels+' from left to right, at the same scale.':job?'Village work · '+(villageJobs[job][0]==='CarryWalk'?'carrying supplies':'at work'):motion?({smith:'Hot iron turns between blows.',saw:'A short offcut falls on the third pass.',hoist:'The worker turns the wheel to raise and lower a block of stone.'})[id]:(names[id]+' · Level '+level+' of '+levels);
  }
  $('status').textContent='Drag to orbit · Scroll to zoom';
  const query=new URLSearchParams(motion?{work:id}:{building:id,level});if(!motion&&layout!==chosenLayout(key))query.set('layout',layout?'2':'1');if(motion&&stage!==3)query.set('level',stage);if(comparing)query.set('compare','1');history.replaceState(null,'','?'+query);
  setCamera();document.body.dataset.ready=id;
}
$('layout').onchange=()=>{layout=Number($('layout').value);rebuild();};
selector.onchange=()=>{id=selector.value;layout=chosenLayout(id);rebuild();};
$('reset').onclick=setCamera;
$('compare').onclick=()=>{comparing=!comparing;rebuild();};
$('pause').onclick=()=>{paused=!paused;$('pause').textContent=paused?'Resume motion':'Pause motion';};
function size(){renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;frameCanvas();camera.updateProjectionMatrix();}
onresize=()=>{size();if(comparing)rebuild();};size();rebuild();let last=performance.now();
renderer.setAnimationLoop(now=>{
  if(!paused)elapsed+=Math.min(.08,(now-last)/1000);last=now;frame(elapsed);controls.update();renderer.render(scene,camera);
});
