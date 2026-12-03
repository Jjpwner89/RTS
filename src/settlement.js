// Ground-centred CC0 props baked from the village, dungeon and nature packs.
// A building, including its loose props, is one cached vertex-coloured mesh in town and on the map.
import * as THREE from 'three';
import { clipOf, boneOf } from './anim.js';
import {fairStall,bankMount,hoistCycle} from './work-yards.js';
import {wards} from './keep-yard.js';
export {keepNames} from './keep-yard.js';
import { villageJobs } from './village-jobs.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const library = new Map();
try {
  const gltf = await new GLTFLoader().loadAsync(new URL('../assets/settlement-props.glb', import.meta.url).href);
  gltf.scene.traverse(node => {
    if (!node.isMesh) return;
    const g=node.geometry.toNonIndexed(), c=g.getAttribute('color'), colors=[];
    for(let i=0;i<c.count;i++) colors.push(c.getX(i),c.getY(i),c.getZ(i));
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    g.computeVertexNormals();
    library.set(node.name,g);
  });
} catch(e) { console.warn('Settlement props could not load.',e); }
export const settlementProp = name => library.get(name);

// Linear vertex swatches sampled from the original settlement meshes in models.glb.
// The Sawmill and Blacksmith share one tile; the Stable and Bakery use the blue-green tile.
const swatch=(r,g,b)=>new THREE.Color(r/255,g/255,b/255);
const craft={
  wood:swatch(31,14,5), oak:swatch(54,24,8), cut:swatch(78,58,25), beam:swatch(31,14,5),
  iron:swatch(20,21,24),stone:swatch(45,54,59),shade:swatch(32,37,46),ashlar:swatch(53,61,64),
  plaster:swatch(88,83,47),dark:swatch(7,7,7),tile:swatch(30,5,3),thatch:swatch(110,80,24)
};
const rural={
  ...craft,wood:swatch(63,37,14),oak:swatch(96,62,25),cut:swatch(113,79,39),beam:swatch(50,29,11),
  stone:swatch(62,63,55),shade:swatch(48,49,43),ashlar:swatch(113,114,103),
  plaster:swatch(141,142,127),tile:swatch(112,25,15),thatch:swatch(96,62,25)
};
const teal={...craft,tile:swatch(4,25,30)};
const woodshed={...rural,tile:rural.wood};
const finishes={keep:rural,quarry:woodshed,woodcutter:woodshed,carpenter:craft,weaponsmith:craft,smelter:craft,stable:teal,bakery:teal};
const timberSwatches=new Map([
  [0x1f0e05,'wood'],[0x361808,'oak'],[0x120803,'beam'],
  [0x291510,'wood'],[0x180d0a,'beam']
]);
function painted(g, color) {
  if (g.index) g=g.toNonIndexed();
  g.deleteAttribute('uv');
  const c=new THREE.Color(color), rgb=new Float32Array(g.attributes.position.count*3);
  for(let i=0;i<rgb.length;i+=3){rgb[i]=c.r;rgb[i+1]=c.g;rgb[i+2]=c.b;}
  g.setAttribute('color',new THREE.BufferAttribute(rgb,3));
  g.computeVertexNormals(); return g;
}
class Yard {
  constructor(palette=rural){this.parts=[];this.palette=palette;}
  add(g,x,y,z){this.parts.push(g.translate(x,y,z));}
  box(x,y,z,w,h,d,c,angle=0){
    this.add(painted(new THREE.BoxGeometry(w,h,d),c).rotateY(angle),x,y,z);
  }
  shaft(x,y,z,top,bottom,h,c,n=12){
    this.add(painted(new THREE.CylinderGeometry(top,bottom,h,n),c),x,y+h/2,z);
  }
  stick(a,b,w,c,depth=w) {
    const p=new THREE.Vector3(...a), q=new THREE.Vector3(...b), v=q.clone().sub(p);
    const g=painted(new THREE.BoxGeometry(w,v.length(),depth),c);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize()));
    this.parts.push(g.translate(...p.lerp(q,.5).toArray()));
  }
  prop(name,x,y,z,h,angle=0){
    const g=settlementProp(name);
    if(!g)return;
    const piece=g.clone(),col=piece.attributes.color;
    if(!/Moss|Wheat|Pumpkin/.test(name)) for(let i=0;i<col.count;i++){
      const key=(Math.round(col.getX(i)*255)<<16)|(Math.round(col.getY(i)*255)<<8)|Math.round(col.getZ(i)*255);
      const dye=this.palette[timberSwatches.get(key)];
      if(dye)col.setXYZ(i,dye.r,dye.g,dye.b);
    }
    this.add(piece.scale(h,h,h).rotateY(angle),x,y,z);
  }
  // A roof plane laid from the eave up. The lip and staggered ends are visible at playing distance.
  roofPlane(lowerLeft,lowerRight,upperLeft,upperRight,c,shakes=false){
    const vertices=[],colors=[], mix=(p,q,t)=>p.clone().lerp(q,t);
    const [a,b,u,v]=[lowerLeft,lowerRight,upperLeft,upperRight].map(p=>new THREE.Vector3(...p));
    const outward=b.clone().sub(a).cross(u.clone().sub(a)).normalize();
    const rows=Math.max(3,Math.round(a.distanceTo(u)/(shakes?.37:.42)));
    const columns=Math.max(2,Math.round(a.distanceTo(b)/(shakes?.28:.43)));
    const vertex=(point,dye,light)=>{vertices.push(point.x,point.y,point.z);colors.push(dye.r*light,dye.g*light,dye.b*light);};
    // A dark deck closes the gaps where two hand-laid shingles meet.
    for(const point of [a,b,v,a,v,u])vertex(point.clone().addScaledVector(outward,-.025),c,.75);
    for(let row=0;row<rows;row++){
      const low=mix(a,u,row/rows),end=mix(b,v,row/rows),high=mix(a,u,(row+1)/rows),far=mix(b,v,(row+1)/rows);
      for(let col=row%2?-.5:0;col<columns;col++){
        const l=Math.max(0,col/columns),r=Math.min(1,(col+1)/columns);
        const grain=Math.sin((row+1)*78.233+(col+2)*32.71);
        const p=mix(low,end,l),q=mix(low,end,r),bl=p.clone(),br=q.clone();
        const lip=.031+.009*grain;p.addScaledVector(outward,lip);q.addScaledVector(outward,lip);
        const ti=mix(high,far,l),tj=mix(high,far,r);
        const tone=1+grain*(shakes?.074:.035);
        for(const point of [p,q,tj,p,tj,ti])vertex(point,c,tone);
        for(const point of [bl,br,q,bl,q,p])vertex(point,c,tone*.76);
      }
    }
    const g=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(vertices,3)).setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    g.computeVertexNormals();this.parts.push(g);
  }
  // Long ridge along z. Exposed rafter feet and oversailing verge boards echo the old village roofs.
  gable(x,y,z,w,d,h,c,shakes=false){
    const {beam,wood,plaster}=this.palette, left=x-w/2,right=x+w/2,back=z-d/2,front=z+d/2,ridge=y+h;
    this.roofPlane([left,y,back],[left,y,front],[x,ridge,back],[x,ridge,front],c,shakes);
    this.roofPlane([right,y,front],[right,y,back],[x,ridge,front],[x,ridge,back],c,shakes);
    this.box(x,ridge+.035,z,.15,.14,d+.21,wood);
    for(const side of [-1,1]){
      const edge=x+side*(w/2-.06);
      this.box(edge,y-.07,z,.14,.2,d+.12,beam);
      for(let i=0;i<=5;i++){
        const rz=back+.15+i*(d-.30)/5;
        this.stick([edge+side*.04,y-.105,rz],[edge-side*.39,y-.11+.78*h/w,rz],.105,wood);
      }
    }
    for(const s of [-1,1]){
      const f=z+s*(d/2-.12);
      const pts=[[left+.015,y-.06,f],[right-.015,y-.06,f],[x,ridge-.006,f]];
      if(s<0)pts.reverse();
      const geo=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(pts.flat(),3));
      this.parts.push(painted(geo,shakes?wood:plaster));
      if(shakes)for(const side of [-1,1])for(let i=1;i<=3;i++){
        const height=h*(1-i/4)-.12;
        this.box(x+side*i*w/8,y+height/2,f+s*.034,.055,height,.081,beam);
      }
      this.box(x,y+.035,f+s*.035,w-.21,.16,.13,beam);
      this.box(x,y+h/2,f+s*.035,.13,h,.15,beam);
      for(const sign of [-1,1]){
        this.stick([x+sign*w/2,y-.03,f+s*.14],[x-sign*.075,ridge+.13,f+s*.14],.16,wood);
      }
    }
  }
  // The outer edge is supported on posts; the high edge bears on the old range.
  leanTo(inner,outer,z,d,high,low,c,shakes=false){
    const {beam,wood,stone}=this.palette,back=z-d/2,front=z+d/2;
    const ends=outer>inner?[front,back]:[back,front];
    this.roofPlane([outer,low,ends[0]],[outer,low,ends[1]],[inner,high,ends[0]],[inner,high,ends[1]],c,shakes);
    this.box(outer,low-.09,z,.16,.19,d+.12,beam);
    this.box(inner,high-.08,z,.14,.20,d,beam);
    const sx=outer+Math.sign(inner-outer)*.16;
    for(const f of [back+.2,front-.2]){
      this.box(sx,.12,f,.32,.24,.32,stone);
      this.box(sx,low/2,f,.19,low,.19,beam);
      this.stick([sx,low-.67,f],[sx+Math.sign(inner-outer)*.59,low-.15,f],.13,wood);
    }
    for(let r=0;r<=5;r++){
      const p=back+r*d/5;
      this.stick([inner,high-.105,p],[outer,low-.105,p],r%5===0 ? .16 : .095,wood);
    }
  }
  // A wagon or windlass wheel runs in the yz plane, with the axle along x.
  wheel(x,y,z,r,spokes=8){
    const {wood,beam,oak,iron}=this.palette;
    const point=(a,radius)=>[x,y+Math.cos(a)*radius,z+Math.sin(a)*radius];
    for(let i=0;i<spokes*2;i++){
      const a=Math.PI*i/spokes,b=Math.PI*(i+1)/spokes;
      this.stick(point(a,r),point(b,r),r*.15,wood,r*.19);
      if(i%2===0)this.stick(point(a,r*.15),point(a,r*.94),r*.12,oak);
    }
    this.add(painted(new THREE.CylinderGeometry(r*.21,r*.21,r*.37,8),beam).rotateZ(Math.PI/2),x,y,z);
    for(const s of [-1,1])this.add(painted(new THREE.CylinderGeometry(r*.088,r*.088,.055,8),iron).rotateZ(Math.PI/2),x+s*r*.20,y,z);
  }
  roundMasonry(x,base,z,bottom,top,h){
    const {stone,shade}=this.palette,steps=12,rows=Math.max(2,Math.ceil(h/.56));
    this.shaft(x,base,z,top,bottom,h,shade,steps);
    const pos=[],rgb=[];
    const point=(s,along,t)=>{
      const a=s*2*Math.PI/steps,b=(s+1)*2*Math.PI/steps,r=bottom+(top-bottom)*t+.018;
      return [x+r*(Math.sin(a)*(1-along)+Math.sin(b)*along),base+t*h,z+r*(Math.cos(a)*(1-along)+Math.cos(b)*along)];
    };
    for(let j=0;j<rows;j++)for(let s=0;s<steps;s++){
      const seams=j%2?[0,.5,1]:[0,1];
      for(let k=1;k<seams.length;k++){
        const l=seams[k-1]+.009,r=seams[k]-.009,lo=(j+.017)/rows,hi=(j+.985)/rows;
        const a=point(s,l,lo),b=point(s,r,lo),c=point(s,r,hi),d=point(s,l,hi);
        pos.push(...a,...b,...c,...a,...c,...d);
        const tone=.95+.066*Math.sin(23*s+19*j+k);
        for(let i=0;i<6;i++)rgb.push(stone.r*tone,stone.g*tone,stone.b*tone);
      }
    }
    const g=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(pos,3)).setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    g.computeVertexNormals();this.parts.push(g);
  }
  turretRoof(x,y,z,r,h,c){
    const {beam,iron}=this.palette, rows=Math.max(5,Math.round(h/.38));
    this.shaft(x,y-.13,z,r,r-.11,.16,beam,12);
    for(let j=0;j<rows;j++){
      const t=j/rows,next=(j+1)/rows;
      const dye=c.clone().multiplyScalar([1,.967,1.023,.987][j%4]);
      this.shaft(x,y+h*t,z,Math.max(.055,r*(1-next)),r*(1-t)+.02,h/rows+.012,dye,12);
    }
    this.shaft(x,y+h,z,.025,.08,.29,iron,7);
  }
  // All four slopes share the same tile courses as the roofs below the curtain.
  roof(x,y,z,w,d,h,c,hip=.55){
    const front=z+d/2,back=z-d/2,half=w/2,ridge=half*(1-hip);
    const lower=[[x-half,y,front],[x+half,y,front],[x+half,y,back],[x-half,y,back]];
    const upper=[[x-ridge,y+h,z],[x+ridge,y+h,z],[x+ridge,y+h,z],[x-ridge,y+h,z]];
    for(let i=0;i<4;i++){
      const next=(i+1)%4;
      this.roofPlane(lower[i],lower[next],upper[i],upper[next],c,c===this.palette.thatch);
      this.stick(lower[i],upper[i],.12,c);
    }
    this.box(x,y-.06,z,w,.16,d,this.palette.beam);
    this.box(x,y+h+.03,z,ridge*2+.15,.14,.16,c);
  }
  corbels(x,y,z,w,d){
    const {shade,ashlar}=this.palette;
    for(const s of [-1,1]){
      for(let i=0;i<=6;i++){
        const px=x+w*(i/6-.5);
        this.box(px,y-.33,z+s*(d/2+.075),.39,.62,.34,shade);
        this.box(px,y-.17,z+s*(d/2+.16),.48,.32,.42,ashlar);
      }
      for(let j=1;j<5;j++){
        const pz=z+d*(j/5-.5);
        this.box(x+s*(w/2+.075),y-.33,pz,.34,.62,.39,shade);
        this.box(x+s*(w/2+.16),y-.17,pz,.42,.32,.48,ashlar);
      }
    }
  }
  steps(x,z,width,number,rise=.24,run=.32){
    const {shade}=this.palette;
    for(let i=0;i<number;i++){const h=(number-i)*rise;this.box(x,h/2,z+i*run,width,h,run+.03,shade);}
  }
  door(x,y,z,w,h) {
    const {dark,wood,beam,iron,ashlar,stone}=this.palette;
    this.box(x,y+h*.46,z,w,h*.92,.14,dark);
    this.box(x,y+h*.44,z+.085,w*.77,h*.88,.09,wood);
    for(let i=1;i<5;i++)this.box(x+w*(i/5-.5)*.8,y+h*.43,z+.14,.035,h*.8,.03,beam);
    for(const t of [.22,.67])this.box(x,y+h*t,z+.16,w*.78,.11,.045,iron);
    for(const side of [-1,1])this.box(x+side*w*.52,y+h*.44,z,w*.12,h*.9,.35,ashlar);
    for(let i=0;i<9;i++){
      const a=(i+.5)*Math.PI/9;
      this.add(painted(new THREE.BoxGeometry(w*.21,w*.15,.37),i%3===0?stone:ashlar).rotateZ(a-Math.PI/2),x+Math.cos(a)*w*.53,y+h*.87+Math.sin(a)*w*.44,z);
    }
  }
  chimney(x,z,base,h) {
    const {shade,ashlar,dark}=this.palette;
    this.box(x,base+h/2,z,.76,h,.81,shade);
    for(let i=0;i<3;i++)this.box(x,base+h-.3+i*.13,z,.84+i*.045,.1,.88+i*.04,ashlar);
    this.box(x,base+h+.035,z,.52,.09,.55,dark);
  }
  window(x,y,z,w,h,rot=0) {
    const {ashlar,dark,stone,shade}=this.palette;
    const W=(dx,dy,dz,a,b,d,c)=>this.box(x+dx*Math.cos(rot)+dz*Math.sin(rot),y+dy,z-dx*Math.sin(rot)+dz*Math.cos(rot),a,b,d,c,rot);
    W(0,0,0,w+.18,h+.17,.17,ashlar);W(0,0,.11,w,h,.10,dark);W(0,0,.19,.08,h,.08,stone);
    W(0,h*.16,.15,w,.09,.1,stone);W(0,-h*.54,.06,w+.35,.17,.36,shade);
  }
  framing(x,y,z,w,d,h) {
    const {plaster,beam,wood}=this.palette;
    this.box(x,y+h/2,z,w,h,d,plaster);
    for(const sign of [-1,1]){
      const f=z+sign*(d/2+.035), s=x+sign*(w/2+.035);
      for(let i=0;i<=4;i++){
        const px=x+w*(i/4-.5);
        this.box(px,y+h/2,f,.18,h,.18,beam);
        if(i<4) this.stick([px,y+.16,f],[px+w/4,y+h-.15,f],.15,wood);
      }
      for(let j=0;j<=2;j++){
        const pz=z+d*(j/2-.5); this.box(s,y+h/2,pz,.16,h,.16,beam);
        if(j<2)this.stick([s,y+.1,pz],[s,y+h-.1,pz+d/2],.14,wood);
      }
    }
    this.box(x,y+.08,z,w+.22,.22,d+.22,beam);
    this.box(x,y+h-.08,z,w+.22,.22,d+.22,beam);
  }
  walls(x,z,w,d,h) {
    const {stone,shade,ashlar}=this.palette;
    this.box(x,h/2,z,w,h,d,stone);
    this.box(x,.37,z,w+.52,.74,d+.52,shade);
    // Thin stone faces share the structural wall underneath. The bond continues around all four sides.
    const pts=[],rgb=[],mortar=new THREE.Color(stone), rows=Math.ceil(h/.49);
    for(let face=0;face<4;face++){
      const horizontal=face%2===0,length=horizontal?w:d,sign=face<2?1:-1;
      const origin=horizontal?z+sign*(d/2+.012):x+sign*(w/2+.012);
      const vertex=(u,v)=>horizontal?[x+u,v,origin]:[origin,v,z+u];
      for(let j=0;j<rows;j++){
        const cells=Math.ceil(length/.98),dy=h/rows,step=length/cells;
        for(let i=j%2?-.5:0;i<cells;i++){
          const left=Math.max(-length/2,-length/2+i*step)+.012,right=Math.min(length/2,-length/2+(i+1)*step)-.012;
          const a=vertex(left,j*dy+.013),b=vertex(right,j*dy+.013),c=vertex(right,(j+1)*dy-.012),e=vertex(left,(j+1)*dy-.012);
          if(face===0||face===3)pts.push(...a,...b,...c,...a,...c,...e);else pts.push(...a,...c,...b,...a,...e,...c);
          const grain=Math.sin(i*78.233+j*12.9898+face*17.1)*43758.5453, shade=.87+.19*(grain-Math.floor(grain));
          for(let k=0;k<6;k++)rgb.push(mortar.r*shade,mortar.g*shade,mortar.b*shade);
        }
      }
    }
    const facing=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(pts,3)).setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    facing.computeVertexNormals();this.parts.push(facing);
    this.box(x,h-.16,z,w+.36,.33,d+.36,ashlar);
  }
  parapet(x,y,z,w,d) {
    const {stone,ashlar}=this.palette;
    for(const s of [-1,1]){
      this.box(x,y+.28,z+s*d/2,w,.56,.45,stone);
      this.box(x+s*w/2,y+.28,z,.45,.56,d,stone);
      for(let i=0;i<=Math.round(w/1.65);i++)this.box(x+w*(i/Math.round(w/1.65)-.5),y+.79,z+s*d/2,.78,.78,.54,ashlar);
      for(let i=1;i<Math.round(d/1.65);i++)this.box(x+s*w/2,y+.79,z+d*(i/Math.round(d/1.65)-.5),.54,.78,.78,ashlar);
    }
  }
  finish(){
    const geo=mergeGeometries(this.parts);geo.computeBoundingBox();geo.computeBoundingSphere();return geo;
  }
}

function wardWall(y,x,z,length,angle,level,height){
  const wall=new Yard(y.palette),{oak,wood,beam,cut,stone,shade,ashlar}=y.palette;
  if(level<=2){
    const n=Math.ceil(length/.37),step=length/n;
    for(let i=0;i<n;i++){
      const cx=(i+.5)*step-length/2,top=height+.075*Math.sin(3+i*4.91);
      const r=step*.55,c=i%3?wood:oak;
      wall.shaft(cx,0,0,r,r,top-.26,c,6);
      wall.shaft(cx,top-.26,0,.014,r,.31,i%3?oak:cut,6);
    }
    for(const h of [.29,height-.47])wall.box(0,h,-.16,length,.12,.16,beam);
  }else{
    const thick=level===3?.71:level===4?.90:1.11;
    wall.walls(0,0,length,thick,height);
    // The stone walk projects inward, leaving room for a guard behind the merlons.
    wall.box(0,height-.12,-thick*.53,length,.23,thick+.30,shade);
    wall.box(0,height+.19,thick*.32,length,.38,.40,stone);
    const count=Math.max(2,Math.round(length/1.35)),bay=length/count;
    for(let i=0;i<count;i++){
      const cx=(i+.5)*bay-length/2,w=bay*.55;
      wall.box(cx,height+.64,thick*.32,w,.58,.44,stone);
      wall.box(cx,height+.95,thick*.32,w+.09,.10,.52,ashlar);
    }
    if(level>=4){
      const piers=Math.ceil(length/3.6);
      for(let i=0;i<piers;i++){
        const cx=(i+.5)*length/piers-length/2;
        wall.box(cx,.54,thick*.50,.60,1.08,.53,shade);
        wall.box(cx,height*.49,thick*.50,.44,height*.70,.36,stone);
        wall.box(cx,height*.84,thick*.50,.50,.16,.41,ashlar);
      }
    }
  }
  y.add(wall.finish().rotateY(angle),x,0,z);
}

function drumTower(y,x,z,r,h,rich){
  const {stone,shade,ashlar,dark}=y.palette,n=12,step=2*Math.PI/n;
  const lip=rich?.23:.14,batter=.50;
  y.roundMasonry(x,0,z,r+batter,r,1.16);
  y.shaft(x,1.11,z,r+.12,r+.19,.19,ashlar,n);
  y.roundMasonry(x,1.27,z,r,r,h-1.27);
  // The flared crown projects above its corbels. Open crenels expose the stone walk.
  for(let i=0;i<n;i++){
    const a=(i+.5)*step,s=Math.sin(a),c=Math.cos(a);
    y.box(x+s*(r-.025),h-.20,z+c*(r-.025),.23,.45,.29,ashlar,a);
    if(i%2===0){
      const f=r*Math.cos(step/2),sy=h*.58;
      y.box(x+s*(f+.018),sy,z+c*(f+.018),.25,.89,.055,ashlar,a);
      y.box(x+s*(f+.051),sy,z+c*(f+.051),.11,.64,.030,dark,a);
      y.box(x+s*(f+.073),sy-.12,z+c*(f+.073),.21,.082,.025,dark,a);
    }
  }
  y.shaft(x,h-.04,z,r+lip,r+.035,.28,ashlar,n);
  y.shaft(x,h+.24,z,r+lip,r+lip,.08,shade,n);
  const crown=r+lip,face=crown*Math.cos(step/2),chord=2*crown*Math.sin(step/2);
  for(let i=0;i<n;i++){
    const a=(i+.5)*step,s=Math.sin(a),c=Math.cos(a),cx=x+s*(face-.105),cz=z+c*(face-.105);
    y.box(cx,h+.49,cz,chord+.04,.39,.24,stone,a);
    if(i%2===0 || rich){
      const w=chord*(rich?.63:.87);
      y.box(cx,h+.89,cz,w,.47,.30,stone,a);
      y.box(cx,h+1.15,cz,w+.06,.10,.35,ashlar,a);
    }
  }
}

function timberEntrance(y,z,half,level){
  const {wood,oak,cut,beam,iron,tile}=y.palette,top=level===1?2.42:2.85;
  for(const s of [-1,1]){
    y.box(s*(half+.13),top/2,z,.31,top,.34,beam);
    y.box(s*(half+.13),top-.35,z,.35,.13,.38,iron);
    // The open leaves sit along the cheeks of the passage, clear of the approach.
    for(let i=0;i<5;i++)y.box(s*half,.88,z-(i+.5)*.23,.13,1.68,.224,i%2?oak:wood);
    y.stick([s*(half-.09),.23,z-1.07],[s*(half-.09),1.52,z-.08],.10,cut);
    for(const h of [.35,1.42])y.box(s*(half-.08),h,z-.57,.065,.09,1.15,iron);
  }
  y.box(0,top-.08,z,half*2+.76,.26,.37,beam);
  if(level===2){
    y.box(0,top+.10,z-.27,half*2+.72,.16,1.46,oak);
    for(const s of [-1,1]){
      y.box(s*(half+.12),top-.60,z-.86,.25,1.37,.25,wood);
      y.stick([s*(half+.12),top-1.12,z-.86],[s*(half+.12),top-.08,z+.25],.14,oak);
    }
    for(const s of [-1,1])for(const dz of [-.74,.24])y.box(s*(half+.05),top+.57,z+dz,.16,1.0,.16,wood);
    y.box(0,top+.40,z+.29,half*2+.34,.45,.12,wood);
    y.roof(0,top+1.09,z-.23,half*2+.97,1.86,.80,tile,.24);
  }
}

function gateArch(y,z,r,spring,rise,top,depth){
  const {stone,ashlar,iron,wood}=y.palette,edge=r+.56,outer=.26;
  const opening=new THREE.Shape();
  opening.moveTo(-edge,0);opening.lineTo(-r,0);opening.lineTo(-r,spring);
  opening.absellipse(0,spring,r,rise,Math.PI,0,true,0);
  opening.lineTo(r,0);opening.lineTo(edge,0);opening.lineTo(edge,top);opening.lineTo(-edge,top);opening.closePath();
  y.add(painted(new THREE.ExtrudeGeometry(opening,{depth,bevelEnabled:false,curveSegments:12}),stone),0,0,z-depth/2);
  for(const side of [-1,1]){
    const surface=z+side*(depth/2+.005);
    for(let k=0;k<11;k++){
      const a=k*Math.PI/11+.014,b=(k+1)*Math.PI/11-.014,block=new THREE.Shape();
      block.moveTo(r*Math.cos(a),spring+rise*Math.sin(a));block.absellipse(0,spring,r,rise,a,b,false,0);
      block.lineTo((r+outer)*Math.cos(b),spring+(rise+outer)*Math.sin(b));
      block.absellipse(0,spring,r+outer,rise+outer,b,a,true,0);block.closePath();
      y.add(painted(new THREE.ExtrudeGeometry(block,{depth:.095,bevelEnabled:false,curveSegments:3}),ashlar),0,0,surface+(side<0?-.095:0));
    }
    for(const s of [-1,1])for(let i=0;i<5;i++)y.box(s*(r+outer*.5),spring*(i+.5)/5,surface,outer,spring/5-.025,.16,ashlar);
  }
  // The portcullis is raised into its housing, with the teeth just inside the arch.
  const crown=spring+rise;
  for(let i=-3;i<=3;i++){
    const x=i*r/4,tip=spring+rise*Math.sqrt(1-(x/r)**2)-.27;
    y.box(x,(top+tip)/2,z+.16,.10,top-tip,.105,wood);
    y.shaft(x,tip-.16,z+.16,.074,.008,.17,iron,4);
  }
  y.box(0,crown-.06,z+.16,2*r,.10,.14,iron);
}

function stoneEntrance(y,ward,level){
  const {stone,ashlar,beam,wood,oak,tile}=y.palette,{front:z,gate:r}=ward;
  if(level===5){palaceGate(y,ward);return;}
  const mid=level===4;
  const spring=mid?2.31:1.99,rise=.88,cap=spring+rise+.39,depth=mid?2.04:1.34;
  gateArch(y,z,r,spring,rise,cap,depth);
  if(level===3){
    y.framing(0,cap,z,2*r+.58,depth+.12,.78);
    y.roof(0,cap+.78,z,2*r+1.10,depth+.71,.85,tile,.27);
    return;
  }
  for(const s of [-1,1]){
    const rad=1.07,dx=r+rad-.12;
    drumTower(y,s*dx,z+.13,rad,4.04,false);
    for(let i=0;i<5;i++)y.box(s*(r-.07),1.23,z-.21-i*.24,.095,2.37,.235,i%2?oak:wood);
    y.box(s*(r-.13),.51,z-.71,.07,.10,1.25,beam);
  }
  const roomW=2*r+.48;
  y.box(0,cap+.56,z,roomW,1.14,depth+.02,stone);
  for(const side of [-1,1]){
    const f=z+side*(depth/2+.07);
    y.box(0,cap+.02,f,roomW+.32,.18,.32,ashlar);
    for(const x of [-.86,0,.86]){y.box(x,cap+.56,f,.27,.64,.10,ashlar);y.box(x,cap+.57,f+side*.057,.12,.49,.06,rural.dark);}
  }
  // A narrower tiled lookout sits on the leaded platform between the two drum crowns.
  y.box(0,cap+1.15,z,roomW+.14,.16,depth+.16,ashlar);
  y.box(0,cap+1.25,z,roomW+.05,.05,depth+.07,y.palette.shade);
  y.framing(0,cap+1.27,z-.14,1.84,1.40,.56);
  y.roof(0,cap+1.83,z-.14,2.19,1.76,.62,tile,.24);
}

function fortifyKeep(y,level){
  const w=wards[level-1],{half,rear,front,gate,wall}=w,side=front-rear;
  wardWall(y,0,rear,half*2,Math.PI,level,wall);
  for(const sign of [-1,1]){
    wardWall(y,sign*half,(front+rear)/2,side,sign*Math.PI/2,level,wall);
    wardWall(y,sign*(half+gate)/2,front,half-gate,0,level,wall);
    if(level>=3){
      const r=level===5?1.23:level===4?1.05:.83;
      const h=level===5?4.45:level===4?3.58:2.65;
      drumTower(y,sign*half,front,r,h,level===5);
      if(level===4)drumTower(y,sign*half,rear,r+.07,h+(sign<0?.67:.29),false);
      if(level===5){
        y.roundMasonry(sign*half,0,rear,r+.48,r,4.44);
        y.shaft(sign*half,4.44,rear,r+.16,r,.26,y.palette.ashlar);
        y.turretRoof(sign*half,4.73,rear,r+.31,1.80,y.palette.tile);
      }
    }
  }
  if(level<=2)timberEntrance(y,front,gate,level);
  else stoneEntrance(y,w,level);
}

// A lancet of set stone, recessed glazing and leadwork, measured from its sill.
function lancet(y,x,base,z,w,h,panes=2,yaw=0){
  const a=new Yard(y.palette),{ashlar,shade}=y.palette;
  const glass=swatch(23,37,38),lead=swatch(69,75,64);
  function light(width,height,depth,color){
    const half=width/2,shoulder=height*.72,s=new THREE.Shape();
    s.moveTo(-half,0);s.lineTo(half,0);s.lineTo(half,shoulder);
    s.quadraticCurveTo(half,height*.86,0,height);
    s.quadraticCurveTo(-half,height*.86,-half,shoulder);s.closePath();
    return painted(new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:false,curveSegments:4}),color);
  }
  a.add(light(w+.23,h+.20,.12,ashlar),0,-.08,0);
  a.add(light(w,h,.09,glass),0,0,.11);
  for(let i=1;i<panes;i++){
    const xx=w*(i/panes-.5),hh=h*(1-.37*Math.abs(xx)/w);
    a.box(xx,hh/2,.219,.066,hh,.067,ashlar);
  }
  a.box(0,h*.49,.223,w,.074,.07,lead);
  a.box(0,-.09,.045,w+.41,.15,.39,shade);
  y.add(a.finish().rotateY(yaw),x,base,z);
}

const churchStone={...rural,stone:swatch(103,99,83),ashlar:swatch(148,139,114),shade:swatch(67,65,55),
    plaster:swatch(129,122,101),tile:swatch(27,35,38)};
const wornBronze=swatch(131,88,32);
function castBell(y,x,top,z,r){
  const bronze=swatch(92,56,20),{iron}=y.palette;
  // The flared lip turns back into a hollow mouth with a clapper inside it.
  const profile=[[.02,1.25],[.42,1.25],[.50,1.12],[.52,.89],[.64,.43],[.87,.22],[1,.12],[.98,0],[.85,.025],[.66,.35],[.46,.89],[.02,1.05]];
  const pts=profile.map(([a,b])=>new THREE.Vector2(a*r,b*r));
  y.add(painted(new THREE.LatheGeometry(pts,16),bronze),x,top-r*1.25,z);
  y.shaft(x,top-.012,z,r*.13,r*.16,r*.19,iron,8);
  y.add(painted(new THREE.TorusGeometry(r*.95,r*.045,5,16),wornBronze).rotateX(Math.PI/2),x,top-r*1.16,z);
  y.shaft(x,top-r*1.51,z,r*.10,r*.13,r*.36,iron,8);
  y.add(painted(new THREE.SphereGeometry(r*.17,8,5),iron),x,top-r*1.5,z);
}

// The nave and lower chancel remain recognizable as the village enlarges its parish church.
function chapel(level){
  const palette=churchStone;
  const y=new Yard(palette),{stone,ashlar,shade,tile,wood,oak,beam,iron}=palette;
  const width=4.10+.18*(level-1), length=5.00+.25*(level-1), front=2.04, centre=front-length/2;
  const eave=2.76+.12*(level-1), rise=1.83+.12*(level-1), peak=eave+rise;
  function cross(x,base,z,h){
    y.box(x,base+h/2,z,.072,h,.084,iron);
    y.box(x,base+h*.68,z,h*.63,.075,.084,iron);
    y.shaft(x,base-.04,z,.10,.13,.14,shade,8);
  }
  // A semicircular arch of individual stones over a genuinely open bell chamber.
  function arch(span,spring,depth,stoneWidth,spandrel=false){
    const a=new Yard(palette),r=span/2;
    for(let i=0;i<9;i++){
      const lo=i*Math.PI/9+.009,hi=(i+1)*Math.PI/9-.009,R=r+stoneWidth+(i===4?.045:0);
      const s=new THREE.Shape();
      s.moveTo(r*Math.cos(lo),r*Math.sin(lo));s.absarc(0,0,r,lo,hi,false);
      s.lineTo(R*Math.cos(hi),R*Math.sin(hi));s.absarc(0,0,R,hi,lo,true);s.closePath();
      a.add(painted(new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:false,curveSegments:2}),i%3===0?stone:ashlar),0,spring,-depth/2);
    }
    if(spandrel){
      const R=r+stoneWidth, infill=new THREE.Shape();
      infill.moveTo(-R,0);infill.absarc(0,0,R,Math.PI,0,true);
      infill.lineTo(R,R+.06);infill.lineTo(-R,R+.06);infill.closePath();
      a.add(painted(new THREE.ExtrudeGeometry(infill,{depth:depth-.055,bevelEnabled:false,curveSegments:8}),stone),0,spring,-depth/2+.027);
    }
    return a.finish();
  }
  function oakPortal(z,sill,w,shoulder){
    const r=w/2,frame=.16,front=z+.10;
    for(const side of [-1,1]){
      y.box(side*(r+frame/2),sill+shoulder/2,z,frame,shoulder,.32,ashlar);
      y.box(side*(r+frame/2),sill+shoulder-.04,z,frame+.09,.13,.39,ashlar);
    }
    y.add(arch(w,sill+shoulder,.32,frame),0,0,z);
    // Each plank reaches the curved head of its own arch.
    for(let i=0;i<8;i++){
      const left=-r+i*w/8+.008,right=left+w/8-.016;
      const head=x=>shoulder+Math.sqrt(Math.max(0,r*r-x*x));
      const s=new THREE.Shape();
      s.moveTo(left,0);s.lineTo(right,0);s.lineTo(right,head(right));s.lineTo(left,head(left));s.closePath();
      y.add(painted(new THREE.ExtrudeGeometry(s,{depth:.045,bevelEnabled:false}),i%3===0?wood:oak),0,sill,front-.045);
    }
    for(const h of [.38,1.16]){
      y.box(-w*.10,sill+h,front+.012,w*.73,.065,.045,iron);
      for(const dx of [-.38,.14])y.add(painted(new THREE.SphereGeometry(.033,6,4),wornBronze),dx*w,sill+h,front+.037);
    }
    y.add(painted(new THREE.TorusGeometry(.075,.018,5,12),wornBronze),r*.52,sill+.83,front+.046);
  }
  // A wheel of amber and bottle-green glass, leaded back to a dark stone reveal.
  function wheelWindow(z,base,r,yaw){
    const w=new Yard(palette);
    for(let i=0;i<8;i++){
      const g=new THREE.CircleGeometry(r,3,i*Math.PI/4,Math.PI/4);
      w.add(painted(g,[swatch(43,68,62),swatch(89,60,27),swatch(36,56,61),swatch(60,48,40)][i%4]),0,0,.03);
      const a=i*Math.PI/4;
      w.stick([0,0,.055],[Math.cos(a)*r,Math.sin(a)*r,.055],.028,iron);
    }
    w.add(painted(new THREE.TorusGeometry(r,.085,5,16),ashlar),0,0,.045);
    w.add(painted(new THREE.TorusGeometry(r*.28,.03,5,12),oak),0,0,.077);
    y.add(w.finish().rotateY(yaw),0,base,z);
  }
  const rear=front-length;
  y.walls(0,centre,width,length,eave);
  y.gable(0,eave,centre,width+.53,length+.44,rise,tile);
  const choirWidth=width*.72,choirRear=rear-1.52;
  y.walls(0,rear-.45,choirWidth,2.14,eave-.49);
  y.gable(0,eave-.49,rear-.45,choirWidth+.43,2.53,rise*.72,tile);
  for(const dx of [-.51,.51])lancet(y,dx,.69,choirRear-.04,.53,1.24,1,Math.PI);
  wheelWindow(choirRear-.17,eave-.13,.27,Math.PI);

  for(const side of [-1,1]){
    for(const t of [.23,.70]){
      // The vestry occupies the middle of the right wall at the higher ranks.
      if(level===1||side<0||t===.23)lancet(y,side*(width/2+.045),.84,front-length*t,.62,1.53,2,side*Math.PI/2);
    }
    for(const t of [.04,.47,.96]){
      const x=side*(width/2+.11),z=front-length*t;
      y.box(x,.52,z,.59,1.04,.47,shade);
      y.box(x-side*.06,1.44,z,.47,.84,.42,stone);
      y.box(x-side*.11,1.96,z,.41,.21,.47,ashlar);
    }
    // Alternate the long and short faces of the corner quoins.
    for(const z of [front,rear])for(let row=1;row<=5;row++){
      y.box(side*(width/2-.12),.31+row*.41,z+(z===front?-.10:.10),row%2?.44:.32,.24,row%2?.32:.44,ashlar);
    }
  }

  if(level>=2){
    const vestry=new Yard(palette),w=2.26,d=1.83;
    vestry.walls(0,0,w,d,2.05);
    vestry.gable(0,2.05,0,w+.40,d+.49,1.00,tile);
    lancet(vestry,0,.64,d/2+.06,.77,1.17);
    y.add(vestry.finish().rotateY(Math.PI/2),width/2+.62,0,rear+1.56);
  }
  if(level<3){
    oakPortal(front+.13,.26,1.19,1.32);
    y.steps(0,front+.43,1.57,2,.14,.29);
    wheelWindow(front+.16,eave+.49,.35,0);
    const bells=level,span=level===1?.85:.68,pier=.22;
    const xstep=span+pier,outer=bells*span+(bells+1)*pier,z=front-.08,sill=peak-.16;
    y.box(0,sill-.19,z,outer+.20,.49,.56,stone);
    for(let i=0;i<=bells;i++){
      const x=(i-bells/2)*xstep;
      y.box(x,sill+.35,z,pier,.81,.49,ashlar);
    }
    for(let i=0;i<bells;i++){
      const x=(i-(bells-1)/2)*xstep;
      y.add(arch(span,sill+.70,.49,pier*.84),x,0,z);
      y.box(x,sill+.76,z,span+.05,.12,.14,wood);
      castBell(y,x,sill+.68,z,span*.37);
    }
    const cap=sill+.70+span/2+pier*.83;
    y.gable(0,cap,z,outer+.26,.90,.43,tile);
    cross(0,cap+.41,z,.55);
    if(level===2){
      const porchZ=front+.76;
      for(const x of [-.91,.91]){
        y.box(x,.18,front+1.46,.34,.36,.36,shade);
        y.box(x,1.10,front+1.46,.19,1.91,.19,oak);
        y.stick([x,1.56,front+1.46],[x,2.05,front+.94],.12,wood);
      }
      y.gable(0,2.12,porchZ,2.33,1.85,.70,tile);
    }
  }else{
    // The parish tower takes the place of the porch, on the same entrance axis.
    const w=2.40,d=2.40,z=front+.61,f=z+d/2,base=5.33;
    y.walls(0,z,w,d,base);
    oakPortal(f+.14,.34,1.32,1.50);y.steps(0,f+.45,1.65,3,.115,.26);
    wheelWindow(f+.07,3.50,.48,0);
    for(const side of [-1,1])lancet(y,side*(w/2+.06),3.35,z,.39,1.03,1,side*Math.PI/2);
    for(const x of [-1,1])for(const s of [-1,1]){
      y.box(x*(w/2-.18),base+.55,z+s*(d/2-.17),.38,1.18,.37,stone);
      y.box(x*(w/2-.18),base+1.13,z+s*(d/2-.17),.48,.17,.47,ashlar);
    }
    const spring=base+1.16;
    for(const side of [-1,1]){
      y.add(arch(w-.72,spring,.32,.26,true),0,0,z+side*(d/2-.16));
      y.add(arch(d-.72,spring,.32,.26,true).rotateY(Math.PI/2),side*(w/2-.16),0,z);
    }
    // The headstock bears on two oak rails spanning the front and rear stone piers.
    for(const side of [-1,1]){
      const x=side*(w/2-.18);
      y.box(x,spring-.09,z,.22,.22,d-.27,oak);
      for(const dz of [-.25,.25])y.box(x,spring-.09,z+dz,.23,.23,.045,iron);
    }
    y.box(0,spring+.07,z,w-.35,.20,.26,beam);
    castBell(y,0,spring-.055,z,.59);
    const crown=spring+(w-.72)/2+.23;
    y.box(0,crown-.06,z,w+.18,.20,d+.18,ashlar);
    y.roof(0,crown+.05,z,w+.54,d+.53,1.72,tile,1);
    cross(0,crown+1.79,z,.72);
  }

  // Two weathered grave tablets beside the nave leave the approach to the door open.
  for(const [x,z,a] of [[-3.17,1.20,-.08],[-3.57,-.10,.10]]){
    y.box(x,.09,z,.63,.18,.36,shade,a);
    y.box(x,.40,z,.43,.64,.14,stone,a);
    y.box(x,.70,z,.49,.12,.18,ashlar,a);
    y.box(x,.48,z+.074,.046,.24,.027,shade,a);
    y.box(x,.52,z+.077,.17,.04,.028,shade,a);
  }
  return y.finish();
}

function pennon(y,x,z,top,length,width=.48){
  const {cut}=y.palette,cloth=swatch(100,16,15),braid=swatch(153,101,33);
  y.box(x,top,z,width+.20,.095,.12,cut);
  y.box(x,top-length/2,z+.075,width,length,.07,cloth);
  for(const s of [-1,1])y.box(x+s*width*.36,top-length/2,z+.118,.043,length,.025,braid);
  y.box(x,top-length*.30,z+.12,width*.52,.08,.023,braid);
}
function pave(y,x,z,endZ,cols){
  for(let i=0;i<Math.round((endZ-z)/.65);i++)for(let j=0;j<cols;j++)
    y.box(x+(j-(cols-1)/2)*.58,.048,z+.32+i*.65,.55,.096,.615,(j+i)%5===0?y.palette.ashlar:y.palette.stone);
}

function timberSeat(y,lord){
  const {tile,thatch,oak,cut,wood}=y.palette,w=lord?7.6:6.9,d=lord?4.6:4.4,z=lord?-1.1:-.45;
  const base=lord?.88:.48,upper=lord?2.48:2.28,face=z+d/2,eave=base+upper;
  y.walls(0,z,w,d,base);y.framing(0,base,z,w+.12,d+.12,upper);
  y.roof(0,eave,z,w+.84,d+.76,1.85,lord?tile:thatch,.26);
  y.door(0,.28,face+.14,1.36,2.04);y.steps(0,face+.40,1.85,2,.14,.27);
  for(const s of [-1,1])y.window(s*1.73,base+upper*.55,face+.16,lord?.78:.58,lord?1.04:.80);
  y.chimney(-w*.35,z-.68,eave-.3,1.82);
  if(lord){
    const x=-4.47,kz=.54;
    y.walls(x,kz,2.85,4.61,.64);y.framing(x,.64,kz,2.94,4.70,1.89);
    y.gable(x,2.53,kz,3.47,5.15,1.42,thatch,true);
    y.door(x,.16,kz+2.4,1.04,1.90);y.chimney(x-.66,kz-.91,2.22,2.48);
    y.prop('Bags',x+1.86,0,1.36,.66);y.prop('Barrel',x+1.83,0,2.07,.80);
    for(const s of [-1,1])pennon(y,s*2.84,face+.24,eave-.12,1.47);
    y.prop('Bench_1',3.03,0,face+.54,.65,0);
  }else{
    // Notices and a public bench under the eaves of the mayor's hall.
    y.box(-2.69,1.40,face+.16,.86,.75,.13,wood);
    y.box(-2.77,1.43,face+.24,.33,.42,.028,swatch(154,136,91));
    y.box(-2.48,1.37,face+.245,.18,.28,.031,cut);
    y.prop('Bench_1',-2.23,0,face+.53,.65);
    y.prop('Barrel',2.62,0,face+.42,.81);
  }
  return {x:0,y:eave+1.85,z};
}

function countCastle(y){
  const {stone,ashlar,shade,tile,wood}=y.palette;
  // One transverse masonry hall above an open work court. Its stepped stone gables face the gate.
  const z=-1.65,w=7.36,d=5.15,face=z+d/2,eave=4.38,rise=2.38;
  y.walls(0,z,w,d,eave);
  y.gable(0,eave,z,w+.31,d+.40,rise,tile);
  for(const side of [-1,1]){
    const f=z+side*(d/2+.24);
    for(let i=-4;i<=4;i++){
      const step=w/9,h=rise*(1-Math.abs(i)/4.7)+.21;
      y.box(i*step,eave+h/2-.05,f,step+.015,h+.12,.38,stone);
      y.box(i*step,eave+h+.04,f,step+.13,.16,.49,ashlar);
    }
    for(const x of [-.40,.40])lancet(y,x,eave+.27,f+side*.21,.36,.82,1,side<0?Math.PI:0);
  }
  y.door(0,.39,face+.08,1.46,2.06);y.steps(0,face+.46,1.92,3,.14,.26);
  for(const s of [-1,1]){
    lancet(y,s*2.16,1.68,face+.08,.84,1.74);
    for(const dz of [-1.35,1.28]){
      lancet(y,s*(w/2+.06),1.92,z+dz,.68,1.61,1,s*Math.PI/2);
      y.box(s*(w/2+.14),1.05,z+dz+.62,.47,2.10,.50,shade);
      y.box(s*(w/2+.14),2.18,z+dz+.62,.49,.18,.55,ashlar);
    }
    lancet(y,s*2.0,1.75,z-d/2-.08,.74,1.68,2,Math.PI);
  }
  const towerX=-4.32,towerZ=-2.90;
  y.roundMasonry(towerX,0,towerZ,1.79,1.5,1.36);
  y.roundMasonry(towerX,1.36,towerZ,1.50,1.48,3.88);
  y.shaft(towerX,5.24,towerZ,1.65,1.48,.25,ashlar);
  for(const a of [.27,1.84,3.41,4.98])y.box(towerX+1.45*Math.sin(a),3.48,towerZ+1.45*Math.cos(a),.19,.90,.11,y.palette.dark,a);
  y.turretRoof(towerX,5.53,towerZ,1.77,1.73,tile);
  // The cart shed and well occupy one side; the hall dominates the other three elevations.
  y.leanTo(6.77,4.53,.12,5.1,2.48,1.70,tile);
  y.box(6.69,1.12,.12,.18,2.24,4.94,wood);
  y.prop('Barrel',5.84,0,-1.31,.78);y.prop('Crate',6.04,0,.63,.62);
  y.shaft(-3.92,0,2.61,.63,.71,.70,stone,10);
  y.shaft(-3.92,.70,2.61,.68,.67,.14,ashlar,10);
  y.shaft(-3.92,.84,2.61,.48,.48,.018,shade,10);
  pennon(y,1.17,face+.18,3.30,1.35);
  pave(y,0,face+1,wards[2].front+.46,3);
  return {x:0,y:eave+rise,z};
}

function dukeKeep(y){
  const {stone,ashlar,shade,tile,dark}=y.palette;
  const z=-2.89,w=10.75,d=6.03,face=z+d/2,deck=6.46;
  y.walls(0,z,w,d,deck);
  y.box(0,deck-.19,z,w+.44,.34,d+.42,ashlar);
  y.corbels(0,deck-.22,z,w,d);y.parapet(0,deck,z,w+.17,d+.14);
  y.box(0,deck+.035,z,w-.32,.095,d-.34,swatch(32,35,34));
  // A stairhead opens onto the lead deck behind the parapet.
  y.box(-2.14,deck+.42,z-1.67,1.54,.78,1.30,shade);
  y.box(-2.14,deck+.39,z-1.00,.68,.72,.07,dark);
  y.roof(-2.14,deck+.83,z-1.67,1.73,1.49,.31,swatch(32,35,34),.36);
  // One broad fighting platform with four projecting square turrets.
  for(const s of [-1,1])for(const t of [-1,1]){
    const x=s*(w/2-.19),tz=z+t*(d/2-.18),size=1.82,h=t<0?7.90:7.48;
    y.walls(x,tz,size,size,h);
    y.box(x,h-.21,tz,size+.28,.27,size+.28,ashlar);
    y.parapet(x,h,tz,size+.14,size+.14);
    y.box(x,h*.65,tz+t*(size/2+.025),.18,1.03,.085,dark);
    y.box(x+s*(size/2+.025),h*.54,tz,.085,.83,.17,dark);
  }
  for(const side of [-1,1]){
    const f=z+side*(d/2+.07);
    for(const x of [-3.36,-1.85,1.85,3.36])lancet(y,x,3.70,f,.64,1.61,2,side<0?Math.PI:0);
    y.box(0,3.47,f,w-.81,.16,.28,ashlar);
    for(const x of [-2.78,2.78])y.box(x,1.54,f,.18,.81,.14,dark);
  }
  for(const side of [-1,1]){
    for(const dz of [-1.20,1.16])lancet(y,side*(w/2+.06),3.71,z+dz,.72,1.56,2,side*Math.PI/2);
    pennon(y,side*1.32,face+.21,3.26,1.81,.55);
  }
  y.door(0,.71,face+.15,1.61,2.18);y.steps(0,face+.48,2.38,4,.18,.31);
  // An enclosed timber hoarding over the main entrance, carried on stone brackets.
  for(const x of [-.84,0,.84])y.stick([x,3.48,face+.10],[x,4.14,face+.84],.18,ashlar);
  y.box(0,4.16,face+.44,2.22,.20,1.14,ashlar);
  y.framing(0,4.23,face+.39,1.97,.90,1.12);
  for(const x of [-.49,0,.49])y.box(x,4.76,face+.89,.18,.47,.06,dark);
  y.roof(0,5.34,face+.41,2.46,1.26,.57,tile,.36);
  // A single low barrack along the east wall leaves a broad assembly yard before the keep.
  const bx=7.57,bz=.06;
  y.walls(bx,bz,2.02,6.15,2.10);y.gable(bx,2.10,bz,2.49,6.55,1.04,tile);
  y.door(bx,.13,bz+3.16,.91,1.74);
  for(const zz of [-1.52,.58])y.window(bx-1.08,1.17,zz,.42,.56,-Math.PI/2);
  for(const x of [-6.46,-4.95])y.prop('Barrel',x,0,2.43,.77);
  pave(y,0,face+1.75,wards[3].front+.52,4);
  return {x:0,y:deck+.13,z};
}

const royalStone={
  ...rural,stone:swatch(96,91,74),ashlar:swatch(145,138,114),shade:swatch(67,65,55),
  tile:swatch(25,37,45)
};

function palaceGate(y,ward){
  const {stone,ashlar,tile,shade}=y.palette,z=ward.front,r=ward.gate;
  gateArch(y,z,r,2.58,1.13,4.29,1.91);
  for(const s of [-1,1]){
    const x=s*(r+.99);
    y.walls(x,z,2.11,2.61,4.90);
    y.box(x,4.91,z,2.29,.23,2.82,ashlar);
    lancet(y,x,2.70,z+1.35,.58,1.26);
    y.roof(x,5.04,z,2.54,3.02,1.18,tile,.78);
    y.shaft(x,6.24,z,.029,.083,.33,shade,7);
    pennon(y,x+s*.62,z+1.38,2.67,1.23,.36);
  }
  y.box(0,4.22,z,2*r+.44,.22,2.09,ashlar);
  // The breastwork spans the open space between the tower roofs.
  for(const side of [-1,1]){
    const f=z+side*.90;
    y.box(0,4.51,f,2*r+.21,.40,.34,stone);
    for(const x of [-.87,0,.87]){
      y.box(x,4.98,f,.51,.58,.39,stone);
      y.box(x,5.28,f,.58,.10,.45,ashlar);
    }
  }
  // The gold and oxblood shield can be read over the arch even on the campaign miniature.
  const shield=new THREE.Shape();shield.moveTo(-.36,.53);shield.lineTo(.36,.53);shield.lineTo(.31,-.05);
  shield.quadraticCurveTo(.26,-.28,0,-.44);shield.quadraticCurveTo(-.26,-.28,-.31,-.05);shield.closePath();
  y.add(painted(new THREE.ExtrudeGeometry(shield,{depth:.075,bevelEnabled:false}),swatch(111,27,22)),0,4.16,z+1.09);
  y.box(0,4.30,z+1.18,.12,.62,.035,swatch(159,111,48));
}

function palaceGallery(y,face){
  const {stone,ashlar,tile}=y.palette,z=face+1.48,span=1.88,r=.74,spring=1.79,top=2.96;
  for(let i=0;i<=5;i++){
    const x=(i-2.5)*span;
    y.box(x,.13,z,.55,.26,.61,ashlar);y.shaft(x,.26,z,.19,.25,1.35,stone,8);
    y.box(x,1.70,z,.53,.18,.54,ashlar);
  }
  for(let i=-2;i<=2;i++){
    const x=i*span,s=new THREE.Shape();
    s.moveTo(-span/2,spring);s.lineTo(-r,spring);s.absarc(0,spring,r,Math.PI,0,true);
    s.lineTo(span/2,spring);s.lineTo(span/2,top);s.lineTo(-span/2,top);s.closePath();
    y.add(painted(new THREE.ExtrudeGeometry(s,{depth:.34,bevelEnabled:false,curveSegments:8}),stone),x,0,z-.20);
    for(let k=0;k<7;k++){
      const a=k*Math.PI/7+.014,b=(k+1)*Math.PI/7-.014,cut=new THREE.Shape();
      cut.moveTo(r*Math.cos(a),spring+r*Math.sin(a));cut.absarc(0,spring,r,a,b,false);
      cut.lineTo((r+.17)*Math.cos(b),spring+(r+.17)*Math.sin(b));cut.absarc(0,spring,r+.17,b,a,true);cut.closePath();
      y.add(painted(new THREE.ExtrudeGeometry(cut,{depth:.09,bevelEnabled:false,curveSegments:3}),ashlar),x,0,z+.14);
    }
  }
  const edge=span*2.5+.32;
  y.roofPlane([-edge,top+.16,z+.39],[edge,top+.16,z+.39],[-edge,top+.76,face-.04],[edge,top+.76,face-.04],tile);
  y.box(0,top,z+.12,edge*2,.20,.50,ashlar);
}

function kingPalace(y){
  const {ashlar,shade,tile,stone}=y.palette;
  const z=-4.78,w=15.40,d=4.76,face=z+d/2,eave=6.08;
  y.walls(0,z,w,d,eave);
  y.box(0,3.33,z,w+.23,.19,d+.25,ashlar);
  y.roof(0,eave,z,w+.86,d+.73,2.68,tile,.18);
  // Tall end pavilions anchor the long state apartments. The courtyard wings run forward from them.
  for(const s of [-1,1]){
    const x=s*7.82,ws=3.39,ds=4.02,h=6.96;
    y.walls(x,z,ws,ds,h);
    y.box(x,3.34,z,ws+.20,.19,ds+.20,ashlar);
    y.roof(x,h,z,ws+.56,ds+.57,2.75,tile,.84);
    y.shaft(x,h+2.78,z,.025,.087,.49,shade,7);
    for(const side of [-1,1]){
      const yaw=side>0?0:Math.PI,f=z+side*(ds/2+.06);
      lancet(y,x,4.28,f,1.34,1.85,3,yaw);
      for(const off of [-.77,.77])lancet(y,x+off,1.33,f,.52,1.29,1,yaw);
    }
    for(const dz of [-.87,.87])lancet(y,x+s*(ws/2+.07),4.21,z+dz,.75,1.84,2,s*Math.PI/2);
    const wingD=6.72,wingZ=.16,ww=2.94,front=wingZ+wingD/2;
    y.walls(x,wingZ,ww,wingD,4.15);
    y.box(x,2.43,wingZ,ww+.20,.17,wingD+.22,ashlar);
    y.gable(x,4.15,wingZ,ww+.45,wingD+.55,1.47,tile);
    for(const side of [-1,1])for(const off of [-2.03,0,2.03])
      lancet(y,x+side*(ww/2+.04),2.25,wingZ+off,.72,1.39,2,side*Math.PI/2);
    // Octagonal bays finish the two residential wings, with leaded windows facing the court.
    const bayZ=front-.47;
    y.shaft(x,0,bayZ,1.78,1.96,.45,shade,8);y.shaft(x,.45,bayZ,1.78,1.78,4.13,stone,8);
    y.shaft(x,4.58,bayZ,1.87,1.83,.19,ashlar,8);
    const wallR=1.78*Math.cos(Math.PI/8);
    for(const a of [-3,-1,1,3].map(i=>i*Math.PI/8))lancet(y,x+wallR*Math.sin(a),2.71,bayZ+wallR*Math.cos(a),.69,1.31,2,a);
    y.turretRoof(x,4.82,bayZ,1.99,1.67,tile);
    y.chimney(s*4.86,z-.33,6.19,2.61);
    // Parterres and a fountain flank the clear processional axis.
    const gx=s*4.12;
    for(const gz of [1.62,3.97]){
      y.box(gx,.13,gz,2.45,.26,1.66,ashlar);
      y.box(gx,.27,gz,2.23,.06,1.45,swatch(57,52,32));
      for(const row of [-1,1])for(const col of [-1,1])
        y.prop('Plant_2',gx+row*.67,.30,gz+col*.37,.42);
    }
  }
  for(const side of [-1,1]){
    const f=z+side*(d/2+.07),yaw=side>0?0:Math.PI;
    for(const x of [-5.47,-3.65,-1.82,0,1.82,3.65,5.47]){
      lancet(y,x,3.88,f,x===0?1.40:1.14,1.80,3,yaw);
      if(side<0 && x!==0)lancet(y,x,1.02,f,.81,1.42,2,yaw);
    }
  }
  // A forward cross-gable marks the royal audience chamber above the gallery.
  const cw=4.08,cz=z+.53,cd=4.47,cf=cz+cd/2;
  y.box(0,6.14,cz,cw,1.21,cd,stone);
  y.gable(0,6.76,cz,cw+.36,cd+.33,2.23,tile);
  const gable=new THREE.Shape();gable.moveTo(-cw/2,6.70);gable.lineTo(cw/2,6.70);gable.lineTo(0,8.99);gable.closePath();
  y.add(painted(new THREE.ExtrudeGeometry(gable,{depth:.18,bevelEnabled:false}),stone),0,0,cf+.15);
  for(const s of [-1,1])y.stick([s*2.17,6.64,cf+.32],[0,9.06,cf+.32],.18,ashlar);
  lancet(y,0,6.33,cf+.35,.91,1.50,3);
  y.door(0,.35,face+.10,1.65,2.13);
  palaceGallery(y,face);
  pave(y,0,face+.42,wards[4].front+.6,5);
  for(const s of [-1,1])pennon(y,s*2.69,face+.23,5.79,1.94,.53);
  const fx=-4.14,fz=-.12;
  y.shaft(fx,0,fz,.74,.86,.28,ashlar,10);y.shaft(fx,.28,fz,.62,.62,.06,swatch(43,67,64),10);
  y.shaft(fx,.32,fz,.13,.23,.60,stone,8);y.shaft(fx,.92,fz,.45,.22,.23,ashlar,10);
  return {x:0,y:9.0,z:cz};
}

function keep(tier){
  const y=new Yard(tier===5?royalStone:rural);
  let seat;
  switch(tier){
    case 1:case 2:seat=timberSeat(y,tier===2);break;
    case 3:seat=countCastle(y);break;
    case 4:seat=dukeKeep(y);break;
    case 5:seat=kingPalace(y);break;
  }
  fortifyKeep(y,tier);
  const g=y.finish();g.userData.flagSeat=seat;return g;
}

export const trades={
  woodcutter:['Woodcutter','Timber yard','Forester’s lodge'],
  carpenter:['Carpenter','Joiner’s shed','Carpenters’ hall'],
  quarry:['Quarry','Derrick yard','Masons’ lodge'],
  smelter:['Smelter','Bloomery','Twin furnace works'],
  weaponsmith:['Weaponsmith','Smith’s yard','Master smithy'],
  stable:['Stable','Livery stable','Courser mews']
};
function timberStack(y,x,z,count){
  const {wood,oak,cut}=y.palette;
  for(const dx of [-.69,.69])y.box(x+dx,.085,z+(count-1)*.17,.19,.17,count*.36,wood);
  for(let n=0;n<count;n++)for(let i=0;i<count-n;i++){
    const g=painted(new THREE.CylinderGeometry(.16,.19,2.05,8),i%2?wood:oak).rotateZ(Math.PI/2);
    const cy=.32+n*.285,cz=z+(i+n/2)*.34,offset=(i%2)*.057;
    y.add(g,x+offset,cy,cz);
    for(const side of [-1,1])y.add(painted(new THREE.CylinderGeometry(.143,.143,.018,8),cut).rotateZ(Math.PI/2),x+offset+side*1.03,cy,cz);
  }
}
function handcart(y,x,z,angle,scale=1.16,cargo='timber'){
  const cart=new Yard(y.palette),{wood,beam,oak,cut}=y.palette;
  for(const side of [-1,1]){
    cart.wheel(side*.56,.44,.23,.43);
    cart.stick([side*.35,.53,-.78],[side*.40,.38,1.38],.085,beam);
    for(const pz of [-.72,.62])cart.box(side*.45,.70,pz,.085,.53,.085,beam);
    for(let j=0;j<2;j++)cart.box(side*.46,.70+j*.16,-.05,.07,.13,1.48,wood);
  }
  for(let i=0;i<5;i++)cart.box((i-2)*.19,.56,-.05,.18,.085,1.48,oak);
  for(let j=0;j<2;j++)cart.box(0,.70+j*.16,-.76,.95,.13,.075,wood);
  cart.box(0,.44,.23,1.2,.11,.11,beam);
  cart.box(0,.22,.97,.11,.43,.11,wood);
  if(cargo==='goods'){cart.prop('Bags',0,.61,-.34,.50);cart.prop('Crate',0,.61,.30,.45);}
  else for(let i=0;i<3;i++)cart.box((i-1)*.19,.66+(i%2)*.045,-.12,.16,.10,1.15+(i%2)*.19,i%2?cut:oak);
  y.add(cart.finish().scale(scale,scale,scale).rotateY(angle),x,0,z);
}
function crane(y,x,z,size){
  const {wood,oak,beam,cut,iron,stone,shade,ashlar}=y.palette;
  const h=3.7*size,end=x+2.06*size,loadY=h-1.54;
  y.box(x,.13,z,.73,.26,.74,shade);
  y.box(x,h/2,z,.32,h,.34,oak);
  y.box(x,.35,z,1.97,.19,.32,wood);
  for(const side of [-1,1]){
    y.box(x+side*.84,.15,z,.38,.30,.53,stone);
    y.stick([x+side*.83,.37,z],[x+side*.13,1.29,z],.16,wood);
    y.stick([x,.89,z+side*.15],[end-.48,h+.21,z+side*.15],.17,oak);
    y.stick([x-.74,h-.17,z+side*.12],[end+.1,h+.47,z+side*.12],.18,wood);
    y.box(end-.09,h+.39,z+side*.17,.38,.24,.047,iron);
  }
  y.wheel(x+.38,h*.37,z,.66);
  y.add(painted(new THREE.CylinderGeometry(.19,.19,.79,10),beam).rotateZ(Math.PI/2),x,h*.37,z);
  y.stick([x-.14,h*.37,z-.18],[x-.50,h-.16,z-.18],.032,cut);
  y.stick([x-.50,h-.16,z-.18],[end,h+.47,z-.04],.034,cut);
  y.box(end,(loadY+h+.44)/2,z,.035,h+.44-loadY,.035,cut);
  y.box(end,loadY-.05,z,.19,.11,.18,iron);
  for(const side of [-1,1]){
    y.stick([end,loadY,z],[end+side*.35,loadY-.42,z],.043,cut);
    y.box(end+side*.35,loadY-.64,z,.052,.49,.53,cut);
  }
  y.box(end,loadY-.65,z,.88,.43,.48,ashlar);
  y.box(end,loadY-.90,z,.77,.064,.53,cut);
}
function furnace(y,x,z,h,scale=1){
  const {stone,shade,ashlar,dark,iron}=y.palette;
  // Build in furnace-local coordinates. The collar courses follow the tapered flue.
  const hearth=new Yard(y.palette);
  hearth.roundMasonry(0,0,0,1.18,.80,h*.44/scale);
  const shoulder=h*.44/scale,flue=h*.56/scale;
  hearth.roundMasonry(0,shoulder,0,.80,.47,flue);
  hearth.shaft(0,shoulder-.08,0,.87,.90,.16,shade);
  hearth.shaft(0,h/scale-.23,0,.58,.59,.20,ashlar);
  hearth.shaft(0,h/scale-.03,0,.50,.51,.13,shade);
  hearth.shaft(0,h/scale+.10,0,.36,.36,.017,dark);
  hearth.box(0,.63,1.01,.77,.85,.19,dark);
  for(let i=0;i<7;i++){
    const a=(i+.5)*Math.PI/7;
    hearth.add(painted(new THREE.BoxGeometry(.24,.18,.24),i%3?shade:stone).rotateZ(a-Math.PI/2),Math.cos(a)*.45,.91+Math.sin(a)*.36,1.055);
  }
  for(const s of [-1,1])hearth.box(s*.42,.48,1.08,.16,.77,.27,shade);
  hearth.box(0,.33,1.115,.57,.20,.04,'#9e502d');
  for(let i=0;i<3;i++)hearth.box((i-1)*.17,.37,1.15,.04,.28,.05,iron);
  hearth.box(0,.145,1.31,1.03,.29,.70,shade);
  y.add(hearth.finish().scale(scale,scale,scale),x,0,z);
}
// The established workshop remains the main range. Put new work bays on its right,
// and offset them forwards enough to read the L-shaped plan from above.
function extension(y,id,level,original){
  const high=level===3,stable=id==='stable',smith=id==='weaponsmith',smelter=id==='smelter';
  const {wood,oak,beam,iron,stone,tile,dark}=y.palette;
  const core=plain(original).scale(.93,high?1.055:1,.93);
  y.add(core,stable?-1.05:-.85,0,-.67);
  const x=stable?3.24:2.08,z=stable?1.62:1.00;
  const d=stable?3.92:3.08,w=stable?3.31:2.91;
  const left=x-w/2,right=x+w/2,front=z+d/2,back=z-d/2;
  const floor=stable?2.28:2.06;
  if(high){
    // A framed floor replaces the lean-to. Its short passage laps the eave of the older range.
    const inner=id==='carpenter'?-.50:stable?left-.55:left-.37;
    y.leanTo(inner,left+.13,z-.58,stable?1.8:1.49,floor+.83,floor+.55,tile);
    for(const side of [-1,1])for(const end of [-1,1]){
      const px=x+side*(w/2-.13),pz=z+end*(d/2-.15);
      y.box(px,.12,pz,.30,.24,.31,stone);
      y.box(px,floor/2,pz,.19,floor,.19,beam);
      y.stick([px,floor-.66,pz],[px-side*.55,floor-.1,pz],.13,wood);
    }
    y.box(x,floor-.12,z,w+.12,.24,d+.11,beam);
    for(let j=0;j<6;j++)y.box(x,floor-.18,back+.14+j*(d-.28)/5,w+.29,.17,.12,wood);
    const loft=stable?1.43:1.16;
    y.framing(x,floor,z,w,d,loft);
    y.gable(x,floor+loft,z,w+.48,d+.4,stable?1.44:1.18,tile);
    // A boarded loading hatch with one shutter laid back against the frame.
    const f=front+.16,hy=floor+.09,hw=stable?.95:.73,hh=loft*.81;
    y.box(x,hy+hh/2,f,hw+.22,hh+.16,.14,wood);
    y.box(x,hy+hh/2,f+.085,hw,hh,.07,dark);
    for(let i=0;i<4;i++)y.box(x+hw*(.61+i*.15),hy+hh/2,f+.115,hw*.15-.012,hh,.1,oak);
    y.box(x+hw*.84,hy+hh*.31,f+.18,hw*.61,.105,.055,beam);
    y.box(x,hy-.02,f+.12,hw+.30,.13,.38,wood);
    if(stable)y.prop('Hay',x,hy+.02,f+.13,.55);
    // The lifting beam bears on the gable tie, with an iron pin and a hanging line.
    y.box(x,floor+loft+.32,front+.29,.15,.17,.94,wood);
    y.stick([x,floor+loft-.04,front+.07],[x,floor+loft+.26,front+.52],.09,beam);
    y.add(painted(new THREE.CylinderGeometry(.096,.096,.11,8),iron).rotateZ(Math.PI/2),x,floor+loft+.24,front+.73);
    y.box(x,floor+loft*.57,front+.73,.028,loft+.32,.028,y.palette.cut);
  }else{
    const inner=id==='carpenter' ? .37 : stable ? left-.43 : left-.08;
    y.leanTo(inner,right+.24,z,d+.27,stable?3.03:2.77,stable?2.09:1.92,tile);
  }
  if(stable){
    // The partition and half doors share the same post centres as the loft overhead.
    for(let i=0;i<3;i++){
      const sx=left+.18+i*(w-.36)/2;
      y.box(sx,.71,z+.30,.16,1.42,2.18,oak);
      y.box(sx,.80,front-.26,.16,1.60,.17,beam);
      if(i<2){
        const span=(w-.36)/2;
        for(let j=0;j<3;j++)y.box(sx+span/2,.37+j*.26,front-.27,span-.10,.17,.10,wood);
        y.stick([sx+.1,.27,front-.19],[sx+span-.10,.97,front-.19],.08,oak);
        y.box(sx+.22,.84,front-.17,.27,.06,.045,iron);
      }
    }
    const tx=right-.1,tz=z+.07;
    for(const s of [-1,1]){
      y.box(tx+s*.23,.51,tz,.10,.32,1.39,wood);
      y.box(tx,.51,tz+s*.66,.48,.32,.09,oak);
      y.box(tx,.23,tz+s*.47,.45,.29,.14,beam);
    }
    y.box(tx,.46,tz,.38,.06,1.19,'#494c42');
    y.prop('Hay',right-.54,0,front+.13,.84);
    y.prop('Bucket',left+.03,0,front+.20,.46);
  }else if(smith||smelter){
    // Stone throat through the rear eave, with the fire mouth facing the clear working bay.
    furnace(y,x+.52,back-.31,high?5.86:4.54,.80);
    if(smelter&&high)furnace(y,4.42,-1.10,3.92,.58);
    if(smith){
      const ax=x-.27,az=front-.54;
      y.shaft(ax,0,az,.28,.36,.57,wood,9);
      y.box(ax,.68,az,.39,.22,.33,iron);y.box(ax,.83,az,.65,.11,.37,iron);
      y.add(painted(new THREE.ConeGeometry(.14,.38,6),iron).rotateZ(-Math.PI/2),ax+.42,.81,az);
    }else y.prop('Cauldron',.07,0,front+.41,.79);
    y.prop('Bucket',right-.17,0,front+.11,.48);
    y.prop('Barrel',left+.25,0,z+.06,.77);
  }else{
    timberStack(y,x+.03,back+.23,high?4:3);
    y.prop('Chest',right-.19,0,front+.01,.64);
    if(high)handcart(y,-3.34,1.98,.58);
  }
}
function plain(base){
  const g=base.index?base.toNonIndexed():base.clone();
  for(const a of Object.keys(g.attributes))if(!['position','normal','color'].includes(a))g.deleteAttribute(a);
  return g;
}
function trade(y,id,level,staticCrane=true,original=null){
  const {wood,beam,oak,ashlar,stone,shade,tile,cut}=y.palette,high=level===3;
  if(id==='quarry'){
    // The working face stays visible as blocks move into the new dressing yard.
    if(original)y.add(plain(original).scale(.49,.59,.51),-1.20,0,-1.36);
    y.leanTo(-2.88,-.80,-1.98,2.02,2.75,2.17,tile,true);
    if(high){
      y.walls(-1.89,-2.38,2.1,.75,1.92);
      y.prop('Table_Small',-1.84,0,-.83,.75);
    }
    if(staticCrane)crane(y,.58,-.40,high?1.20:.92);
    for(let n=0;n<(high?6:3);n++){
      const px=-2.32+n%3*.93,pz=1.24+(n%2)*.07,py=.31+Math.floor(n/3)*.59;
      y.box(px,py,pz,.87,.56,.83,n%3?ashlar:stone,(n%3-1)*.027);
      if(n%2===0)for(let i=0;i<3;i++)y.box(px-.28+i*.23,py+.26,pz+.40,.06,.055,.06,shade);
    }
    y.prop('Bucket',2.31,0,1.87,.54);
  }else{
    // A low stack from the original wood yard remains beside the plank-built lodge.
    if(original)y.add(plain(original).scale(.43,.46,.41),1.48,0,-1.45);
    const cx=-1.10,cz=-.92,w=3.15,d=2.83,eaves=high?3.16:2.37;
    // Board cladding, with narrow cover battens and a raised sill above the earth.
    y.box(cx,.15,cz,w+.12,.30,d+.10,shade);
    y.box(cx,eaves*.5,cz,w,eaves,d,beam);
    for(const side of [-1,1]){
      for(let i=0;i<12;i++){
        const px=cx+w*((i+.5)/12-.5);
        y.box(px,eaves*.51,cz+side*(d/2+.024),w/12-.012,eaves*.93,.065,i%4===1?oak:wood);
      }
      for(let i=0;i<10;i++){
        const pz=cz+d*((i+.5)/10-.5);
        y.box(cx+side*(w/2+.024),eaves*.51,pz,.065,eaves*.93,d/10-.012,i%5===2?oak:wood);
      }
    }
    y.gable(cx,eaves,cz,w+.44,d+.46,high?1.62:1.18,tile,true);
    const face=cz+d/2+.12,doorX=cx-.58;
    y.box(doorX,.87,face,.95,1.56,.10,beam);
    for(let i=0;i<5;i++)y.box(doorX+(i-2)*.15,.84,face+.065,.139,1.47,.07,oak);
    for(const dy of [.39,1.22])y.box(doorX-.21,dy,face+.117,.31,.075,.04,y.palette.iron);
    y.stick([doorX-.33,.27,face+.11],[doorX+.33,1.43,face+.11],.085,wood);
    y.box(doorX+.26,.86,face+.145,.12,.06,.08,y.palette.iron);
    y.box(doorX,1.69,face+.025,1.11,.15,.21,wood);
    y.box(doorX,.09,face+.18,1.08,.18,.46,stone);
    y.leanTo(cx+w/2-.03,2.61,cz,2.66,high?2.83:2.35,1.76,tile,true);
    timberStack(y,1.57,-.74,high?4:3);
    y.prop('TreeStump_Moss',-2.45,0,1.56,.61);
    if(high)handcart(y,2.38,1.83,.89);
    for(const px of [-.32,.81]){
      for(const side of [-1,1])y.stick([px,0,1.36+side*.31],[px+.09,.74,1.36],.12,wood);
      y.box(px,.78,1.36,.23,.15,.81,oak);
    }
    y.box(.29,.9,1.36,2.02,.14,.37,cut,.023);
    const wx=cx+.68,wy=high?2.11:1.37;
    y.box(wx,wy,face,.70,.77,.12,beam);
    y.box(wx,wy,face+.08,.52,.59,.07,y.palette.dark);
    for(let i=0;i<3;i++)y.box(wx-.39-i*.1,wy,face+.10,.096,.61,.065,oak);
    y.box(wx-.50,wy-.14,face+.15,.29,.075,.04,beam);
    y.box(wx,wy,face+.139,.055,.6,.07,wood);
    y.box(wx,wy-.38,face+.05,.83,.11,.25,oak);
  }
}
// A stall is built at full worker scale. Its counter faces the aisle at local +z.
function stall(y,x,z,yaw,i,level,weighing=false){
  const s=new Yard(y.palette),{wood,oak,cut,beam,iron}=s.palette,w=2.45,d=1.48;
  for(const side of [-1,1]){
    for(const end of [-1,1]){
      const h=end===1?2.02:2.52;
      s.box(side*w/2,h/2,end*d/2,.10,h,.10,wood);
      s.stick([side*w/2,h-.43,end*d/2],[side*(w/2-.38),h-.08,end*d/2],.075,oak);
    }
    s.stick([side*w/2,2.54,-d*.60],[side*w/2,2.01,d*.65],.095,beam);
  }
  const colours=['#8a3f33','#4d6961','#a37d36','#6d555e','#596680','#827348'];
  const dyes=[new THREE.Color(colours[i%6]),new THREE.Color('#c9b692')];
  for(let n=0;n<8;n++){
    const l=-w*.56+n*w*.14,r=l+w*.14,cloth=dyes[n%2];
    const pts=[];
    for(let k=0;k<4;k++){
      const height=t=>2.60-.50*t-.11*Math.sin(Math.PI*t),depth=t=>-d*.63+t*d*1.36;
      const a=k/4,b=(k+1)/4;
      const top=[[l,height(a),depth(a)],[l,height(b),depth(b)],[r,height(b),depth(b)],[r,height(a),depth(a)]];
      for(const i of [0,1,2,0,2,3])pts.push(...top[i]);
      for(const i of [2,1,0,3,2,0]){const [x,y,z]=top[i];pts.push(x,y-.012,z);}
    }
    const cover=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
    s.parts.push(painted(cover,cloth));
    s.box((l+r)/2,2.025,d*.73,r-l,.15+(n%2)*.035,.042,cloth);
  }
  s.box(0,.90,.37,w-.04,.13,.71,oak);
  for(let j=0;j<8;j++)s.box((j-3.5)*w/8,.56,.65,w/8-.015,.58,.065,j%3?wood:oak);
  for(const side of [-1,1])s.box(side*(w/2-.12),.48,.41,.12,.89,.17,beam);
  const wares=i%6;
  if(weighing){
    for(let j=0;j<5;j++)s.box(0,-.064,-.64+j*.16,w-.14,.14,.156,j%2?wood:oak);
    s.prop('Bag_Standing',-.83,.966,.36,.35);
    s.prop('Crate',.84,.966,.39,.38);
  }else if(wares===0||wares===3){
    for(let j=0;j<11;j++){
      const g=painted(new THREE.IcosahedronGeometry(wares===0?.115:.14,0),wares===0?['#916048','#b25036','#677d48'][j%3]:'#ae834b');
      if(wares===3)g.scale(1.45,.72,.88);
      s.add(g,-.89+(j%6)*.31,.996+(wares===0?.07:.05),.23+Math.floor(j/6)*.23);
    }
  }else if(wares===1){
    for(let j=0;j<4;j++)s.add(painted(new THREE.CylinderGeometry(.11,.11,.70,9),['#50695c','#965541','#b2a27d','#667487'][j]).rotateX(Math.PI/2),-.76+j*.46,1.07,.36);
  }else if(wares===2){
    for(let j=0;j<4;j++)s.prop('Bag_Standing',-.77+j*.48,.965,.40,.35+(j%2)*.1);
  }else if(wares===4){
    for(let j=0;j<5;j++){const px=-.8+j*.38;s.shaft(px,.96,.41,.12,.15,.18,cut,9);s.shaft(px,1.14,.41,.078,.12,.1,wood,9);}
  }else{
    for(let j=0;j<4;j++)s.box(-.75+j*.44,1.02,.36,.32,.11,.51,j%2?iron:cut,.09*j);
  }
  if(level>1&&!weighing)s.box(0,.36,-.47,w-.16,.085,.38,wood);
  y.add(s.finish().rotateY(yaw),x,0,z);
}

function market(level,variant){
  const y=new Yard(rural),lane=level===1?1.75:level===2?2.12:2.53,spacing=3.02;
  // The open lane runs from the town entrance to the back of the square.
  for(let row=0;row<level;row++)for(const side of [-1,1]){
    const wares=2*row+(side===1?1:0)+(variant?2:0);
    const slot=2*row+(side===1?1:0);
    const at=variant?fairStall(level,slot):{x:side*lane,z:(row-(level-1)/2)*spacing,yaw:-side*Math.PI/2};
    stall(y,at.x,at.z,at.yaw,wares,level,variant&&slot<level);
  }
  if(level>1){
    const rear=-(level-1)*spacing/2-1.62;
    y.prop('Barrel',lane-.46,0,rear,.97);
    y.prop('Crate',-lane-.06,0,rear,.68);
    if(level===3){
      // A merchant's dray is long enough for two bales and has wheels above knee height.
      handcart(y,variant?1.02:1.94,variant?2.95:4.85,variant?-.86:1.24,1.40,'goods');
      if(variant){
        const z=4.97;
        y.box(0,2.89,z,3.46,.18,.16,y.palette.wood);
        for(const side of [-1,1]){
          y.box(side*1.57,1.45,z,.15,2.90,.15,y.palette.oak);
          y.stick([side*1.57,2.35,z],[side*.99,2.82,z],.12,y.palette.wood);
          y.box(side*.44,2.70,z,.025,.34,.025,y.palette.iron);
        }
        y.box(0,2.47,z,1.12,.41,.12,'#68513b');
        for(const side of [-1,1])y.add(painted(new THREE.CylinderGeometry(.14,.14,.033,12),'#bc9b67').rotateX(Math.PI/2),side*.18,2.47,z+.072);
      }
    }
  }
  const g=y.finish();g.userData.stalls=2*level;return g;
}

// The cathedral is a single great work. The crossing and polygonal choir are visible from the map.
function cathedral(){
  const y=new Yard(churchStone);
  const {ashlar,stone,shade,tile,oak,wood,iron,beam}=churchStone;
  const bronze=swatch(91,61,27), dark=swatch(21,25,24);
  const glass=[swatch(27,55,56),swatch(80,42,38),swatch(51,63,69),swatch(101,73,36)];
  const aisle=3.85, nave=1.84, transeptZ=-1.02, west=5.03;
  const bayCentres=[2.08,-3.90], pierBays=[3.45,.72,-2.68,-5.12];
  function stoneShape(s,depth,dye){
    return painted(new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:false,curveSegments:5}),dye);
  }
  function stoneGable(a,z,width,length,eave,rise){
    const half=width/2,back=z-length/2,front=z+length/2,peak=eave+rise;
    a.roofPlane([-half,eave,back],[-half,eave,front],[0,peak,back],[0,peak,front],tile);
    a.roofPlane([half,eave,front],[half,eave,back],[0,peak,front],[0,peak,back],tile);
    a.box(0,peak+.018,z,.13,.11,length,tile);
    for(const end of [back,front]){
      const face=new THREE.Shape();face.moveTo(-half,0);face.lineTo(half,0);face.lineTo(0,rise);face.closePath();
      a.add(stoneShape(face,.23,stone),0,eave-.06,end-.115);
      for(const side of [-1,1])a.stick([side*(half+.075),eave-.01,end],[0,peak+.13,end],.18,ashlar,.32);
      a.box(0,eave+.03,end,width+.13,.15,.34,ashlar);
    }
  }
  // Two circular arcs meet at the crown. The ring can stand free across a real opening.
  function pointedFrame(a,x,spring,z,r,band,depth,cap=false){
    const at=(side,t,R)=>[side*(R*Math.cos(t)-r),R*Math.sin(t)];
    const outer=2*r+band, top=Math.acos(r/outer);
    for(const side of [-1,1]){
      const s=new THREE.Shape();
      for(let i=0;i<=6;i++){const p=at(side,i*Math.PI/18,2*r);if(i)s.lineTo(...p);else s.moveTo(...p);}
      for(let i=6;i>=0;i--)s.lineTo(...at(side,top*i/6,outer));
      s.closePath();a.add(stoneShape(s,depth,ashlar),x,spring,z);
      if(cap){
        const fill=new THREE.Shape();fill.moveTo(side*(r+band),0);
        for(let i=1;i<=6;i++)fill.lineTo(...at(side,top*i/6,outer));
        fill.lineTo(0,outer*Math.sin(top)+.10);
        fill.lineTo(side*(r+band),outer*Math.sin(top)+.10);fill.closePath();
        a.add(stoneShape(fill,depth-.04,stone),x,spring,z+.02);
      }
    }
  }
  function rose(a,x,cy,z,r){
    const disk=(radius,color,depth)=>a.add(painted(new THREE.CircleGeometry(radius,32),color),x,cy,z+depth);
    const ring=(cx,yy,rr,tube,color,depth)=>a.add(painted(new THREE.TorusGeometry(rr,tube,5,24),color),cx,yy,z+depth);
    disk(r+.12,shade,.012);disk(r,dark,.034);
    for(let i=0;i<8;i++){
      const angle=(i+.5)*Math.PI/4, vx=Math.cos(angle), vy=Math.sin(angle);
      const petal=new THREE.Shape();petal.moveTo(-r*.19,0);
      petal.quadraticCurveTo(-r*.22,r*.19,0,r*.36);
      petal.quadraticCurveTo(r*.22,r*.19,r*.19,0);petal.quadraticCurveTo(0,-r*.29,-r*.19,0);
      const pane=painted(new THREE.ShapeGeometry(petal,5),glass[i%4]);
      a.add(pane.rotateZ(angle-Math.PI/2),x+vx*r*.57,cy+vy*r*.57,z+.052);
      a.stick([x+vx*r*.27,cy+vy*r*.27,z+.069],[x+vx*r*.35,cy+vy*r*.35,z+.069],r*.066,ashlar);
      const spoke=i*Math.PI/4;
      a.stick([x+Math.cos(spoke)*r*.25,cy+Math.sin(spoke)*r*.25,z+.069],[x+Math.cos(spoke)*r*.94,cy+Math.sin(spoke)*r*.94,z+.069],r*.057,ashlar);
    }
    disk(r*.24,glass[3],.08);ring(x,cy,r*.265,r*.047,ashlar,.094);
    ring(x,cy,r*.966,r*.065,ashlar,.085);ring(x,cy,r+.105,.072,stone,.045);
  }
  function pinnacle(a,x,base,z,r,h){
    a.box(x,base+.12,z,r*1.45,.24,r*1.45,ashlar);
    a.shaft(x,base+.23,z,.035,r,h,ashlar,4);
  }
  function bellTower(x){
    const a=new Yard(churchStone), breadth=2.58, half=breadth/2, post=.40;
    a.walls(0,0,breadth,breadth,7.56);
    for(const side of [-1,1]){
      for(const end of [-1,1]){
        a.box(side*(half-.04),3.62,end*(half-.04),.46,7.24,.46,stone);
        a.box(side*(half-.04),1.01,end*(half-.04),.62,2.02,.62,shade);
      }
      lancet(a,side*(half+.02),3.05,.03,.59,2.30,1,side*Math.PI/2);
    }
    lancet(a,0,2.18,half+.03,.74,2.51,2);
    lancet(a,0,5.25,half+.03,.55,1.35,1);
    a.box(0,7.11,0,breadth+.21,.17,breadth+.21,ashlar);
    // Four corner piers carry the heads of all eight belfry arches. The bells hang from a crossbeam.
    for(const dx of [-1,1])for(const dz of [-1,1])a.box(dx*(half-post/2),8.55,dz*(half-post/2),post,2.1,post,stone);
    const opening=(breadth-2*post-.22)/2, r=opening/2;
    for(let face=0;face<4;face++){
      const b=new Yard(churchStone),spring=8.70,band=.11;
      b.box(0,(7.55+spring)/2,0,.22,spring-7.55,.26,ashlar);
      for(const side of [-1,1])pointedFrame(b,side*(r+.11),spring,-.14,r,band,.28,true);
      a.add(b.finish().rotateY(face*Math.PI/2),Math.sin(face*Math.PI/2)*(half-.14),0,Math.cos(face*Math.PI/2)*(half-.14));
    }
    a.box(0,9.60,0,breadth+.21,.30,breadth+.21,ashlar);
    for(const side of [-1,1])a.box(side*(half-post/2),8.94,0,.22,.19,2*half-.16,wood);
    a.box(0,9.11,0,2*half-.18,.18,.22,beam);
    castBell(a,0,9.03,0,x<0?.67:.54);
    a.roof(0,9.78,0,breadth+.11,breadth+.11,1.46,tile,1);
    for(const dx of [-1,1])for(const dz of [-1,1])pinnacle(a,dx*(half-.05),9.69,dz*(half-.05),.20,.93);
    a.shaft(0,11.26,0,.035,.087,.49,bronze,8);
    y.add(a.finish(),x,0,4.34);
  }

  // Long nave with a clear band of high glazing above the sloping aisle roofs.
  y.walls(0,-.04,nave*2,10.14,6.42);
  stoneGable(y,-.04,nave*2+.35,10.40,6.42,2.23);
  for(const side of [-1,1]){
    const outer=side*(aisle+.18), inner=side*(nave-.04), front=4.81,back=-5.19;
    y.walls(side*(nave+aisle)/2,(front+back)/2,aisle-nave,front-back,2.98);
    const ends=side>0?[front+.08,back-.08]:[back-.08,front+.08];
    y.roofPlane([outer,3.03,ends[0]],[outer,3.03,ends[1]],[inner,4.38,ends[0]],[inner,4.38,ends[1]],tile);
    // Close the triangular aisle ends where the lean-to meets the clerestory.
    const endWall=new THREE.Shape();
    endWall.moveTo(side*aisle,2.96);endWall.lineTo(side*nave,2.96);
    endWall.lineTo(side*nave,4.31);endWall.closePath();
    for(const end of [back,front])y.add(stoneShape(endWall,.12,stone),0,0,end-.06);
    for(const z of bayCentres)for(const dz of [-.40,.40]){
      lancet(y,side*(nave+.012),4.57,z+dz,.42,1.36,1,side*Math.PI/2);
      lancet(y,side*(aisle+.017),.87,z+dz,.48,1.66,1,side*Math.PI/2);
    }
    for(const z of pierBays){
      const a=new Yard(churchStone);
      a.box(4.71,1.19,0,.70,2.38,.64,stone);
      a.box(4.71,.25,0,.91,.50,.87,shade);
      a.box(4.66,3.00,0,.48,1.25,.55,stone);
      a.box(4.66,3.62,0,.61,.16,.67,ashlar);
      pinnacle(a,4.66,3.70,0,.24,.59);
      // The lower curve springs from the outer pier; daylight shows between its arch and the aisle roof.
      const s=new THREE.Shape();s.moveTo(4.72,2.96);s.bezierCurveTo(4.18,3.69,3.74,4.88,1.79,5.12);
      s.lineTo(1.79,5.57);s.quadraticCurveTo(3.42,5.35,4.72,3.56);s.closePath();
      a.add(stoneShape(s,.32,ashlar),0,0,-.16);
      y.add(a.finish().rotateY(side<0?Math.PI:0),0,0,z);
    }
  }
  // A separate transverse roof crosses the nave. Its two gables carry traceried windows.
  const arm=new Yard(churchStone);
  arm.walls(0,0,3.18,11.66,5.19);
  stoneGable(arm,0,3.49,12.0,5.19,1.98);
  for(const side of [-1,1]){
    const face=new Yard(churchStone);
    for(const dx of [-.49,.49])lancet(face,dx,1.00,0,.66,2.15,2);
    rose(face,0,4.20,.04,.63);
    lancet(face,0,5.48,.28,.42,.77,1);
    arm.add(face.finish().rotateY(side<0?Math.PI:0),0,0,side*5.853);
  }
  y.add(arm.finish().rotateY(Math.PI/2),0,0,transeptZ);

  // A faceted east end, with a separate lancet set square to each exposed face.
  const apseZ=-5.1, apseR=2.13, facets=8, step=2*Math.PI/facets;
  y.shaft(0,0,apseZ,apseR,apseR,4.97,stone,facets);
  y.shaft(0,.03,apseZ,apseR+.16,apseR+.16,.43,shade,facets);
  y.shaft(0,4.80,apseZ,apseR+.12,apseR+.12,.21,ashlar,facets);
  y.shaft(0,5.0,apseZ,0,apseR+.21,2.41,tile,facets);
  for(let i=2;i<6;i++){
    const angle=(i+.5)*step,flat=apseR*Math.cos(step/2);
    lancet(y,Math.sin(angle)*flat,1.29,apseZ+Math.cos(angle)*flat,.76,2.70,2,angle);
  }

  for(const x of [-3.0,3.0])bellTower(x);
  // Three projecting orders of stone frame the paired doors above the west steps.
  y.box(0,.29,west+.24,3.42,.58,.68,shade);y.steps(0,west+.79,3.59,3,.155,.37);
  const r=.85,spring=2.39;
  for(let i=0;i<10;i++){
    const left=-r+2*r*i/10+.008,right=left+2*r/10-.016;
    const head=x=>spring+Math.sqrt(4*r*r-(Math.abs(x)+r)**2);
    const s=new THREE.Shape();s.moveTo(left,.56);s.lineTo(right,.56);s.lineTo(right,head(right));s.lineTo(left,head(left));s.closePath();
    y.add(stoneShape(s,.09,i%3===0?wood:oak),0,0,west+.07);
  }
  for(let i=0;i<3;i++){
    const radius=r+.20*i,z=west+.17+.13*i;
    pointedFrame(y,0,spring,west+.025,radius,.19,z-west+.105);
    for(const side of [-1,1]){
      const x=side*(radius+.065);
      y.box(x,(spring+.55)/2,(west+z)/2+.03,.20,spring-.55,z-west+.08,stone);
      y.shaft(x,.55,z+.06,.093,.093,spring-.55,ashlar,8);
      y.box(x,spring-.045,z+.065,.245,.13,.215,stone);
    }
  }
  for(const s of [-1,1])for(const h of [1.06,1.87])y.box(s*.43,h,west+.19,.72,.070,.06,iron);
  y.add(painted(new THREE.CylinderGeometry(1.14,1.18,.41,32),shade).rotateX(Math.PI/2),0,5.73,west+.165);
  rose(y,0,5.73,west+.372,1.04);
  for(const [x,h] of [[-.40,.51],[0,.93],[.40,.51]])lancet(y,x,7.15,west+.254,.22,h,1);

  // An octagonal timber-and-slate flèche rises out of the four roofs at their crossing.
  y.shaft(0,6.83,transeptZ,1.05,1.14,2.24,shade,8);
  y.shaft(0,8.82,transeptZ,1.12,1.13,.21,ashlar,8);
  y.shaft(0,9.04,transeptZ,.84,.97,.37,tile,8);
  y.shaft(0,9.41,transeptZ,.76,.76,1.02,dark,8);
  for(let i=0;i<8;i++){
    const a=i*step;
    y.shaft(Math.sin(a)*.77,9.37,transeptZ+Math.cos(a)*.77,.075,.095,1.11,oak,6);
  }
  y.shaft(0,10.42,transeptZ,.86,.92,.16,wood,8);
  y.shaft(0,10.58,transeptZ,.47,.98,1.04,tile,8);
  y.shaft(0,11.62,transeptZ,.045,.47,2.26,tile,8);
  y.shaft(0,13.86,transeptZ,.038,.075,.67,bronze,8);
  y.box(0,14.34,transeptZ,.37,.063,.066,bronze);
  return y.finish();
}

export const layoutNames={
  chapel:['Parish chapel'],cathedral:['Cathedral'],keep:['Courtyard keep'],market:['Market square','Cloth fair'],storehouse:['Store yard','Loading gallery'],
  stable:['Courser mews','Remount yard'],carpenter:['Joiner’s yard','Sawpit yard'],smelter:['Furnace yard','Casting house'],
  weaponsmith:['Smith’s yard','Open forge'],woodcutter:['Forester’s lodge','Split-log camp'],quarry:['Derrick yard','Bank quarry']
};
function alternateTrade(y,id,level,source){
  const {wood,oak,beam,cut,stone,shade,ashlar,tile,iron}=y.palette;
  const high=level===3,mid=level>=2;
  if(id==='quarry'){
    y.add(plain(source).scale(.56,.65,.60),-1.32,0,-.85);
    for(let row=0;row<level;row++)for(let j=0;j<4-row;j++){
      const x=-1.10+j*.88+row*.13,z=-1.90-row*.32;
      y.box(x,row*.48+.25,z,.83,.48,.70,j%3?stone:ashlar);
    }
    if(mid)y.add(bankParts().frame.clone(),bankMount.x,0,bankMount.z);
    if(high)y.leanTo(-2.65,-.69,1.11,2.55,2.45,1.90,tile,true);
    for(let j=0;j<level+1;j++)y.box(-2.29+j*.92,.26,2.08,.87,.52,.74,j%2?stone:ashlar);
    y.prop('Bucket',-.19,0,.79,.56);return;
  }
  if(id==='woodcutter'){
    const w=2.43+level*.21,d=2.14+level*.22,eave=1.84+level*.19,cx=-1.36,cz=-.73;
    y.box(cx,.10,cz,w+.18,.2,d+.18,shade);
    for(let j=0;j<Math.ceil(eave/.24);j++){
      const h=.26+j*.235;
      for(const sign of [-1,1]){
        y.add(painted(new THREE.CylinderGeometry(.14,.155,w+.23,8),j%3?wood:oak).rotateZ(Math.PI/2),cx,h,cz+sign*d/2);
        y.add(painted(new THREE.CylinderGeometry(.14,.145,d+.19,8),j%4?wood:cut).rotateX(Math.PI/2),cx+sign*w/2,h+.048,cz);
      }
    }
    y.gable(cx,eave+.21,cz,w+.59,d+.62,1.04+.18*level,tile,true);
    const f=cz+d/2+.17;
    y.box(cx,.94,f,.97,1.74,.14,beam);for(let n=0;n<4;n++)y.box(cx+(n-1.5)*.2,.9,f+.09,.18,1.6,.08,oak);
    for(const dy of [.45,1.35])y.box(cx,dy,f+.16,.76,.1,.06,wood);
    timberStack(y,1.47,-1.06,level+2);y.prop('TreeStump_Moss',1.8,0,1.40,.64);
    if(mid)y.leanTo(cx+w/2-.17,2.69,-.87,d,2.16+.13*level,1.63,tile,true);
    if(high)handcart(y,-1.72,2.31,Math.PI*.44,1.12);return;
  }
  const stable=id==='stable',storage=id==='storehouse';
  const compact=storage?.73:stable?.77:.78;
  y.add(plain(source).scale(compact,storage?.91:.95,compact),-.86,0,-.80);
  const x=stable?4.09:storage?2.63:2.22,z=1.03,w=stable?3.45:2.70,d=2.55+(level-1)*.43;
  const front=z+d/2;
  if(stable){
    // Covered feeding gallery and a railed paddock with an open entrance on the lane.
    for(const side of [-1,1])for(let i=0;i<=2;i++){
      const px=x+side*w/2,pz=z-d/2+i*d/2;
      y.box(px,.70,pz,.14,1.40,.14,beam);
      if(i<2)for(const ht of [.47,1.02])y.box(px,ht,pz+d/4,.09,.13,d/2,oak);
    }
    y.box(x,.48,z-.49,1.49,.36,.47,wood);y.box(x,.69,z-.49,1.33,.085,.35,y.palette.thatch);
    if(mid)y.leanTo(x-w/2-.25,x+w/2+.16,z-.54,d*.81,3.02,2.08,tile);
    if(high){y.framing(x,0,-1.67,w*.87,1.38,2.42);y.gable(x,2.42,-1.67,w,1.74,1.26,tile);}
    y.prop('Hay',x+w/2+.46,0,front-.61,.81);return;
  }
  if(storage){
    const floor=.62;
    y.box(x,floor/2,z,w,floor,d,shade);
    for(let i=0;i<10;i++)y.box(x,floor+.05,z+d*((i+.5)/10-.5),w+.11,.10,d/10-.015,i%3?oak:wood);
    y.steps(x,front+.12,1.13,3,.20,.24);
    for(let i=0;i<level+1;i++)y.prop(i%2?'Barrel':'Crate',x+(i%2-.5)*.97,floor+.10,z-.75+Math.floor(i/2)*.7,i%2?.87:.72);
    if(mid)y.leanTo(x-w/2-.19,x+w/2+.14,z,d+.25,3.17,2.31,tile,true);
    if(high){y.box(x+w/2,2.22,front+.25,.17,4.40,.18,beam);y.stick([x+w/2,4.22,front+.25],[x+.22,4.34,front+.79],.18,wood);
      y.box(x+.22,3.16,front+.79,.052,2.32,.052,cut);y.prop('Bag_Standing',x+.22,1.45,front+.79,.57);}
    return;
  }
  if(id==='carpenter'){
    // Two sleepers carry the timber over a recessed sawpit.
    y.box(x,.055,z,1.68,.11,d-.17,shade);
    for(const side of [-1,1])y.box(x+side*.85,.18,z,.23,.36,d,wood);
    for(const station of [-.67,.67])y.box(x,.40,z+station,2.12,.19,.25,oak);
    y.box(x+.20,.61,z,.47,.26,d+.39,cut);
    if(mid)y.leanTo(x-w/2-.24,x+w/2+.20,z,d+.16,3.09,2.05,tile);
    if(high){timberStack(y,-1.75,-3.94,3);handcart(y,1.71,-2.01,Math.PI*.40,1.12);}
  }else{
    furnace(y,x+.18,z-.68,2.67+level*.64,.83);
    if(id==='smelter'){
      for(let j=0;j<level+1;j++){y.box(x+(j%2-.5)*.71,.16,z+.29+Math.floor(j/2)*.59,.64,.32,.49,shade);
        y.box(x+(j%2-.5)*.71,.33,z+.29+Math.floor(j/2)*.59,.38,.035,.29,iron);}
    }else{
      y.prop('Bucket',x+.91,0,front-.42,.60);
    }
    if(mid)y.leanTo(x-w/2-.17,x+w/2+.17,z+.42,d-.48,2.95,2.05,tile);
    if(high){
      y.walls(x,-1.46,w*.91,1.31,1.16);
      y.framing(x,1.16,-1.46,w*.91,1.31,1.26);
      y.gable(x,2.42,-1.46,w*1.06,1.76,1.04,tile);
    }
  }
}

// A fixture is authored in the worker's local space. Its moving geometry has
// its own pivot but shares buffers across every workplace of the same trade.
let smithAnvil;
export function smithAnvilModel(){
  if(smithAnvil)return smithAnvil;
  const y=new Yard(craft),{wood,oak,iron,shade}=craft,top=.68;
  y.shaft(0,0,0,.245,.285,.47,wood,10);
  y.shaft(0,.34,0,.252,.26,.035,iron,10);
  y.box(0,.49,0,.35,.045,.25,iron);y.box(0,.55,0,.22,.11,.16,shade);
  y.box(0,top-.046,0,.48,.092,.218,iron);
  y.add(painted(new THREE.ConeGeometry(.092,.25,8),iron).rotateZ(-Math.PI/2),.35,top-.06,0);
  y.box(-.19,.16,.24,.045,.20,.05,oak);
  smithAnvil=y.finish();return smithAnvil;
}
const stationParts=new Map();
export function workStation(kind){
  if(stationParts.has(kind))return stationParts.get(kind);
  const y=new Yard(craft),m=new Yard(craft),{wood,oak,cut,stone,shade,iron}=craft;
  const leather='#8b6441',grain='#be9a54',flour='#c8ac79';
  const bench=(height,width=1.04)=>{
    for(const side of [-1,1])for(const f of [.30,.70])y.box(side*(width/2-.08),height/2,f,.085,height,.085,wood);
    y.box(0,height-.05,.50,width,.10,.57,oak);y.box(0,.30,.54,width-.04,.085,.13,wood);
  };
  let origin=[0,0,0],drive;
  if(kind==='weaponsmith'||kind==='armourer'){
    y.add(smithAnvilModel().clone(),-.101,0,.808);
    if(kind==='weaponsmith')y.box(-.102,.716,.808,.35,.072,.10,'#bc6637');
    else y.add(painted(new THREE.SphereGeometry(.17,10,5),iron).scale(1,.49,.73),-.101,.673,.808);
    for(let i=0;i<7;i++)m.box(Math.cos(i*2.4)*.21,.11+(i%3)*.065,Math.sin(i*2.4)*.14,.013,.031,.013,'#ffc06b');
    origin=[-.101,.746,.808];drive=(o,t)=>{
      const age=((t/(2*Math.PI)-5/53)%1+1)%1;o.visible=age<.12;
      o.scale.setScalar(.15+age*8);o.position.y=origin[1]+age*1.28;
    };
  }else if(kind==='bakery'){
    bench(.96);y.prop('Bag_Standing',-.40,.96,.64,.28);
    const dough=painted(new THREE.SphereGeometry(.21,12,7),flour).scale(1.14,.40,.76);
    m.add(dough,0,.04,0);origin=[0,.96,.34];
    drive=(o,t)=>{o.scale.set(1+.11*Math.sin(t),.88+.18*Math.cos(t),1+.12*Math.sin(t));};
  }else if(kind==='mill'){
    bench(.81);y.shaft(0,.81,.36,.32,.34,.11,shade,16);m.shaft(0,0,0,.31,.32,.105,stone,16);
    m.shaft(.14,.09,0,.03,.031,.14,oak,8);origin=[0,.918,.36];drive=(o,t)=>o.rotation.y=-t;
  }else if(kind==='ropemaker'){
    bench(.91,1.16);for(const side of [-1,1]){y.box(side*.44,1.09,.63,.068,.40,.08,wood);y.stick([side*.44,1.23,.63],[side*.11,1.15,.38],.021,grain);}
    m.add(painted(new THREE.CylinderGeometry(.048,.048,.35,9),cut).rotateZ(Math.PI/2),0,0,0);
    origin=[0,1.17,.35];drive=(o,t,hand,mid)=>{o.position.copy(mid);o.rotation.x=t;};
  }else if(kind==='tanner'){
    bench(.91);y.box(0,.96,.46,.66,.09,.50,cut);
    const skin=painted(new THREE.CylinderGeometry(1,1,.023,9),leather).scale(.36,1,.29);
    y.add(skin,.014,1.02,.45);m.box(0,-.018,.053,.19,.046,.060,iron);m.box(0,0,0,.065,.055,.084,wood);
    origin=[0,1.06,.31];drive=(o,t,hand)=>o.position.copy(hand);
  }else if(kind==='smelter'){
    y.box(0,.76,.69,.48,.10,.74,wood);for(const s of [-1,1])y.box(s*.21,.37,.67,.09,.74,.13,oak);
    y.box(0,.87,.67,.41,.15,.57,leather);y.stick([0,.84,.86],[0,.84,1.14],.11,iron);
    m.box(0,0,-.25,.41,.065,.53,wood);m.box(0,0,-.52,.26,.065,.19,cut);
    origin=[0,1.01,.91];drive=(o,t,hand,mid)=>o.rotation.x=Math.asin(Math.max(-.65,Math.min(.85,(mid.y-origin[1])/.56)));
  }else if(kind==='market'){
    y.shaft(0,.965,.58,.11,.15,.07,iron,8);y.box(0,1.18,.58,.045,.43,.04,iron);
    m.box(0,0,0,.65,.035,.035,cut);for(const s of [-1,1]){
      for(const j of [-1,1])m.stick([s*.28,0,0],[s*.28+j*.093,-.18,0],.010,cut);
      m.shaft(s*.28,-.205,0,.113,.07,.034,iron,10);
    }
    origin=[0,1.38,.58];drive=(o,t)=>o.rotation.z=.15*Math.sin(t);
    y.prop('Bag_Standing',.42,.95,.44,.25);
  }else if(kind==='stable'){
    for(const s of [-1,1]){y.box(s*.39,.52,.65,.085,1.04,.09,wood);y.stick([s*.38,.75,.45],[s*.42,1.2,.80],.07,oak);}
    for(let i=-2;i<=2;i++)y.stick([i*.15,.72,.51],[i*.18,1.15,.78],.052,oak);
    y.box(0,.75,.60,.86,.11,.30,wood);y.prop('Hay',.11,.78,.63,.48);
    m.prop('Wheat_3',0,-.12,0,.31);origin=[0,1.15,.38];drive=(o,t,hand,mid)=>o.position.copy(mid);
  }else if(kind==='flax'){
    // Rooted neighbour plants and the handful that comes free as the hands rise.
    const stem=(garden,x,z,h,colour)=>{
      garden.stick([x,0,z],[x+.015,h,z+.017],.012,colour);
      for(const s of [-1,1]){
        garden.stick([x,h*.64,z],[x+s*.05,h*.79,z+.016],.012,'#667e4c');
        garden.add(painted(new THREE.IcosahedronGeometry(.025,0),'#8189a3'),x+s*.05,h*.80,z+.016);
      }
    };
    for(let i=0;i<10;i++)stem(y,(i%2?1:-1)*(.20+(i%3)*.067),.39+(i%4)*.056,.69+.05*(i%5),'#75834e');
    for(let i=0;i<5;i++)stem(m,(i-2)*.023,(i%3)*.025,.87+.024*(i%3),'#829354');
    origin=[0,0,.33];drive=(o,t,hand,mid)=>{
      o.position.set(mid.x,mid.y-.852,mid.z-.012);
      o.rotation.z=.11*Math.sin(t);
    };
  }else if(kind==='bowyer'||kind==='carpenter'){
    // The blade runs down beside the last trestle; the short end clears the worker’s feet.
    for(const x of [.06,.84])for(const z of [.77,1.07])y.stick([x,.02,z+(z<1?-.10:.10)],[x,.57,.92],.083,wood);
    y.box(.45,.585,.92,1.12,.095,.43,oak);
    y.box(.39,.674,1.05,1.13,kind==='bowyer'?.053:.087,kind==='bowyer'?.12:.22,cut);
    m.box(0,0,0,.25,.085,kind==='bowyer'?.12:.22,cut);
    origin=[-.31,.674,1.05];drive=(o,t)=>{
      const u=((t/(Math.PI*2)-6/13)%3+3)%3,drop=Math.min(1,Math.max(0,(u-2.02)/.65));
      o.position.set(origin[0]-.08*drop,origin[1]-.57*drop*drop,origin[2]+.09*drop);
      o.rotation.z=.9*drop;
    };
  }else {stationParts.set(kind,null);return null;}
  const result={base:y.finish(),part:m.parts.length?m.finish():null,origin,drive};
  stationParts.set(kind,result);return result;
}
const gripPaths=new Map();
function gripPath(kind,rig){
  const key=kind+'/'+rig;if(gripPaths.has(key))return gripPaths.get(key);
  const name=villageJobs[kind][0],clip=clipOf(rig,name);if(!clip)return null;
  const points=Array.from({length:clip.frames},(_,f)=>[-1,1].map(side=>{
    const m=boneOf(rig,name,f,side<0?15:11),x=side*.669,y=rig==='female'?1.423:1.410,z=.085;
    return new THREE.Vector3(m[0]*x+m[1]*y+m[2]*z+m[3],m[4]*x+m[5]*y+m[6]*z+m[7],m[8]*x+m[9]*y+m[10]*z+m[11]);
  }));
  gripPaths.set(key,points);return points;
}
export function stationObject(kind,material){
  const spec=workStation(kind);if(!spec)return null;
  const group=new THREE.Group();
  const piece=g=>{const o=new THREE.Mesh(g,material);o.castShadow=o.receiveShadow=true;group.add(o);return o;};
  piece(spec.base);
  if(spec.part){
    const move=piece(spec.part),hand=new THREE.Vector3(),mid=new THREE.Vector3();move.position.set(...spec.origin);
    if(kind==='weaponsmith'||kind==='armourer'){move.visible=false;group.userData.rest=()=>{move.visible=false;};}
    group.userData.pose=(t,rig='male')=>{
      const path=gripPath(kind,rig);if(!path)return;
      const f=((t%1)+1)%1*path.length,i=Math.floor(f),a=path[i%path.length],b=path[(i+1)%path.length];
      hand.lerpVectors(a[0],b[0],f-i);mid.lerpVectors(a[1],b[1],f-i).lerp(hand,.5);
      spec.drive(move,t*2*Math.PI,hand,mid);
    };
  }
  return group;
}

// Props sit beside the working entrance, leaving the centre approach free.
const dressing={
  storehouse:[['Bags',-3.4,4.0,.95],['Barrel',3.67,3.99,1.09],['Crate',2.76,4.31,.74]],
  woodcutter:[['TreeStump_Moss',-2.64,2.65,.73],['WoodLog_Moss',2.6,2.1,.59,.55]],
  carpenter:[['Chest',-2.88,2.47,.69],['Crate',2.82,2.61,.67]],
  stable:[['Hay',4.2,3.7,.91],['Bucket',-3.89,3.63,.52]],
  weaponsmith:[['Bucket',-2.75,2.76,.62],['Barrel',2.78,2.76,.98]],
  smelter:[['Cauldron',-2.62,2.47,.93],['Bucket',2.62,2.44,.62]],
  quarry:[['Bucket',2.56,2.66,.57],['Crate',-2.53,2.45,.72]],
  farm:[['Bags',-6.5,3.83,.86],['Crate',6.31,3.71,.66],['Wheat_3',-6.22,3.24,.89],['Wheat_3',-6.45,3.18,.96],['Wheat_3',-6.39,3.05,.81]],
  mill:[['Bags',-2.68,2.3,1.01],['Bag_Standing',2.73,2.29,.88]],
  bakery:[['Bags',-2.78,3.07,.88],['Bench_1',2.61,3.3,.78]],
};
function flaxPlot(base){
  const planted=new Yard(woodshed),g=plain(base),p=g.attributes.position,col=g.attributes.color;
  // Keep the soil triangles of the existing strip field. Flax grows from their crests.
  const xyz=[],rgb=[];
  for(let i=0;i<p.count;i+=3)if(col.getX(i)<.20)for(let j=i;j<i+3;j++){
    xyz.push(p.getX(j),p.getY(j),p.getZ(j));rgb.push(col.getX(j),col.getY(j),col.getZ(j));
  }
  const soil=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(xyz,3)).setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  soil.computeVertexNormals();planted.parts.push(soil);
  const greenery=[],dyes=[];
  const stalk=new THREE.Color('#788552'),leaf=new THREE.Color('#748247'),bloom=new THREE.Color('#8795b8');
  const tri=(a,b,c,tone)=>{greenery.push(...a,...b,...c);for(let j=0;j<3;j++)dyes.push(tone.r,tone.g,tone.b);};
  for(const row of [-1.42,1.42])for(let i=0;i<39;i++)for(const side of [-1,1])for(let j=0;j<3;j++){
    const n=Math.sin(i*16.3+j*2.29+row+side),x=-7.82+i*.41+(side>0?.16:0)+j*.051;
    const z=row+side*.15+.048*n,h=.88+.14*n, tip=[x+.034,h,z-.015];
    tri([x-.013,.34,z],[x+.013,.34,z],tip,stalk);tri([x,.34,z+.015],[x,.34,z-.015],tip,stalk);
    for(const sign of [-1,1]){
      const a=[x,.59,z],b=[x+sign*.074,h-.06,z+.041],c=[x+.024,.67,z-.018];
      tri(a,b,c,leaf);tri(c,b,a,leaf);
    }
    for(let k=0;k<5;k++){
      const a=(k+.11)*2*Math.PI/5,b=(k+.91)*2*Math.PI/5;
      tri(tip,[tip[0]+.049*Math.cos(b),h+.020,z+.049*Math.sin(b)],[tip[0]+.049*Math.cos(a),h+.020,z+.049*Math.sin(a)],bloom);
    }
  }
  const crop=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(greenery,3)).setAttribute('color',new THREE.Float32BufferAttribute(dyes,3));
  crop.computeVertexNormals();planted.parts.push(crop);
  return planted.finish();
}

const bankFrames=new WeakMap();
export const quarryFrame=geo=>bankFrames.get(geo)||geo;
let hoistParts;
function bankParts(){
  if(hoistParts)return hoistParts;
  const f=new Yard(woodshed),wheel=new Yard(woodshed),load=new Yard(woodshed);
  const {wood,oak,beam,cut,ashlar,iron}=woodshed;
  for(const x of [-1.38,.60]){
    for(const side of [-1,1])f.stick([x,.12,.4+side*1.28],[x,2.10,.40],.19,wood);
    f.box(x,.1,.4,.34,.20,2.80,beam);
  }
  for(const z of [-.88,2.03])f.stick([1.01,.10,z],[1.01,3.87,.46],.24,wood);
  f.stick([1.01,3.77,-.62],[1.01,4.23,3.08],.24,oak);
  f.stick([1.01,1.80,.41],[1.01,4.13,2.59],.17,wood);
  const roller=(yard,x,y,z,r,d,c)=>yard.add(painted(new THREE.CylinderGeometry(r,r,d,12),c).rotateZ(Math.PI/2),x,y,z);
  for(const [z,h] of [[.48,3.83],[2.97,4.16]])roller(f,1.01,h,z,.20,.23,beam);
  f.stick([.97,1.81,.63],[.97,4.02,.50],.045,cut);f.stick([.97,4.02,.50],[.97,4.35,2.97],.045,cut);
  const r=1.57;
  for(let i=0;i<30;i++){
    const a=i*Math.PI/15,b=(i+1)*Math.PI/15;
    for(const x of [-.69,.69])wheel.stick([x,r*Math.cos(a),r*Math.sin(a)],[x,r*Math.cos(b),r*Math.sin(b)],.15,wood);
    if(i%5===0)wheel.stick([-.69,0,0],[-.69,r*Math.cos(a),r*Math.sin(a)],.14,oak);
    wheel.add(painted(new THREE.BoxGeometry(1.44,.114,.31),i%3?oak:cut).rotateX(a),0,r*Math.cos(a),r*Math.sin(a));
  }
  // Open-centred drum on two stub axles. The operator can stand at the bottom.
  for(const side of [-1,1])roller(wheel,side*1.02,0,0,.145,.72,beam);
  for(let k=0;k<3;k++){const a=k*Math.PI*2/3;wheel.stick([.69,0,0],[.69,1.57*Math.cos(a),1.57*Math.sin(a)],.10,oak);}
  roller(wheel,1.33,0,0,.22,.61,wood);
  for(let i=0;i<7;i++)roller(wheel,1.09+i*.075,0,0,.24,.046,cut);
  load.box(0,0,0,.95,.50,.71,ashlar);
  for(const x of [-.36,.36]){load.box(x,-.013,0,.054,.53,.73,iron);load.stick([x,.25,0],[0,.58,0],.044,cut);}
  hoistParts={frame:f.finish(),wheel:wheel.finish(),load:load.finish(),rope:painted(new THREE.BoxGeometry(.042,1,.042),cut)};
  return hoistParts;
}
export function quarryHoist(material){
  const g=new THREE.Group(),p=bankParts();
  const part=geo=>{const o=new THREE.Mesh(geo,material);o.castShadow=o.receiveShadow=true;g.add(o);return o;};
  const w=part(p.wheel),l=part(p.load),rope=part(p.rope);
  w.position.set(-.39,1.81,.4);l.position.set(.97,.34,3.11);rope.position.set(.97,2,3.11);
  g.position.set(bankMount.x,0,bankMount.z);
  g.userData.pose=t=>{
    const {theta}=hoistCycle(t);w.rotation.x=theta;l.position.y=.34+.22*theta;
    const under=l.position.y+.58;rope.scale.y=4.16-under;rope.position.y=(4.16+under)/2;
  };g.userData.pose(0);return g;
}
function standingBank(base){
  const h=quarryHoist(null);h.updateMatrixWorld(true);
  const still=mergeGeometries([base,...h.children.map(m=>m.geometry.clone().applyMatrix4(m.matrixWorld))]);
  still.computeBoundingBox();still.computeBoundingSphere();bankFrames.set(still,base);return still;
}

const finished=new Map();
export function settlementBuilding(name,base,source,layout=0){
  const variant=layout===1 && layoutNames[name.split('.')[0]]?.length===2;
  const cache=variant?name+'/court':name;
  if(finished.has(cache))return finished.get(cache);
  const [id,number]=name.split('.'), level=Number(number)||1;
  if(name==='cathedral'){const g=cathedral();finished.set(cache,g);return g;}
  if(id==='chapel' && level>=1 && level<=3){const g=chapel(level);finished.set(cache,g);return g;}
  if(id==='flax' && base){const g=flaxPlot(base);finished.set(cache,g);return g;}
  if(id==='market' && level<=3){const g=market(level,variant);finished.set(cache,g);return g;}
  if(variant && id!=='keep' && level<=3){
    const y=new Yard(finishes[id]||rural);alternateTrade(y,id,level,source(id==='storehouse'&&level>1?name:id));
    const g=id==='quarry'&&level>=2?standingBank(y.finish()):y.finish();finished.set(cache,g);return g;
  }
  if(id==='keep'&&level>=1&&level<=5){
    const g=keep(level);
    finished.set(cache,g);return g;
  }
  const upgraded=level>1&&level<=3&&trades[id]&&!base;
  if(!upgraded&&(!base||!dressing[id]))return base;
  const y=new Yard(finishes[id]||rural);
  if(upgraded&&['carpenter','stable','smelter','weaponsmith'].includes(id)&&source(id))extension(y,id,level,source(id));
  else if(upgraded)trade(y,id,level,true,source(id));
  else{
    y.parts.push(plain(base));
    if(id==='smelter' && level===1)furnace(y,3.31,1.32,2.77,.80);
    for(const [prop,x,z,h,angle=0,ground=0] of dressing[id])y.prop(prop,x,ground,z,h,angle);
  }
  const g=y.finish();finished.set(cache,g);return g;
}
