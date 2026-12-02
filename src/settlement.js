// Ground-centred CC0 props baked from the village, dungeon and nature packs.
// A building, including its loose props, is one cached vertex-coloured mesh in town and on the map.
import * as THREE from 'three';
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

const wood='#684832', oak='#926d46', cut='#bc9262', beam='#43342a', iron='#45484a',
  stone='#a49d8a', shade='#7b786e', ashlar='#beb5a0', plaster='#ccb895', dark='#332c25',
  slate='#565d62', tile='#865943', thatch='#947c4e', moss='#737651';
function painted(g, color) {
  if (g.index) g=g.toNonIndexed();
  g.deleteAttribute('uv');
  const c=new THREE.Color(color), rgb=new Float32Array(g.attributes.position.count*3);
  for(let i=0;i<rgb.length;i+=3){rgb[i]=c.r;rgb[i+1]=c.g;rgb[i+2]=c.b;}
  g.setAttribute('color',new THREE.BufferAttribute(rgb,3));
  g.computeVertexNormals(); return g;
}
class Yard {
  constructor(){this.parts=[];}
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
    if(g) this.add(g.clone().scale(h,h,h).rotateY(angle),x,y,z);
  }
  // A hipped roof, built in courses. The projecting bottom of each course casts an eave shadow.
  roof(x,y,z,w,d,h,c,hip=.55){
    const ring=t=>{
      const a=w/2*(1-t*hip), b=d/2*(1-t);
      return [[-a,t*h,b],[a,t*h,b],[a,t*h,-b],[-a,t*h,-b]];
    };
    // Individual overlapping courses share a single geometry. Break joints between rows.
    const points=[],colors=[],rows=Math.max(4,Math.ceil(h/.42)),base=new THREE.Color(c);
    const blend=(a,b,t)=>a.map((n,i)=>n+(b[i]-n)*t);
    for(let row=0;row<rows;row++){
      const low=ring(row/rows),high=ring((row+1)/rows);
      for(let side=0;side<4;side++){
        const next=(side+1)%4, length=Math.hypot(low[side][0]-low[next][0],low[side][2]-low[next][2]);
        const count=Math.max(1,Math.ceil(length/(c===thatch?.46:.68)));
        for(let col=row%2?-.5:0;col<count;col++){
          const a=Math.max(0,col/count),b=Math.min(1,(col+1)/count);
          const p=blend(low[side],low[next],a),q=blend(low[side],low[next],b);
          const u=blend(high[side],high[next],a),v=blend(high[side],high[next],b);
          const noise=(Math.sin(row*21.7+col*77+side*23.43)*43758.5453)%1;
          for(const n of [p,q]){n[0]*=1.014;n[2]*=1.03;n[1]-=.014+(noise+1)*.008;}
          points.push(...p,...q,...v,...p,...v,...u);
          const dye=base.clone().multiplyScalar(.95+.095*noise+(row%3)*.017);
          for(let k=0;k<6;k++)colors.push(dye.r,dye.g,dye.b);
        }
      }
    }
    const surface=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(points,3)).setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    surface.computeVertexNormals();this.add(surface,x,y,z);
    this.box(x,y-.065,z,w,.17,d,beam);
    this.box(x,y+h,z,Math.max(.14,w*(1-hip)),.15,.18,c);
  }
  corbels(x,y,z,w,d){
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
    for(let i=0;i<number;i++){const h=(number-i)*rise;this.box(x,h/2,z+i*run,width,h,run+.03,shade);}
  }
  door(x,y,z,w,h) {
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
    this.box(x,base+h/2,z,.76,h,.81,shade);
    for(let i=0;i<3;i++)this.box(x,base+h-.3+i*.13,z,.84+i*.045,.1,.88+i*.04,ashlar);
    this.box(x,base+h+.035,z,.52,.09,.55,dark);
  }
  window(x,y,z,w,h,rot=0) {
    const W=(dx,dy,dz,a,b,d,c)=>this.box(x+dx*Math.cos(rot)+dz*Math.sin(rot),y+dy,z-dx*Math.sin(rot)+dz*Math.cos(rot),a,b,d,c,rot);
    W(0,0,0,w+.18,h+.17,.17,ashlar);W(0,0,.11,w,h,.10,dark);W(0,0,.19,.08,h,.08,stone);
    W(0,h*.16,.15,w,.09,.1,stone);W(0,-h*.54,.06,w+.35,.17,.36,shade);
  }
  framing(x,y,z,w,d,h) {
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
    for(const s of [-1,1]){
      this.box(x,y+.28,z+s*d/2,w,.56,.45,stone);
      this.box(x+s*w/2,y+.28,z,.45,.56,d,stone);
      for(let i=0;i<=Math.round(w/1.65);i++)this.box(x+w*(i/Math.round(w/1.65)-.5),y+.79,z+s*d/2,.78,.78,.54,ashlar);
      for(let i=1;i<Math.round(d/1.65);i++)this.box(x+s*w/2,y+.79,z+d*(i/Math.round(d/1.65)-.5),.54,.78,.78,ashlar);
    }
  }
  shelter(x,z,w,d,eaves,c=tile) {
    for(const i of [-1,1])for(const j of [-1,1]){
      const ax=x+i*(w/2-.17),az=z+j*(d/2-.17);
      this.box(ax,eaves/2,az,.21,eaves,.21,oak);
      this.stick([ax,eaves-.68,az],[ax-i*.67,eaves,az],.13,wood);
    }
    this.roof(x,eaves,z,w+.35,d+.38,Math.min(1.4,d*.34),c,.24);
  }
  finish(){
    const geo=mergeGeometries(this.parts);geo.computeBoundingBox();geo.computeBoundingSphere();return geo;
  }
}
export const keepNames=['Timber hall','Watch hall','Stone donjon','Castellan’s keep','High keep'];
function keep(tier){
  const y=new Yard(), w=6.8+tier*.87, d=5+tier*.85, z=-1.15;
  const masonry=tier>=3, h=[0,2.3,4.3,8.2,10.3,12.7][tier];
  y.walls(0,z,w,d,h);
  if(tier<=3){
    const j=tier===3?.65:.45,fh=tier===3?1.85:3;
    y.framing(0,h,z,w+j,d+j,fh);
    y.roof(0,h+fh,z,w+1.3,d+1.1,2.6+tier*.36,tier===1?thatch:tier===2?tile:slate,.38);
    for(const x of [-w*.24,w*.24])y.window(x,h+fh*.55,z+(d+j)/2+.1,.76,1.05);
  }else{
    y.corbels(0,h,z,w,d);
    y.parapet(0,h,z,w,d);
    y.framing(0,h,z-.35,w*.66,d*.56,1.85);
    y.roof(0,h+1.85,z-.35,w*.73,d*.65,2.9,slate,.44);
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
    y.shaft(tx,0,tz,r,r+.26,top,shade);
    for(let j=1;j<top/2;j++)y.shaft(tx,j*1.85,tz,r+.14,r+.18,.21,ashlar);
    y.shaft(tx,top,tz,r+.16,r,.65,stone);
    y.shaft(tx,top+.65,tz,.055,r+.42,2.2+tier*.17,slate);
    for(let i=0;i<4;i++){
      const a=.73+i*.48,sy=top-1.12-i*1.95,dx=Math.sin(a),dz=Math.cos(a);
      y.box(tx+dx*(r+.04),sy,tz+dz*(r+.04),.3,1.17,.16,stone,a);
      y.box(tx+dx*(r+.13),sy+.025,tz+dz*(r+.13),.13,.86,.06,dark,a);
    }
  }
  if(tier>=4){
    const tx=-w/2+.2, tz=z+d/2-.7, r=tier===5?1.76:1.32;
    y.shaft(tx,h*.49,tz,r,r*.51,1.7,shade);
    y.shaft(tx,h*.49+1.7,tz,r,r,h*.51-.3,stone);
    y.shaft(tx,h+1.25,tz,r+.2,r,.35,ashlar);
    y.shaft(tx,h+1.6,tz,.055,r+.28,2.4,slate);
    y.box(tx,h,tz+r,.24,.93,.14,dark);
  }
  const f=z+d/2, entryWidth=tier>=4?4.5:3.5, entryH=tier>=4?4:2.65;
  y.box(0,entryH/2,f+1,entryWidth,entryH,2.15,masonry?shade:wood);
  y.roof(0,entryH,f+1,entryWidth+.65,2.82,1.25,masonry?slate:thatch,.3);
  y.door(0,.57,f+2.12,1.53,1.95);y.steps(0,f+2.41,2.08,3,.19,.33);
  for(const s of [-1,1])y.prop('Torch',s*1.16,.73,f+2.14,.98);
  if(tier===5){
    const tx=-w*.39,tz=z-d/2+.18,r=1.8;
    y.shaft(tx,0,tz,r,r+.25,h+1.1,shade);
    y.shaft(tx,h+1.1,tz,r+.28,r,.5,ashlar);
    for(let i=0;i<8;i++)y.box(tx+Math.sin(i*Math.PI/4)*r,h+1.98,tz+Math.cos(i*Math.PI/4)*r,.73,.78,.51,stone,i*Math.PI/4);
  }
  y.chimney(-w*.32,z-d*.15,h+(tier<=3?2:1.3),tier<=2?3.5:3.9);
  if(tier>=3){
    // Oak hoarding and a sheltered side door on the lower service court.
    const sx=w/2+.61,sz=z+d*.18;
    y.shelter(sx,sz,1.92,d*.57,2.66,slate);
    y.prop('Door_Round',w/2+.055,0,sz,2.27,Math.PI/2);
    y.prop('Bags',sx,0,sz-.78,.67);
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
  for(let n=0;n<count;n++)for(let i=0;i<count-n;i++){
    const g=painted(new THREE.CylinderGeometry(.16,.19,2.05,8),i%2?wood:oak).rotateZ(Math.PI/2);
    y.add(g,x,.19+n*.285,z+(i+n/2)*.34);
  }
}
function crane(y,x,z,size){
  const h=3.7*size;
  y.box(x,h/2,z,.35,h,.38,oak);
  y.stick([x-.82,h-.2,z],[x+2.1*size,h+.48,z],.28,wood);
  y.stick([x,.8,z],[x+1.55*size,h+.31,z],.22,oak);
  y.box(x+2*size,h-.4,z,.055,1.7,.055,beam);
  y.add(painted(new THREE.CylinderGeometry(.69,.69,.22,12),oak).rotateZ(Math.PI/2),x-.36,h*.37,z);
  for(let i=0;i<4;i++){
    const a=i*Math.PI/4;
    y.stick([x-.49,h*.37+Math.sin(a)*.66,z+Math.cos(a)*.66],[x-.49,h*.37-Math.sin(a)*.66,z-Math.cos(a)*.66],.09,beam);
  }
  y.box(x+2*size,h-1.36,z,.89,.5,.7,ashlar);
}
function furnace(y,x,z,h){
  y.shaft(x,0,z,.95,1.32,h*.45,shade,10);
  y.shaft(x,h*.45,z,.59,.94,h*.55,stone,10);
  for(const k of [.43,.71,.95])y.shaft(x,h*k,z,k>.5?.72:1.06,k>.5?.75:1.08,.17,ashlar,10);
  y.shaft(x,h,z,.53,.53,.09,dark,10);
  y.box(x,.70,z+1.07,.86,1.13,.19,dark);
  y.box(x,.37,z+1.18,.64,.33,.08,'#bb6a38');
  y.box(x,.16,z+1.4,.98,.29,.66,shade);
}
// The established workshop remains the main range. Put new work bays on its right,
// and offset them forwards enough to read the L-shaped plan from above.
function extension(y,id,level,original){
  const high=level===3,stable=id==='stable',smith=id==='weaponsmith',smelter=id==='smelter';
  const core=plain(original).scale(.93,high?1.055:1,.93);
  y.add(core,stable?-1.05:-.85,0,-.67);
  const x=stable?3.28:2.06,z=stable?1.61:1.01,w=stable?3.66:2.95,d=stable?4.39:3.25;
  const eaves=stable?2.69:2.36;
  y.shelter(x,z,w,d,eaves,high?slate:tile);
  if(high){
    y.framing(x,eaves,z-.29,w-.25,d-.7,stable?2.25:1.89);
    y.roof(x,eaves+(stable?2.25:1.89),z-.29,w+.33,d+.05,stable?1.86:1.57,stable?tile:slate,.17);
    y.prop('Window_2',x,eaves+.38,z+d/2-.55,.93);
    for(const side of [-1,1])y.stick([x+side*w*.41,eaves-.89,z+d*.41],[x+side*w*.29,eaves+.02,z+d*.41],.18,oak);
  }
  if(stable){
    for(let i=0;i<3;i++){
      const sx=x+(i-1)*1.13;
      y.box(sx,.67,z+.29,.15,1.34,2.21,oak);
      y.box(sx+.42,.79,z+1.31,.86,.22,.14,wood);
      y.box(sx+.42,.39,z+1.31,.86,.21,.14,wood);
    }
    y.prop('Hay',x+1.04,0,z+2.1,1.07);
    y.prop('Bucket',x-.86,0,z+1.99,.57);
    if(high)y.prop('Hay',x-.18,eaves+.20,z+1.47,.76);
  }else if(smith||smelter){
    furnace(y,x+.23,z-.97,high?6.48:5.45);
    if(smelter&&high)furnace(y,x+1.07,z+1.13,3.48);
    if(smith){
      const ax=x-.45,az=z+.96;
      y.shaft(ax,0,az,.28,.36,.57,wood,9);
      y.box(ax,.68,az,.39,.22,.33,iron);y.box(ax,.83,az,.65,.11,.37,iron);
      y.add(painted(new THREE.ConeGeometry(.14,.38,6),iron).rotateZ(-Math.PI/2),ax+.42,.81,az);
    }else y.prop('Cauldron',x-.64,0,z+1.16,.87);
    y.prop('Bucket',x+.73,0,z+1.81,.55);
    y.prop('Barrel',x-.62,0,z-.83,.91);
  }else{
    y.prop('Table_Small',x-.15,0,z+.77,.86);
    timberStack(y,x+.1,z-.93,high?4:3);
    y.prop('Chest',x+.81,0,z+1.53,.69);
    if(high)y.prop('Cart',-3.29,0,1.86,1.25,.58);
  }
}
function plain(base){
  const g=base.index?base.toNonIndexed():base.clone();
  for(const a of Object.keys(g.attributes))if(!['position','normal','color'].includes(a))g.deleteAttribute(a);
  return g;
}
function trade(y,id,level,staticCrane=true){
  const high=level===3;
  if(id==='quarry'){
    y.shelter(-1.6,-1.4,2.8,2.6,2.1,high?slate:thatch);
    if(high){ y.walls(-1.6,-2,2.5,1.2,1.9); y.prop('Table_Small',-1.7,0,-.5,.81); }
    if(staticCrane)crane(y,.55,-.44,high?1.23:.88);
    for(let n=0;n<(high?7:3);n++)y.box(-2.2+n%3*.95,.31+Math.floor(n/3)*.58,1.35,.88,.55,.86,n%3?ashlar:stone);
    y.prop('Bucket',2.31,0,1.87,.54);
  }else{
    const width=4.6;
    y.shelter(-.72,-1.03,width,3,high?3.2:2.43,high?tile:thatch);
    if(high){
      y.framing(-.72,0,-1.89,width-.3,1.01,3.13);
      y.framing(-.72,3.2,-1.03,width-.28,2.77,1.42);
      y.roof(-.72,4.62,-1.03,width+.25,3.24,1.46,tile,.14);
      y.window(-.7,3.97,.38,.81,.83);
    }
    for(const x of [-1.66,.05]) {
      for(const z of [.68,1.22])y.stick([x,z===.68?0:.02,z],[x+.2,.87,.95],.15,wood);
      y.box(x,.92,.95,.29,.17,1.01,oak);
    }
    y.box(-.8,1.06,.95,2.98,.19,.69,cut);
    if(!high){
      y.framing(-1.71,2.43,-1.48,2.42,2.12,1.28);
      y.roof(-1.71,3.71,-1.48,2.87,2.61,1.42,thatch,.21);
      y.prop('Window_2',-1.71,2.67,-.32,.76);
    }
    y.prop('Cart',2.45,0,1.3,1.35,Math.PI*.42);
    timberStack(y,2.18,-1.64,high?4:3);
    y.prop('TreeStump_Moss',-2.67,0,1.78,.76);
  }
}
// Props sit beside the working entrance, leaving the centre approach free.
const dressing={
  market:[['Cart',-4.6,4.7,1.42,.68],['Barrel',4.9,4.9,1.02],['Crate',3.82,5.2,.79],['Pumpkin_4',3.86,5.21,.36,0,.79]],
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
  if(!finished.has('hoist-study')){const y=new Yard();trade(y,'quarry',3,false);finished.set('hoist-study',y.finish());}
  return finished.get('hoist-study');
}
export function settlementBuilding(name,base,source){
  if(finished.has(name))return finished.get(name);
  const [id,number]=name.split('.'), level=Number(number)||1;
  if(id==='keep'&&level>=1&&level<=5){
    const g=keep(level).scale(1.53,1.53,1.53);g.computeBoundingBox();g.computeBoundingSphere();
    finished.set(name,g);return g;
  }
  const upgraded=level>1&&level<=3&&trades[id]&&!base;
  if(!upgraded&&(!base||!dressing[id]))return base;
  const y=new Yard();
  if(upgraded&&['carpenter','stable','smelter','weaponsmith'].includes(id)&&source(id))extension(y,id,level,source(id));
  else if(upgraded)trade(y,id,level);
  else{
    y.parts.push(plain(base));
    for(const [prop,x,z,h,angle=0,ground=0] of dressing[id])y.prop(prop,x,ground,z,h,angle);
  }
  const g=y.finish();finished.set(name,g);return g;
}
