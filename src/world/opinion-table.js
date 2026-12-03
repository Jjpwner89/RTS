// The numbers and words of opinion (specs/V2_3_RELATIONSHIPS.md): one table, and no imports, so that an old save can be
// brought up (saveslots.js, on the front page too) with the same words the game writes. world/opinion.js passes them on.

// Every number of the opinion model (drafts).
export const OPINION_T = {
  jumpFade: 150,                  // seconds a V1 opinion jump lasts as a mark: it weighs what it did under the old drift
  giftHouse: 30, giftCap: 45,     // a gift's mark on a house's lord, and the most all of them add to
  kinShare: 0.5,                  // of their house's wrongs, what a lord's kin hold
  kinLean: 0.4,                   // of the way to their lord's warmth that kin with no memory of their own lean
  kinAge: 10,                     // years from which a family member has a view (a lord always has one)
  disagree: 20,                   // how far a member's opinion of you must differ from the lord's to be marked
  ahead: 300,                     // seconds the People tab looks ahead for its trend arrow, as a vassal's card does
  // ties (V2-3b)
  spouse: 30, kin: 20, friend: 20, rival: 25,   // their lines (a rival's is taken away)
  bond: 5, bondFade: 2400,        // a shared battle or a favour: the mark on both
  friendBonds: 2, friendAt: 5,    // bonds each needs, and the opinion each way, for a friendship (two live bonds alone make at least 5)
  friendEnd: 0,                   // a friendship ends when either opinion, less the tie's line, falls below this
  rivalAt: -30, rivalEnd: 0,      // a slight leaving opinion this low makes rivals; a rivalry ends when both, less the tie, reach this
  friendsMax: 3, rivalsMax: 3,
  betrayedOthers: [-10, 1800],    // what a betrayal costs with your other friends
  insultPrey: 2.5,                // how far above an ordinary war's want a friend's side must score before its lord insults
  insult: -15, insultFade: 3600,  // the slight an insult leaves
  insultWait: 240,                // seconds from an insult to the first moment either may declare war
  rivalIll: 20,                   // a rivalry's weight in illWill (prey, leagues, bad terms)
  rivalPrey: 1.5, rivalOdds: 0.2, // a rival side's places weigh more, and war on it is made at worse odds
  voice: 5, voiceMax: 2,          // a friend or rival at a lord's court, and how many count
  madeBeside: [-5, 1800],         // rivals made to stand together in the league against a pressed claim
  grievancesMax: 10,              // grievances held against any one side; the oldest that is not a father's is dropped first
  oldTie: 5,                      // between two houses joined by a marriage from before the campaign (it binds nothing)
  northWar: -100,                 // the north's king, of everyone he meets
};

// How a house's temper meets the world.
export const BASE = { raider: -10, hothead: -5, schemer: 0, merchant: 10, builder: 10, turtler: 5 };
export const NATURE_WORDS = { raider: 'Raider by nature', hothead: 'Hot-headed by nature', schemer: 'Schemer by nature', merchant: 'Merchant by nature', builder: 'Builder by nature', turtler: 'Wary by nature' };

// Grievances: wrongs a lord holds against another, and where. A grievance is a mark whose `kind` is one of these: it
// weighs on opinion (as -n, fading), decides wars, leagues and the pounce (grudgeWeight), sends a lord back for what was
// taken, and gives him his taunts. `why` is the line of his reasons, `line` what he says.
export const GRUDGES = {
  took: { n: 12, fade: 3600, line: p => `You took ${p} from me. I mean to have it back.`, why: p => `You took ${p}` },
  burned: { n: 10, fade: 3000, line: p => `You burned ${p}. I have not forgotten.`, why: p => `You burned ${p}` },
  beaten: { n: 5, fade: 1800, line: p => `You beat me at ${p}. You will not be so lucky twice.`, why: p => `Beaten by you at ${p}` },
  captain: { n: 4, fade: 1800, line: p => `My captain died at ${p}. His widow asks what I mean to do about it.`, why: p => `His captain died at ${p}` },
  // (the grudge for a lord fallen, whoever they were to the heir: g.rel, g.his)
  father: { n: 30, fade: Infinity, line: (p, g) => `You killed my ${g?.rel || 'father'} at ${p}. I will see you in the ground.`, why: (p, g) => `You killed ${g?.his || 'his'} ${g?.rel || 'father'} at ${p}` },
  // (a child of theirs who died in your keeping: kept for good)
  harm: { n: 30, fade: Infinity, line: p => `${p} died in your keeping. I will not forgive it.`, why: p => `${p} died in your keeping` },
  // (a marriage tie made in play, set aside so as to be free to make war: court.js breakWith)
  spurned: { n: 12, fade: 3600, line: () => 'You cast me off to be rid of me. I have not forgotten.', why: () => 'Set aside our marriage tie' },
  broke: { n: 6, fade: 4800, line: () => 'You broke your word to me once. You will not have the chance again.', why: () => 'You broke your word' },
};
// A grievance's line about someone who is not you: `short` is their house's short name.
export function grievanceWords(kind, place, g, short = null) {
  const text = GRUDGES[kind].why(place, g);
  return short ? text.replace(/^You /, `${short} `).replace('by you at', `by ${short} at`) : text;
}

// The first envoy (specs/FIRST_HOUR.md rule 2): when, what a gift costs, and how long your answer is remembered.
export const ENVOY = { from: 900, by: 1170, over: 1500, gold: 50, food: 40, warmth: 10, fade: 3600 };
export const WORDS = {
  gift: 'Your gifts',
  envoyWarm: 'Remembers your gift to their envoy',
  envoyCool: 'Remembers your cool answer to their envoy',
  trialWon: 'Beat us fairly in the trial of arms',
  ofLate: 'Of late',
};
