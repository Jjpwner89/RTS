// Shared native-sized fixture for geometry and paid-project lifecycle checks.
import {mergeEnclosure,enclosureArea} from './world/wall-topology.js';
import {planWallCleanup,retireWalls,coreBoundary} from './world/wall-cleanup.js';
import {finishWallCleanup,wallAccessReport} from './world/wall-projects.js';
function square(r){
 const corners=[[-r,-r],[r,-r],[r,r],[-r,r]],points=[];
 for(let j=0;j<4;j++){const a=corners[j],b=corners[(j+1)%4],count=Math.ceil(2*r/10);for(let i=0;i<count;i++)points.push({x:a[0]+(b[0]-a[0])*i/count,z:a[1]+(b[1]-a[1])*i/count,gateNext:j===0&&i===Math.floor(count/2)});}
 return points;
}
export function wallCleanupFixture(){
 const empty={v:2,keepShown:1,buildings:[{kind:'house',x:50,z:0,level:1}],nodes:[],pieces:[],lanes:[],deposits:[]};
 const core=mergeEnclosure(empty,square(20),'wood').layout;
 core.pieces.forEach(q=>q.paidCost={wood:q.gate?23:8});
 core.nodes[0].tower={material:'wood',broken:false,paidCost:{wood:20}};
 const older=mergeEnclosure(core,square(40),'wood').layout;
 older.pieces.slice(core.pieces.length).forEach(q=>q.paidCost={wood:q.gate?23:8});
 older.nodes[core.nodes.length].tower={material:'wood',broken:false,paidCost:{wood:20}};
 const merged=mergeEnclosure(older,square(60),'wood'),added=new Set(merged.addedPieces),addedPieceIndices=merged.layout.pieces.map((q,i)=>added.has(q)?i:-1).filter(i=>i>=0),cleanup=planWallCleanup(older,merged.layout,square(60),addedPieceIndices);
 const project={plan:merged.layout,cleanup,addedPieceIndices,addedTowerIndices:[],shape:'Surrounding enclosure',kind:'ward',material:'wood',protectedGain:1,valueGain:10,core:false,keepProtected:true,junctions:0,reusedLength:0};
 const p={id:'cleanup-fixture',name:'Cleanup fixture',seed:731,kind:'village',x:0,z:0,links:[]};
 return {p,base:older,core,project,plan:project.plan,cleanup};
}
export async function wallCleanupChecks(){
 const out=[],F=wallCleanupFixture(),before=JSON.stringify(F.plan);
 if(!F.cleanup?.pieceIndices.length)return ['fixture did not identify an obsolete curtain'];
 const result=finishWallCleanup(F.p,F.plan,F.cleanup);
 if(!result.ok)return [`coherent expansion cleanup failed: ${result.reason}`];
 if(JSON.stringify(F.plan)!==before)out.push('cleanup mutated the purchased construction plan');
 if(retireWalls(result.layout,F.cleanup).ok)out.push('an already applied cleanup order ran twice');
 const emptyDistrict=mergeEnclosure(result.layout,square(10).map(q=>({...q,x:q.x+120,gateNext:false})),'wood').layout;
 if(wallAccessReport(F.p,emptyDistrict).ok)out.push('an empty independent district was accepted without a real gate');
 if(enclosureArea(result.layout)!==enclosureArea(F.plan))out.push('cleanup exposed protected ground');
 if(coreBoundary(result.layout).length!==coreBoundary(F.core).length)out.push('cleanup removed the inner keep curtain');
 if(!wallAccessReport(F.p,result.layout).ok)out.push('cleaned wards have no complete gate and movement route');
 if(result.removedPieces.length!==F.cleanup.pieceIndices.length||result.removedTowers.length!==1)out.push('retirement audit omitted paid structures');
 const paid=L=>L.pieces.reduce((n,q)=>n+(q.paidCost?.wood||0),0)+L.nodes.reduce((n,q)=>n+(q.tower?.paidCost?.wood||0),0);
 const retired=result.removedPieces.reduce((n,q)=>n+(q.paidCost?.wood||0),0)+result.removedTowers.reduce((n,q)=>n+(q.tower.paidCost?.wood||0),0);
 if(paid(result.layout)+retired!==paid(F.plan))out.push('surviving and retired invoices do not conserve the original paid amounts');
 const unfinished=structuredClone(F.plan);unfinished.pieces[F.project.addedPieceIndices[0]].state='site';
 if(finishWallCleanup(F.p,unfinished,F.cleanup).ok)out.push('an unfinished expansion removed the old wall');
 const changed=structuredClone(F.plan);changed.pieces[F.cleanup.pieceIndices[0]].broken=true;
 if(retireWalls(changed,F.cleanup).ok)out.push('a disrupted curtain was removed using a stale order');
 const unauthorized=structuredClone(F.cleanup);unauthorized.pieceIndices[0]=0;
 if(retireWalls(F.plan,unauthorized).ok)out.push('a changed order removed the keep curtain');
 return out;
}

export const cleanupFixture=wallCleanupFixture;
