// Your lord, and every house's (specs/V2_7_YOUR_LORD.md): four skills that grow by doing, from a sheet each lord person
// carries (skills, in points; bent; look; tally; and V3's empty `upgrades`). The numbers and the starting sheet are in
// lordt.js. Every formula asks skill(), and points change by addSkill() alone. Level 0 of everything is V1's game.
import { LORD_T, SKILLS, LORD_TRAITS, lordTrait, levelOf, startSheet, bentFor, makeYou } from './lordt.js';
import { lordOf } from './people.js';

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
