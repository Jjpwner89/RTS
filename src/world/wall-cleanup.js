// An expansion may retire the old curtain it has made internal. This never pays
// a refund, moves a surviving structure, or removes the innermost keep circuit.
import {enclosedFaces,pointInPolygon,polygonArea,enclosureArea} from './wall-topology.js';
const EPS=1e-5;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const middle=(a,b)=>({x:(a.x+b.x)/2,z:(a.z+b.z)/2});
const onLine=(p,a,b)=>{const dx=b.x-a.x,dz=b.z-a.z,d=dx*dx+dz*dz,t=((p.x-a.x)*dx+(p.z-a.z)*dz)/(d||1);return t>=-EPS&&t<=1+EPS&&Math.abs(dx*(p.z-a.z)-dz*(p.x-a.x))<=EPS*Math.max(1,Math.sqrt(d));};
const standing=L=>({...L,pieces:L.pieces.filter(q=>!q.broken&&q.state!=='site')});
const covered=(faces,p)=>faces.some(f=>pointInPolygon(f,p));
export const retirementKey=(L,q)=>JSON.stringify([L.nodes[q.a].x,L.nodes[q.a].z,L.nodes[q.b].x,L.nodes[q.b].z,q.material,!!q.gate,!!q.broken,q.paidCost||null]);
const towerKey=(L,i)=>{const n=L.nodes[i],t=n.tower;return JSON.stringify([n.x,n.z,t&&[t.material,!!t.broken,t.paidCost||null]]);};
export function coreBoundary(L){
 const faces=enclosedFaces(L).filter(f=>pointInPolygon(f,{x:0,z:0})).sort((a,b)=>Math.abs(polygonArea(a))-Math.abs(polygonArea(b)));
 return faces[0]||[];
}
export function planWallCleanup(base,plan,polygon,addedPieceIndices){
 const fresh=new Set(addedPieceIndices),core=coreBoundary(base),faces=enclosedFaces(standing(plan)),pieceIndices=[];
 const corePiece=q=>core.some((a,i)=>onLine(plan.nodes[q.a],a,core[(i+1)%core.length])&&onLine(plan.nodes[q.b],a,core[(i+1)%core.length]));
 for(const [i,q]of plan.pieces.entries()){
  if(fresh.has(i)||q.broken||q.state==='site'||corePiece(q))continue;
  const a=plan.nodes[q.a],b=plan.nodes[q.b],m=middle(a,b),length=dist(a,b);if(length<EPS||!pointInPolygon(polygon,m,{boundary:false}))continue;
  const nx=-(b.z-a.z)/length*.05,nz=(b.x-a.x)/length*.05;
  if(covered(faces,{x:m.x+nx,z:m.z+nz})&&covered(faces,{x:m.x-nx,z:m.z-nz}))pieceIndices.push(i);
 }
 if(!pieceIndices.length)return null;
 const removing=new Set(pieceIndices),towerNodeIndices=[];
 for(const [i,n]of plan.nodes.entries())if(n.tower&&i<base.nodes.length&&base.nodes[i].tower){
  const incident=plan.pieces.map((q,j)=>q.a===i||q.b===i?j:-1).filter(j=>j>=0);
  if(incident.length&&incident.every(j=>removing.has(j)))towerNodeIndices.push(i);
 }
 const cleanup={version:1,pieceIndices,towerNodeIndices,pieceKeys:pieceIndices.map(i=>retirementKey(plan,plan.pieces[i])),towerKeys:towerNodeIndices.map(i=>towerKey(plan,i)),retiredLength:pieceIndices.reduce((n,i)=>n+dist(plan.nodes[plan.pieces[i].a],plan.nodes[plan.pieces[i].b]),0)};
 const result=retireWalls(plan,cleanup);return result.ok?cleanup:null;
}
export function retireWalls(current,cleanup){
 if(!cleanup)return {ok:true,layout:structuredClone(current),keptPieceIndices:current.pieces.map((_,i)=>i),removedLength:0,reason:''};
 const fail=reason=>({ok:false,reason});
 if(cleanup.version!==1||!Array.isArray(cleanup.pieceIndices)||!Array.isArray(cleanup.towerNodeIndices)||cleanup.pieceIndices.length!==cleanup.pieceKeys?.length||cleanup.towerNodeIndices.length!==cleanup.towerKeys?.length)return fail('The cleanup order is incomplete.');
 if(cleanup.pieceIndices.some((i,j)=>!current.pieces[i]||retirementKey(current,current.pieces[i])!==cleanup.pieceKeys[j])||cleanup.towerNodeIndices.some((i,j)=>!current.nodes[i]||towerKey(current,i)!==cleanup.towerKeys[j]))return fail('The old curtain changed before cleanup could finish.');
 const remove=new Set(cleanup.pieceIndices),core=coreBoundary(current);
 if(cleanup.pieceIndices.some(i=>{const q=current.pieces[i];return core.some((a,j)=>onLine(current.nodes[q.a],a,core[(j+1)%core.length])&&onLine(current.nodes[q.b],a,core[(j+1)%core.length]));}))return fail('The inner keep curtain must remain standing.');
 const layout=structuredClone(current),keptPieceIndices=current.pieces.map((_,i)=>i).filter(i=>!remove.has(i));
 layout.pieces=keptPieceIndices.map(i=>layout.pieces[i]);
 for(const i of cleanup.towerNodeIndices){if(layout.pieces.some(q=>q.a===i||q.b===i))return fail('An old tower still guards a surviving wall.');layout.nodes[i].tower=null;}
 if(enclosureArea(standing(layout))+EPS<enclosureArea(standing(current)))return fail('Cleanup would expose ground that is still protected.');
 return {ok:true,layout,keptPieceIndices,removedLength:cleanup.retiredLength,removedPieces:cleanup.pieceIndices.map(i=>({...structuredClone(current.pieces[i]),a:{x:current.nodes[current.pieces[i].a].x,z:current.nodes[current.pieces[i].a].z},b:{x:current.nodes[current.pieces[i].b].x,z:current.nodes[current.pieces[i].b].z},aIndex:current.pieces[i].a,bIndex:current.pieces[i].b})),removedTowers:cleanup.towerNodeIndices.map(i=>({x:current.nodes[i].x,z:current.nodes[i].z,tower:structuredClone(current.nodes[i].tower)})),reason:''};
}
