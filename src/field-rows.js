// Local coordinates of the four raised wheat beds in the playable Quaternius farm.
// The worker stands in the furrow. At the bottom of its stroke the hoe reaches
// 1.16 m ahead and touches the gently sloped edge of a bed, 0.40 m from its centre.
export const wheatRows=[-4.59,-1.78,1.50,4.58];
export function wheatWorkSpot(b,row,side,along){
  const lx=along,lz=wheatRows[row]+side*1.56,c=Math.cos(b.angle||0),s=Math.sin(b.angle||0);
  return {x:b.x+c*lx+s*lz,z:b.z-s*lx+c*lz,yaw:(b.angle||0)+(side>0?Math.PI:0),row};
}
export function chooseWheatSpot(b,rand){
  const start=Math.floor(rand()*wheatRows.length*2),along=(rand()-.5)*12.1;
  const occupied=(b.workers||[]).map(v=>v.task?.spot).filter(Boolean);
  for(let i=0;i<wheatRows.length*2;i++){
    const n=(start+i)%(wheatRows.length*2),spot=wheatWorkSpot(b,n>>1,n%2?1:-1,along);
    if(!occupied.some(p=>Math.hypot(p.x-spot.x,p.z-spot.z)<1.4))return spot;
  }
  return wheatWorkSpot(b,start>>1,start%2?1:-1,-along);
}
