import {unitModel} from './models.js';
import {clipOf,poseOf} from './anim.js';

// Height of a planted sole on the inside of the treadwheel. The operator stands
// below the axle; as a foot moves out along the curve its contact height rises.
const paths=new Map(), inner=1.513, axle=1.81, turns=12;
export function treadHeight(rig,name,time,yaw){
  const key=rig+'/'+name,clip=clipOf(rig,name);
  let table=paths.get(key);
  if(!table){
    const g=unitModel('villager').gear,bind=g.attributes.bind,bones=g.attributes.aBones,feet=[];
    for(let i=0;i<bind.count;i++)if(bind.getY(i)<.32 && bones.getX(i)<24)feet.push(i);
    table=new Float32Array(clip.frames*turns);
    for(let f=0;f<clip.frames;f++){
      const vertices=poseOf(g,rig,name,'Idle',f,feet);
      for(let a=0;a<turns;a++){
        const angle=a*Math.PI/turns,co=Math.cos(angle),si=Math.sin(angle);
        let lift=-Infinity;
        for(const i of feet){
          const z=vertices[3*i+2]*co-vertices[3*i]*si;
          lift=Math.max(lift,axle-Math.sqrt(Math.max(0,inner*inner-z*z))-vertices[3*i+1]);
        }
        table[f*turns+a]=lift+.003;
      }
    }
    paths.set(key,table);
  }
  const frame=((time*clip.fps)%clip.frames+clip.frames)%clip.frames;
  const facing=((yaw/Math.PI%1+1)%1)*turns,a=Math.floor(facing),af=facing-a;
  function at(f){const i=(f%clip.frames)*turns;return table[i+a]*(1-af)+table[i+(a+1)%turns]*af;}
  const f=Math.floor(frame),t=frame-f;return at(f)*(1-t)+at(f+1)*t;
}
