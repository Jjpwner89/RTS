// Your lord, and every house's (specs/V2_7_YOUR_LORD.md): four skills that grow by doing, from a sheet each lord person
// carries (skills, in points; bent; look; tally; and V3's empty `upgrades`). The numbers and the starting sheet are in
// lordt.js. Every formula asks skill(), and points change by addSkill() alone. Level 0 of everything is V1's game.
import { LORD_T, SKILLS, LORD_TRAITS, lordTrait, levelOf, startSheet, bentFor, makeYou } from './lordt.js';
import { lordOf, personOf } from './people.js';

export { LORD_T, SKILLS, LORD_TRAITS, lordTrait, levelOf, startSheet, bentFor, makeYou };

// A house that has a sheet at all: yours and the great houses. The outlaws and the north have none in V2.
export const hasSheet = (w, h) => { const H = w.houses?.[h]; return !!H && !H.bandit && !H.invader; };

// The level of `key` of side h's lord: 0 if the side has none, the lord is a captive, or has no sheet.
export function skill(w, h, key) {
  if (h === null || h === undefined || !hasSheet(w, h)) return 0;
  const L = lordOf(w, h);
  if (!L || !L.alive || L.hold || !L.skills) return 0;
  return levelOf(L.skills[key]);
}

export const heOf = p => (p?.sex === 'f' ? 'she' : 'he');
export const himOf = p => (p?.sex === 'f' ? 'her' : 'him');
export const hisOf = p => (p?.sex === 'f' ? 'her' : 'his');

// What a level of each skill does for the realm, said when your lord's rises.
const RISE = {
  command: p => `the hosts ${heOf(p)} rides with fight harder`,
  stewardship: p => `where ${heOf(p)} is runs better`,
  diplomacy: p => `people think the better of ${himOf(p)}`,
  prowess: p => `${heOf(p)} is harder to take and better in a duel`,
};
const AS = { command: 'commander', stewardship: 'steward', diplomacy: 'diplomat', prowess: 'fighter' };
export const skillWords = (key, level) => `${LORD_T.words[level]} ${AS[key]}`;
// "Command renowned": a skill and its word.
export const skillLine = (key, level) => `${key[0].toUpperCase()}${key.slice(1)} ${LORD_T.words[level]}`;
// A lord's best skill, [key, level]; the bent wins a tie.
export function bestSkill(p) {
  if (!p?.skills) return null;
  const k = [...SKILLS].sort((a, b) => levelOf(p.skills[b]) - levelOf(p.skills[a]) || (b === p.bent) - (a === p.bent))[0];
  return [k, levelOf(p.skills[k])];
}

// The only way points change. `why`: which of rule 3's events gave them.
export function addSkill(w, p, key, n, why) {
  if (!p?.skills || !SKILLS.includes(key)) return;
  const k = Math.floor(n);
  if (!(k > 0)) return;
  const before = levelOf(p.skills[key]);
  p.skills[key] += k;
  // (kept for checks(), not saved)
  (w.sheetLog ||= []).push({ at: Math.round(w.time), who: p.pid, key, n: k, why });
  if (w.sheetLog.length > 50) w.sheetLog.shift();
  const after = levelOf(p.skills[key]);
  if (after <= before) return;
  if (key === 'diplomacy') w.opinionStamp = (w.opinionStamp | 0) + 1;   // (opinion.js: nothing cached stands)
  const word = LORD_T.words[after];
  if (p === lordOf(w, 0)) {
    const text = `Your lord's ${key} is now ${word}: ${RISE[key](p)}.`;
    w.chron?.(text);
    // (a Count and above hears only of the higher rises: the chronicle has them all)
    if (after >= 3 || !['Count', 'Duke', 'King'].includes(w.rank)) w.log?.(text, 0);
  } else if (p.side > 0 && hasSheet(w, p.side) && lordOf(w, p.side) === p && w.knows?.(p.side)) {
    w.log?.(`${w.houses[p.side].lord} is a ${skillWords(key, after)} now.`, 2);
  }
}

// ---- starting and inheriting ----

// Your lord's name and look as the new campaign made them: before the families are rolled, so no kin takes the name.
export function nameYourLord(w, home) {
  const L = lordOf(w, 0);
  if (L) makeYou(w, L, home, w.options.lord || {});
}
// Every lord's sheet at the start of a campaign, after the families (their ages) are rolled.
export function startLords(w) {
  for (const H of w.houses) {
    if (!H || H.bandit || H.invader) continue;
    const L = lordOf(w, H.index);
    if (L && !L.skills) startSheet(w, L, H.index === 0 ? L.bent : bentFor(L.leaning || H.trait));
  }
}
// `N` has just succeeded `D` as lord of house h (succession.js): a sheet if N has none (your heir takes the dead lord's
// bent; yours has no leaning), then what N learned at their side.
export function inherit(w, h, D, N) {
  if (!hasSheet(w, h)) return;
  if (!N.skills) startSheet(w, N, h === 0 ? D?.bent : bentFor(N.leaning || w.houses[h].trait));
  if (!D?.skills) return;
  for (const key of SKILLS) {
    const gained = D.skills[key] - (D.tally?.start?.[key] || 0);
    addSkill(w, N, key, gained * LORD_T.taught, 'raised at his side');
  }
}

// ---- what grows each skill, and what each changes (rule 3) ----

// A fight's riders (captains.js fates): every lord who rode in it grows in command; his regiment's melee and his duels
// make him a better fighter. `took`: the side that took a place by it, if one did.
export function lordFought(w, sides, took = null) {
  for (const S of sides) {
    for (const e of S.riders) {
      const p = personOf(w, e.pid);
      if (p?.kind !== 'lord' || !p.alive || !p.skills) continue;
      addSkill(w, p, 'command', LORD_T.cmd.battle + (S.won ? LORD_T.cmd.won : 0) + (took !== null && took === S.side ? LORD_T.cmd.storm : 0), 'a battle ridden in');
      if (e.melee) addSkill(w, p, 'prowess', LORD_T.pro.melee, 'fought hand to hand');
      if (e.duel) addSkill(w, p, 'prowess', LORD_T.pro.duel + (e.duelWon ? LORD_T.pro.duelWon : 0), 'a duel');
    }
  }
}

// In a fight settled by numbers, a side is worth this much more for the best command among the lords riding with it
// (`riders`: lists of pids, of its armies or its place). One factor, on resolve and on the odds alike.
export function ledBy(w, riders) {
  let best = 0;
  for (const pids of riders) for (const pid of pids || []) {
    const p = personOf(w, pid);
    if (p?.kind === 'lord' && p.alive && !p.hold) best = Math.max(best, skill(w, p.side, 'command'));
  }
  return 1 + LORD_T.cmd.power * best;
}
// What `bonus` (the defenders') becomes with each side's lords counted: the same sum as multiplying each side's strength.
export const ledBonus = (w, bonus, attackers, defenders) => bonus * ledBy(w, defenders) / ledBy(w, attackers);

// A beaten lord who would be taken may get away instead, by prowess: never to a death.
export const getsAway = (w, p) => LORD_T.pro.free * levelOf(p?.skills?.prowess);
// The chance, as the fight card says it, that your lord is taken if beaten with your guard standing.
export const takenWords = share => `about 1 in ${Math.max(1, Math.round(1 / share))}`;

// Joust odds for your lord in person.
export const joustOdds = (w, h = 0) => Math.min(LORD_T.pro.joustMax, 0.45 + LORD_T.pro.joustStep * skill(w, h, 'prowess'));

// Diplomacy: points for side h's lord from a deed with `other` (a pid or a word), at most once in LORD_T.dip.rest for each
// (one vassal honoured over and over is no ladder).
export function diplomacyFrom(w, h, key, other, why) {
  if (!hasSheet(w, h)) return;
  const L = lordOf(w, h);
  if (!L?.skills) return;
  const rest = (L.tally.rest ||= {}), k = `${key}:${other}`;
  if (w.time - (rest[k] ?? -Infinity) < LORD_T.dip.rest) return;
  rest[k] = Math.round(w.time);
  for (const x of Object.keys(rest)) if (w.time - rest[x] >= LORD_T.dip.rest) delete rest[x];
  addSkill(w, L, 'diplomacy', LORD_T.dip[key], why);
}
// A deed between two sides' lords: each gains.
export function lordsDeal(w, i, j, key, why) {
  const a = lordOf(w, i), b = lordOf(w, j);
  if (!a || !b) return;
  diplomacyFrom(w, i, key, b.pid, why);
  diplomacyFrom(w, j, key, a.pid, why);
}
// What diplomacy adds to every opinion of a lord (opinion.js): "a way with people".
export const wayWithPeople = (w, q) => (q.kind === 'lord' && hasSheet(w, q.side) && lordOf(w, q.side) === q ? LORD_T.dip.opinion * skill(w, q.side, 'diplomacy') : 0);

// Stewardship's mood and tax where your lord is.
export const stewardMood = w => LORD_T.stw.mood * skill(w, 0, 'stewardship');
export const stewardTax = w => 1 + LORD_T.stw.tax * skill(w, 0, 'stewardship');
// The mood's reason, as the village panel says it.
export const hereWords = w => { const n = skill(w, 0, 'stewardship'); return n ? `the lord is here (stewardship ${LORD_T.words[n]})` : 'the lord is here'; };
// A building or a keep level finished in a village side h runs: stewardship, wherever the lord is.
export function built(w, h, key, why) {
  const L = lordOf(w, h);
  if (L?.skills && hasSheet(w, h)) addSkill(w, L, 'stewardship', LORD_T.stw[key], why);
}
// Buildings that teach no stewardship: homes, tents and towers (walls, gates and roads are no buildings).
export const NO_STEWARD = new Set(['house', 'tent', 'watchtower', 'picket']);
// What honouring a vassal gains with your lord at court (their seat).
export const courtHonour = w => (w.lordAt?.() === (w.houses[0].seat || w.home) ? LORD_T.dip.court * skill(w, 0, 'diplomacy') : 0);
// The Treasury's word of your lord's share of the taxes, or ''.
export function lordTaxWords(w) {
  const p = w.lordAt?.(), n = stewardTax(w) - 1;
  return p?.town && n > 0 ? `your lord is here: +${Math.round(n * 100)}% at ${p.name}` : '';
}
// A house's lord is at court when riding with no host of theirs and the house is not mourning (rule 7).
export const lordAtCourt = (w, h) => !!lordOf(w, h)?.alive && !lordOf(w, h).hold && !w.armies.some(a => !a.gone && a.lord === h) && !(w.houses[h].mourning > w.time);
export const houseMood = (w, h) => LORD_T.stw.mood * skill(w, h, 'stewardship');
export const houseTax = (w, h) => 1 + LORD_T.stw.tax * skill(w, h, 'stewardship');
