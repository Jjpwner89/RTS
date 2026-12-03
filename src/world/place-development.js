// The existing growth thresholds describe attained buildings, not a reversible
// population-dependent skin. Keep the record separate from abstract economy totals.
import {BUILDINGS} from '../economy.js';

export function growthTiers(e) {
  if (!e) return {building:1,keep:1};
  return {
    building:e.pop>=60&&e.level>=3?3:e.pop>=30&&e.level>=2?2:1,
    keep:e.pop>=150?5:e.pop>=100?4:e.pop>=60?3:e.pop>=30?2:1,
  };
}
const identity = b => `${b.kind}:${b.x}:${b.z}`;
export const retainedKeepTier = L => Math.min(5,Math.max(1,L?.keepLevel||1,L?.keepShown||1,Math.min(3+(L?.keepBought||0),L?.keepPeak||1),L?.keepBought?3+L.keepBought:1));

// Only structures that still exist inherit their own earlier tier. A removed
// building is not restored; a later building elsewhere starts at today's tier.
// `previous` is used by historical snapshot readers, never a future observation.
export function retainDevelopment(layout,e,previous=null) {
  const tiers=growthTiers(e),before=new Map((previous?.buildings||[]).map(b=>[identity(b),b.level||1]));
  let changed=false;
  const raise=(object,key,value,floor=1)=>{if(value>(object[key]??floor)){object[key]=value;changed=true;}};
  for(const b of layout.buildings||[]) {
    const B=BUILDINGS[b.kind],ordinary=B&&b.kind!=='keep'&&!B.hall&&!B.great;
    raise(b,'level',Math.max(b.level||1,before.get(identity(b))||1,ordinary?tiers.building:1));
  }
  const keep=Math.max(retainedKeepTier(layout),retainedKeepTier(previous),tiers.keep,e?.keepBought?3+e.keepBought:1);
  raise(layout,'keepPeak',keep);
  raise(layout,'keepShown',keep);
  // Explicit fixed keeps must advance too; otherwise rebuild would override the peak.
  if(layout.keepLevel)raise(layout,'keepLevel',keep);
  // A raw population peak is not a purchased great keep. Only today's existing
  // abstract-growth rule or an already recorded purchase can supply this entitlement.
  raise(layout,'keepBought',Math.max(layout.keepBought||0,previous?.keepBought||0,tiers.keep-3,e?.keepBought||0),0);
  return changed;
}
