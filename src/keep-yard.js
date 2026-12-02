// Distances are in the keep's local metres; +z is the approach from the village.
export const keepNames=['Mayor’s Hall','Lord’s Seat','Count’s Castle','Duke’s Keep','King’s Palace'];
export const wards = [
  {half:4.39, rear:-3.24, front:3.52, wall:1.26, gate:1.38},
  {half:6.75, rear:-3.96, front:4.42, wall:1.85, gate:1.51},
  {half:7.78, rear:-5.38, front:5.12, wall:2.12, gate:1.55},
  {half:9.25, rear:-7.04, front:5.96, wall:2.87, gate:1.56},
  {half:11.49, rear:-8.38, front:6.73, wall:3.48, gate:1.65}
];

const corners=wards.map(({half,front,rear},i)=>{
  // Include the splayed tower foundations and a walker's shoulders.
  const pad=[.53,.53,1.70,1.95,2.10][i],x=half+pad;
  return [{x:-x,z:rear-pad},{x,z:rear-pad},{x,z:front+pad},{x:-x,z:front+pad}];
});

export function keepBounds(level){return corners[level-1];}

export function withinKeep(p,ring){
  return p.x>ring[0].x && p.x<ring[2].x && p.z>ring[0].z && p.z<ring[2].z;
}

// A line through the inner rectangle crosses a wall. Along an outer edge is clear.
function crosses(a,b,ring){
  let enter=0,leave=1;
  for(const axis of ['x','z']){
    const lo=ring[0][axis]+.008,hi=ring[2][axis]-.008,d=b[axis]-a[axis];
    if(Math.abs(d)<.0001){if(a[axis]<lo || a[axis]>hi)return false;continue;}
    const t=(lo-a[axis])/d,u=(hi-a[axis])/d;
    enter=Math.max(enter,Math.min(t,u));leave=Math.min(leave,Math.max(t,u));
    if(leave<=enter)return false;
  }
  return true;
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

// Walk the shorter visible stretch of the perimeter around a blocked line.
// This is scenery avoidance. The paid siege walls and their gates have their own navigation.
export function aroundKeep(from,to,ring){
  if(withinKeep(to,ring) || !crosses(from,to,ring))return to;
  if(withinKeep(from,ring)){
    // A growing keep can catch an idle villager on the new perimeter.
    const options=[{x:ring[0].x,z:from.z},{x:ring[2].x,z:from.z},{x:from.x,z:ring[0].z},{x:from.x,z:ring[2].z}];
    return options.reduce((a,b)=>distance(from,a)<distance(from,b)?a:b);
  }
  let best=Infinity,way=to;
  for(let i=0;i<4;i++){
    if(crosses(from,ring[i],ring))continue;
    const lead=distance(from,ring[i]);
    for(const direction of [-1,1]){
      let cost=lead,j=i;
      for(let k=0;k<4 && cost<best;k++){
        if(!crosses(ring[j],to,ring)){
          const total=cost+distance(ring[j],to);
          if(total<best){
            best=total;
            if(lead>.025)way=ring[i];
            else if(k>0)way=ring[(i+direction+4)%4];
            else way=to;
          }
          break;
        }
        const next=(j+direction+4)%4;
        cost+=distance(ring[j],ring[next]);j=next;
      }
    }
  }
  return way;
}
