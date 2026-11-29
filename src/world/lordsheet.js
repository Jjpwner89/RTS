// Your lord, and every house's (specs/V2_7_YOUR_LORD.md): four skills that grow by doing, from a sheet each lord person
// carries (skills, in points; bent; look; tally; and V3's empty `upgrades`). The numbers and the starting sheet are in
// lordt.js. Every formula asks skill(), and points change by addSkill() alone. Level 0 of everything is V1's game.
import { LORD_T, SKILLS, LORD_TRAITS, lordTrait, lordTraitName, levelOf, startSheet, bentFor, makeYou } from './lordt.js';
import { lordOf, personOf } from './people.js';

export { LORD_T, SKILLS, LORD_TRAITS, lordTrait, lordTraitName, levelOf, startSheet, bentFor, makeYou };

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
  stewardship: p => `the place ${heOf(p)} is in runs better`,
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
// `where`: the place's name. Returns the pids of the lords this fight wounded for the first time (the trait is theirs).
export function lordFought(w, sides, took = null, where = null) {
  const wounded = new Set();
  for (const S of sides) {
    for (const e of S.riders) {
      const p = personOf(w, e.pid);
      if (p?.kind !== 'lord' || !p.alive || !p.skills) continue;
      addSkill(w, p, 'command', LORD_T.cmd.battle + (S.won ? LORD_T.cmd.won : 0) + (took !== null && took === S.side ? LORD_T.cmd.storm : 0), 'a battle ridden in');
      if (e.melee) addSkill(w, p, 'prowess', LORD_T.pro.melee, 'fought hand to hand');
      if (e.duel) addSkill(w, p, 'prowess', LORD_T.pro.duel + (e.duelWon ? LORD_T.pro.duelWon : 0), 'a duel');
      // (traits, rule 4: a wound in a fought battle; a place taken; the league beaten. `share`: settled by numbers.)
      if (e.share === undefined && (e.down || e.hurt) && earnTrait(w, p, 'wounded', where)) wounded.add(p.pid);
      const foes = sides.filter(o => o.side !== S.side && o.side !== null && o.side !== undefined);
      if (took !== null && took === S.side) stormed(w, p, foes.map(o => o.side));
      // (a battle won by the host they ride with: a lord at home who beats off a raid breaks no league)
      else if (S.won && inHost(w, p) && foes.some(o => !o.won && leagueAgainst(w, S.side, o.side))) earnTrait(w, p, 'leaguebreaker', null, 'You broke the league\'s host.');
    }
  }
  return wounded;
}

// ---- traits (rule 4): earned once each, and only by lords ----

export const hasLordTrait = (p, key) => !!p?.traits?.some(k => lordTrait(k)?.key === key);
// A lord's own traits (a captain's, kept in the same list, are no part of the sheet).
export const lordTraits = p => (p?.traits || []).filter(k => lordTrait(k));

export function earnTrait(w, p, key, at = null, chron = null) {
  if (!p?.skills || !LORD_TRAITS[key] || hasLordTrait(p, key)) return false;
  (p.traits ||= []).push(at ? `${key}:${at}` : key);
  (p.tally.earned ||= {})[key] = Math.round(w.time);
  w.opinionStamp = (w.opinionStamp | 0) + 1;
  const name = LORD_TRAITS[key].name(at);
  if (p === lordOf(w, 0)) {
    w.log?.(`Your lord has earned a name: ${name}.`, 1);
    if (chron) w.chron?.(chron);
  } else if (p.side > 0 && lordOf(w, p.side) === p && w.knows?.(p.side)) w.log?.(`${w.houses[p.side].lord} has earned a name: ${name}.`, 2);
  return true;
}

const inHost = (w, p) => w.armies.some(a => !a.gone && a.riders?.includes(p.pid));
const leagueMember = (w, h) => !!w.coalition?.members.includes(h) || !!w.leagues?.some(L => L.members.includes(h));
// Whether side h stands in a league against side s, at war with it.
export const leagueAgainst = (w, s, h) => w.atWar(s, h) && ((s === 0 && !!w.coalition?.members.includes(h)) || !!w.leagues?.some(L => L.target === s && L.members.includes(h)));

// A place stormed or taken by a host this lord rode with, from `foes` (side indexes).
function stormed(w, p, foes) {
  p.tally.storms = (p.tally.storms || 0) + 1;
  if (p.tally.storms >= LORD_T.conqueror) earnTrait(w, p, 'conqueror', null, 'They call you a conqueror now.');
  if (foes.some(f => leagueAgainst(w, p.side, f))) earnTrait(w, p, 'leaguebreaker', null, 'You took a place from the league.');
}
// A place army `a` took from `was` with no fight (it yielded): fights count theirs in lordFought.
export function tookPlace(w, a, was) {
  for (const pid of a.riders || []) {
    const p = personOf(w, pid);
    if (p?.kind === 'lord' && p.alive && p.skills) stormed(w, p, was === null || was === undefined ? [] : [was]);
  }
}
// Peace between i and j: each lord counts the great houses they have made peace with.
export function madePeace(w, i, j) {
  for (const [s, o] of [[i, j], [j, i]]) {
    const H = w.houses[o], p = lordOf(w, s);
    if (!hasSheet(w, s) || !H || H.bandit || H.invader || !p?.skills) continue;
    const list = (p.tally.peace ||= []);
    if (!list.includes(o)) list.push(o);
    if (list.length >= LORD_T.peacemaker) earnTrait(w, p, 'peacemaker', null, 'They call you a peacemaker now.');
  }
}
// Side h's lord broke a truce, an alliance or a marriage with `other` (its name) by going to war.
export function oathbroken(w, h, other) {
  if (hasSheet(w, h)) earnTrait(w, lordOf(w, h), 'oathbreaker', null, `You broke your word to ${other}.`);
}

// What q's traits add to what p thinks of them (opinion.js): [[points, words]]. `led`: the house p is lord of;
// `vassal`: p is your vassal, asked about you.
export function traitReactions(w, p, q, led, vassal) {
  if (q.kind !== 'lord' || !q.traits?.length || !hasSheet(w, q.side) || lordOf(w, q.side) !== q) return [];
  const out = [];
  for (const k of lordTraits(q)) {
    const T = lordTrait(k);
    let n = 0;
    if (vassal) n = T.row.vassals?.[p.temper] || 0;
    else if (led !== null && led > 0 && led !== q.side) n = (T.row.lords?.[w.houses[led].trait] || 0) + (T.row.league && leagueMember(w, led) ? T.row.league : 0);
    if (n) out.push([n, T.row.why]);
  }
  return out;
}

const listWords = a => (a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a.at(-1)}` : a[0]);
const signed = n => `${n > 0 ? '+' : '−'}${Math.abs(n)}`;
// A trait's hover: when it was earned and who thinks what of it.
export function traitTip(w, p, k) {
  const T = lordTrait(k);
  if (!T) return '';
  const mine = p === lordOf(w, 0), at = p.tally?.earned?.[T.key];
  const bits = [at === undefined ? '' : `Earned in year ${Math.floor(at / 1200) + 1}.`];
  const groups = (map, words) => {
    const by = new Map();
    for (const [temper, n] of Object.entries(map || {})) (by.get(n) || by.set(n, []).get(n)).push(temper);
    for (const [n, tempers] of by) bits.push(`${words(listWords(tempers))}: ${signed(n)}.`);
  };
  if (mine) groups(T.row.vassals, t => `Your ${t} vassals`);
  groups(T.row.lords, t => `${t[0].toUpperCase()}${t.slice(1)} lords`);
  if (T.row.league) bits.push(`Houses in a league: ${signed(T.row.league)}.`);
  if (T.key === 'oathbreaker') bits.push('Every house already thinks less of a broken word.');
  return bits.filter(Boolean).join(' ');
}

// ---- the words the screens say (rules 8 to 10) ----

export const pips = level => '●'.repeat(level) + '○'.repeat(5 - level);
const GROWS = {
  command: p => `every battle ${heOf(p)} rides in`,
  stewardship: () => 'every building finished in a village you run',
  diplomacy: () => 'peace, alliances, marriages, titles, honours and feasts',
  prowess: () => 'fighting hand to hand, duels and tournaments',
};
const DOES = {
  command: (p, L) => (L ? `the host ${heOf(p)} rides with is steadied ${Math.round(LORD_T.cmd.steady * L * 100)}% more than by a lord who has never led; auto-resolve +${Math.round(LORD_T.cmd.power * L * 100)}%` : 'nothing yet beyond what any lord gives a host'),
  stewardship: (p, L) => `where ${heOf(p)} is: mood +${8 + LORD_T.stw.mood * L}${L ? `, taxes +${Math.round(LORD_T.stw.tax * L * 100)}%` : ''}`,
  diplomacy: (p, L) => (L ? `+${LORD_T.dip.opinion * L} in everyone's opinion of ${himOf(p)}; at your seat, honouring a vassal +${LORD_T.dip.court * L} more` : 'nothing yet'),
  prowess: (p, L) => `duels at level ${3 + L}${L ? `; taken ${Math.round(LORD_T.pro.free * L * 100)}% less often when beaten` : ''}; a joust about ${Math.round(Math.min(LORD_T.pro.joustMax, 0.45 + LORD_T.pro.joustStep * L) * 10)} in 10`,
};
// A skill row's hover (your lord): what it does at this level, and how it grows.
export function skillTip(w, p, key) {
  const points = p.skills[key], L = levelOf(points);
  const more = L < 5 ? `${LORD_T.levels[L + 1] - points} more point${LORD_T.levels[L + 1] - points === 1 ? '' : 's'} to ${LORD_T.words[L + 1]}` : 'as good as it gets';
  return `${key[0].toUpperCase()}${key.slice(1)} ${L} (${LORD_T.words[L]}): ${DOES[key](p, L)}. Grows with ${GROWS[key](p)}: ${more}.${p.hold ? ' Counts for nothing while held.' : ''}`;
}

// Where your lord is: { text, at (a place or an army to centre the map on, or null) }.
export function lordWhere(w) {
  const p = lordOf(w, 0);
  if (!p) return { text: '', at: null };
  if (p.hold) return { text: `a prisoner of ${w.houses[p.hold.by]?.name || 'an enemy'}`, at: w.byId[p.hold.at] || null };
  const army = w.armies.find(a => !a.gone && (a.riders?.includes(p.pid) || a.lord === 0));
  const place = w.lordAt();
  const hurt = (p.hurtUntil || 0) - w.time;
  if (hurt > 0) { const at = place || w.houses[0].seat || w.home; return { text: `mending at ${at.name} (${Math.ceil(hurt / 60)} min)`, at }; }
  // ("the Army of Ashford", "the host of Wenlow"; a company's own name stands as it is: "Sir Bertram Wode's lances")
  if (army) return { text: `riding with ${/^(The |Army |Men |Banners )/.test(army.name) ? `the ${army.name.replace(/^The /, '')}` : army.name}`, at: army };
  return place ? { text: `at ${place.name}`, at: place } : { text: 'in the field', at: null };
}
// The four skills and the traits, for the one line in the Your realm panel.
export function lordTip(w) {
  const p = lordOf(w, 0);
  if (!p?.skills) return '';
  const rows = SKILLS.map(k => { const L = levelOf(p.skills[k]); return `${skillLine(k, L)}: ${DOES[k](p, L)}`; });
  const traits = lordTraits(p).map(k => lordTraitName(k));
  return `${rows.join('\n')}${traits.length ? `\n${traits.join(' · ')}` : ''}`;
}
// A house's sheet in a line: "Command renowned · Wounded at Rookdale".
export function sheetLine(w, h) {
  const p = lordOf(w, h);
  if (!hasSheet(w, h) || !p?.skills) return '';
  const [key, level] = bestSkill(p);
  return [skillLine(key, level), ...lordTraits(p).map(lordTraitName)].join(' · ');
}
// What a grown heir's best skill would be were they to succeed today: their start and what they would take up.
export function heirBest(w, h, p) {
  const D = lordOf(w, h);
  if (!hasSheet(w, h) || !p || !D?.skills) return null;
  const trial = { born: p.born, skills: null };
  if (p.skills) { trial.skills = { ...p.skills }; trial.bent = p.bent; }
  else startSheet(w, trial, h === 0 ? D.bent : bentFor(p.leaning || w.houses[h].trait));
  for (const key of SKILLS) trial.skills[key] += Math.max(0, Math.floor((D.skills[key] - (D.tally?.start?.[key] || 0)) * LORD_T.taught));
  return bestSkill(trial);
}
// The army panel's line for the army your lord rides with.
export function rideLine(w) {
  const p = lordOf(w, 0), L = skill(w, 0, 'command');
  if (!p || !L) return 'You ride with this army';
  const tip = skillTip(w, p, 'command').replace(/"/g, '&quot;');
  return `<span title="${tip}">You ride with this army · command ${LORD_T.words[L]}</span>`;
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
