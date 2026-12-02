// Joint centres are the Quaternius bind-space pivots, in game metres.
// Solve each arm to the work instead of moving the whole figure or sliding its feet.
// Lift the returning hoe with the shoulders while the feet stay in the furrow.
export function setHoeStroke(THREE,clips,frames){
  const c=clips.Hoe,hip=new THREE.Vector3(0,.95,0),m=new THREE.Matrix4();
  c.events={...c.events,'pull-soil':0};
  for(let i=0;i<c.frames;i++){
    const phase=i*2*Math.PI/c.frames,angle=-.31-.175*(1-Math.cos(phase)),f=frames[c.start+i];
    const turn=new THREE.Matrix4().makeTranslation(hip.x,hip.y,hip.z).multiply(new THREE.Matrix4().makeRotationX(angle)).multiply(new THREE.Matrix4().makeTranslation(-hip.x,-hip.y,-hip.z));
    for(const b of [3,4,5,6,7,8,9,10,11,12,13,14,15,29]){
      m.set(...f.subarray(b*12,b*12+12),0,0,0,1).premultiply(turn);const a=m.elements;
      f.set([a[0],a[4],a[8],a[12],a[1],a[5],a[9],a[13],a[2],a[6],a[10],a[14]],b*12);
    }
  }
}

export function addWorkMotions(THREE,clips,frames,rig){
  setHoeStroke(THREE,clips,frames);
  const {Matrix4,Vector3,Quaternion,Euler}=THREE;
  const vector=(x,y,z)=>new Vector3(x,y,z);
  const read=(frame,b)=>new Matrix4().set(...frame.subarray(b*12,b*12+12),0,0,0,1);
  function write(frame,b,m){
    const a=m.elements;
    frame.set([a[0],a[4],a[8],a[12],a[1],a[5],a[9],a[13],a[2],a[6],a[10],a[14]],b*12);
  }
  function around(p,q){
    return new Matrix4().makeTranslation(p.x,p.y,p.z).multiply(new Matrix4().makeRotationFromQuaternion(q))
      .multiply(new Matrix4().makeTranslation(-p.x,-p.y,-p.z));
  }
  // The cross-peen was landing sideways. Positive local z is its broad striking face.
  const hammer=clips.Hammer,roll=new Matrix4().makeRotationX(Math.PI/2);
  for(let i=hammer.start;i<hammer.start+hammer.frames;i++)write(frames[i],35,read(frames[i],35).multiply(roll));
  const female=rig==='female',y=female?1.443:1.432;
  function arm(frame,side,target,twist){
    const b=side===1?9:13;
    const rest=[vector(side*(female?.1174:.1525),y,.0598),vector(side*.3345,y,.056),vector(side*.5676,y,female?.0915:.0857)];
    const m=[read(frame,b),read(frame,b+1),read(frame,b+2)];
    const [s,e,w]=rest.map((v,i)=>v.clone().applyMatrix4(m[i]));
    const u=e.distanceTo(s),v=w.distanceTo(e),dir=target.clone().sub(s),distance=Math.min(u+v-.003,Math.max(Math.abs(u-v)+.005,dir.length()));dir.normalize();
    const reach=s.clone().addScaledVector(dir,distance);
    const pole=vector(side*.80,-.54,-.32);pole.addScaledVector(dir,-pole.dot(dir)).normalize();
    const along=(distance*distance+u*u-v*v)/(2*distance);
    const elbow=s.clone().addScaledVector(dir,along).addScaledVector(pole,Math.sqrt(Math.max(0,u*u-along*along)));
    const rotation=(a,b)=>new Quaternion().setFromUnitVectors(a.normalize(),b.normalize());
    const upper=around(s,rotation(e.clone().sub(s),elbow.clone().sub(s)));
    const movedW=w.clone().applyMatrix4(upper),lower=around(elbow,rotation(movedW.sub(elbow),reach.clone().sub(elbow))).multiply(upper);
    write(frame,b,upper.clone().multiply(m[0]));write(frame,b+1,lower.clone().multiply(m[1]));
    const wrist=around(reach,new Quaternion().setFromAxisAngle(reach.clone().sub(elbow).normalize(),twist));
    write(frame,b+2,wrist.multiply(lower).multiply(m[2]));
  }
  // Each path gives the two wrist targets at a bench or station facing +z.
  const poses={
    Knead:{seconds:2.15,lean:.37,hand:(s,t)=>[s*(.105+.019*Math.cos(t)),1.073+.067*Math.cos(t+s*.35),.31+.10*Math.sin(t+s*.35)]},
    Quern:{seconds:2.7,lean:.31,hand:(s,t)=>[.12*Math.cos(t)+s*.046,1.111+.014*Math.sin(t),.34+.112*Math.sin(t)]},
    Twist:{seconds:2.22,lean:.21,hand:(s,t)=>[s*(.122+.075*Math.sin(t)),1.22+.062*s*Math.sin(2*t),.292+.045*s*Math.cos(t)]},
    Scrape:{seconds:2.42,lean:.41,hand:(s,t)=>s>0?[.148,1.074,.334]:[-.068+.056*Math.cos(t),1.102+.030*Math.cos(t),.298+.127*Math.sin(t)]},
    Weigh:{seconds:3.08,lean:.21,hand:(s,t)=>s>0?[.16,1.14+.034*Math.sin(t),.26]:[-.063+.175*Math.sin(t),1.18+.105*Math.cos(2*t),.319+.05*Math.cos(t)]},
    Bellows:{seconds:2.48,lean:.27,hand:(s,t)=>[s*.099,1.216+.165*Math.cos(t),.295-.059*Math.cos(t)]},
    Feed:{seconds:2.98,lean:.24,hand:(s,t)=>[s*(.128+.025*Math.sin(t)),1.12+.149*Math.sin(t),.26+.145*Math.cos(t)]},
    Scout:{seconds:4.28,lean:.11,hand:(s,t)=>s>0?[.19,1.14,.18]:[-.05+.035*Math.sin(t),1.64+.018*Math.cos(t),.182+.019*Math.sin(t)]},
    PullFlax:{seconds:2.60,lean:.47,hand:(s,t)=>[s*(.10+.024*Math.cos(t)),1.05+.11*Math.cos(t+s*.37),.302+.096*Math.sin(t+s*.37)]}
  };
  const idle=clips.Idle;
  for(const [name,pose] of Object.entries(poses)){
    const count=Math.round(pose.seconds*20),start=frames.length;
    clips[name]={start,frames:count,fps:count/pose.seconds,duration:pose.seconds,loop:true};
    for(let i=0;i<count;i++){
      const t=i*2*Math.PI/count,frame=frames[idle.start+Math.floor(i*idle.frames/count)].slice();
      const hip=vector(0,.95,0).applyMatrix4(read(frame,2));
      const q=new Quaternion().setFromEuler(new Euler(pose.lean+.041*Math.sin(t),name==='Scout'?.29*Math.sin(t):.048*Math.sin(t),.023*Math.cos(t)));
      const bend=around(hip,q);
      for(let b=3;b<16;b++)write(frame,b,bend.clone().multiply(read(frame,b)));
      for(const side of [-1,1])arm(frame,side,vector(...pose.hand(side,t)),(name==='Twist'?.80:.14)*side*Math.sin(t));
      // Idle can carry military attachments on a shared rig. These work empty-handed.
      frame.fill(0,24*12);
      frames.push(frame);
    }
  }
}
