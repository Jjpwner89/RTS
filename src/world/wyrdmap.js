// Wyrdstone's numbers, and where it lies on a map (specs/V3_1_WYRDSTONE_AND_ACADEMY.md). Nothing of the game is imported
// but the dice: realm.js places the lodes as it makes the map, and the front page loads realm.js (world/saveslots.js).
// Everything else about wyrdstone is in world/wyrd.js, which gives these out again.
import { rng } from '../noise.js';

export const WYRD_T = {
  salt: 7177,                         // the lode stream: rng(seed + salt), so no other draw on the map changes
  lodes: { small: 3, normal: 4, large: 5 },
  near: 1,                            // lodes in the middle band: reachable early, likely fought over
  nearBand: [-150, 200],              // z range of the middle band (north is -z)
  northZ: -150,                       // the rest lie north of this
  gap: 160,                           // least distance between lodes
  homeGap: 120,                       // no lode this near your seat
  digRank: 'Count',                   // rank from which a lode is dug for its holder
  digEvery: 180,                      // seconds a stone, per lode
  academyRank: 'Duke',                // decided by the creator
  cityLevel: 5,                       // keep level of a city (the castle keep)
  academyCost: { stone: 260, planks: 120, iron: 40 },   // goods, like the cathedral's
  academyWyrd: 6,                     // wyrdstone to found it
  academyBuild: 300,                  // seconds to build
  mageWyrd: 1,                        // wyrdstone a mage
  mageGold: 150,                      // gold a mage
  mageTime: 150,                      // seconds of training
  minFolk: 20,                        // the Academy's town must have this many people to give one up
  perMage: 25,                        // city people per mage of the cap
  aiLode: 1.5,                        // a house's preyScore for a lode, from Count
};

// Marks the lode places with p.wyrd: any realm place but the crown, a seat and those by your own, the first near the
// middle and the rest in the north, none close to another. Called once, after every other draw of the map.
export function placeLodes(places, seed, size = 'normal') {
  const T = WYRD_T, want = T.lodes[size] ?? T.lodes.normal, rand = rng(seed + T.salt);
  const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const mine = places.find(p => p.seat === 0);
  const fits = p => p.kind !== 'crown' && p.seat === undefined && !(mine && far(p, mine) < T.homeGap);
  const shuffled = list => {
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    return list;
  };
  const lodes = [];
  const take = (candidates, n) => {
    for (const p of shuffled(candidates)) {
      if (n <= 0) break;
      if (lodes.some(q => far(p, q) < T.gap)) continue;
      p.wyrd = true;
      lodes.push(p);
      n--;
    }
  };
  take(places.filter(p => fits(p) && p.z >= T.nearBand[0] && p.z <= T.nearBand[1]), Math.min(T.near, want));
  take(places.filter(p => fits(p) && p.z < T.northZ), want - lodes.length);
  if (lodes.length < want) console.info(`[wyrd] seed ${seed}, ${size}: only ${lodes.length} of ${want} places fit for wyrdstone`);
  return lodes;
}
