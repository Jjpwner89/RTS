// Norrhold's homeland, every number (specs/V3_6_NORRHOLD_AND_THE_HOMELAND.md, "Numbers"; all drafts). No imports: the
// map generator reads it from the front page. Behaviour is homeland.js, and north.js for the waves.

export const HOMELAND = {
  salt: 4333,                                   // the homeland's own map stream: rng(seed + salt)
  jarldoms: { small: 3, normal: 3, large: 4 },
  jarlOut: 340, jarlSpread: 0.2,                // radius beyond the Gate; bearing spread either side (rad)
  steadingOff: 140, throneOut: 600, leg: 450,   // steading from its hold; the Throne beyond the Gate; the longest hold–Throne road
  meetWarn: 120, keepBack: 80,                  // the Fell meets a host marching on it this many s after the order; it leaves this many behind
  larder: 1 / 3,                                // stores a jarldom loses with its steading
  ransom: { base: 600, level: 100 },            // a jarl's ransom
  hoard: 3000,                                  // the King's gold, set when the homeland opens; only ransoms spend it
  hate: 40,                                     // "Held me and sold me back", never fading
  wagonsOut: 3,                                 // wagons a host before the Throne sends for by itself, at most on the road at once
  gateMages: { frost: 1, frostLevel: 5, shaman: 1 },   // (V3-2: not made yet)
  warbandShaman: 2,                             // the Duke's warband's shaman, his level (V3-2: not made yet)
  giants: true,                                 // false: every giant comes as 30 axemen, with a ram where a gate must be broken
};

// Characters, dealt to the jarldoms by the homeland stream (the howe only on large maps).
export const JARLDOMS = {
  fell: { named: '{b} Fell', walls: 'wood', temper: 'hothead', level: 4, guard: 450, giants: 3, frost: 1, frostLevel: 5, shaman: 1, stores: 600, defence: 1.6 },
  rime: { named: 'The Rime-tower of {b}', walls: 'stone', temper: 'schemer', level: 4, guard: 300, giants: 0, frost: 4, frostLevel: 6, shaman: 0, stores: 900, defence: 2.6 },
  hall: { named: '{b} Long Hall', walls: 'stone', temper: 'turtler', level: 5, guard: 700, giants: 1, frost: 1, frostLevel: 5, shaman: 2, stores: 1800, defence: 3.0, gate: 1.5 },
  howe: { named: '{b} Howe', walls: 'wood', temper: 'raider', level: 4, guard: 450, dogs: 1 / 3, giants: 0, frost: 0, shaman: 4, shamanLevel: 4, stores: 720, defence: 1.6 },
};

export const THRONE = {
  guard: 900, share: 150,                 // its own, and each standing jarldom's
  frost: 3, frostLevel: 8, shareLevel: 6, // its wizards, and each standing jarldom's one (V3-2: not made yet)
  shaman: 2, giants: 2,
  stores: 1500, defence: 3.6, gate: 1.5,
  sally: { every: 300, warn: 90, men: 200 },
};

export const HOMELAND_WAVES = {
  first: 480,   // s after the Gate falls until the first homeland wave is told
  gap: 600, muster: 480, near: 2,
  waves: [      // throne: the Throne's men; jarl: each standing jarldom's
    { throne: 300, jarl: 200, frost: 1, frostLevel: 5, shaman: 1, giant: 1 },
    { throne: 400, jarl: 250, frost: 2, frostLevel: 5, shaman: 1, giant: 1 },
    { throne: 500, jarl: 300, frost: 2, frostLevel: 6, shaman: 2, giant: 2 },
    { throne: 600, jarl: 350, frost: 3, frostLevel: 6, shaman: 2, giant: 2 },
    { throne: 700, jarl: 400, frost: 3, frostLevel: 7, shaman: 2, giant: 3 },
  ],
};

// What the north's mages know, by kind and level. V3-2 HOOK: nothing makes the north's mages yet (north.js northMages).
export const NORTH_SPELLS = {
  frost: L => ['bolt', 'chill', 'icewall', ...(L >= 5 ? ['blizzard'] : []), ...(L >= 7 ? ['strike'] : [])],
  shaman: L => ['bolt', 'mend', 'shield', ...(L >= 3 ? ['vigour'] : []), ...(L >= 5 ? ['renew'] : [])],
};
