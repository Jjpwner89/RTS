// Your lord, and every house's (specs/V2_7_YOUR_LORD.md): the numbers, the traits, and a new lord's starting sheet. Apart
// from lordsheet.js, which hands them on, because battle.js (traits' names) and saveslots.js (old saves, on the front
// page too) read them and must not import the world.
import { age, roll, MEN, WOMEN_NAMES } from './people.js';

// Every number of the sheet (drafts).
export const LORD_T = {
  levels: [0, 3, 8, 15, 25, 40],   // points for levels 0 to 5; 5 is the cap
  words: ['untried', 'fair', 'good', 'skilled', 'renowned', 'great'],
  startLean: 2, seasoned: 40,      // a new lord's bent starts at level 2, or 3 if he is 40 or older
  bentByLeaning: { raider: 'command', hothead: 'prowess', merchant: 'stewardship', builder: 'stewardship', turtler: 'command', schemer: 'diplomacy' },
  taught: 0.25,                    // share of the dead lord's gains (above his start) an heir takes up (V2-6 rule 4.2)
  cmd: { battle: 1, won: 1, storm: 1, steady: 0.25, power: 0.03 },
  stw: { building: 1, keep: 2, mood: 2, tax: 0.04 },
  dip: { peace: 2, ally: 2, marry: 2, vassal: 1, honour: 1, feast: 1, rest: 600, opinion: 1, court: 2, feastIn: 0.1 },
  pro: { melee: 1, duel: 2, duelWon: 1, joust: 1, joustWon: 1, free: 0.08, joustStep: 0.05, joustMax: 0.7 },
  // A house's lord gives his seat the "lord is here" mood and stewardship's tax, and gains stewardship from its buildings.
  // Off until the creator clears it (HOW_WE_BUILD 8: every help for the AI is theirs to give).
  housesSeat: false,
  conqueror: 5, peacemaker: 3,     // storms for Conqueror; houses made peace with for Peacemaker
};
export const SKILLS = ['command', 'stewardship', 'diplomacy', 'prowess'];

// Traits earned from what happened (rule 4). `vassals`: what your vassals of these tempers think of one who bears it;
// `lords`: what house lords of these tempers think. Words as the opinion hover says them.
export const LORD_TRAITS = {
  wounded: { name: place => (place ? `Wounded at ${place}` : 'Wounded in the field'), why: 'Bled for the realm', vassals: { loyal: 5, proud: 5 } },
  oathbreaker: { name: () => 'Oathbreaker', why: 'An oathbreaker', vassals: { loyal: -5 } },
  leaguebreaker: { name: () => 'Breaker of the league', why: 'Broke the league', vassals: { ambitious: 5, proud: 5 }, league: -5 },
  conqueror: { name: () => 'Conqueror', why: 'A taker of towns', vassals: { content: -3 }, lords: { raider: 5, hothead: 5, turtler: -5, builder: -5 } },
  peacemaker: { name: () => 'Peacemaker', why: 'A peacemaker', vassals: { ambitious: -3 }, lords: { merchant: 5, builder: 5, schemer: 5 } },
};
// 'wounded:Rookdale' -> { key: 'wounded', at: 'Rookdale' }; null if it is no lord's trait.
export function lordTrait(k) {
  const [key, ...rest] = String(k).split(':');
  return LORD_TRAITS[key] ? { key, at: rest.join(':') || null, row: LORD_TRAITS[key] } : null;
}

// The name a lord's trait goes by, or null if the key is no lord's trait (battle.js traitName).
export const lordTraitName = k => { const T = lordTrait(k); return T ? T.row.name(T.at) : null; };

// The highest level these points have reached.
export const levelOf = points => LORD_T.levels.reduce((level, need, i) => ((points || 0) >= need ? i : level), 0);

const startPoints = (w, p) => LORD_T.levels[LORD_T.startLean + ((age(w, p) ?? 0) >= LORD_T.seasoned ? 1 : 0)];
// A new lord's sheet (rule 2): nothing but what he started good at. Nothing is rolled.
export function startSheet(w, p, bent) {
  p.bent = SKILLS.includes(bent) ? bent : 'stewardship';
  p.skills = Object.fromEntries(SKILLS.map(k => [k, k === p.bent ? startPoints(w, p) : 0]));
  p.tally = { storms: 0, peace: [], start: { ...p.skills } };
  p.look ??= null;
  p.upgrades = [];   // (V3's chosen upgrades; saved, never read in V2)
}
export const bentFor = leaning => LORD_T.bentByLeaning[leaning] || 'stewardship';

// The first name your lord takes when none was typed: the look's sex, by the seed and their number.
export function lordFirstName(w, pid, sex) {
  const list = sex === 'f' ? WOMEN_NAMES : MEN;
  return list[Math.floor(roll(w, pid, 8101) * list.length)];
}
export const sexOfLook = look => (look === 'player-f' ? 'f' : 'm');
// Your lord as the new campaign made them (or as an old save is brought up): { name, look, bent }. `home`: the home
// village's name; the name is fixed with it for good, as your kin's are.
export function makeYou(w, p, home, { name = '', look = 'player', bent = 'stewardship' } = {}) {
  p.sex = sexOfLook(look);
  p.portrait = p.look = look === 'player-f' ? 'player-f' : 'player';
  p.name = `${cleanName(name) || lordFirstName(w, p.pid, p.sex)} of ${home}`;
  p.bent = SKILLS.includes(bent) ? bent : 'stewardship';
}
// Letters, spaces, apostrophes and hyphens only, at most 20.
export const cleanName = s => String(s || '').replace(/[^\p{L} '’-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 20);
