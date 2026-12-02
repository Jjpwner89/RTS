// Presentation-only compatibility for recorded campaigns that did not remember
// attained tiers. Fold earlier observations; never rewrite the archived run.
import {retainDevelopment} from '../../src/world/place-development.js';

export function retainHistoryDevelopment(run) {
  const history=run.history.map(frame=>({...frame,places:frame.places.map(snapshot=>({...snapshot,layout:structuredClone(snapshot.layout)}))}));
  const previous=new Map();
  // Sort the traversal, keeping the recorded array order and all other records.
  for(const frame of history.slice().sort((a,b)=>a.minute-b.minute))for(const snapshot of frame.places){
    const p=snapshot.place,key=p.id??`${p.seed}:${p.kind}:${p.x}:${p.z}`;
    retainDevelopment(snapshot.layout,p.eco,previous.get(key)||null);
    previous.set(key,snapshot.layout);
  }
  return {...run,history};
}
