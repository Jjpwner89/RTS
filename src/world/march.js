// How fast an army marches along a road, in world units a second, by what it is made of (creator, 2026-11-23: "marching
// should be slower from village to village … cavalry should march faster, that way you can have a rapid response force
// … this way raiders would have some time to plunder"). An army goes at the pace of its slowest unit's class: horse (and
// war dogs) fastest, foot slower, siege engines slowest. The same rule serves your armies, the houses', Norrhold's and
// the bandits'. The march sandbox (march.html) shows the times it gives. The pace is the creator's pick ("i like C and 30
// second rule"); the other settings tried are gone (creator, 2026-11-30).
import { TYPES } from '../battle.js';

export const MARCH = {
  C: { key: 'C', name: 'The game', foot: 2.4, horse: 6, engine: 1.6 },
};
export const MARCH_LIVE = MARCH.C;
// How many times slower foot marches than the one pace of 6 a second everything marched at until 2026-11-23: what the
// timers that wait on marching are scaled by.
export const SLOW = 6 / MARCH_LIVE.foot;

// 'horse', 'foot' or 'engine': the slowest class among an army's units (foot for an army with no units to speak of).
export function marchClass(units) {
  let slow = 'horse', any = false;
  for (const u of units || []) {
    const T = TYPES[u.key];
    if (!T || !(u.count > 0)) continue;
    any = true;
    const c = T.engine ? 'engine' : T.mounted || T.dog ? 'horse' : 'foot';
    if (c === 'engine' || (c === 'foot' && slow === 'horse')) slow = c;
  }
  return any ? slow : 'foot';
}

export const marchPace = (setting, units) => setting[marchClass(units)];

// Road distance an army covers in a second: its pace, the snow, the king's roads (yours), and a rout's haste. (The roads
// decree is read straight off the world, not through decrees.js: this file must not pull in the world, whose timers import
// SLOW from here.)
export const armyStep = (w, a) =>
  marchPace(MARCH_LIVE, a.units) * (a.retreating ? 1.1 : 1) * (w.winter ? 0.85 : 1) * (a.side === 0 && w.decrees?.on?.roads ? 1.2 : 1) * (w.marchBoost?.(a) || 1);   // (marchBoost: Forced march, honours.js)
