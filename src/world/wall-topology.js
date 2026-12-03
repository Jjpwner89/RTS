// Connected town wards share real wall edges and retain existing construction and damage.
// Every view receives the ordinary remembered nodes/pieces graph, with no duplicate wall.
const EPS=1e-5, AREA_EPS=1e-7;
const sq=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;
const cross=(a,b,c)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
const clamp=t=>Math.max(0,Math.min(1,t));
const param=(p,a,b)=>((p.x-a.x)*(b.x-a.x)+(p.z-a.z)*(b.z-a.z))/(sq(a,b)||1);
const edgeKey=(a,b)=>a<b?a+':'+b:b+':'+a;
export function polygonArea(points){return points.reduce((n,a,i)=>{const b=points[(i+1)%points.length];return n+a.x*b.z-b.x*a.z;},0)/2;}
export function pointInPolygon(points,p,{boundary=true}={}){
 let odd=false;
 for(let i=0;i<points.length;i++){
  const a=points[i],b=points[(i+1)%points.length],t=param(p,a,b);
  if(t>=-EPS&&t<=1+EPS&&sq(p,mix(a,b,clamp(t)))<=EPS*EPS)return boundary;
  if((a.z>p.z)!==(b.z>p.z)&&p.x<(b.x-a.x)*(p.z-a.z)/(b.z-a.z)+a.x)odd=!odd;
 }
 return odd;
}
// Every bounded face of a planar wall graph. Following the left side of each directed
// edge handles degree-three shared-wall junctions, unlike parity over all graph edges.
export function enclosedFaces(layout){
 const nodes=layout.nodes||[],adj=new Map();
 for(const p of layout.pieces||[]){if(p.a===p.b||!nodes[p.a]||!nodes[p.b])continue;for(const [a,b]of [[p.a,p.b],[p.b,p.a]]){if(!adj.has(a))adj.set(a,new Set());adj.get(a).add(b);}}
 const ordered=new Map([...adj].map(([i,ns])=>[i,[...ns].sort((a,b)=>Math.atan2(nodes[a].z-nodes[i].z,nodes[a].x-nodes[i].x)-Math.atan2(nodes[b].z-nodes[i].z,nodes[b].x-nodes[i].x))]));
 const visited=new Set(),faces=[],seenFaces=new Set();
 for(const [origin,neighbors]of ordered)for(const neighbor of neighbors){
  const first=origin+':'+neighbor;if(visited.has(first))continue;
  let a=origin,b=neighbor,closed=false;const walk=[];
  while(!visited.has(a+':'+b)){
   visited.add(a+':'+b);walk.push(a);
   const next=ordered.get(b),at=next.indexOf(a);if(at<0)break;
   const c=next[(at+next.length-1)%next.length];a=b;b=c;
   if(a===origin&&b===neighbor){closed=true;break;}
  }
  if(!closed)continue;
  // A face walk can contain a bridge out and back or touch itself at one junction.
  // Split repeated vertices into simple cycles and discard zero-area/outside cycles.
  const stack=[],positions=new Map();
  for(const n of [...walk,walk[0]]){
   if(positions.has(n)){
    const at=positions.get(n),cycle=stack.slice(at),points=cycle.map(i=>nodes[i]);
    if(points.length>=3&&polygonArea(points)>AREA_EPS){const key=cycle.map((v,i)=>edgeKey(v,cycle[(i+1)%cycle.length])).sort().join('|');if(!seenFaces.has(key)){seenFaces.add(key);faces.push(points);}}
    for(const old of stack.slice(at+1))positions.delete(old);stack.length=at+1;
   }else{positions.set(n,stack.length);stack.push(n);}
  }
 }
 return faces;
}
export function contains(layout,p){return enclosedFaces(layout).some(face=>pointInPolygon(face,p));}
export function enclosureArea(layout){
 const faces=enclosedFaces(layout),areas=faces.map(polygonArea);
 // Disconnected nested circuits each trace their own positive face. Count their union,
 // rather than adding the castle area a second time to its enclosing town wall.
 return faces.reduce((sum,f,i)=>sum+(faces.some((g,j)=>j!==i&&(areas[j]>areas[i]+AREA_EPS||Math.abs(areas[j]-areas[i])<=AREA_EPS&&j<i)&&f.every(p=>pointInPolygon(g,p)))?0:areas[i]),0);
}
function intersections(a,b,c,d){
 const rx=b.x-a.x,rz=b.z-a.z,sx=d.x-c.x,sz=d.z-c.z,den=rx*sz-rz*sx;
 if(Math.abs(den)>EPS){const dx=c.x-a.x,dz=c.z-a.z,t=(dx*sz-dz*sx)/den,u=(dx*rz-dz*rx)/den;return t>=-EPS&&t<=1+EPS&&u>=-EPS&&u<=1+EPS?[{t:clamp(t),u:clamp(u)}]:[];}
 if(Math.abs(cross(a,b,c))>EPS*Math.max(1,Math.sqrt(sq(a,b))))return [];
 const first=Math.max(0,Math.min(param(c,a,b),param(d,a,b))),last=Math.min(1,Math.max(param(c,a,b),param(d,a,b)));
 if(last<first-EPS)return [];
 const values=Math.abs(last-first)<EPS?[clamp(first)]:[clamp(first),clamp(last)];
 return values.map(t=>({t,u:clamp(param(mix(a,b,t),c,d)),collinear:true}));
}
function cuts(values){return values.sort((a,b)=>a-b).filter((n,i,a)=>i===0||n-a[i-1]>EPS);}
function allocated(cost,lengths){
 if(!cost)return lengths.map(()=>undefined);
 const total=lengths.reduce((a,b)=>a+b,0),out=lengths.map(()=>({}));
 for(const [good,value]of Object.entries(cost)){
  const raw=lengths.map(n=>value*n/total);
  if(Number.isInteger(value)&&value>=0){const amounts=raw.map(Math.floor);let rest=value-amounts.reduce((a,b)=>a+b,0);const order=raw.map((n,i)=>({i,f:n-amounts[i]})).sort((a,b)=>b.f-a.f||a.i-b.i);for(let j=0;j<rest;j++)amounts[order[j].i]++;amounts.forEach((n,i)=>out[i][good]=n);}
  else{let used=0;raw.forEach((n,i)=>{out[i][good]=i===raw.length-1?value-used:n;used+=out[i][good];});}
 }
 return out;
}
export function mergeEnclosure(base,polygon,material){
 const layout=structuredClone(base),issues=[],addedPieces=[];
 const fail=message=>({layout:structuredClone(base),addedPieces:[],junctions:0,reusedLength:0,issues:[message]});
 if(polygon.length<3||polygon.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.z)))return fail('Invalid enclosure outline.');
 if(Math.abs(polygonArea(polygon))<AREA_EPS)return fail('The enclosure has no area.');
 const incoming=polygon.map((a,i)=>({a,b:polygon[(i+1)%polygon.length],gate:!!a.gateNext,cut:[0,1]}));
 if(incoming.some(e=>sq(e.a,e.b)<EPS*EPS))return fail('The enclosure contains a zero-length stretch.');
 // Reject self-crossing proposals. Existing-wall intersections are joined below.
 for(let i=0;i<incoming.length;i++)for(let j=i+1;j<incoming.length;j++){
  const a=incoming[i],b=incoming[j],adjacent=j===i+1||i===0&&j===incoming.length-1,hits=intersections(a.a,a.b,b.a,b.b);
  if(hits.length&&(!adjacent||hits.some(h=>h.t>EPS&&h.t<1-EPS||h.u>EPS&&h.u<1-EPS)||hits.length>1))return fail('The proposed enclosure crosses itself.');
 }
 const existing=base.pieces.map(piece=>({piece,a:base.nodes[piece.a],b:base.nodes[piece.b],cut:[0,1]}));
 for(const fresh of incoming)for(const old of existing){
  for(const h of intersections(fresh.a,fresh.b,old.a,old.b)){
   if(old.piece.gate&&h.u>EPS&&h.u<1-EPS)return fail('A wall junction would split an existing gate.');
   fresh.cut.push(h.t);old.cut.push(h.u);
  }
 }
 const findNode=p=>{const found=layout.nodes.findIndex(n=>sq(n,p)<EPS*EPS);if(found>=0)return found;layout.nodes.push({x:p.x,z:p.z,tower:null});return layout.nodes.length-1;};
 const retained=new Set(),byEdge=new Map();layout.pieces=[];
 for(const old of existing){
  const at=cuts(old.cut),lengths=at.slice(1).map((n,i)=>n-at[i]),costs=allocated(old.piece.paidCost,lengths);
  for(let i=0;i<at.length-1;i++){
   const a=findNode(mix(old.a,old.b,at[i])),b=findNode(mix(old.a,old.b,at[i+1]));if(a===b)continue;
   const piece={...old.piece,a,b};if(old.piece.paidCost)piece.paidCost=costs[i];
   layout.pieces.push(piece);retained.add(piece);byEdge.set(edgeKey(a,b),piece);
  }
 }
 const baseFaces=enclosedFaces(base),inBase=p=>baseFaces.some(face=>pointInPolygon(face,p));
 for(const fresh of incoming){
  const at=cuts(fresh.cut);
  for(let i=0;i<at.length-1;i++){
   const A=mix(fresh.a,fresh.b,at[i]),B=mix(fresh.a,fresh.b,at[i+1]),mid=mix(A,B,.5);
   // Do not build a redundant new wall through the already-enclosed castle courtyard.
   if(inBase(mid))continue;
   if(fresh.gate&&(at[i]>EPS||at[i+1]<1-EPS))return fail('A proposed gate would be cut by an existing wall.');
   const a=findNode(A),b=findNode(B),key=edgeKey(a,b);if(a===b||byEdge.has(key))continue;
   const piece={a,b,material,gate:fresh.gate,broken:false};layout.pieces.push(piece);addedPieces.push(piece);byEdge.set(key,piece);
  }
 }
 const incident=new Map();
 for(const p of layout.pieces)for(const n of [p.a,p.b]){if(!incident.has(n))incident.set(n,{old:0,fresh:0});incident.get(n)[retained.has(p)?'old':'fresh']++;}
 const junctionNodes=[...incident].filter(([n,v])=>v.old&&v.fresh).map(([n])=>n);
 for(const [n,v]of incident)if(v.fresh&&v.old+v.fresh<2)issues.push('A new wall stretch has an unconnected end.');
 // Every new wall lies on a bounded face, not just in a graph with a degree-two end.
 const faceEdges=new Set();for(const face of enclosedFaces(layout))for(let i=0;i<face.length;i++){const a=findNode(face[i]),b=findNode(face[(i+1)%face.length]);faceEdges.add(edgeKey(a,b));}
 if(addedPieces.some(p=>!faceEdges.has(edgeKey(p.a,p.b))))issues.push('The new walls do not close a protected district.');
 const reusedLength=junctionNodes.length>=2?layout.pieces.filter(p=>retained.has(p)&&pointInPolygon(polygon,mix(layout.nodes[p.a],layout.nodes[p.b],.5))).reduce((n,p)=>n+Math.sqrt(sq(layout.nodes[p.a],layout.nodes[p.b])),0):0;
 return {layout,addedPieces,junctions:junctionNodes.length,junctionNodes,reusedLength,issues:[...new Set(issues)]};
}
