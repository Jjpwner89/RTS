// The war book (specs/WARS.md): one record for every pair at war, houses with houses too,
// and the score every battle and town moves. The score runs -100 to 100 and is read from
// either side: warScore(w, a, b) is the negative of warScore(w, b, a). What a side may do
// with its score (terms, and when the other takes them) is peace.js.
//
// A record: { pair: [a, b] (a < b), since, by (who declared), score (as `pair[0]` sees it),
// entries (the last eight: { at, by, what, delta, place }), men (each side's men when it
// began), lost (each side's men lost in it), held (each side's places when it began),
// seats (each side's seat then), taken (places that changed hands in it) }.
import { FACTIONS, headcount } from './world.js';
import { CROWN_T } from './crown.js';
import { COURT_T } from './court.js';

// Every number of a war, in one table, to be tuned.
export const WAR_SCORE = {
  max: 100,
  keep: 8,                    // entries a record keeps
  took: 25,                   // a place taken
  seat: 40,                   // ... their seat
  host: 25,                   // the enemy's great host beaten in the field
  hostShare: 1 / 3,           // ... at least this share of its men under arms
  field: [5, 12],             // a lesser field fight won, by the share of its men beaten
  repulsed: 10,               // an assault on your place thrown back
  raidDriven: 5,              // a raid driven off before it plundered
  raidPlunder: 5,             // a raid that plundered, to the raider
  siege: 2,                   // a siege held on the enemy, each full minute
  captain: 5,
  lord: 15,

  // ---- terms (peace.js): the score the one proposing needs for each ----
  need: { white: -10, tribute: 25, back: 25, place: 55, knee: 80, get claim() { return CROWN_T.warTerm; }, get ward() { return COURT_T.wardScore; } },
  returnWorth: 25,            // a place offered back is worth this toward the peace wanted
  tribute: { base: 60, per: 4, minutes: 10 },   // gold, and the minutes the rest is paid over
  buyPer: 10,                 // buying peace: gold over a house's price for each point against you
  truce: 600,                 // seconds after a peace before either side may attack again
  border: 420,                // a place this near one of the winner's borders it (or a road joins them)
  // Weariness lowers what a side will settle for; it never moves the score.
  weary: {
    after: 10, perMinute: 1,  // a point for each minute at war beyond ten
    losses: 40,               // for losing as many men as it began with
    purse: 50, empty: 10,     // an empty purse (under `purse` gold)
    most: 60,
    temper: { hothead: 0.6, raider: 0.7, schemer: 1, turtler: 1.1, builder: 1.3, merchant: 1.4 },
  },
  // A fresh loss at even strength is a reason to fight on.
  fresh: {
    low: 0.7, high: 1.4,      // its strength against the other's
    wait: 480,                // seconds with no attempt on the place before it gives up
    gives: 55,                // ... or a score this far against it
  },
  declarerWaits: 300,         // seconds before the side that declared takes a white peace it isn't losing into
  tired: 20,                  // weariness at which a side not winning asks for a white peace
  ask: 25,                    // a side this far ahead proposes its terms
  weak: 0.35, sue: 30,        // far weaker (this share of the other's strength) and this far behind, it sues
};

// Wars are between the great houses and you. Outlaws and Norrhold make no terms.
export const realSide = (w, i) => i !== null && i !== undefined && i !== w.bandits && i !== w.invader && !!FACTIONS[i] && !FACTIONS[i].bandit && !FACTIONS[i].invader;

// Every unit under a side's banner, in its places (garrison) and its armies (field): { key, count, xp, ... }.
export function rollOf(w, side) {
  const garrison = [], field = [];
  const reg = r => ({ key: r.T.key, count: r.alive, xp: r.xp, levy: r.levy, until: r.until, elite: r.elite });
  for (const p of w.pois) {
    if (p.owner !== side) continue;
    // (a village you run keeps its soldiers on the ground; a stormed place's defenders are regiments of its town)
    if (p.town && side === 0) garrison.push(...p.town.garrison().map(reg));
    else if (p.town?.hostile) garrison.push(...p.town.battle.regs.filter(r => r.side === 1 && !r.gone && !r.T.militia).map(reg));
    else garrison.push(...(p.garrison || []));
  }
  for (const a of w.armies) if (a.side === side && !a.gone && !a.wagon) field.push(...a.units);
  return { garrison, field };
}
// Men under a side's banner.
export function menOf(w, side) {
  const r = rollOf(w, side);
  return headcount(r.garrison) + headcount(r.field);
}

const placesOf = (w, i) => w.pois.filter(p => p.owner === i && p.kind !== 'camp').map(p => p.id);

export const warOf = (w, a, b) => w.warBook?.[w.warKey(a, b)] || null;

// A declaration waits with its war until it is read. Making peace closes the record and withdraws the notice.
export function announceWar(w, house, kind, reason, declared) {
  const war = warOf(w, 0, house);
  if (!war) return;
  war.notice = { house, kind, reason, declared: declared || !!war.notice?.declared };
  w.hooks.warNotice?.();
}
export const unreadDeclarations = w => Object.values(w.warBook || {}).filter(war => war.notice);

// A war has begun, declared by i on j (World.declareWar). `score` seeds an old save's.
export function openWar(w, i, j, score = 0, since = w.time) {
  if (!realSide(w, i) || !realSide(w, j)) return null;
  const [a, b] = i < j ? [i, j] : [j, i];
  const R = {
    pair: [a, b], since, by: i, score: clamp(i === a ? score : -score), entries: [],
    men: { [a]: menOf(w, a), [b]: menOf(w, b) }, lost: { [a]: 0, [b]: 0 },
    held: { [a]: placesOf(w, a), [b]: placesOf(w, b) },
    seats: { [a]: FACTIONS[a].seat?.id ?? null, [b]: FACTIONS[b].seat?.id ?? null },
    taken: [],
  };
  return ((w.warBook ||= {})[w.warKey(i, j)] = R);
}

// Peace, or a side broken: the record goes with the war.
export function closeWar(w, i, j) {
  if (w.warBook) delete w.warBook[w.warKey(i, j)];
}

const clamp = n => Math.max(-WAR_SCORE.max, Math.min(WAR_SCORE.max, n));

// The score of a's war with b, as a sees it (0 when they are at peace).
export function warScore(w, a, b) {
  const R = warOf(w, a, b);
  return R ? (R.pair[0] === a ? R.score : -R.score) || 0 : 0;
}

// The war that a thing between these two belongs to, if any. A war between two houses with
// no record would be a fault, so it is said.
function recordFor(w, a, b) {
  if (!realSide(w, a) || !realSide(w, b) || a === b || !w.atWar(a, b)) return null;
  const R = warOf(w, a, b);
  if (!R) console.warn(`war book: ${FACTIONS[a].name} and ${FACTIONS[b].name} are at war with no record`);
  return R;
}

// A battle or a place won or lost between you and a house: an offer declined before may be
// made again (diplomacy.js offerResting).
function stir(w, a, b) {
  const h = a === 0 ? b : b === 0 ? a : null;
  const d = h === null ? null : w.dip?.[h];
  if (d) d.deeds = (d.deeds || 0) + 1;
}

// Something `by` did to `on`: the score moves its way, and the record remembers it.
// `place` is the name said with it. Returns the points, or 0 when it is no war of theirs.
export function warEvent(w, by, on, what, { delta = WAR_SCORE[what], place = '' } = {}) {
  const R = recordFor(w, by, on);
  if (!R) return 0;
  const sign = R.pair[0] === by ? 1 : -1;
  R.score = clamp(R.score + sign * delta);
  // (a siege's minutes are one line, not one a minute)
  const last = R.entries.at(-1);
  if (what === 'siege' && last?.what === 'siege' && last.by === by && last.place === place) { last.delta += delta; last.at = Math.round(w.time); }
  else {
    R.entries.push({ at: Math.round(w.time), by, what, delta, place });
    if (R.entries.length > WAR_SCORE.keep) R.entries.shift();
  }
  stir(w, by, on);
  return delta;
}

// Men lost by `side` in a fight with `foe`: they weigh on its weariness (peace.js).
export function warLoss(w, side, foe, n) {
  const R = recordFor(w, side, foe);
  if (R && n > 0) R.lost[side] += Math.round(n);
}

// A field fight won by `by` over `on`: `beaten` men of `on`'s were in it, out of the
// `total` it had under arms. A great host beaten is worth far more than a skirmish.
export function warField(w, by, on, { beaten, total, place = '' }) {
  const share = total > 0 ? Math.min(1, beaten / total) : 0;
  if (share >= WAR_SCORE.hostShare) {
    const got = warEvent(w, by, on, 'host', { place });
    if (got) retakeFailed(w, on, by);   // its great host beaten, it can retake nothing for now
    return got;
  }
  const [lo, hi] = WAR_SCORE.field;
  return warEvent(w, by, on, 'field', { delta: Math.round(lo + (hi - lo) * share / WAR_SCORE.hostShare), place });
}

// A place changed hands in a war (World.takePlace): `from` lost it to `to`.
export function warTaken(w, to, from, p, seat) {
  const R = recordFor(w, to, from);
  if (!R) return;
  // (taken back, it is no longer a loss of anyone's)
  const back = R.taken.findIndex(t => t.place === p.id && t.from === to);
  if (back >= 0) R.taken.splice(back, 1);
  else R.taken.push({ place: p.id, from, at: Math.round(w.time), failed: false });
  warEvent(w, to, from, seat ? 'seat' : 'took', { place: p.name });
}

// `side`'s attempt to win back a place has failed (its host or a raid beaten): against
// `foe`, every place it lost to it, or the one named.
export function retakeFailed(w, side, foe, placeId = null) {
  const R = recordFor(w, side, foe);
  for (const t of R?.taken || []) if (t.from === side && (placeId === null || t.place === placeId)) t.failed = true;
}

// A save made before the war book: its wars are written in, with the old score seeded.
export function adoptWars(w) {
  w.warBook ||= {};
  for (const key of w.wars) {
    const [i, j] = key.split(':').map(Number);
    if (w.warBook[key] || !realSide(w, i) || !realSide(w, j)) continue;
    const by = w.warBy?.[key] ?? i, on = by === i ? j : i, h = i === 0 ? j : j === 0 ? i : null;
    const old = h === null ? 0 : w.dip?.[h]?.score || 0;   // (as you saw it: positive, you were winning)
    openWar(w, by, on, h === null ? 0 : by === 0 ? old : -old, h === null ? w.time : w.dip?.[h]?.warSince || w.time);
  }
  for (const key of Object.keys(w.warBook)) if (!w.wars.has(key)) { console.warn(`war book: a record for ${key}, which is at peace, dropped`); delete w.warBook[key]; }
  for (const d of w.dip || []) delete d.score;
}
