// Put entrances where the actual roads and retained lanes cross a proposed enclosure.
// A native gate opens only its middle half; facing approximately toward a road is not enough.
import {enclosedFaces,pointInPolygon} from './wall-topology.js';
const EPS=1e-5;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
const modulo=(x,m)=>(x%m+m)%m;
function crossing(a,b,c,d){
 const rx=b.x-a.x,rz=b.z-a.z,sx=d.x-c.x,sz=d.z-c.z,den=rx*sz-rz*sx,dx=c.x-a.x,dz=c.z-a.z;
 if(Math.abs(den)<EPS){
  if(Math.abs(dx*rz-dz*rx)>EPS*Math.max(1,Math.hypot(rx,rz)))return null;
  const len2=rx*rx+rz*rz;if(len2<EPS)return null;
  const t0=(dx*rx+dz*rz)/len2,t1=((d.x-a.x)*rx+(d.z-a.z)*rz)/len2,lo=Math.max(0,Math.min(t0,t1)),hi=Math.min(1,Math.max(t0,t1));
  return hi-lo>EPS?{collinear:true,p:mix(a,b,(lo+hi)/2)}:null;
 }
 const t=(dx*sz-dz*sx)/den,u=(dx*rz-dz*rx)/den;
 return t>=-EPS&&t<=1+EPS&&u>=-EPS&&u<=1+EPS?{t:Math.max(0,Math.min(1,t)),u:Math.max(0,Math.min(1,u)),p:mix(a,b,Math.max(0,Math.min(1,t)))}:null;
}
function simple(points){
 for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){
  const h=crossing(points[i],points[(i+1)%points.length],points[j],points[(j+1)%points.length]);if(!h)continue;
  const adjacent=j===i+1||i===0&&j===points.length-1;
  if(h.collinear||!adjacent||h.t>EPS&&h.t<1-EPS||h.u>EPS&&h.u<1-EPS)return false;
 }
 return true;
}
function perimeter(points){const at=[0];for(let i=0;i<points.length;i++)at.push(at.at(-1)+distance(points[i],points[(i+1)%points.length]));return at;}
function pointAt(points,at,value){
 const s=modulo(value,at.at(-1));let i=0;while(i<points.length-1&&at[i+1]<=s+EPS)i++;
 if(Math.abs(s-at[i])<EPS)return {...points[i]};
 return {...mix(points[i],points[(i+1)%points.length],(s-at[i])/(at[i+1]-at[i])),gateNext:!!points[i].gateNext};
}
function replaceArc(points,at,center,length){
 const total=at.at(-1);if(length>=total/2)return null;
 const start=modulo(center-length/2,total),end=start+length;
 // Do not turn half of another entrance into a wall. An entire nearby gate may be
 // replaced by this larger gate; all of its road crossings are checked again below.
 for(let i=0;i<points.length;i++)if(points[i].gateNext){
  for(const k of [-1,0,1,2]){const a=at[i]+k*total,b=at[i+1]+k*total,overlap=Math.min(end,b)-Math.max(start,a);
   if(overlap>EPS&&(a<start-EPS||b>end+EPS))return null;
  }
 }
 const first={...pointAt(points,at,start),gateNext:true,locked:true},last={...pointAt(points,at,end),locked:true};
 if(distance(first,last)<6+EPS)return null;
 const after=[];for(let i=0;i<points.length;i++){const s=start+modulo(at[i]-start,total);if(s>end+EPS&&s<start+total-EPS)after.push({s,p:{...points[i]}});}
 after.sort((a,b)=>a.s-b.s);const out=[first,last,...after.map(o=>o.p)];
 if(out.length<3||out.some((p,i)=>distance(p,out[(i+1)%out.length])<EPS)||!simple(out))return null;
 return out;
}
function actualRoads(base,g){
 const roads=(g.roadAngles||[]).map((a,i)=>({a:{x:0,z:0},b:{x:Math.sin(a)*400,z:Math.cos(a)*400},name:`road ${i+1}`}));
 for(const [i,lane]of (base.lanes||[]).entries()){
  const points=(lane.pts||[]).map(p=>Array.isArray(p)?{x:p[0],z:p[1]}:p);
  for(let j=1;j<points.length;j++)if(distance(points[j-1],points[j])>EPS)roads.push({a:points[j-1],b:points[j],name:`lane ${i+1}`});
 }
 return roads;
}
export function gateRoads(polygon,base,g,material){
 let points=polygon.map(p=>({...p}));const faces=enclosedFaces(base),inBase=p=>faces.some(f=>pointInPolygon(f,p)),roads=actualRoads(base,g);
 if(points.length<3||!simple(points))return {points,issues:['The enclosure outline crosses itself.']};
 function uncovered(poly){
  const missing=[],collinear=[];
  for(const road of roads){
   const crossings=[];
   for(let i=0;i<poly.length;i++){
    const h=crossing(poly[i],poly[(i+1)%poly.length],road.a,road.b);if(!h||inBase(h.p))continue;
    if(h.collinear){collinear.push(road.name);continue;}
    if(crossings.some(c=>distance(c.p,h.p)<EPS))continue;
    crossings.push({...h,edge:i,road});
   }
   for(const h of crossings){
    // A corner may be reported on either adjacent piece; look for a real opening,
    // rather than treating the mere presence of a nearby gate as sufficient.
    const open=poly.some((p,i)=>{if(!p.gateNext)return false;const q=crossing(p,poly[(i+1)%poly.length],road.a,road.b);return q&&!q.collinear&&distance(q.p,h.p)<EPS&&q.t>=.25-EPS&&q.t<=.75+EPS;});
    if(!open)missing.push(h);
   }
  }
  return {missing,collinear:[...new Set(collinear)]};
 }
 // The initial route's provisional gates may face an approach without landing on
 // an actual street. They must not reserve space needed by a real road entrance.
 function removeUnusedGates(poly){
  return poly.map((p,i)=>{
   if(!p.gateNext)return p;
   const used=roads.some(road=>{const h=crossing(p,poly[(i+1)%poly.length],road.a,road.b);return h&&!h.collinear&&!inBase(h.p)&&h.t>=.25-EPS&&h.t<=.75+EPS;});
   return used?p:{...p,gateNext:false};
  });
 }
 points=removeUnusedGates(points);
 let state=uncovered(points);if(state.collinear.length)return {points,issues:[`A proposed wall runs along ${state.collinear[0]}.`]};
 // Every accepted replacement strictly reduces uncovered crossings, so this cannot
 // oscillate between nearby roads or silently finish with one still blocked.
 while(state.missing.length){
  const at=perimeter(points),normal=material==='stone'?12:10;
  const lengths=[...new Set([6.2,8,normal,normal*1.25,normal*1.5,normal*2])];
  let accepted=null;
  // A difficult crossing may become usable after a nearby entrance has been
  // consolidated. Try every outstanding crossing before rejecting this route.
  search:for(const target of state.missing){
   const s=at[target.edge]+target.t*(at[target.edge+1]-at[target.edge]);
   for(const length of lengths)for(const offset of [0,-.1,.1,-.25,.25]){
    const raw=replaceArc(points,at,s+length*offset,length);if(!raw)continue;
    const entrance=crossing(raw[0],raw[1],target.road.a,target.road.b);
    if(!entrance||entrance.collinear||entrance.t<.25-EPS||entrance.t>.75+EPS||inBase(entrance.p))continue;
    const candidate=removeUnusedGates(raw),checked=uncovered(candidate);
    if(checked.collinear.length||checked.missing.length>=state.missing.length)continue;
    // Do not fix one street by blocking an entrance that was already working.
    const regressed=roads.some(road=>checked.missing.filter(h=>h.road===road).length>state.missing.filter(h=>h.road===road).length);
    if(regressed)continue;
    accepted={points:candidate,state:checked};break search;
   }
  }
  if(!accepted)return {points,issues:[`No usable gate fits where the enclosure crosses ${state.missing[0].road.name}.`]};
  points=accepted.points;state=accepted.state;
 }
 return {points,issues:[]};
}
