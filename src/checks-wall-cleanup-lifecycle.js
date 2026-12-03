import {wallCleanupFixture} from './checks-wall-cleanup.js';
import {beginWallProject,tickWalls,priceProject,wallCrews,unfinishedProject} from './world/walling.js';
import {wallChanged} from './world/places.js';
import {snapshot,loadGame} from './world/save.js';

// Use the real paid controller and save format. Funds here are fixture inputs,
// never injected into the accelerated campaign observations.
export async function wallCleanupLifecycleChecks(make,FACTIONS){
 const out=[];
 const prepare=()=>{
  const w=make(),F=wallCleanupFixture(),p=w.pois.find(p=>p.owner>0&&p.eco?.buildings),h=FACTIONS[p.owner];
  p.mem=structuredClone(F.base);p.wallManaged=true;p.kind='village';p.seed=F.p.seed;p.seat=undefined;
  Object.assign(p.eco,{level:1,pop:8,buildings:{house:1},stock:{wood:10000,stone:10000,food:100000},hungry:false,cold:false,walling:null});
  h.gold=10000;w.armies=[];wallChanged(p);
  const project=priceProject(F.project);
  if(!beginWallProject(w,h,p,project))throw Error('Funded cleanup fixture did not start');
  return {w,p,h,project,F};
 };
 {
  const {w,p,h,project,F}=prepare(),paid=JSON.stringify(p.eco.stock),gold=h.gold;
  const count=p.mem.pieces.length;
  p.eco.cold=true;tickWalls(w,p,100000);p.eco.cold=false;
  if(p.eco.walling.done||p.mem.pieces.length!==count)out.push('a cold settlement advanced or dismantled its unfinished wall');
  tickWalls(w,p,project.work/wallCrews(p.eco)/2);
  if(p.mem.pieces.length!==count||F.cleanup.pieceIndices.some(i=>p.mem.pieces[i].state==='site'))out.push('old protection was dismantled before the replacement finished');
  const saved=JSON.parse(JSON.stringify(snapshot(w))),loaded=loadGame(saved,w.hooks),q=loaded.pois.find(q=>q.id===p.id);
  if(JSON.stringify(q.eco.walling?.cleanup)!==JSON.stringify(project.cleanup))return [...out,'save/load lost the pending cleanup order'];
  tickWalls(loaded,q,project.work*2);
  if(q.eco.walling||q.mem.pieces.length!==count-F.cleanup.pieceIndices.length)out.push('completed saved expansion failed to retire its obsolete curtain');
  if(JSON.stringify(q.eco.stock)!==paid||FACTIONS[q.owner].gold!==gold)out.push('free dismantling charged a fee or refunded building materials');
  if(q.eco.wallLast?.cleanup?.removedPieces.length!==F.cleanup.pieceIndices.length||q.eco.wallLast?.cleanup?.removedTowers.length!==1)out.push('completion failed to record the retired structures');
  if(q.mem.pieces.some(s=>s.state==='site'))out.push('cleanup ran before all new sections stood');
  const finished=JSON.stringify(q.mem);tickWalls(loaded,q,project.work*2);
  if(JSON.stringify(q.mem)!==finished||JSON.stringify(q.eco.stock)!==paid)out.push('a completed cleanup repeated itself');
 }
 for(const interruption of ['capture','damage']){
  const {w,p,project,F}=prepare(),count=p.mem.pieces.length,paid=JSON.stringify(p.eco.stock);
  tickWalls(w,p,project.work/wallCrews(p.eco)/3);
  if(interruption==='capture')p.owner=p.owner===1?2:1;
  else{p.mem.pieces[F.cleanup.pieceIndices[0]].broken=true;wallChanged(p);}
  tickWalls(w,p,100000);
  if(p.eco.walling||p.mem.pieces.length!==count)out.push(`${interruption}: an obsolete order dismantled walls after interruption`);
  const resume=unfinishedProject(p.mem),h=FACTIONS[p.owner];
  if(!resume||!beginWallProject(w,h,p,resume))out.push(`${interruption}: surviving paid construction could not resume`);
  else tickWalls(w,p,100000);
  if(p.eco.walling||p.mem.pieces.length!==count||p.eco.wallLast?.cleanup)out.push(`${interruption}: inherited construction reused the previous owner's demolition order`);
  if(JSON.stringify(p.eco.stock)!==paid)out.push(`${interruption}: resuming paid work changed stores`);
 }
 return out;
}
