// Ground-centred CC0 props baked from the village, dungeon and nature packs.
// A building, including its loose props, is one cached vertex-coloured mesh in town and on the map.
import * as THREE from 'three';
import { clipOf, boneOf } from './anim.js';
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
export const keepNames=['Timber hall','Watch hall','Stone donjon','Castellan’s keep','High keep'];
function keep(tier,variant=false){
  const y=new Yard(rural), {wood,shade,stone,ashlar,tile,thatch,dark}=y.palette, w=6.8+tier*.87, d=5+tier*.85, z=-1.15;
  const masonry=tier>=3, h=[0,2.3,4.3,8.2,10.3,12.7][tier];
  y.walls(0,z,w,d,h);
  if(tier<=3){
    const j=tier===3?.65:.45,fh=tier===3?1.85:3;
    y.framing(0,h,z,w+j,d+j,fh);
    y.roof(0,h+fh,z,w+1.3,d+1.1,2.6+tier*.36,tier===1?thatch:tile,.38);
    for(const x of [-w*.24,w*.24])y.window(x,h+fh*.55,z+(d+j)/2+.1,.76,1.05);
  }else{
    y.corbels(0,h,z,w,d);
    y.parapet(0,h,z,w,d);
    y.framing(0,h,z-.35,w*.66,d*.56,1.85);
    y.roof(0,h+1.85,z-.35,w*.73,d*.65,2.9,tile,.44);
  }
  if(masonry){
    for(const s of [-1,1]){
      // Stepped buttresses widen the foot of the donjon and frame its forebuilding.
      for(let n=0;n<3;n++){
        const foot=1.22-n*.22,rise=h*(.235-n*.034);
        const bottom=n===0?0:n===1?h*.235:h*.436;
        y.box(s*(w/2-.47),bottom+rise/2,z+d/2+.09,foot,rise,foot*.83,stone);
        y.box(s*(w/2-.47),bottom+rise,z+d/2+.09,foot+.09,.14,foot*.83+.1,ashlar);
      }
      for(let j=0;j<(tier===5?3:2);j++){
        const wy=3.5+j*(h-4)/(tier===5?3:2);
        y.window(s*w*.31,wy,z+d/2+.03,.52,1.27);
        y.window(s*w/2,wy+.36,z+.65,.53,1.35,s*Math.PI/2);
      }
    }
  }
  if(tier>=2){
    const tx=w/2-.4,tz=z-d*.39,r=1.26+tier*.14,top=h+(tier<=3?4:2.8);
    y.roundMasonry(tx,0,tz,r+.26,r,top);
    for(const fraction of [.26,.68])y.shaft(tx,top*fraction,tz,r+.22,r+.27,.19,ashlar);
    y.shaft(tx,top,tz,r+.16,r,.65,stone);
    y.turretRoof(tx,top+.65,tz,r+.37,2.2+tier*.17,tile);
    for(let i=0;i<4;i++){
      const a=.73+i*.48,sy=top-1.12-i*1.95,dx=Math.sin(a),dz=Math.cos(a);
      y.box(tx+dx*(r+.04),sy,tz+dz*(r+.04),.3,1.17,.16,stone,a);
      y.box(tx+dx*(r+.13),sy+.025,tz+dz*(r+.13),.13,.86,.06,dark,a);
    }
  }
  if(tier>=4&&!variant){
    const tx=-w/2+.2, tz=z+d/2-.7, r=tier===5?1.76:1.32;
    y.shaft(tx,h*.49,tz,r,r*.51,1.7,shade);
    y.roundMasonry(tx,h*.49+1.7,tz,r,r,h*.51-.3);
    y.shaft(tx,h+1.25,tz,r+.2,r,.35,ashlar);
    y.turretRoof(tx,h+1.6,tz,r+.28,2.4,tile);
    y.box(tx,h,tz+r,.24,.93,.14,dark);
  }
  const f=z+d/2, entryWidth=tier>=4?4.5:3.5, entryH=tier>=4?4:3.18;
  if(masonry){
    y.walls(0,f+1,entryWidth,2.15,entryH);
    for(const side of [-1,1])for(let course=0;course<Math.floor(entryH/.52);course++){
      const wide=course%2===0;
      y.box(side*(entryWidth/2-(wide?.22:.1)),course*.49+.26,f+2.10,wide?.53:.29,.43,wide?.24:.35,course%3?stone:ashlar);
    }
  }
  else y.box(0,entryH/2,f+1,entryWidth,entryH,2.15,wood);
  y.roof(0,entryH,f+1,entryWidth+.65,2.82,1.25,tier===1?thatch:tile,.3);
  y.door(0,.57,f+2.12,1.53,1.95);y.steps(0,f+2.41,2.08,3,.19,.33);
  for(const s of [-1,1])y.prop('Torch',s*1.16,.73,f+2.14,.98);
  if(tier===5){
    const tx=-w*.39,tz=z-d/2+.18,r=1.8;
    y.roundMasonry(tx,0,tz,r+.25,r,h+1.1);
    y.shaft(tx,h+1.1,tz,r+.28,r,.5,ashlar);
    for(let i=0;i<8;i++)y.box(tx+Math.sin(i*Math.PI/4)*r,h+1.98,tz+Math.cos(i*Math.PI/4)*r,.73,.78,.51,stone,i*Math.PI/4);
  }
  y.chimney(-w*.32,z-d*.15,h+(tier<=3?2:1.3),tier<=2?3.5:3.9);
  if(tier>=3&&!variant){
    // Oak hoarding and a sheltered side door on the lower service court.
    const sx=w/2+.61,sz=z+d*.18;
    y.leanTo(w/2-.05,sx+.95,sz,d*.57,3.16,2.17,tile);
    y.prop('Door_Round',w/2+.055,0,sz,2.27,Math.PI/2);
    y.prop('Bags',sx,0,sz-.78,.67);
  }
  if(variant){
    // A square stair bay flanks the open gallery, with a steeper roof over the stair landing.
    const tx=w*.49,tz=z+d*.24,tw=2.16+.26*tier,td=2.37+.16*tier,th=h+(tier<3?2.50:2.26);
    y.walls(tx,tz,tw,td,th);
    if(tier<4)y.framing(tx,th,tz,tw+.15,td+.14,.76);
    y.gable(tx,th+(tier<4?.76:0),tz,tw+.53,td+.48,1.07+tier*.15,tier===1?thatch:tile);
    for(let j=1;j<=Math.min(tier,3);j++)y.window(tx,th*j/(Math.min(tier,3)+1),tz+td/2+.08,.38,.82);
    const porchY=tier<3?2.5:3.0;
    y.leanTo(tx+tw/2-.04,tx+tw/2+1.10,tz,td*.71,porchY+.67,porchY-.10,tier===1?thatch:tile);
  }
  y.prop('Barrel',-entryWidth*.76,0,f+1.6,1);
  y.prop('Chest',entryWidth*.73,0,f+.67,.62,.4);
  return y.finish();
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
    if(smelter&&high)furnace(y,right+.14,back+.81,3.92,.58);
    if(smith){
      const ax=x-.27,az=front-.54;
      y.shaft(ax,0,az,.28,.36,.57,wood,9);
      y.box(ax,.68,az,.39,.22,.33,iron);y.box(ax,.83,az,.65,.11,.37,iron);
      y.add(painted(new THREE.ConeGeometry(.14,.38,6),iron).rotateZ(-Math.PI/2),ax+.42,.81,az);
    }else y.prop('Cauldron',x-.58,0,z+.55,.79);
    y.prop('Bucket',right-.17,0,front+.11,.48);
    y.prop('Barrel',left+.25,0,z+.06,.77);
  }else{
    y.prop('Table_Small',x-.05,0,front-.68,.79);
    timberStack(y,x+.03,back+.23,high?4:3);
    y.prop('Chest',right-.19,0,front+.01,.64);
    if(high)handcart(y,-3.34,1.98,.58);
    // A fresh board and two work stops give the joiner a usable bench.
    y.box(x-.04,.83,front-.68,1.61,.09,.24,y.palette.cut,.045);
    for(const dx of [-.63,.57])y.box(x+dx,.87,front-.53,.095,.12,.11,wood);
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
function stall(y,x,z,yaw,i,level){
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
  if(wares===0||wares===3){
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
  if(level>1)s.box(0,.36,-.47,w-.16,.085,.38,wood);
  y.add(s.finish().rotateY(yaw),x,0,z);
}

function market(level,variant){
  const y=new Yard(rural),lane=level===1?1.75:level===2?2.12:2.53,spacing=3.02;
  // The open lane runs from the town entrance to the back of the square.
  for(let row=0;row<level;row++)for(const side of [-1,1]){
    const wares=2*row+(side===1?1:0)+(variant?2:0);
    if(variant&&row===0){
      stall(y,side*1.45,-(level-1)*1.33,side*-.065,wares,level);
    }else{
      const x=side*(variant?2.72+.28*level:lane);
      const z=variant?-(level-1)*1.33+(row-.43)*spacing+1.20:(row-(level-1)/2)*spacing;
      stall(y,x,z,-side*Math.PI/2+(variant?side*.085:0),wares,level);
    }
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

export const layoutNames={
  keep:['Hall keep','Stair-tower keep'],market:['Market square','Cloth fair'],storehouse:['Store yard','Loading gallery'],
  stable:['Courser mews','Remount yard'],carpenter:['Joiner’s yard','Sawpit yard'],smelter:['Furnace yard','Casting house'],
  weaponsmith:['Smith’s yard','Open forge'],woodcutter:['Forester’s lodge','Split-log camp'],quarry:['Derrick yard','Bank quarry']
};
export function placeLayout(x=0,z=0){
  const hash=Math.imul(Math.round(x/3),73856093)^Math.imul(Math.round(z/3),19349663);
  return (hash^(hash>>>8)^(hash>>>16))&1;
}
function alternateTrade(y,id,level,source){
  const {wood,oak,beam,cut,stone,shade,ashlar,tile,iron}=y.palette;
  const high=level===3,mid=level>=2;
  if(id==='quarry'){
    y.add(plain(source).scale(.56,.65,.60),-1.32,0,-.85);
    for(let row=0;row<level;row++)for(let j=0;j<4-row;j++){
      const x=-1.10+j*.88+row*.13,z=-1.90-row*.32;
      y.box(x,row*.48+.25,z,.83,.48,.70,j%3?stone:ashlar);
    }
    if(mid)crane(y,1.03,-.86,high?1.02:.79);
    if(high)y.leanTo(-2.65,-.69,1.11,2.55,2.45,1.90,tile,true);
    for(let j=0;j<level+1;j++)y.box(-2.29+j*.92,.26,2.08,.87,.52,.74,j%2?stone:ashlar);
    y.prop('Bucket',2.30,0,.92,.56);return;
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
    y.prop('Hay',x+.52,0,front-.39,.81);return;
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
      y.shaft(x-.36,0,front-.31,.34,.42,.66,wood,9);y.box(x-.36,.76,front-.31,.71,.22,.35,iron);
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
    bench(.95,1.18);y.shaft(0,.95,.58,.11,.15,.07,iron,8);y.box(0,1.18,.58,.045,.43,.04,iron);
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
    bench(.90,1.13);y.box(0,.95,.53,kind==='bowyer'?.13:.34,.07,1.04,cut);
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
const finished=new Map();
export function quarryStudy(){
  if(!finished.has('hoist-study')){const y=new Yard(woodshed);trade(y,'quarry',3,false);finished.set('hoist-study',y.finish());}
  return finished.get('hoist-study');
}
export function settlementBuilding(name,base,source,layout=0){
  const variant=layout===1 && Object.hasOwn(layoutNames,name.split('.')[0]);
  const cache=variant?name+'/court':name;
  if(finished.has(cache))return finished.get(cache);
  const [id,number]=name.split('.'), level=Number(number)||1;
  if(id==='market' && level<=3){const g=market(level,variant);finished.set(cache,g);return g;}
  if(variant && id!=='keep' && level<=3){
    const y=new Yard(finishes[id]||rural);alternateTrade(y,id,level,source(id==='storehouse'&&level>1?name:id));
    const g=y.finish();finished.set(cache,g);return g;
  }
  if(id==='keep'&&level>=1&&level<=5){
    const g=keep(level,variant).scale(1.53,1.53,1.53);g.computeBoundingBox();g.computeBoundingSphere();
    finished.set(cache,g);return g;
  }
  const upgraded=level>1&&level<=3&&trades[id]&&!base;
  if(!upgraded&&(!base||!dressing[id]))return base;
  const y=new Yard(finishes[id]||rural);
  if(upgraded&&['carpenter','stable','smelter','weaponsmith'].includes(id)&&source(id))extension(y,id,level,source(id));
  else if(upgraded)trade(y,id,level,true,source(id));
  else{
    y.parts.push(plain(base));
    for(const [prop,x,z,h,angle=0,ground=0] of dressing[id])y.prop(prop,x,ground,z,h,angle);
  }
  const g=y.finish();finished.set(cache,g);return g;
}
