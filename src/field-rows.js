// Local coordinates of the planted beds in the village field models.
// The worker stands in the furrow. At the bottom of its stroke the hoe reaches
// 1.16 m ahead and touches the gently sloped edge of a bed, 0.40 m from its centre.
export const wheatRows=[-4.59,-1.78,1.50,4.58];
export const fieldRows=b=>b.kind==='flax'?[-1.42,1.42]:(b.level||1)>1?[-6.23,-3.42,-.12,2.94,6.23]:wheatRows;
export function wheatWorkSpot(b,row,side,along){
  const lx=along,lz=fieldRows(b)[row]+side*(b.kind==='flax'?.80:1.56),c=Math.cos(b.angle||0),s=Math.sin(b.angle||0);
  return {x:b.x+c*lx+s*lz,z:b.z-s*lx+c*lz,yaw:(b.angle||0)+(side>0?Math.PI:0),row,fieldLevel:b.level||1};
}
export function chooseWheatSpot(b,rand){
  const count=fieldRows(b).length*2, start=Math.floor(rand()*count),along=(rand()-.5)*12.1;
  const occupied=(b.workers||[]).map(v=>v.task?.spot).filter(Boolean);
  for(let i=0;i<count;i++){
    const n=(start+i)%count,spot=wheatWorkSpot(b,n>>1,n%2?1:-1,along);
    if(!occupied.some(p=>Math.hypot(p.x-spot.x,p.z-spot.z)<1.4))return spot;
  }
  return wheatWorkSpot(b,start>>1,start%2?1:-1,-along);
}
