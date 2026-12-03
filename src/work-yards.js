// Distances are metres in the building's own frame, with +z at its front.
const chosen = {woodcutter:0, carpenter:0, quarry:1, smelter:0, weaponsmith:1, stable:1, market:1, storehouse:1};
export const chosenLayout = kind => chosen[kind] || 0;

export function fairStall(level,slot){
  const row=Math.floor(slot/2),side=slot%2?1:-1,back=-(level-1)*1.33;
  return row===0 ? {x:side*1.45,z:back,yaw:-side*.065} :
    {x:side*(2.72+.28*level),z:back+(row-.43)*3.02+1.2,yaw:-side*Math.PI/2+side*.085};
}

export const bankMount={x:3.04,z:-1.38};
export function hoistCycle(t){
  const u=t%18,up=u<7.5,down=u>=9 && u<16.5;
  const theta=.86*(up?u:u<9?7.5:down?16.5-u:0);
  const yaw=up?0:down?Math.PI:u<9?(u-7.5)*Math.PI/1.5:(18-u)*Math.PI/1.5;
  return {theta,yaw,moving:up||down};
}
export function hoistHand(b,v){return b.kind==='quarry' && (b.level||1)>=2 && b.workers[1]===v;}
function turn(origin,x,z){
  const c=Math.cos(origin.yaw),s=Math.sin(origin.yaw);
  return {x:origin.x+c*x+s*z,z:origin.z-s*x+c*z};
}
const workfront={
  bakery:[-.86,3.72],mill:[-.60,2.87],tanner:[-.76,4.57],
  armourer:[1.35,3.88],bowyer:[.59,3.07],ropemaker:[-2.30,2.63]
};

export function workPlace(b,slot=0){
  const l=b.level||1,kind=b.kind,back=Math.PI;
  let x,z,yaw=back,entry;
  if(kind==='quarry'){x=bankMount.x-.39;z=bankMount.z+.40;yaw=0;entry={x:x+1.25,z:z+.68};}
  else if(kind==='market'){
    const stall=fairStall(l,slot);
    const p=turn(stall,0,-.21);
    // Approach from behind the canvas. The central lane belongs to customers.
    const rear=turn(stall,0,-2.18);
    if(slot<2)rear.z=Math.min(rear.z,-4.2);
    x=p.x;z=p.z;yaw=stall.yaw;entry=rear;
  }else if(kind==='stable'){
    const side=slot%2?1:-1,row=Math.floor(slot/2);
    x=4.09+side*1.03;z=2.55-row*1.42;
    yaw=side*Math.PI/2;
    entry={x:4.09+side*.58,z:3.65};
  }else if(kind==='weaponsmith'){
    const front=1.03+(2.55+(l-1)*.43)/2;
    [x,z,yaw]=[[1.86,front+.52,back],[3.48,1.34,-Math.PI/2],[.88,3.64,back]][slot];
  }else if(kind==='carpenter'){
    [x,z,yaw]=(l===1?[[1.80,2.63,back]]:[[2.04,2.47,back],[4.15,1.20,-Math.PI/2],[.27,3.26,back]])[slot];
  }else if(kind==='smelter'){
    const cx=l===1?3.31:2.60,cz=l===1?1.32:-.85;
    // Three nozzles can feed the same furnace from its sides and mouth.
    const a=[0,.82,-.64][slot];
    x=cx+Math.sin(a)*2.07;z=cz+Math.cos(a)*2.07;yaw=back+a;
    if(l>=3&&slot===1){x=4.42;z=.70;yaw=back;}
    entry={x:x+.16,z:3.67};
  }else if(workfront[kind]){
    [x,z]=workfront[kind];
    if(slot===1){x+=1.58;z+=.20;}
    if(slot===2){x-=1.54;z+=.42;}
  }else if(kind==='keep'){
    x=.46;z=9.75;
  }else if(kind==='storehouse'){
    x=2.63;z=1.03+(2.55+(l-1)*.43)/2+.87;
  }else return null;
  entry ||= {x,z:Math.max(z+1.48,3.62)};
  const origin={x:b.x,z:b.z,yaw:b.angle||0};
  return {...turn(origin,x,z),yaw:origin.yaw+yaw,entry:turn(origin,entry.x,entry.z)};
}

// Only the open approach to the assigned work position is walkable inside a workshop.
export function inWorkAisle(b,v){
  if(v.job!==b || v.state!=='work' || !b.B.recipes || v.task?.kind==='haul')return false;
  const p=workPlace(b,Math.max(0,b.workers.indexOf(v)));
  if(!p)return false;
  const dx=p.entry.x-p.x,dz=p.entry.z-p.z,length=dx*dx+dz*dz;
  const f=Math.max(0,Math.min(1,((v.x-p.x)*dx+(v.z-p.z)*dz)/(length||1)));
  return Math.hypot(v.x-p.x-f*dx,v.z-p.z-f*dz)<.78;
}
