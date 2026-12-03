// Incremental paid defence projects preserve the core and surviving walls. A funded
// expansion may retire obsolete internal stretches after its new curtain is complete.
import {layoutOf,ground,rebuild} from './places.js';
import {Battle} from '../battle.js';
import {Town,BUILDINGS} from '../economy.js';
import {rng} from '../noise.js';
import {MATERIALS,WALL_COSTS,PIECE_MAX,addCost} from '../walls.js';
import {enclosureRoute} from './wall-route.js';
import {enclosedFaces,pointInPolygon,enclosureArea,mergeEnclosure} from './wall-topology.js';
import {gateRoads} from './wall-gates.js';
import {planWallCleanup,retireWalls} from './wall-cleanup.js';
import {segmentDistance} from './wall-route.js';
const RURAL=new Set(['farm','flax','woodcutter','hunter','quarry','mine']);
const cache=new WeakMap(),routeCache=new WeakMap(),sectionCache=new WeakMap();
const radiusOf=b=>BUILDINGS[b.kind]?.radius||11;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const origin={x:0,z:0};
export function wallBuildingValue(b){
 if(b.kind==='keep')return 40;
 const B=BUILDINGS[b.kind]||{},investment=Object.values(B.cost||{}).reduce((a,b)=>a+b,0);
 return (RURAL.has(b.kind)?.35:1)*(1+Math.log1p(investment)+(B.jobs||0)*.5+(B.housing||0)*.3+(B.recipes?.length?2:0))*(1+Math.max(0,(b.level||1)-1)*.2);
}
export function standingFaces(base){return enclosedFaces({...base,pieces:base.pieces.filter(p=>!p.broken&&p.state!=='site')});}
const contains=(faces,p)=>faces.some(f=>pointInPolygon(f,p));
function planningTown(p,base,g){
 const battle=new Battle(g.heightAt,p.seed,{deploy:false,homes:[origin,{x:0,z:-225}],disbandAtHome:[false,true]});
 const t=new Town(battle,g.heightAt,g.trees,rng(p.seed+7),{kind:p.kind,villagers:0,retinue:false,stock:{}});
 Object.assign(t,{keepLevel:base.keepShown||base.keepLevel||3,hallRule:()=>null,greatRule:()=>null});
 rebuild(t,base,1,false,p.name);t.roadAngles=g.roadAngles;t.lanes=base.lanes;return t;
}
// Stone replaces the exact paid footprint, but its thicker posts can close a
// passage. Test completed geometry before purchasing, including empty districts
// which may receive buildings later. The caller invokes this only after funding.
export function sectionAccessible(p,project){
 const base=project.plan;
 const key=JSON.stringify([p.seed,p.kind,base.keepShown,base.keepLevel,base.buildings.map(b=>[b.kind,b.x,b.z,b.level]),base.nodes.map(n=>[n.x,n.z,n.tower&&[n.tower.material,!!n.tower.broken,n.tower.state==='site']]),base.pieces.map(q=>[q.a,q.b,q.material,!!q.gate,!!q.broken,q.state==='site'])]);
 let cached=sectionCache.get(base);
 if(cached?.key!==key){const g=ground(p),town=planningTown(p,base,g);town.battle.nav.sync();cached={key,g,town,results:new Map()};sectionCache.set(base,cached);}
 const partKey=JSON.stringify([project.material,project.parts.map(q=>[q.type,q.index])]);
 if(cached.results.has(partKey))return {...cached.results.get(partKey)};
 const save=result=>{cached.results.set(partKey,result);return {...result};},plan=structuredClone(base);
 for(const part of project.parts){
  const q=part.type==='tower'?plan.nodes[part.index]?.tower:plan.pieces[part.index];
  if(!q||!MATERIALS[project.material])return save({ok:false,reason:'The wall section no longer exists.'});
  Object.assign(q,{material:project.material,broken:false,state:'up',progress:1});
 }
 const t=planningTown(p,plan,cached.g),W=t.battle.walls;
 const state=q=>q.state==='site'?'site':q.broken?'broken':'up';
 if(t.buildings.length!==plan.buildings.length||W.nodes.length!==plan.nodes.length||W.pieces.length!==plan.pieces.length
  ||plan.nodes.some((n,i)=>W.nodes[i].x!==n.x||W.nodes[i].z!==n.z||!!W.nodes[i].tower!==!!n.tower||n.tower&&(W.nodes[i].tower.material!==n.tower.material||W.nodes[i].tower.state!==state(n.tower)))
  ||plan.pieces.some((q,i)=>W.pieces[i].a!==W.nodes[q.a]||W.pieces[i].b!==W.nodes[q.b]||W.pieces[i].material!==q.material||!!W.pieces[i].gate!==!!q.gate||W.pieces[i].state!==state(q)))return save({ok:false,reason:'The completed wall section could not be restored exactly.'});
 const before=cached.town.battle.nav,after=t.battle.nav,exit=t.territory+32;
 if([...plan.buildings,origin].some(b=>!after.reachable(1,b.x,b.z,exit,exit)))return save({ok:false,reason:'The thicker wall would block a building or the settlement entrance.'});
 before.sync();after.sync();
 const destinations=new Map(),oldRegions=before.regions[1],newRegions=after.regions[1],oldBlocked=before.blocked[1],newBlocked=after.blocked[1];
 for(let i=0;i<oldRegions.length;i++){
  // Cells occupied by new masonry may disappear; surviving walkable ground must
  // not split into disconnected pockets, even when no building stands there yet.
  if(oldBlocked[i]||newBlocked[i])continue;
  const from=before.box?oldRegions[i]:1,to=after.box?newRegions[i]:1,previous=destinations.get(from);
  if(previous!==undefined&&previous!==to)return save({ok:false,reason:'The thicker wall would seal off a walkable district.'});
  destinations.set(from,to);
 }
 return save({ok:true,reason:''});
}
function invoice(material,pieces,nodes,addedTowers){
 let cost={},work=0;const M=MATERIALS[material];
 for(const p of pieces){const a=nodes[p.a],b=nodes[p.b],length=distance(a,b);cost=addCost(cost,Object.fromEntries(Object.entries(WALL_COSTS[material].wall).map(([k,n])=>[k,Math.max(1,Math.ceil(n*length/PIECE_MAX))])));if(p.gate)cost=addCost(cost,Object.fromEntries(Object.entries(WALL_COSTS[material].gate).map(([k,n])=>[k,Math.ceil(n)])));work+=M.build*Math.max(4,length)/PIECE_MAX;}
 for(const i of addedTowers){cost=addCost(cost,Object.fromEntries(Object.entries(WALL_COSTS[material].tower).map(([k,n])=>[k,Math.ceil(n)])));work+=M.build*14/PIECE_MAX;}
 return {cost,work};
}
// A wall face can lie inside another disconnected ring. Select the smallest face
// on each side of a piece so an inner gate leads into the surrounding ward, not
// incorrectly straight to the outside world.
function accessGraph(layout){
 const faces=enclosedFaces(layout),areas=faces.map(face=>Math.abs(face.reduce((n,a,i)=>{const b=face[(i+1)%face.length];return n+a.x*b.z-b.x*a.z;},0))/2);
 const regionAt=p=>{let found=-1,area=Infinity;for(let i=0;i<faces.length;i++)if(areas[i]<area&&pointInPolygon(faces[i],p,{boundary:false})){found=i;area=areas[i];}return found;};
 const edges=[];
 for(const [index,p]of layout.pieces.entries()){
  const a=layout.nodes[p.a],b=layout.nodes[p.b],length=distance(a,b);if(length<1e-6)continue;
  const x=(a.x+b.x)/2,z=(a.z+b.z)/2,off=Math.min(.05,length*.01),nx=-(b.z-a.z)/length*off,nz=(b.x-a.x)/length*off;
  const from=regionAt({x:x+nx,z:z+nz}),to=regionAt({x:x-nx,z:z-nz});if(from===to)continue;
  edges.push({index,from,to,open:!!p.broken||!!p.gate&&p.state!=='site',x,z});
 }
 return {faces,regionAt,edges};
}
function accessibleRegions(graph){
 const reached=new Set([-1]),todo=[-1];while(todo.length){const n=todo.pop();for(const e of graph.edges)if(e.open&&(e.from===n||e.to===n)){const next=e.from===n?e.to:e.from;if(!reached.has(next)){reached.add(next);todo.push(next);}}}return reached;
}
// Used by checks() and by the builder: protected buildings must still have a way
// through real gate openings. Buildings outside all enclosures remain accessible.
export function checkEnclosureAccess(layout,targets=layout.buildings){
 const graph=accessGraph(layout),reached=accessibleRegions(graph),blocked=targets.filter(p=>!reached.has(graph.regionAt(p)));
 return {ok:blocked.length===0,blocked,blockedFaces:[...new Set(blocked.map(p=>graph.regionAt(p)))]};
}
function provideEntrances(plan,addedPieceIndices,W,targets,nativeIndices=plan.pieces.map((_,i)=>i)){
 const graph=accessGraph(plan),added=new Set(addedPieceIndices),required=[...new Set([...graph.faces.keys(),...targets.map(p=>graph.regionAt(p))])];
 for(const target of required){
  if(accessibleRegions(graph).has(target))continue;
  const costs=new Map([[-1,0]]),previous=new Map(),done=new Set();
  while(true){
   let here=null,best=Infinity;for(const [n,cost]of costs)if(!done.has(n)&&cost<best){here=n;best=cost;}
   if(here===null||here===target)break;done.add(here);
   for(const e of graph.edges){
    if(e.from!==here&&e.to!==here)continue;
    const allowed=e.open||added.has(e.index)&&W.canMakeGate(W.pieces[nativeIndices[e.index]]).ok;if(!allowed)continue;
    const next=e.from===here?e.to:e.from,cost=best+(e.open?0:1+Math.hypot(e.x,e.z)/10000);
    if(cost<(costs.get(next)??Infinity)){costs.set(next,cost);previous.set(next,{from:here,edge:e});}
   }
  }
  if(!previous.has(target))return {ok:false,reason:'No legal entrance connects a newly enclosed district to the outside.'};
  for(let n=target;n!==-1;){const step=previous.get(n);if(!step)return {ok:false,reason:'The proposed entrance route is incomplete.'};const e=step.edge;
   if(!e.open){const placed=W.makeGate(W.pieces[nativeIndices[e.index]],{ready:true});if(!placed.ok)return {ok:false,reason:placed.reason};plan.pieces[e.index].gate=true;e.open=true;}
   n=step.from;
  }
 }
 return checkEnclosureAccess(plan,targets).ok?{ok:true}:{ok:false,reason:'A newly enclosed building has no usable entrance.'};
}
function makeProject(p,base,g,route,{core,beforeFaces,requireAttachment=false}){
 if(!route.points)return {reason:route.reason};
 const material='wood',M=MATERIALS[material],gated=gateRoads(route.points,base,g,material);
 if(gated.issues.length)return {reason:gated.issues[0]};
 const merged=mergeEnclosure(base,gated.points,material);if(merged.issues.length)return {reason:merged.issues[0]};
 if(!merged.addedPieces.length)return {reason:'This enclosure would add no new wall.'};
 if(requireAttachment&&merged.junctions<2)return {reason:'This nearby ward must share the existing curtain.'};
 const plan=merged.layout,addedSet=new Set(merged.addedPieces),addedPieceIndices=[],pieces=[];
 for(const piece of plan.pieces){
  if(!addedSet.has(piece)){pieces.push(piece);continue;}
  const a=plan.nodes[piece.a],b=plan.nodes[piece.b],length=distance(a,b),count=piece.gate?1:Math.ceil(length/PIECE_MAX);let previous=piece.a;
  for(let j=1;j<=count;j++){
   const next=j===count?piece.b:plan.nodes.push({x:a.x+(b.x-a.x)*j/count,z:a.z+(b.z-a.z)*j/count,tower:null})-1;
   addedPieceIndices.push(pieces.length);pieces.push({...piece,a:previous,b:next});previous=next;
  }
 }
 plan.pieces=pieces;
 const afterFaces=standingFaces(plan),keepProtected=contains(afterFaces,origin);
 if(!keepProtected)return {reason:'The settlement core must be enclosed first.'};
 const gained=base.buildings.filter(b=>!contains(beforeFaces,b)&&contains(afterFaces,b));
 const coreGain=core?1:0,protectedGain=gained.length+coreGain,valueGain=gained.reduce((n,b)=>n+wallBuildingValue(b),0)+coreGain*40;
 if(!protectedGain)return {reason:'This enclosure protects no additional buildings.'};
 const newLength=addedPieceIndices.reduce((n,i)=>n+distance(plan.nodes[plan.pieces[i].a],plan.nodes[plan.pieces[i].b]),0);
 // A compact cluster or a shared curtain earns its perimeter. A lone house's
 // complete new ring costs more frontage than its footprint can sensibly defend.
 const frontage=gained.reduce((n,b)=>n+8*(radiusOf(b)+1)*(RURAL.has(b.kind)?.35:1),0);
 if(!core&&newLength>frontage*1.25)return {reason:'These buildings need a more compact shared enclosure.'};
 if(!core&&!merged.junctions&&base.pieces.length){
  const oldNodes=base.pieces.flatMap(q=>[base.nodes[q.a],base.nodes[q.b]]),surrounds=oldNodes.every(n=>pointInPolygon(gated.points,n));
  const separation=Math.min(...addedPieceIndices.flatMap(i=>{const q=plan.pieces[i],a=plan.nodes[q.a],b=plan.nodes[q.b];return base.pieces.map(old=>Math.min(segmentDistance(a,base.nodes[old.a],base.nodes[old.b]),segmentDistance(b,base.nodes[old.a],base.nodes[old.b]),segmentDistance(base.nodes[old.a],a,b),segmentDistance(base.nodes[old.b],a,b)));}));
  if(!surrounds&&separation<2*radiusOf({kind:'house'})+4)return {reason:'A nearby district should join the town instead of duplicating its wall.'};
 }
 const cleanup=planWallCleanup(base,plan,gated.points,addedPieceIndices);
 const t=planningTown(p,plan,g),W=t.battle.walls;
 if(t.buildings.length!==base.buildings.length||base.buildings.some(b=>!t.buildings.some(q=>q.kind===b.kind&&q.x===b.x&&q.z===b.z)))return {reason:'The existing building layout could not be reconstructed.'};
 if(W.pieces.length!==plan.pieces.length||W.nodes.length!==plan.nodes.length||plan.pieces.some((q,i)=>!!q.gate!==!!W.pieces[i].gate))return {reason:'The native wall graph differs from the planned graph.'};
 const expectedTowers=plan.nodes.filter(n=>n.tower).length;
 if(W.nodes.filter(n=>n.tower).length!==expectedTowers||plan.nodes.some((n,i)=>n.tower&&(!W.nodes[i].tower||W.nodes[i].tower.material!==n.tower.material||W.nodes[i].x!==n.x||W.nodes[i].z!==n.z)))return {reason:'An existing tower could not be restored at its original junction.'};
 if(plan.pieces.some((q,i)=>!!q.broken!==(W.pieces[i].state==='broken')||(q.state==='site')!==(W.pieces[i].state==='site'))||plan.nodes.some((n,i)=>n.tower&&(!!n.tower.broken!==(W.nodes[i].tower.state==='broken')||(n.tower.state==='site')!==(W.nodes[i].tower.state==='site'))))return {reason:'Existing wall damage or construction state was not preserved.'};
 const avoid=(x,z,r)=>Math.hypot(x,z)>t.territory||Math.hypot(x,z)<14+r||base.buildings.some(b=>Math.hypot(b.x-x,b.z-z)<radiusOf(b)+r+.5)||[...t.nodes.rock,...t.nodes.ore].some(n=>Math.hypot(n.x-x,n.z-z)<r+3);
 for(const i of addedPieceIndices){
  const piece=plan.pieces[i],a=plan.nodes[piece.a],b=plan.nodes[piece.b],native=W.canPlaceLine(a.x,a.z,b.x,b.z,1,material,{avoid});
  // Intersections and gate insertion can split a legal run below the drag minimum.
  // Every resulting piece must still pass the same footprint and slope checks.
  if(!native.ok&&native.reason!=='Drag a longer line')return {reason:native.reason};
  if(Math.abs(g.heightAt(a.x,a.z)-g.heightAt(b.x,b.z))>5)return {reason:'Ground too steep'};
  for(let k=0;k<=20;k++)if(avoid(a.x+(b.x-a.x)*k/20,a.z+(b.z-a.z)*k/20,M.thick/2+1))return {reason:'A new wall clips a building or deposit.'};
 }
 // Even a district that crosses no existing road needs an entrance. Shared
 // wards may use an old gate; every newly protected face must reach outside.
 const retired=retireWalls(plan,cleanup);if(!retired.ok)return {reason:retired.reason};
 const addedSetForAccess=new Set(addedPieceIndices),accessIndices=retired.keptPieceIndices.map((old,i)=>addedSetForAccess.has(old)?i:-1).filter(i=>i>=0);
 const access=provideEntrances(retired.layout,accessIndices,W,[...base.buildings,origin],retired.keptPieceIndices);
 if(!access.ok)return {reason:access.reason};
 for(const i of accessIndices)plan.pieces[retired.keptPieceIndices[i]].gate=retired.layout.pieces[i].gate;
 const addedTowerIndices=[];
 // Towers guard genuine corners. Straight spans need no decorative tower surcharge.
 const neighbors=new Map();for(const i of addedPieceIndices){const q=plan.pieces[i];for(const [a,b]of [[q.a,q.b],[q.b,q.a]]){if(!neighbors.has(a))neighbors.set(a,[]);neighbors.get(a).push(b);}}
 for(const [i,ns]of neighbors){
  const node=plan.nodes[i];if(node.tower||ns.length!==2)continue;
  const a=plan.nodes[ns[0]],b=plan.nodes[ns[1]],dot=((a.x-node.x)*(b.x-node.x)+(a.z-node.z)*(b.z-node.z))/(distance(a,node)*distance(b,node)||1),bend=Math.PI-Math.acos(Math.max(-1,Math.min(1,dot)));
  if(bend<.55||avoid(node.x,node.z,M.towerR+1))continue;
  if(!W.canPlaceTower(node.x,node.z,1,material,{avoid}).ok)continue;
  if(W.placeTower(node.x,node.z,1,material,{ready:true,avoid}).ok){node.tower={material,broken:false};addedTowerIndices.push(i);}
 }
 // The movement grid is the final authority: a geometric opening can still be
 // too narrow at a nearby junction to connect its walkable regions.
 const exit=t.territory+32;
 if([...base.buildings,origin].some(b=>!t.battle.nav.reachable(1,b.x,b.z,exit,exit)))return {reason:'A new enclosure has no passable entrance on the movement grid.'};
 const finalRetirement=retireWalls(plan,cleanup);if(!finalRetirement.ok)return {reason:finalRetirement.reason};
 const finalTown=cleanup?planningTown(p,finalRetirement.layout,g):t,wholeAccess=nativeAccessReport(finalTown,finalRetirement.layout);
 if(!wholeAccess.ok)return {reason:wholeAccess.reason};
 const {cost,work}=invoice(material,addedPieceIndices.map(i=>plan.pieces[i]),plan.nodes,addedTowerIndices);
 const oldNodes=base.pieces.flatMap(q=>[base.nodes[q.a],base.nodes[q.b]]),surrounds=oldNodes.length&&oldNodes.every(n=>pointInPolygon(gated.points,n));
 const shape=core?'Core enclosure':merged.junctions?'Attached ward':surrounds?'Surrounding enclosure':'Separate district';
 return {plan,cleanup,addedPieceIndices,addedTowerIndices,shape,core,keepProtected,junctions:merged.junctions,reusedLength:merged.reusedLength,protectedGain,valueGain,material,cost,work,area:enclosureArea(plan),score:(valueGain+(cleanup?.retiredLength||0)*.025)/Math.max(1,cost.wood||0)};
}
function configurations(base,t,beforeFaces){
 const geometryFaces=enclosedFaces(base),already=p=>contains(geometryFaces,p),core=!contains(beforeFaces,origin),urban=base.buildings.filter(b=>!RURAL.has(b.kind)),outside=urban.filter(b=>!contains(beforeFaces,b)),configs=[];
 const add=config=>{if(!configs.some(q=>!!q.requireAttachment===!!config.requireAttachment&&distance(q.center,config.center)<8&&Math.abs(q.radius-config.radius)<6))configs.push(config);};
 if(core){
  // A damaged old core is surrounded, never quietly repaired by the new project.
  const oldCore=geometryFaces.filter(f=>pointInPolygon(f,origin));
  const minimum=Math.max(26,...oldCore.flat().map(p=>Math.hypot(p.x,p.z)+5));
  add({center:origin,radius:minimum+3,minRadius:minimum});
  const near=urban.slice().sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z)).slice(0,Math.max(1,Math.ceil(urban.length/3)));
  const radius=Math.max(minimum+3,...near.map(b=>Math.hypot(b.x,b.z)+radiusOf(b)+5));add({center:origin,radius,minRadius:minimum});
 }else{
  // Spatial neighborhoods are derived from real building spacing, not a maximum ward count.
  const remaining=new Set(outside),anchors=outside.slice().sort((a,b)=>wallBuildingValue(b)-wallBuildingValue(a));
  for(const anchor of anchors){
   if(!remaining.has(anchor))continue;
   const cluster=outside.filter(b=>distance(anchor,b)<=radiusOf(anchor)+radiusOf(b)+24);cluster.forEach(b=>remaining.delete(b));
   const weight=cluster.reduce((n,b)=>n+wallBuildingValue(b),0),center={x:cluster.reduce((n,b)=>n+b.x*wallBuildingValue(b),0)/weight,z:cluster.reduce((n,b)=>n+b.z*wallBuildingValue(b),0)/weight};
   const radius=Math.max(14,...cluster.map(b=>distance(center,b)+radiusOf(b)+5));
   add({center,radius,minRadius:8});
   if(base.nodes.length){
    const edge=base.nodes.reduce((best,n)=>distance(n,center)<distance(best,center)?n:best,base.nodes[0]);
    const joined={x:(center.x+edge.x)/2,z:(center.z+edge.z)/2};
    add({center:joined,radius:Math.max(distance(joined,edge)+10,14,...cluster.map(b=>distance(joined,b)+radiusOf(b)+5)),minRadius:8,requireAttachment:true});
   }
  }
  if(outside.length){const radius=Math.max(30,...outside.map(b=>Math.hypot(b.x,b.z)+radiusOf(b)+5));add({center:origin,radius,minRadius:24});}
 }
 return {configs,core,already};
}
export function enclosureProjects(p,base=layoutOf(p)){
 const key=JSON.stringify([p.seed,p.kind,p.links?.map(q=>[q.x,q.z]),base.keepShown,base.keepLevel,base.buildings,base.nodes,base.pieces,base.lanes]);
 const old=cache.get(p);if(old?.key===key)return structuredClone(old.projects);
 const beforeFaces=standingFaces(base),outside=base.buildings.filter(b=>!RURAL.has(b.kind)&&!contains(beforeFaces,b)),core=!contains(beforeFaces,origin);
 if(!core&&!outside.length){const projects=[];cache.set(p,{key,projects,reason:'Every town building is already protected.'});return projects;}
 const g=ground(p),t=planningTown(p,base,g),design=configurations(base,t,beforeFaces),projects=[],reasons=[];
 // Materials and invoices change as individual stretches are upgraded. They must
 // rebuild the returned plan, but cannot alter a route through the same ground.
 const geometryKey=JSON.stringify([p.seed,p.kind,p.links?.map(q=>[q.x,q.z]),base.buildings.map(b=>[b.kind,b.x,b.z,b.level]),base.nodes.map(n=>[n.x,n.z]),base.pieces.map(q=>[q.a,q.b,!!q.gate,!!q.broken,q.state==='site']),base.lanes]);
 let routes=routeCache.get(p);if(routes?.key!==geometryKey){routes={key:geometryKey,routes:[]};routeCache.set(p,routes);}
 for(const [i,config]of design.configs.entries()){
  const route=routes.routes[i]??=enclosureRoute(base,t,g,{...config,containsBase:design.already,material:'wood'}),project=makeProject(p,base,g,route,{core:design.core,beforeFaces,requireAttachment:config.requireAttachment});
  if(project.plan){if(!projects.some(q=>q.protectedGain===project.protectedGain&&Math.abs(q.area-project.area)<1))projects.push(project);}else if(project.reason)reasons.push(project.reason);
 }
 projects.sort((a,b)=>b.score-a.score||a.cost.wood-b.cost.wood);
 const reason=projects.length?'':reasons[0]||'No useful enclosure fits the existing streets.';cache.set(p,{key,projects:structuredClone(projects),reason});
 if(!projects.length)console.warn(`wall-projects: ${p.name||p.id}: ${reason}`);
 return projects;
}
function nativeAccessReport(t,layout){
 const W=t.battle.walls;
 if(W.nodes.length!==layout.nodes.length||W.pieces.length!==layout.pieces.length||t.buildings.length!==layout.buildings.length||layout.nodes.some((n,i)=>!!n.tower!==!!W.nodes[i].tower||n.tower&&n.tower.material!==W.nodes[i].tower.material)||layout.pieces.some((q,i)=>q.material!==W.pieces[i].material||!!q.gate!==!!W.pieces[i].gate))return {ok:false,reason:'The wall layout could not be reconstructed exactly.'};
 const graph=accessGraph(layout),reached=accessibleRegions(graph),blockedFaces=[...graph.faces.keys()].filter(i=>!reached.has(i));
 if(blockedFaces.length)return {ok:false,reason:'Every district needs a route through actual gates.',blockedFaces};
 const nav=t.battle.nav,exit=t.territory+32;nav.sync();
 const blockedBuildings=[...layout.buildings,origin].filter(b=>!nav.reachable(1,b.x,b.z,exit,exit));
 if(blockedBuildings.length)return {ok:false,reason:'A wall would cut off an existing building or the keep.',blockedBuildings};
 const outside=nav.regionAt(1,exit,exit),isolated=new Set();
 if(nav.box)for(let i=0;i<nav.regions[1].length;i++)if(!nav.blocked[1][i]&&nav.regions[1][i]!==outside)isolated.add(nav.regions[1][i]);
 if(isolated.size)return {ok:false,reason:'A wall would seal off walkable ground, including an empty district.',blockedRegions:isolated.size};
 return {ok:true,reason:'',blockedFaces:[],blockedBuildings:[],blockedRegions:0};
}
export function wallAccessReport(p,layout){return nativeAccessReport(planningTown(p,layout,ground(p)),layout);}
export function finishWallCleanup(p,current,cleanup){
 if(current.pieces.some(q=>q.state==='site')||current.nodes.some(n=>n.tower?.state==='site'))return {ok:false,reason:'The new curtain must finish before the old wall is removed.'};
 const retired=retireWalls(current,cleanup);if(!retired.ok)return retired;
 const access=wallAccessReport(p,retired.layout);if(!access.ok)return access;
 return retired;
}
export function enclosureProjectReason(p){return cache.get(p)?.reason||'';}
