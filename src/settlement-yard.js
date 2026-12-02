import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {buildingModel,unitModel} from './models.js';
import {settlementProp,keepNames,trades} from './settlement.js';
import {TREES} from './nature.js';
import {animGeometry,animMaterial,animDepthMaterial,setClip,clipOf,poseOf,propSlots} from './anim.js';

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
const proposals={smith:'Forge · draw out a billet',saw:'Carpenter · cut a board'};
const selector=$('building');
for(const [label,choices] of [['Buildings',names],['Motion proposals',proposals]]){
  const group=document.createElement('optgroup');group.label=label;
  for(const [key,label] of Object.entries(choices))group.append(new Option(label,key));
  selector.append(group);
}
const url=new URL(location.href), requested=url.searchParams.get('work')||url.searchParams.get('building');
let id=(requested in names||requested in proposals)?requested:'keep',level=Number(url.searchParams.get('level'))||3;
let current,frame=()=>{},elapsed=0,paused=false,target=new THREE.Vector3(),offset=new THREE.Vector3();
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
  const hit=contact(look.gear,rig,name),turn=forge?-Math.PI*.5:Math.PI,co=Math.cos(turn),sn=Math.sin(turn);
  const bx=forge?1.68:1.22,bz=forge?3.73:3.77,by=hit.y;
  const worker=new THREE.Object3D();worker.position.set(bx-co*hit.x-sn*hit.z,0,bz+sn*hit.x-co*hit.z);worker.rotation.y=turn;worker.updateMatrix();
  const actors=[look.gear,look.cloth].map((g,i)=>{
    const m=new THREE.InstancedMesh(animGeometry(g,1),animMaterial(stoneMat),1);
    m.setMatrixAt(0,worker.matrix);m.setColorAt(0,new THREE.Color(i?'#827651':'#ffffff'));
    m.customDepthMaterial=animDepthMaterial(false);m.castShadow=true;m.frustumCulled=false;group.add(m);return m;
  });
  // Use the actual contact height for the review fixture. A normal production anvil is part of the live smithy.
  const rigging=new THREE.Group();group.add(rigging);
  cuboid(rigging,bx,by-.14,bz,forge?.89:2.2,.18,forge?.44:.45,forge?'#484b4a':'#91704a');
  for(const dx of [-1,1])cuboid(rigging,bx+dx*(forge?.24:.73),(by-.23)/2,bz,.17,by-.23,.35,'#594633');
  const billet=cuboid(rigging,bx,by-.013,bz,forge?.57:1.44,.08,forge?.13:.27,forge?'#e48a47':'#c39760');
  let loose;
  if(!forge)loose=cuboid(rigging,bx-.13,by,bz,.25,.082,.27,'#c39760');
  const particles=[];
  for(let i=0;i<(forge?10:7);i++){
    const o=cuboid(rigging,bx,by,bz,.018,forge?.05:.022,.018,forge?'#ffcd76':'#ddbb86');
    particles.push(o);
  }
  const glow=new THREE.PointLight('#ff9c4e',0,2);glow.position.set(bx,by+.13,bz);rigging.add(glow);
  target.set(bx,1.32,bz);offset.set(forge?2.76:-2.65,1.35,3.26);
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
function rebuild(){
  if(current){
    scene.remove(current);current.traverse(o=>{if(o.isInstancedMesh){o.geometry.dispose();o.material.dispose();o.customDepthMaterial?.dispose();}else if(o.isMesh&&o.material!==stoneMat){o.geometry.dispose();o.material.dispose();}});
  }
  current=new THREE.Group();scene.add(current);selector.value=id;
  const motion=id in proposals,levels=id==='keep'?5:3;
  level=Math.max(1,Math.min(levels,Math.round(level)||1));
  $('levels').hidden=motion;$('pause').hidden=!motion;$('tiers').replaceChildren();
  for(let i=1;i<=levels;i++){
    const b=document.createElement('button');b.textContent=i;b.setAttribute('aria-pressed',String(i===level));b.onclick=()=>{level=i;rebuild();};$('tiers').append(b);
  }
  const key=motion?(id==='smith'?'weaponsmith':'carpenter'):id;
  const stage=motion?2:level;
  const g=buildingModel(stage===1&&key!=='keep'?key:key+'.'+stage)||buildingModel(key);
  if(!g)throw Error('Missing building '+key);
  mesh(current,g,stoneMat);g.computeBoundingBox();
  if(id==='keep'){
    const top=g.boundingBox.max.y;
    cuboid(current,0,top-.65,0,.095,5.8,.095,'#574630');
    const cloth=new THREE.PlaneGeometry(2.61,1.22,8,2),p=cloth.attributes.position;
    for(let i=0;i<p.count;i++){
      const u=p.getX(i)+1.305;p.setXYZ(i,u,p.getY(i)-.12*u,Math.sin(u*2.2)*.17);
    }
    cloth.computeVertexNormals();mesh(current,cloth,new THREE.MeshLambertMaterial({color:'#883e39',side:THREE.DoubleSide}),0,top+1.52,0);
  }
  const h=g.boundingBox.max.y,w=g.boundingBox.max.x-g.boundingBox.min.x,d=g.boundingBox.max.z-g.boundingBox.min.z;
  if(motion){frame=workScene(current,id);elapsed=0;paused=false;$('pause').textContent='Pause motion';}
  else{
    target.set(0,h*.42,0);const r=Math.max(h*.79,w*.71,d*.72);offset.set(r*1.57,r*.79,r*2.12);frame=()=>{};
  }
  $('name').textContent=motion?proposals[id]:id==='keep'?keepNames[level-1]:trades[id]?.[level-1]||names[id];
  $('detail').textContent=motion?(id==='smith'?'Hot iron turns between blows.':'A short offcut falls on the third pass.'):(names[id]+' · Level '+level+' of '+levels);
  $('status').textContent='Drag to orbit · Scroll to zoom';
  const query=new URLSearchParams(motion?{work:id}:{building:id,level});history.replaceState(null,'','?'+query);
  setCamera();document.body.dataset.ready=id;
}
selector.onchange=()=>{id=selector.value;rebuild();};
$('reset').onclick=setCamera;
$('pause').onclick=()=>{paused=!paused;$('pause').textContent=paused?'Resume motion':'Pause motion';};
function size(){renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}
onresize=size;size();rebuild();let last=performance.now();
renderer.setAnimationLoop(now=>{
  if(!paused)elapsed+=Math.min(.08,(now-last)/1000);last=now;frame(elapsed);controls.update();renderer.render(scene,camera);
});
