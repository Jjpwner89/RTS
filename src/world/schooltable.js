// The three schools' numbers (specs/V3_4_THE_THREE_SCHOOLS.md), every value a draft. A leaf: economy.js reads it for the
// two great works' prices. Everything else about the schools is in world/schools.js, which gives these out again.
export const SCHOOL_T = {
  fee: 100,                     // gold to school a plain Mage, any school
  time: 120,                    // schooling seconds, one at a time per building
  keeps: { cleric: 'mend', wizard: 'firebolt', sorcerer: 'wither' },   // the one basic each school keeps (a rule)
  rank: 'Duke',                 // rank to found the Observatory and the Conclave
  cathedralRank: 'Count',       // a house's Cathedral, as yours
  obsCost: { stone: 220, planks: 80, iron: 60 },
  obsBuild: 240,
  concCost: { stone: 160, planks: 160, iron: 30 },
  concBuild: 240,
  craft: 0.08,                  // Craft workshops' speed for the Observatory's holder
  spyRisk: 0.5,                 // a Conclave-holder's spies' risk of being caught, ×
  spyTime: 0.6,                 // their time out, ×
  spyGuard: 0.15,               // added risk for spies sent into a Conclave-holder's places
  believe: 10,                  // added to the belief gap for an accuser holding a Conclave (V2-4c, not built yet)
  turnTheirs: 1.5,              // the turncoat chance × when the schemer house holds a Conclave
  turnYours: 0.5,               // the turncoat chance × when you hold one
  byLeaning: { builder: 'cathedral', turtler: 'cathedral', merchant: 'observatory', raider: 'observatory', hothead: 'observatory', schemer: 'conclave' },
  aiOrder: ['cathedral', 'observatory', 'conclave'],   // a house's second and third
  aiMore: 8,                    // mages a house holds before it builds a second school
};
