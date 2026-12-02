// Road gaits use the original planted feet and grips. Apply small, coordinated
// changes above the hips, in posed space, so equipment moves with its wearer.
export function addRoadGaits(THREE, clips, frames) {
  const { Matrix4, Vector3, Euler } = THREE;
  const read = (f, i) => new Matrix4().set(...f.subarray(i*12,i*12+12),0,0,0,1);
  function move(f, slots, transform) {
    for (const i of slots) {
      const e = transform.clone().multiply(read(f,i)).elements;
      f.set([e[0],e[4],e[8],e[12],e[1],e[5],e[9],e[13],e[2],e[6],e[10],e[14]],i*12);
    }
  }
  const all = Array.from({length:37},(_,i)=>i);
  const upper = [4,5,6,7,8,9,10,11,12,13,14,15,...all.slice(24)];
  function turn(p,x,y,z,dx=0,dy=0,dz=0) {
    return new Matrix4().makeTranslation(p.x+dx,p.y+dy,p.z+dz)
      .multiply(new Matrix4().makeRotationFromEuler(new Euler(x,y,z)))
      .multiply(new Matrix4().makeTranslation(-p.x,-p.y,-p.z));
  }
  function derive(name, base, mounted, stride) {
    const src=clips[base], n=mounted?24:src.frames, duration=mounted?10/9:src.duration;
    clips[name]={start:frames.length,frames:n,duration,fps:n/duration,loop:true};
    for(let i=0;i<n;i++){
      const f=frames[src.start+Math.floor(i*src.frames/n)].slice();
      const angle=i/n*Math.PI*2, sway=Math.sin(angle), step=Math.sin(2*angle);
      const hip=new Vector3(0,.91,0).applyMatrix4(read(f,2));
      if(mounted) {
        // The pelvis traces a shallow ellipse over the four-beat walk. The
        // shoulders absorb it and the hands follow the head's gentle nod.
        move(f,all,turn(hip,.019*step,.018*sway,.024*sway,.012*sway,.011*Math.cos(2*angle),.015*step));
        move(f,upper,turn(hip,-.012*step,-.012*sway,-.013*sway));
      } else {
        move(f,upper,turn(hip,stride*.036+.012*step,.037*stride*sway,.015*sway));
        for(const [shoulder,chain,sign] of [[9,[9,10,11,25,26,30,31],1],[13,[13,14,15,24],-1]]){
          const joint=new Vector3(sign*.153,1.432,.060).applyMatrix4(read(f,shoulder));
          move(f,chain,turn(joint,.10*stride*sway*sign,0,.018*sign));
        }
      }
      frames.push(f);
    }
  }
  derive('Ride_Walk','Ride_Idle',true,0);
  derive('SaddleSpear_Ride_Walk','SaddleSpear_Ride_Idle',true,0);
  derive('Road_Walk','Walk',false,1);
  derive('Trail_Walk','Walk',false,-1);
}
