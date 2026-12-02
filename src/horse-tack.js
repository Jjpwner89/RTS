// Fitted to the Quaternius riding horse in its bind pose (metres). Saddle leather
// follows the back, the cheekpieces the head, and the loose reins span the neck.
import * as THREE from 'three';

const coats = ['#75442f','#9a6041','#554337','#976f4d','#716f69'];
const tack = new Map();
export function horseCoat(outfit) {
  const seed = Array.from(outfit).reduce((n,c)=>Math.imul(31,n)+c.charCodeAt(0)|0,0);
  return Math.abs(seed)%coats.length;
}
const colour = coats.map(c=>new THREE.Color(c));
export function coatColour(variant, attributes, i) {
  const c=attributes.color, bone=(attributes.aBones || attributes._bones).getX(i);
  // Only the chestnut coat of the source horse. Its mane, hooves, eyes,
  // caparison and the rider all retain their own colours.
  if (bone<128 || Math.abs(c.getX(i)-45/255)>.012 || Math.abs(c.getY(i)-19/255)>.012) return null;
  const p=attributes.bind || attributes.position, base=colour[variant];
  const shade= .88 + Math.min(.22, Math.max(0,p.getY(i))*.13);
  return [base.r*shade,base.g*shade,base.b*shade];
}

// The original rectangular team blanket is split off from any knight's longer
// caparison by its two straight ends in the original horse bind geometry.
export function saddleBlanket(tri,b,p) {
  return tri.every(i=>b.getX(i)>=128 && p.getY(i)>.78 && p.getY(i)<1.34 &&
    (Math.abs(p.getZ(i)+.47)<.035 || Math.abs(p.getZ(i)-.34)<.035));
}

export function horseTack(detail, variant, cloth=false) {
  const close=detail==='near', distant=detail==='far', code=detail+'|'+variant+'|'+cloth;
  if(tack.has(code))return tack.get(code);
  const pos=[], rgb=[], bones=[], weights=[], indices=[];
  const leather=new THREE.Color('#533729'), edge=new THREE.Color('#79563c');
  const brass=new THREE.Color('#aa8850'), iron=new THREE.Color('#767574');
  const marking=new THREE.Color('#c8bba6');
  function vertex(p,b,c) {
    pos.push(...p); rgb.push(c.r,c.g,c.b); bones.push(b,0,0,0); weights.push(255,0,0,0);
    return pos.length/3-1;
  }
  function ribbon(path,width,axis,c) {
    let prev=null;
    for(const [x,y,z,b] of path) {
      const a=vertex([x-axis[0]*width/2,y-axis[1]*width/2,z-axis[2]*width/2],b,c);
      const d=vertex([x+axis[0]*width/2,y+axis[1]*width/2,z+axis[2]*width/2],b,c);
      if(prev!==null) indices.push(prev,prev+1,a,prev+1,d,a);
      prev=a;
    }
  }
  // Wool has a bound, rounded hem following the barrel; house dye is woven
  // into the border. All of it rides the spine instead of swinging with a leg.
  const wool=new THREE.Color(['#82725d','#7c614a','#696355','#8e7c68','#797467'][variant]);
  const weave=new THREE.Color('#cebea3'), house=new THREE.Color('#bab4a7');
  for(const sign of [-1,1]){
    let last=null;
    for(const [z,drop,width,bone] of [[-.52,1.009,.265,151],[-.45,.894,.318,151],[-.29,.854,.337,151],[.07,.864,.342,152],[.26,.902,.316,152],[.34,1.035,.281,152]]){
      const row=[[0,1.282],[.71*width,1.216],[width*.984,1.066],[width,drop+.074],[width,drop+.028],[width*.991,drop]].
        map(([x,y])=>[sign*x,y,z,bone]);
      const strips=cloth?[3]:[0,1,2,4];
      if(last)for(const j of strips){
        const c=cloth?house:j===4?weave:wool;
        const ids=[last[j],last[j+1],row[j],row[j+1]].map(([x,y,z,b])=>vertex([x,y,z],b,c));
        if(sign<0) indices.push(ids[0],ids[1],ids[2],ids[1],ids[3],ids[2]);
        else indices.push(ids[0],ids[2],ids[1],ids[1],ids[2],ids[3]);
      }
      last=row;
    }
  }
  if(!cloth){
  // A shaped saddle with a raised cantle and pommel over the faction's blanket.
  const bows=[[-.385,.204,1.278,1.393],[-.29,.232,1.225,1.325],[-.08,.219,1.20,1.292],[.135,.203,1.226,1.328],[.229,.174,1.258,1.365]];
  let last;
  for(const [z,w,low,high] of bows) {
    const row=[[-w,low],[-w*.73,high-.024],[0,high],[w*.73,high-.024],[w,low]]
      .map(([x,y])=>vertex([x,y,z],151,leather));
    if(last)for(let j=0;j<4;j++)indices.push(last[j],row[j],last[j+1],last[j+1],row[j],row[j+1]);
    last=row;
  }
  for(const side of [-1,1]) {
    const path = a=>a.map(([x,y,z,b])=>[x*side,y,z,b]);
    ribbon(path([[.052,1.69,.955,150],[.105,1.635,.966,150],[.145,1.51,1.009,150],[.109,1.409,1.097,150],[.076,1.316,1.216,150]]),.024,[0,0,1],leather);
    ribbon(path([[.012,1.386,1.253,150],[.072,1.356,1.242,150],[.079,1.309,1.207,150],[.045,1.282,1.177,150]]),.029,[0,.67,.74],edge);
    if(distant)continue;
    ribbon(path([[.196,1.255,.075,151],[.287,1.195,.065,151],[.335,1.076,.048,151],[.343,.944,.03,151],[.300,.811,.025,130],[.235,.739,.025,130],[.02,.697,.025,130]]),.070,[0,0,1],leather);
    ribbon(path([[.077,1.322,1.218,150],[.12,1.252,1.057,150],[.148,1.249,.84,149],[.163,1.286,.62,148],[.151,1.35,.407,148],[.105,1.41,.243,151]]),.013,[0,1,0],leather);
    ribbon(path([[.14,1.503,1.05,150],[.095,1.558,1.071,150],[.02,1.585,1.084,150],[0,1.587,1.085,150]]),.022,[0,1,0],edge);
    if(!close)continue;
    function patch(x,y,z,ry,rz,c) {
      const mid=vertex([side*(x+.003),y,z],150,c);
      const rim=[];
      for(let i=0;i<8;i++) {
        const a=i*Math.PI/4;
        rim.push(vertex([side*x,y+ry*Math.sin(a)+.003*Math.cos(a),z+rz*Math.cos(a)],150,c));
      }
      for(let i=0;i<8;i++)indices.push(mid,rim[i],rim[(i+1)%8]);
    }
    patch(.145,1.521,1.008,.014,.026,new THREE.Color('#513b30'));
    patch(.147,1.522,1.008,.010,.019,new THREE.Color('#211b19'));
    patch(.149,1.527,1.015,.003,.004,new THREE.Color('#c0ad94'));
    patch(.071,1.343,1.242,.008,.013,new THREE.Color('#402c26'));
    // The ring and cheek buckle sit proud of the leather. Short stirrup
    // leathers disappear under the rider's boots.
    for(const [x,y,z,r] of [[.081,1.322,1.211,.020],[.144,1.501,1.014,.013]]){
      const arc=Array.from({length:13},(_,i)=>[x,y+Math.cos(i*Math.PI/6)*r,z+Math.sin(i*Math.PI/6)*r,150]);
      for(let i=0;i<12;i++) ribbon(path(arc.slice(i,i+2)),.007,[0,Math.cos((i+.5)*Math.PI/6),Math.sin((i+.5)*Math.PI/6)],brass);
    }
    ribbon(path([[.222,1.235,-.055,151],[.315,1.114,-.045,151],[.346,.924,-.018,151],[.343,.759,.009,151]]),.026,[0,0,1],edge);
    ribbon(path([[.345,.785,.01,151],[.345,.739,-.041,151],[.345,.716,-.042,151],[.345,.716,.079,151],[.345,.742,.081,151],[.345,.785,.01,151]]),.014,[1,0,0],iron);
  }
  if(variant===1 || variant===4) {
    ribbon([[0,1.653,1.03,150],[0,1.567,1.111,150],[0,1.496,1.166,150]],.037,[1,0,0],marking);
    ribbon([[0,1.495,1.166,150],[.004,1.434,1.202,150]],.021,[1,0,0],marking);
  }
  }
  const g=new THREE.BufferGeometry(); g.setIndex(indices);
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  g.setAttribute('_bones',new THREE.Uint8BufferAttribute(bones,4));
  g.setAttribute('_weights',new THREE.Uint8BufferAttribute(weights,4,true));
  tack.set(code,g);
  return g;
}
