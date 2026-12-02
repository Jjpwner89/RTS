// Honours (specs/V3_7_UPGRADES.md): everyone who leads earns a few over a campaign, each a passive bonus to the men they
// lead or the place they stay at. Nothing is rolled, nothing pauses the game and nothing is pressed in battle; houses,
// outlaws and the north go by the same rules. The tables are in honourst.js.
import { HONOUR_T, HONOURS, HONOUR_PATHS, PATH_BY, PATH_NAMES, BRANCHES, LINES, CAPTAIN_LINES, honourRow, reachesKind, wordsFor } from './honourst.js';
import { personOf, lordOf, isGrown, firstName } from './people.js';
import { SKILLS, levelOf } from './lordt.js';
import { lordAtCourt } from './lordsheet.js';
import { power } from '../economy.js';
import { TYPES } from '../battle.js';

export { HONOUR_T, HONOURS, HONOUR_PATHS, PATH_NAMES, BRANCHES, LINES, honourRow };

// ---- who earns, and how many (rules 1 to 4) ----

// Where a person stands, 1 to 5.
export function standing(w, p) {
  if (!p || p.kind === 'mage' || !isGrown(w, p)) return 1;   // (a plain mage's spells are his tree; a child waits)
  if (p.pid === w.north?.king) return 5;                     // (King Askar: rule 4, cleared by the creator)
  if (p.kind === 'lord' && p.skills) return Math.min(5, 1 + Math.floor(SKILLS.reduce((n, k) => n + levelOf(p.skills[k]), 0) / HONOUR_T.perSkills));
  if (p.kind === 'vassal') return Math.min(5, Math.max(p.level || 0, (p.title || 0) + 1));
  if (p.kind === 'captain') return Math.min(5, Math.max(1, p.level || 1));
  return 1;
}
// A lord has no honours of his own to earn: each level of his command is a General point and each level of his stewardship
// a Steward point, spent in that line; diplomacy and prowess give none (prowess makes him hit harder himself). Heads of
// houses are lords all: a house's lord, a vassal, a jarl, the north's king (rivals play by the player's rules). Where one
// has no command or stewardship to read (a vassal, a jarl, King Askar) a fixed level stands for both, by rank: his standing
// less one, 0 to 4; the king's is 4, the four Hall honours the creator cleared for him (rule 4) and four General ones.
// Captains earn up to ten as their level rises (HONOUR_T.captainAt).
const jarl = p => !!(p.jarl || p.jarlOf);
export const pointLord = (w, p) => (p.kind === 'lord' && !!p.skills) || p.kind === 'vassal' || jarl(p) || (!!p.pid && p.pid === w.north?.king);
export const fixedLevel = (w, p) => (p.pid === w.north?.king ? 4 : Math.max(0, standing(w, p) - 1));
export function pointsOf(w, p) {
  if (p.skills && p.pid !== w.north?.king) return { general: levelOf(p.skills.command), steward: levelOf(p.skills.stewardship) };
  const n = fixedLevel(w, p);
  return { general: n, steward: n };
}
export const heldIn = (p, grp) => (p.upgrades || []).filter(k => honourRow(k)?.grp === grp).length;
export function owed(w, p) {
  if (p.kind === 'mage' || !isGrown(w, p)) return 0;
  if (pointLord(w, p)) { const P = pointsOf(w, p); return P.general + P.steward; }
  if (p.kind === 'captain') {
    const q = w.options?.quest === 'heroes' && w.options.q;
    const opening = q?.party && q.party.captain === p.pid ? q.openingPerks?.captain || 0 : 0;
    return Math.min(HONOUR_T.captainAt.length, opening + HONOUR_T.captainAt.filter(l => (p.level || 1) >= l).length);
  }
  return 0;   // (a child, or one whose honours are none)
}
// The lines a person may take honours in, or null for any.
export const linesOf = (w, p) => (p.kind === 'captain' && !jarl(p) ? CAPTAIN_LINES : null);
// The lines of a person's sheet, in the order it shows them.
export const sheetLines = (w, p) => (pointLord(w, p) ? ['general', 'steward'] : linesOf(w, p) || Object.keys(LINES));

// The path a person's nature gives them (rule 11), and the one they follow (set by hand, or that).
export function naturePath(w, p) {
  if (p.pid === w.north?.king) return 'hold';
  if (p === lordOf(w, 0)) return PATH_BY.bent[p.bent] || 'foot';
  if (PATH_BY.leaning[p.leaning]) return PATH_BY.leaning[p.leaning];
  if (p.kind === 'vassal' && PATH_BY.temper[p.temper]) return PATH_BY.temper[p.temper];
  const t = (p.traits || []).find(k => PATH_BY.trait[k]);
  return t ? PATH_BY.trait[t] : p.kind === 'captain' && !jarl(p) ? 'captain' : 'foot';
}
export const pathOf = (w, p) => (HONOUR_PATHS[p.honourPath] ? p.honourPath : naturePath(w, p));

// Open: not taken, and the tier before it in its branch is.
export function open(p, key) {
  const H = honourRow(key), have = p.upgrades || [];
  if (!H || have.includes(key)) return false;
  return H.tier === 1 || have.some(k => { const o = honourRow(k); return o?.branch === H.branch && o.tier === H.tier - 1; });
}
// The next honour a person would take (rule 12): the one set by hand, else the path, else a branch begun, else the first
// of the path's tree.
// `lines`: the lines it may come from (a lord spends a General point in General, a Steward point in Steward).
export function nextFor(w, p, lines = linesOf(w, p)) {
  const ok = k => !lines || lines.includes(honourRow(k)?.grp), fit = k => open(p, k) && ok(k);
  if (p.honourNext && fit(p.honourNext)) return p.honourNext;
  let pathKey = pathOf(w, p);
  if (!ok(HONOUR_PATHS[pathKey][0])) pathKey = lines[0] === 'steward' ? 'stores' : lines[0] === 'general' ? 'foot' : lines[0];
  const begun = new Set((p.upgrades || []).map(k => honourRow(k)?.branch));
  return HONOUR_PATHS[pathKey].find(fit) || HONOURS.find(h => begun.has(h.branch) && fit(h.key))?.key || HONOURS.find(h => h.tier === 1 && fit(h.key))?.key || null;
}

// How a person is named when their honour is told.
const calledBy = (w, p) => (p === lordOf(w, 0) ? 'Your lord' : p.kind === 'captain' && p.side === 0 ? `Captain ${p.name}` : p.name);
function say(w, p, key) {
  const H = honourRow(key), line = wordsFor(H.line, p), text = `${calledBy(w, p)} has earned an honour: ${H.name} (${line[0].toLowerCase()}${line.slice(1)}).`;
  if (p === lordOf(w, 0)) { w.log?.(text, 2); w.chron?.(text); }
  else if (p.side === 0) w.log?.(text, 2);
  else if (p.kind === 'lord' && p.side > 0 && lordOf(w, p.side) === p && w.knows?.(p.side)) w.log?.(`${w.houses[p.side].lord} has earned an honour: ${H.name}.`, 2);
}

export const manualHonours = (w, p) => p.side === 0 && !!w.options?.manualHonours?.includes(p.pid);

export function pointsLeft(w, p, group) {
  if (!sheetLines(w, p).includes(group)) return 0;
  return Math.max(0, pointLord(w, p) ? pointsOf(w, p)[group] - heldIn(p, group) : owed(w, p) - (p.upgrades || []).length);
}

function takeHonour(w, p, key) {
  if (key === p.honourNext) p.honourNext = null;
  (p.upgrades ||= []).push(key);
  say(w, p, key);
}

export function spendHonour(w, p, key) {
  if (!p?.alive || p.gone || !manualHonours(w, p) || !open(p, key) || !pointsLeft(w, p, honourRow(key).grp)) return false;
  takeHonour(w, p, key);
  return true;
}

// Once every five seconds: whoever follows a path takes what they are owed.
export function tickHonours(w) {
  for (const p of w.people) {
    if (!p.alive || p.gone || manualHonours(w, p)) continue;
    const n = owed(w, p);
    if (!n) continue;
    p.upgrades ||= [];
    const take = k => takeHonour(w, p, k);
    if (pointLord(w, p)) {
      // (a point spent in its own line; nothing already held is taken away)
      for (const [grp, points] of Object.entries(pointsOf(w, p))) {
        while (heldIn(p, grp) < points) { const k = nextFor(w, p, [grp]); if (!k) break; take(k); }
      }
      continue;
    }
    while (p.upgrades.length < n) {
      const k = nextFor(w, p);
      if (!k) break;
      take(k);
    }
  }
}

// ---- what reaches what (rules 5 to 7) ----

const armyWith = (w, pid) => w.armies.find(a => !a.gone && a.riders?.includes(pid)) || null;
const able = p => !!p && p.alive && !p.gone && !p.hold;

// The Field honours a person brings the host they ride with, as presence effects (captains.js presence): the whole army,
// the kinds each names. Nothing while they ride with no host.
export function fieldEffects(p) {
  return (p.upgrades || []).map(honourRow).filter(h => h?.tree === 'field' && (h.branch !== 'march' || h.only))
    .map(h => ({ key: h.key, name: h.name, n: h.n, n2: h.n2, reach: h.reach, only: h.only, honour: true }));
}

// The honour `key` reaching an army through its riders, or null: { n, n2, by }. One of a key counts once.
export function armyHonour(w, a, key) {
  for (const pid of a?.riders || []) {
    const p = personOf(w, pid);
    if (able(p) && p.upgrades?.includes(key)) return { ...honourRow(key), by: pid };
  }
  return null;
}

// The places where a person's Hall honours work now (rule 6): none while they ride with a host or are held.
export function hallPlaces(w, p) {
  if (!able(p) || armyWith(w, p.pid)) return [];
  if (p === lordOf(w, 0)) return [w.lordAt()].filter(Boolean);
  if (p.pid === w.north?.king) return w.pois.filter(q => q.kind === 'throne');
  if (p.kind === 'lord') return lordOf(w, p.side) === p && lordAtCourt(w, p.side) ? [w.houses[p.side].seat].filter(Boolean) : [];
  if (p.jarlOf) return [w.byId[p.jarlOf]].filter(Boolean);
  if (p.kind === 'vassal') return w.pois.filter(q => q.vassal === p.id);
  if (p.kind === 'captain') return w.pois.filter(q => q.riders?.includes(p.pid));
  return [];
}
const hallHolders = w => w.people.filter(p => p.upgrades?.length && able(p) && p.upgrades.some(k => honourRow(k)?.tree === 'hall'));
// What a place has from those there: [{ key, n, n2, by }], one of a key.
export function hallOf(w, place) {
  const out = new Map();
  for (const p of hallHolders(w)) {
    const keys = p.upgrades.filter(k => honourRow(k).tree === 'hall' && !out.has(k));
    if (!keys.length || !hallPlaces(w, p).includes(place)) continue;
    for (const k of keys) { const H = honourRow(k); out.set(k, { key: k, name: H.name, n: H.n, n2: H.n2, by: p.pid }); }
  }
  return [...out.values()];
}
export const hallHonour = (w, place, key) => (place ? hallOf(w, place).find(e => e.key === key) || null : null);
// The number a place's reckoning multiplies or adds by: the honour's, or `neutral`.
export const hallN = (w, place, key, neutral = 1) => hallHonour(w, place, key)?.n ?? neutral;

// ---- in fights settled by numbers (rule 10) ----

// What a side's strength is multiplied by for its riders' Field honours: each by its share of the side's power.
export function honourPower(w, units, riderLists) {
  const have = new Map();
  for (const pids of riderLists) for (const pid of pids || []) {
    const p = personOf(w, pid);
    if (!able(p)) continue;
    for (const k of p.upgrades || []) { const H = honourRow(k); if (H?.tree === 'field' && H.reach === 'army' && H.branch !== 'march') have.set(k, H); }
  }
  if (!have.size) return 1;
  const total = power(units);
  if (!(total > 0)) return 1;
  let f = 1;
  for (const H of have.values()) f += HONOUR_T.auto[H.tier - 1] * power(units.filter(u => TYPES[u.key] && reachesKind(H.only, TYPES[u.key]))) / total;
  return f;
}
// The defenders' bonus with both sides' honours counted: sides as [units, riderLists].
export const honourBonus = (w, bonus, attackers, defenders) => bonus * honourPower(w, ...defenders) / honourPower(w, ...attackers);
// What the walls honours at a place add to its defence.
export function hallDefence(w, place) {
  if (!place) return 1;
  const have = new Map(hallOf(w, place).map(e => [e.key, e]));
  let f = 1;
  for (const k of ['gates', 'oil']) if (have.has(k)) f += HONOUR_T.auto[honourRow(k).tier - 1];
  return f * (have.get('tolast')?.n2 || 1);
}

// ---- words ----

// "Shield-wall, Set for horse", or ''.
export const honourNames = p => (p?.upgrades || []).map(k => honourRow(k)?.name).filter(Boolean).join(', ');
// "Sir Odo (Stout gates, Laid up for siege)" for each holder at a place, or ''.
export function hereHonours(w, place) {
  const by = new Map();
  for (const e of hallOf(w, place)) (by.get(e.by) || by.set(e.by, []).get(e.by)).push(e.name);
  return [...by].map(([pid, names]) => { const p = personOf(w, pid); return `${p === lordOf(w, 0) ? 'Your lord' : p.kind === 'lord' ? w.houses[p.side]?.lord || p.name : p.name} (${names.join(', ')})`; }).join(' · ');
}
// "(Forced march, Captain Hale)": why a number moved.
export function whyBy(w, e) {
  const p = e && personOf(w, e.by);
  if (!p) return '';
  return `${e.name}, ${p === lordOf(w, 0) ? 'your lord' : p.kind === 'captain' ? `Captain ${p.name.split(' ').at(-1)}` : p.kind === 'lord' ? w.houses[p.side]?.lord || p.name : firstName(p.name)}`;
}
