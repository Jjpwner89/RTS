// Persistent, paid defence projects: shelter the keep, repair, add useful wards, then
// strengthen affordable stretches. The same remembered graph is used in every view.
import { FACTIONS, dist } from './world.js';
import { layoutOf, wallsUp, wallChanged } from './places.js';
import { enclosureProjects, sectionAccessible, finishWallCleanup } from './wall-projects.js';
import { chartered, cutCost } from './charters.js';
import { thinkSiege } from './siege.js';
import { WALL_COSTS, MATERIALS, PIECE_MAX, addCost } from '../walls.js';
import { BUILDINGS } from '../economy.js';
import { housing } from './holdings.js';
import { contains } from './wall-topology.js';

export const AI_WALL_CUT = { wood: 0.25, stone: 0.5 };
export const aiWallCost = (cost, material, charterCut = 0) => cutCost(cost, 1 - (1 - AI_WALL_CUT[material]) * (1 - charterCut));
export const KEEN = { turtler: 0.3, builder: 0.25, schemer: 0.12, merchant: 0.12, hothead: 0.05, raider: 0.03 };
export const SPARE = { wood: 40, stone: 30, gold: 150 };
const BORDER = 400;
export const wallCrews = e => Math.max(1, Math.min(4, Math.floor(e.pop / 25)));
const clone = o => structuredClone(o);
const ceil = cost => Object.fromEntries(Object.entries(cost).map(([g,n]) => [g, Math.ceil(n - 1e-9)]));
const signature = L => JSON.stringify([L.nodes.map(n => [n.x,n.z,n.tower ? [n.tower.material,!!n.tower.broken,n.tower.state==='site',n.tower.state==='site'?n.tower.progress||0:1,n.tower.paidCost] : null]), L.pieces.map(q=>[q.a,q.b,q.material,!!q.gate,!!q.broken,q.state==='site',q.state==='site'?q.progress||0:1,q.paidCost])]);
const pieceLength = (L,q) => Math.hypot(L.nodes[q.a].x-L.nodes[q.b].x,L.nodes[q.a].z-L.nodes[q.b].z);
const target = (L,part) => part.type === 'tower' ? L.nodes[part.index]?.tower : L.pieces[part.index];

// Full replacement prices (no free stone conversion or refund of the old timber).
// Discount each transaction once, then remember its actual invoice on that structure.
export function priceProject(project, cut = 0) {
  if (project.kind === 'resume') return project;
  const L = project.plan, material = project.material, C = WALL_COSTS[material], M = MATERIALS[material];
  const entries = project.parts || [
    ...project.addedPieceIndices.map(index => ({ type:'piece', index })),
    ...(project.addedTowerIndices || []).map(index => ({ type:'tower', index })),
  ];
  const parts = entries.map(part => {
    const q = target(L,part), len = part.type === 'tower' ? 14 : Math.max(4,pieceLength(L,q));
    let cost;
    if (part.type === 'tower') cost = aiWallCost(C.tower,material,cut);
    else {
      const wall = ceil(Object.fromEntries(Object.entries(C.wall).map(([g,n]) => [g,n*pieceLength(L,q)/PIECE_MAX])));
      cost = aiWallCost(wall,material,cut);
      if (q.gate) cost = addCost(cost,aiWallCost(C.gate,material,cut));
    }
    return { ...part, cost, work:M.build*len/PIECE_MAX };
  });
  return { ...project, parts, cost:parts.reduce((sum,p)=>addCost(sum,p.cost),{}), work:parts.reduce((n,p)=>n+p.work,0) };
}

// Repairs and stone replacements use existing footprints, gates and junctions. A thicker
// wall/tower still has to fit: having a timber wall is not permission to clip a house.
export function sectionProjects(p, L = layoutOf(p), { upgrade = true } = {}) {
  const projects = [], node = i => L.nodes[i];
  const distance = (b,a,c) => { const dx=c.x-a.x,dz=c.z-a.z,l=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((b.x-a.x)*dx+(b.z-a.z)*dz)/l));return Math.hypot(b.x-a.x-dx*t,b.z-a.z-dz*t); };
  const fits = (q,type) => {
    const radius = type==='tower' ? MATERIALS.stone.towerR+1 : MATERIALS.stone.thick/2+1;
    return L.buildings.every(b=>(type==='tower'?Math.hypot(b.x-q.x,b.z-q.z):distance(b,node(q.a),node(q.b))) >= BUILDINGS[b.kind].radius+radius+.5)
      && (L.deposits||[]).every(b=>(type==='tower'?Math.hypot(b.x-q.x,b.z-q.z):distance(b,node(q.a),node(q.b)))>=radius+3);
  };
  const offer = (q,type,index) => {
    if (q.state==='site') return;
    const repair = !!q.broken;
    if (!repair && (!upgrade || q.material!=='wood' || !fits(type==='tower'?node(index):q,type))) return;
    if (!repair && type==='tower' && L.nodes.some((n,i)=>i!==index && n.tower && Math.hypot(n.x-node(index).x,n.z-node(index).z)<MATERIALS.stone.towerR+MATERIALS[n.tower.material].towerR+2)) return;
    projects.push({ plan:L, material:repair?q.material:'stone', kind:repair?'repair':'upgrade', shape:repair?'Repair a damaged stretch':'Strengthen a wall section', parts:[{type,index}], protectedGain:0,
      rank:(repair?0:2)+(type==='tower'?1:0)+(type==='piece'&&q.gate?-.5:0), radius:type==='tower'?Math.hypot(node(index).x,node(index).z):Math.hypot((node(q.a).x+node(q.b).x)/2,(node(q.a).z+node(q.b).z)/2) });
  };
  L.pieces.forEach((q,i)=>offer(q,'piece',i));
  L.nodes.forEach((n,i)=>{if(n.tower)offer(n.tower,'tower',i);});
  return projects.sort((a,b)=>a.rank-b.rank||a.radius-b.radius);
}

// Captured or interrupted construction keeps its paid materials. Finish those sites
// before buying another enclosure, using only the work they still need.
export function unfinishedProject(L) {
  const parts=[];
  const add=(q,type,index)=>{if(q?.state!=='site')return;const start=q.progress||0,len=type==='tower'?14:Math.max(4,pieceLength(L,q));parts.push({type,index,start,cost:q.paidCost||{},work:MATERIALS[q.material].build*len/PIECE_MAX*(1-start)});};
  L.pieces.forEach((q,i)=>add(q,'piece',i));L.nodes.forEach((n,i)=>add(n.tower,'tower',i));
  return parts.length?{plan:L,parts,kind:'resume',shape:'Finish paid wall construction',material:target(L,parts[0]).material,cost:{},work:parts.reduce((n,p)=>n+p.work,0)}:null;
}

// Do not steal the next urgent home, food source or hearth fuel from the steward.
function reserves(e) {
  const need = {...SPARE};
  const urgent = e.hungry || (e.stock.food||0)<e.pop*1.5 ? 'farm' : e.cold ? 'woodcutter'
    : e.pop>=Math.min(housing(e)-3,housing(e)*.65) && housing(e)<(e.maxPop??120) ? 'house' : null;
  if (urgent) for (const [g,n] of Object.entries(BUILDINGS[urgent].cost)) need[g]=Math.max(need[g]||0,n);
  return need;
}
export function canFundProject(p,h,project) {
  const keep=reserves(p.eco);
  return Object.entries(project.cost).every(([g,n])=>(g==='gold'?h.gold:(p.eco.stock[g]||0))>=n+(keep[g]||0));
}

export function thinkWalls(w,h,mine) {
  thinkSiege(w,h);
  if (mine.some(p=>p.eco?.walling) || w.rand()>=(KEEN[h.trait]??.1)) return null;
  const others=w.pois.filter(q=>q.owner!==null&&q.owner!==h.index&&!FACTIONS[q.owner]?.bandit);
  const threatened=p=>h.ai?.pressed?.includes(p.id)||others.some(q=>dist(p,q)<BORDER);
  const rich=p=>p===h.seat||p.eco.level>=3||p.eco.focus==='trade';
  const cut=chartered(w,h.index,'castellan')?.cut||0;
  const places=mine.filter(p=>p.eco?.buildings&&!p.town&&!p.eco.hungry&&!p.eco.cold)
    .sort((a,b)=>Number(!!h.ai?.pressed?.includes(b.id))-Number(!!h.ai?.pressed?.includes(a.id))||Number(b===h.seat)-Number(a===h.seat));
  for (const p of places) {
    const e=p.eco;
    if (!threatened(p)&&!rich(p)) continue;
    // This inexpensive screen is only the price of one native segment, not an entire circuit.
    if (!p.mem?.pieces.some(q=>q.state==='site')&&!p.mem?.nodes.some(n=>n.tower?.state==='site')&&(e.stock.wood||0)<=SPARE.wood && ((e.stock.stone||0)<=SPARE.stone||h.gold<=SPARE.gold)) continue;
    const L=layoutOf(p), unfinished=unfinishedProject(L);
    if(unfinished)return beginWallProject(w,h,p,unfinished);
    const core=contains({...L,pieces:L.pieces.filter(q=>q.state!=='site'&&!q.broken)},{x:0,z:0});
    const sections=sectionProjects(p,L,{upgrade:rich(p)&&core});
    const repairs=sections.filter(q=>q.kind==='repair');
    let candidates=repairs;
    if (!repairs.length) {
      const wards=(e.stock.wood||0)>SPARE.wood ? enclosureProjects(p,L) : [];
      candidates=[...wards,...sections];
    }
    for (const raw of candidates) {
      const project=priceProject({...raw,kind:raw.kind||(raw.core?'core':'ward')},cut);
      if (project.parts.length&&canFundProject(p,h,project)) {
        const started=beginWallProject(w,h,p,project);
        if(started)return started;
      }
    }
  }
  return null;
}

export function beginWallProject(w,h,p,project) {
  if (p.eco.walling||!canFundProject(p,h,project)) return null;
  if ((project.kind==='upgrade'||project.kind==='repair')&&!sectionAccessible(p,project).ok) return null;
  const e=p.eco, L=clone(project.plan);
  for (const [g,n] of Object.entries(project.cost)) if(g==='gold')h.gold-=n;else e.stock[g]-=n;
  const job={version:1,owner:p.owner,kind:project.kind,shape:project.shape,material:project.material,
    cost:clone(project.cost),work:project.work,done:0,parts:clone(project.parts),started:w.time,
    protectedGain:project.protectedGain||0,junctions:project.junctions||0,reusedLength:project.reusedLength||0,
    ...(project.cleanup ? {cleanup:clone(project.cleanup)} : {})};
  // Upgrades retain their old protection until the replacement section is ready.
  if (job.kind!=='upgrade'&&job.kind!=='resume') for (const part of job.parts) Object.assign(target(L,part),{state:'site',progress:0,broken:false,paidCost:part.cost});
  e.walling=job;p.wallManaged=true;
  wallsUp(p,project.material,L);
  job.signature=signature(p.mem);
  if(p.visible)w.log(`${h.name} starts ${project.shape.toLowerCase()} at ${p.name}.`,2);
  return p;
}

export function tickWalls(w,p,dt) {
  const e=p.eco,job=e.walling;
  if(!job)return;
  // An old save did not record what was purchased. Return that unfinished invoice once;
  // the next decision buys a fixed project under the new rules, rather than inventing it.
  if(job.version!==1){for(const[g,n]of Object.entries(job.cost||{}))if(g==='gold'){if(FACTIONS[p.owner])FACTIONS[p.owner].gold+=n;}else e.stock[g]=(e.stock[g]||0)+n;e.walling=null;w.log(`${p.name}'s old wall order was returned to its stores for replanning.`,2);return;}
  if(p.town||w.armies.some(a=>a.at===p&&!a.gone&&a.side!==p.owner&&w.canAttack(a.side,p)))return;
  if(job.owner!==p.owner||!p.mem||signature(p.mem)!==job.signature){
    e.walling=null;wallChanged(p);if(p.visible)w.log(`Construction at ${p.name} was interrupted; its surviving walls remain.`,2);return;
  }
  if(e.hungry||e.cold)return;
  job.done=Math.min(job.work,job.done+dt*wallCrews(e));
  let work=job.done;
  for(const part of job.parts){
    const progress=job.done>=job.work||part.work<=0?1:Math.max(0,Math.min(1,work/part.work));work-=part.work;
    const q=target(p.mem,part);
    if(job.kind==='upgrade'){
      if(progress>=1)Object.assign(q,{material:job.material,broken:false,paidCost:part.cost});
    }else {q.progress=(part.start||0)+(1-(part.start||0))*progress;q.state=progress>=1?'up':'site';q.broken=false;}
  }
  wallChanged(p);job.signature=signature(p.mem);
  if(job.done<job.work)return;
  // Pin any buildings grown during the job, without moving a paid wall or an old house.
  let L=layoutOf(p),cleanup;
  if(job.cleanup){
    const result=finishWallCleanup(p,L,job.cleanup);
    if(result.ok){
      L=result.layout;
      cleanup={removedLength:result.removedLength,removedPieces:result.removedPieces||[],removedTowers:result.removedTowers||[]};
    }else{
      cleanup={removedLength:0,reason:result.reason};
      w.log(`${p.name} kept its older wall sections: ${result.reason}.`,2);
    }
  }
  // Dismantling an obsolete curtain costs nothing and returns nothing. The funded
  // replacement is already standing; a failed safety check simply keeps the old layer.
  wallsUp(p,job.material,L);
  e.wallProjects=(e.wallProjects||0)+1;
  e.wallLast={kind:job.kind,shape:job.shape,material:job.material,cost:job.cost,started:job.started,finished:w.time,junctions:job.junctions,protectedGain:job.protectedGain,...(cleanup?{cleanup}: {})};
  e.walling=null;
  if(p.visible)w.log(`${p.name} finished ${job.shape.toLowerCase()}.`,2);
}

export const walledCount=(w,side)=>w.pois.filter(p=>p.owner===side&&p.eco?.walls&&p.eco.walls!=='none').length;
