// Riders: the numbers, and what each kind of rider adds (specs/V2_5_CHARACTERS_IN_ARMIES.md). Here and not in captains.js
// (which hands them on) because battle.js reads them too, and must not import the world. No imports.

export const RIDE_T = {
  lordFrom: 120,        // a house's lord rides with hosts this big (a hothead's with any host but a raid)
  kinFrom: 300,         // its grown kin ride with hosts this big,
  kinMax: 2,            // at most this many of them
  cmdHit: 0.015,        // per point of command: hit chance,
  cmdMorale: 2,         // morale ceiling,
  cmdSteady: 0.03,      // and less morale lost per man killed,
  cmdSteadyMax: 0.3,    // at most this much less
  nearShare: 0.5,       // a command rider's help to a regiment near him, as a share of his level
  commandReach: 50,     // metres
  lordArmy: 1,          // a lord's blood points to his whole army,
  lordNear: 2,          // and to a regiment near him
  lordReach: 60,        // metres
  heroBehind: 14,       // where a side first stands its heroes: this far behind the middle of its line,
  heroEvery: 2,         // the computer looks to where it keeps a hero this often, seconds
  joinAt: 6,            // a hero joining a regiment is seated when he is this close (metres) to one of its men
  heroApart: 7,         // and this far apart
  heroKiller: 10,       // a hero who cut down this many in one battle may earn the Killer trait (a regiment's captain: four in five of its men)
  kinNear: 1,           // a kin rider's blood near them
  kinReach: 40,         // metres
  bloodHit: 0.01,       // per point of blood: hit chance
  bloodMorale: 4,       // and morale ceiling
  captainHp: 40, hpPerLevel: 4, lordHp: 70, kinHp: 50,   // a rider's hit points
  shock: { command: [12, 6], lord: [20, 8], kin: [8, 4] },   // morale lost by his side, gained by the foe, when one is struck down
  allyShock: 0.5,       // a lord's fall shakes his side's other houses this much of that
  hurtShare: 0.5,       // under this share of his starting hit points at the end, a rider is hurt
  hurt: 600,            // seconds to mend
  askEvery: 240,        // seconds between asks for a captive's ransom
  // A captive's price; outlaws ask the same and pay nothing for theirs.
  ransom: { lord: 350, heir: 250, kin: 150, vassal: 100, vassalTitle: 50, captain: 60, captainLevel: 45, mage: 200, mageLevel: 60 },   // (a mage cost a stone)
  mageFrom: 150,        // a house sends its free mages with hosts this big (specs/V3_2_THE_MAGE.md rule 18)
  moveRest: 300,        // a captive may be moved once in this long
  vassalWait: 600,      // a vassal of yours ransomed within this long of being taken is grateful,
  vassalPaid: 8,        // by this much for good;
  vassalLeft: 6,        // each ask for them you decline, a grudge this big,
  vassalLeftFade: 1800, // fading over this long
  theirMen: 5,          // a house thinks this much worse of you for taking its gold for its people
  resolvedDown: 0.3,    // in a fight settled by numbers, a rider is down with this times their side's share of men lost
  // What becomes of a rider after a fight: [end, its chance, else]. Sworn: captains, vassals, jarls. Blood: lords, kin.
  // (not listed: unharmed. 'beaten' counts a retreat.)
  fate: {
    down: { held: { sworn: ['killed', 0.5, 'hurt'], blood: ['killed', 0.25, 'hurt'] }, beaten: { sworn: ['killed', 0.5, 'taken'], blood: ['killed', 0.25, 'taken'] } },
    hurt: { held: { sworn: ['hurt', 1, 'hurt'], blood: ['hurt', 1, 'hurt'] }, beaten: { sworn: ['taken', 0.8, 'hurt'], blood: ['taken', 0.9, 'hurt'] } },
    standing: { held: {}, beaten: { sworn: ['taken', 0.33, 'unharmed'], blood: ['taken', 0.5, 'unharmed'] } },
  },
};

// What a rider adds, as a list of named passive effects: { key, name, n, reach, m }. reach: 'own' (the regiment they ride
// with), 'near' (regiments within m metres) or 'army'. kind: 'command' (captains, vassals in person: level and traits),
// 'lord' or 'kin' (blood). The battle reads them by key; of one key only the best reaching a regiment counts, and different
// keys add. V2-7's skills add their entries here.
// Every passive help a person gives has ONE reach, and the wider it reaches the gentler it is (the creator, 2026-12-01):
//   army: every regiment of his side (the weakest); near: the regiments within `m` of where he stands (middling);
//   own: only the regiment he is seated in, so a hero standing alone gives it to nobody (the strongest of what he gives to
//   others); self: himself alone (hit points and blows). Generalship leans wide (a lord's blood, the Field honours), a
//   captain's command leans narrow (his regiment, and a little to those near), and prowess is his own.
export const REACH_WORDS = { army: 'the whole army', near: 'nearby', own: 'his regiment', self: 'himself', place: 'his home place' };
export const REACH_ORDER = ['army', 'near', 'own', 'self'];
export function presenceEffects(kind, { level = 1, traits = [], prowess = 0 } = {}) {
  const T = RIDE_T;
  if (kind === 'lord') return [{ key: 'blood', name: 'Steadies the army', n: T.lordArmy, reach: 'army' }, { key: 'blood', name: 'Steadies the men near', n: T.lordNear, reach: 'near', m: T.lordReach },
    ...(prowess ? [{ key: 'body', name: 'Hits harder', n: prowess, reach: 'self' }] : [])];
  if (kind === 'kin') return [{ key: 'blood', name: 'Steadies the men near', n: T.kinNear, reach: 'near', m: T.kinReach }];
  return [{ key: 'command', name: 'Command', n: level, reach: 'own' }, { key: 'command', name: 'Command', n: level * T.nearShare, reach: 'near', m: T.commandReach },
    { key: 'body', name: 'Hardier and harder-hitting', n: level, reach: 'self' },
    ...traits.filter(k => !k.startsWith('hated:')).map(k => ({ key: k, name: k, n: 1, reach: 'own' }))];
}
