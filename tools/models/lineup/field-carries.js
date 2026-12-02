// Derive the carry poses on the same bind skeleton and stride as the original clips.
// Input skin matrices are affine, row-major, twelve numbers per joint.
export function addFieldCarries(THREE, clips, frames) {
  const { Matrix4, Vector3, Quaternion }=THREE;
  const rightShoulder=new Vector3(-.153,1.432,.060);
  const X=new Vector3(1,0,0),Y=new Vector3(0,1,0),Z=new Vector3(0,0,1);
  function read(frame,slot){
    const a=slot*12;
    return new Matrix4().set(...frame.subarray(a,a+12),0,0,0,1);
  }
  function write(frame,slot,m){
    const e=m.elements;
    frame.set([e[0],e[4],e[8],e[12],e[1],e[5],e[9],e[13],e[2],e[6],e[10],e[14]],slot*12);
  }
  function around(at,rotation){
    return new Matrix4().makeTranslation(at.x,at.y,at.z).multiply(new Matrix4().makeRotationFromQuaternion(rotation))
      .multiply(new Matrix4().makeTranslation(-at.x,-at.y,-at.z));
  }
  function rotate(axis,angle){return new Quaternion().setFromAxisAngle(axis,angle);}
  function move(frame,slots,transform,source=frame){
    for(const slot of slots)write(frame,slot,transform.clone().multiply(read(source,slot)));
  }
  function supportArm(frame,source,left,wristFrame){
    const sign=left?1:-1,upper=left?9:13,fore=upper+1,wrist=upper+2;
    const joint=(f,b,x,y,z)=>new Vector3(sign*x,y,z).applyMatrix4(read(f,b));
    const shoulder=joint(frame,upper,.153,1.432,.06);
    const oldShoulder=joint(source,upper,.153,1.432,.06),oldElbow=joint(source,fore,.334,1.432,.056);
    const oldWrist=joint(source,wrist,.568,1.432,.086),target=oldWrist.clone().applyMatrix4(wristFrame);
    const a=oldShoulder.distanceTo(oldElbow),b=oldElbow.distanceTo(oldWrist);
    const axis=target.clone().sub(shoulder),d=Math.min(axis.length(),a+b-.0001);
    axis.normalize();
    const along=(a*a-b*b+d*d)/(2*d);
    const pole=new Vector3(sign*.9,-.9,-.30);
    pole.addScaledVector(axis,-pole.dot(axis)).normalize();
    const elbow=shoulder.clone().addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
    function segment(oldA,oldB,newA,newB){
      const q=new Quaternion().setFromUnitVectors(oldB.clone().sub(oldA).normalize(),newB.clone().sub(newA).normalize());
      return new Matrix4().makeTranslation(newA.x,newA.y,newA.z).multiply(new Matrix4().makeRotationFromQuaternion(q))
        .multiply(new Matrix4().makeTranslation(-oldA.x,-oldA.y,-oldA.z));
    }
    move(frame,[upper],segment(oldShoulder,oldElbow,shoulder,elbow),source);
    move(frame,left?[fore,26]:[fore],segment(oldElbow,oldWrist,elbow,target),source);
    move(frame,[wrist],wristFrame,source);
  }
  const loading=frames[clips.Crossbow_Span.start];
  for(const kind of ['Spear','Sword','Crossbow','SaddleSpear']){
    const mounted=kind==='SaddleSpear';
    const original=mounted?['Ride_Idle','Ride_Trot','Ride_Gallop']:['March_Upright','WalkArmed','RunArmed'];
    for(const name of original){
      const source=clips[name],derived=kind+'_'+name;
      clips[derived]={...source,start:frames.length};
      for(let i=0;i<source.frames;i++){
        const f=frames[source.start+i].slice(),phase=2*Math.PI*i/source.frames;
        const chest=read(f,5),shoulder=rightShoulder.clone().applyMatrix4(chest);
        if(kind==='Crossbow'){
          // Both hands take their original held-stock pose. Lower the stock for the
          // road and rock the entire support with the shoulders through the stride.
          const oldPalm=new Vector3().setFromMatrixPosition(read(loading,24));
          const palm=new Vector3(-.095,1.307,.278).applyMatrix4(chest);
          const turn=rotate(Y,.54+.04*Math.sin(phase)).multiply(rotate(X,.34+.07*Math.sin(phase)));
          const carry=new Matrix4().makeTranslation(palm.x,palm.y,palm.z).multiply(new Matrix4().makeRotationFromQuaternion(turn))
            .multiply(new Matrix4().makeTranslation(-oldPalm.x,-oldPalm.y,-oldPalm.z));
          move(f,[24,25,30,31,32,33],carry,loading);
          supportArm(f,loading,false,carry);
          supportArm(f,loading,true,carry);
        }else if(mounted){
          const grip=new Vector3().setFromMatrixPosition(read(f,24));
          const out=new Vector3(-.26,-.15,.16).normalize();
          const reach=new Quaternion().setFromUnitVectors(grip.clone().sub(shoulder).normalize(),out);
          move(f,[13,14,15,24],around(shoulder,reach));
          const prop=read(f,24),palm=new Vector3().setFromMatrixPosition(prop);
          const along=new Vector3().setFromMatrixColumn(prop,0).normalize();
          const upright=new Vector3(.025,1,.105+.035*Math.sin(phase)).normalize();
          const lift=new Quaternion().setFromUnitVectors(along,upright);
          move(f,[15,24],around(palm,lift));
        }else{
          const swing=Math.sin(phase)*(kind==='Sword'?.22:.115);
          const dip=kind==='Sword'?.28:.075;
          move(f,[13,14,15,24],around(shoulder,rotate(X,dip+swing)));
        }
        frames.push(f);
      }
    }
  }
}
