// Route one coherent enclosure through free ground. It may overlap existing wards;
// wall-topology clips the redundant interior stretches and joins the shared boundary.
import {BUILDINGS} from '../economy.js';
import {MATERIALS} from '../walls.js';
const TAU=Math.PI*2;
export const ROUTE_GRID={bearings:64,radialStep:2,straightRun:32,straighten:2};
export function segmentDistance(p,a,b){const dx=b.x-a.x,dz=b.z-a.z,k=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1)));return Math.hypot(p.x-a.x-k*dx,p.z-a.z-k*dz);}
export function enclosureRoute(base,t,g,{center={x:0,z:0},radius=30,minRadius=8,maxRadius,containsBase=()=>false,material='wood'}={}){
 const M=MATERIALS[material];
 const obstacles=[...base.buildings.filter(b=>!containsBase(b)).map(b=>({x:b.x-center.x,z:b.z-center.z,r:BUILDINGS[b.kind].radius+M.thick/2+1.65})),...[...t.nodes.rock,...t.nodes.ore].filter(p=>!containsBase(p)).map(p=>({x:p.x-center.x,z:p.z-center.z,r:M.thick/2+4.2}))];
 // New junctions cannot split an existing entrance. Route around its complete
 // opening instead of repeatedly proposing an invalid crossing through it.
 for(const q of base.pieces)if(q.gate){const a=base.nodes[q.a],b=base.nodes[q.b];obstacles.push({x:(a.x+b.x)/2-center.x,z:(a.z+b.z)/2-center.z,r:Math.hypot(a.x-b.x,a.z-b.z)/2+1});}
 const pointClear=p=>Math.hypot(p.x+center.x,p.z+center.z)<=t.territory&&obstacles.every(o=>(p.x-o.x)**2+(p.z-o.z)**2>=o.r**2);
 const height=p=>p.y??g.heightAt(p.x+center.x,p.z+center.z);
 const lineClear=(a,b,near=obstacles)=>near.every(o=>segmentDistance(o,a,b)>=o.r)&&Math.abs(height(a)-height(b))<=5;
 const landReach=a=>{const dot=center.x*Math.sin(a)+center.z*Math.cos(a),d=dot*dot+t.territory*t.territory-center.x*center.x-center.z*center.z;return d<=0?0:-dot+Math.sqrt(d);};
 // Search beyond the desired district by the size of a neighboring obstruction,
 // bounded by real land. This is numerical search extent, not a town-growth limit.
 const detour=Math.max(12,...obstacles.map(o=>o.r*2+4)),extent=maxRadius??radius+detour;
 const layers=[];
 for(let i=0;i<ROUTE_GRID.bearings;i++){
  const a=(i+.37)/ROUTE_GRID.bearings*TAU,hi=Math.min(landReach(a),extent),dx=Math.sin(a),dz=Math.cos(a),states=[];
  for(let r=Math.ceil(minRadius/ROUTE_GRID.radialStep)*ROUTE_GRID.radialStep;r<=hi;r+=ROUTE_GRID.radialStep){const p={x:dx*r,z:dz*r};if(pointClear(p)){p.y=height(p);states.push({r,p,cost:.065*(r-radius)**2});}}
  if(!states.length)return {reason:'No clear ground crosses one side of this district.'};layers.push({a,states});
 }
 let seam=0;for(let i=1;i<layers.length;i++)if(layers[i].states.length<layers[seam].states.length)seam=i;
 const ring=[...layers.slice(seam),...layers.slice(0,seam)],edges=[];
 for(let i=0;i<ring.length;i++){
  const from=ring[i].states,to=ring[(i+1)%ring.length].states,rows=[];
  // A chord between consecutive spokes stays in their angular wedge. Discs
  // outside that wedge cannot touch it, regardless of either endpoint radius.
  const a0=ring[i].a,a1=ring[(i+1)%ring.length].a,gap=(a1-a0+TAU)%TAU,mid=a0+gap/2;
  const near=obstacles.filter(o=>{const d=Math.hypot(o.x,o.z);return d<=o.r||Math.abs(Math.atan2(Math.sin(Math.atan2(o.x,o.z)-mid),Math.cos(Math.atan2(o.x,o.z)-mid)))<=gap/2+Math.asin(Math.min(1,o.r/d))+1e-9;});
  for(const a of from){const row=[];for(let k=0;k<to.length;k++){const b=to[k],length=Math.hypot(a.p.x-b.p.x,a.p.z-b.p.z);if(length<1||length>ROUTE_GRID.straightRun||!lineClear(a.p,b.p,near))continue;row.push({k,cost:length+.35*Math.abs(a.r-b.r)+b.cost});}rows.push(row);}edges.push(rows);
 }
 let best=null;
 // Try the seam radii closest to the desired neighborhood first. A valid cycle
 // is enough; exhausting all radii merely to shave a few metres caused game hitches.
 const starts=ring[0].states.map((s,i)=>({i,cost:s.cost})).sort((a,b)=>a.cost-b.cost||a.i-b.i);
 for(const {i:start} of starts){
  let costs=Array(ring[0].states.length).fill(Infinity);costs[start]=0;const back=[];
  for(let i=0;i<ring.length-1;i++){
   const next=Array(ring[i+1].states.length).fill(Infinity),prev=Array(next.length).fill(-1);
   for(let j=0;j<costs.length;j++)if(Number.isFinite(costs[j]))for(const e of edges[i][j])if(costs[j]+e.cost<next[e.k]){next[e.k]=costs[j]+e.cost;prev[e.k]=j;}
   back.push(prev);costs=next;
  }
  for(let end=0;end<costs.length;end++){
   const close=edges.at(-1)[end].find(e=>e.k===start);if(!close||!Number.isFinite(costs[end]))continue;
   const score=costs[end]+close.cost;if(best&&score>=best.score)continue;
   const path=[end];for(let i=back.length-1;i>=0;i--)path.unshift(back[i][path[0]]);best={score,path};
  }
  if(best)break;
 }
 if(!best)return {reason:'The gaps do not form a closed district.'};
 const points=best.path.map((j,i)=>({...ring[i].states[j].p}));
 let changed=true;
 while(changed){changed=false;for(let i=0;i<points.length;i++){
  const a=points[(i+points.length-1)%points.length],b=points[i],c=points[(i+1)%points.length];
  if(Math.hypot(c.x-a.x,c.z-a.z)>ROUTE_GRID.straightRun)continue;
  const short=Math.min(Math.hypot(b.x-a.x,b.z-a.z),Math.hypot(c.x-b.x,c.z-b.z))<4.05;
  if((short||segmentDistance(b,a,c)<ROUTE_GRID.straighten)&&lineClear(a,c)){points.splice(i,1);changed=true;break;}
 }}
 return {points:points.map(p=>({x:p.x+center.x,z:p.z+center.z}))};
}
