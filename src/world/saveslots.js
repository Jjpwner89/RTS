// Where campaigns are kept in the browser, and how they are kept safe. Nothing of the game is imported but people.js and
// realm.js (data and the map's maker, no three.js), so the front page can use it.
//
// The current save is `rts.campaign.save`. Under it:
//   - three rolling backups (b1 newest), made from the save about to be overwritten, at most one every
//     BACKUP_EVERY of wall-clock time, so they reach back half an hour or more;
//   - a shelf of two earlier campaigns: when a different campaign (a new game) saves over the current one,
//     the old one goes to the shelf and is never simply lost.
// A damaged or unreadable save is shelved, not overwritten. Ironman keeps no backups (a defeat ends it for good).
// Test campaigns have their own single slot and none of this.
//
// A save has a `version`; `migrate` brings an old one up to VERSION, one step at a time, and a save from a
// newer game than this one is reported as such, never read as if it were current.

import { personFields, rollFamilies, bringMarriages, giveLeaning, giveYears, SUCCESSION_T, PEOPLE_T, knackFor } from './people.js';
import { OPINION_T, GRUDGES, ENVOY, WORDS, grievanceWords } from './opinion-table.js';
import { PORTRAITS, HOUSES } from './realm.js';
import { startSheet, bentFor, makeYou } from './lordt.js';

export const KEY = 'rts.campaign.save';
export const TEST_KEY = 'rts.campaign.test';
export const VERSION = 20;
export const BACKUPS = [`${KEY}.b1`, `${KEY}.b2`, `${KEY}.b3`];
export const SHELF = ['rts.campaign.shelf.1', 'rts.campaign.shelf.2'];
export const BACKUP_EVERY = 10 * 60 * 1000;
export const MAX_IMPORT = 4_000_000;      // characters: a real save is 100 to 300 thousand

// One step per version: each takes a save of version n and returns one of version n + 1, working on the save as it was
// written, before any World exists. A new step needs a fixture of the old format in tools/fixtures/ for checks() to load.
export const MIGRATIONS = {
  // 1 → 2: captains and vassals were two lists; they are one list of people (people.js).
  1: d => {
    const w = d.world, captains = w.captains || [], vassals = w.vassals || [], people = [];
    let pid = 1;
    const add = (rec, kind) => people.push(Object.assign(rec, personFields(rec, kind), { pid: pid++ }));
    for (const c of captains) {
      // (a captain knighted was left behind as a dead record beside the new vassal, who is the same person)
      const v = c.knighted && vassals.find(v => v.name.replace(/^\S+ /, '') === c.name);
      if (v) v.knightedFrom = c.id;
      else add(c, 'captain');
    }
    for (const v of vassals) add(v, 'vassal');
    delete w.captains;
    delete w.vassals;
    Object.assign(w, { people, personId: pid });
    return { ...d, version: 2 };
  },
  // 2 → 3: a house's lord was a name on the house; now a person too (a broken house's lord fled, and lives).
  2: d => {
    const w = d.world;
    d.houses.forEach((H, i) => {
      if (!H || H.bandit) return;
      const rec = { name: H.lord, side: H.index ?? i, portrait: PORTRAITS.has(H.id) ? H.id : null };
      w.people.push(Object.assign(rec, personFields(rec, 'lord'), { pid: w.personId }));
      H.lordPid = w.personId++;
    });
    return { ...d, version: 3 };
  },
  // 3 → 4: a company's captain was a name on the company; now a person.
  3: d => {
    const w = d.world;
    for (const c of w.companies || []) {
      const rec = { name: c.captain, side: null };
      w.people.push(Object.assign(rec, personFields(rec, 'sellsword'), { pid: w.personId }));
      c.captainPid = w.personId++;
      delete c.captain;
    }
    return { ...d, version: 4 };
  },
  // 4 → 5: families. Each great house's is rolled as a new campaign would roll it (from the seed and the lords' pids), as
  // old as the days since; marriages that were a flag become couples.
  4: d => {
    const w = d.world, H0 = d.houses[0];
    const ctx = { seed: d.seed, time: w.time || 0, people: w.people, personId: w.personId, houses: d.houses,
      homeName: d.pois[H0?.seat?.$p]?.name, lordCaptive: w.lordCaptive, dip: w.dip,
      firstLords: Object.fromEntries(HOUSES.map(h => [h.id, h.lord])) };
    rollFamilies(ctx);
    bringMarriages(ctx, w.dip);
    w.personId = ctx.personId;
    return { ...d, version: 5 };
  },
  // 5 → 6: villagers with names (folk.js). A save from before remembers nobody yet, so nothing in it changes.
  5: d => ({ ...d, version: 6 }),
  // 6 → 7: wyrdstone (specs/V3_1_WYRDSTONE_AND_ACADEMY.md). Each side's store, and who has had their first mage. The
  // lodes themselves come from the seed as the map is rebuilt (world.lodesPlaced unset: save.js keeps them).
  6: d => { d.world.wyrd ||= {}; d.world.firstMage ||= {}; return { ...d, version: 7 }; },
  // 7 → 8: one opinion model (opinion.js). Every memory is a mark on a person about a person: a house's grudges and its
  // gifts and envoy's answer are its lord's marks, a vassal's marks are about you. The one number each house kept of you
  // is left in w.opinionCarry: the loaded World settles it (settleOpinion) into one mark, so it reads as it did.
  7: d => {
    const w = d.world, byPid = new Map((w.people || []).map(p => [p.pid, p]));
    const lord = h => byPid.get(d.houses[h]?.lordPid), you = lord(0);
    const forever = f => (f === Infinity ? { $n: 'Infinity' } : f);   // (as a save writes it)
    for (const p of byPid.values()) {
      p.marks ||= [];
      for (const m of p.marks) m.of ??= you?.pid;
    }
    const add = (h, about, mark) => { const L = lord(h); if (L && about) (L.marks ||= []).push({ of: about.pid, ...mark }); };
    d.houses.forEach((H, h) => {
      for (const g of H.grudges || []) {
        const by = g.by ?? 0, T = GRUDGES[g.kind];
        if (!T) continue;
        add(h, lord(by), { n: -T.n, text: grievanceWords(g.kind, g.place, g, by ? d.houses[by]?.short : null), at: g.at, fade: forever(T.fade),
          kind: g.kind, place: g.place, ...(g.rel ? { rel: g.rel, his: g.his } : {}) });
      }
      delete H.grudges;
    });
    const carry = [], now = w.time || 0;
    (w.dip || []).forEach((D, h) => {
      if (!D) return;
      if (!h) { delete D.opinion; delete D.gift; delete D.envoy; return; }   // (your own row held a number nobody read)
      if (D.gift > 0) add(h, you, { n: D.gift, text: WORDS.gift, at: now, fade: OPINION_T.jumpFade });
      if (D.envoy?.n) add(h, you, { n: D.envoy.n, text: D.envoy.n > 0 ? WORDS.envoyWarm : WORDS.envoyCool, at: D.envoy.at, fade: ENVOY.fade });
      if (D.claim?.done?.respect) add(h, you, { n: 20, text: WORDS.trialWon, at: D.claim.done.at ?? now, fade: forever(Infinity) });
      if (typeof D.opinion === 'number') carry[h] = D.opinion;
      delete D.opinion;
      delete D.gift;
      delete D.envoy;
    });
    w.opinionCarry = carry;
    // Every member of a family has a knack for a seat on your council (V2-3 K2), rolled as a birth would roll it.
    for (const p of byPid.values()) if (p.family !== null && p.family !== undefined) p.knack ??= knackFor({ seed: d.seed }, p.pid);
    return { ...d, version: 8 };
  },
  // 8 → 9: riders (specs/V2_5_CHARACTERS_IN_ARMIES.md). An army's riders are its captain, then the lord who rode with it;
  // no host or place has any yet.
  8: d => {
    const w = d.world, people = w.people || [], captain = new Map(people.filter(p => p.kind === 'captain').map(p => [p.id, p]));
    const byPid = new Map(people.map(p => [p.pid, p]));
    for (const p of people) p.fates ??= 0;
    for (const a of d.armies || []) {
      if (a.wagon || a.mode === 'wagon') continue;
      const c = a.captain ? captain.get(a.captain) : null;
      const lord = a.lord === null || a.lord === undefined ? null : d.houses[a.lord]?.lordPid;
      a.riders = [c?.pid, lord].filter(pid => pid !== undefined && pid !== null && byPid.has(pid));
      a.lordWaits = false;
      if (!c) a.noCaptain = true;   // (an army that lost its captain before riders were a list)
      for (const pid of a.riders) byPid.get(pid).army = a.id;
    }
    for (const H of w.hosts || []) { H.riders ||= []; H.lordWaits = !!H.lordWaits; }
    for (const p of d.pois || []) p.riders ||= [];
    return { ...d, version: 9 };
  },
  // 9 → 10: one shape of capture and of wounds, on the person (captains.js takeCaptive). A captain's `captive`, a house's
  // `captive`, your lord's lordCaptive and lordHurt become `hold` and `hurtUntil`. Held where the holder would keep them:
  // its seat, else its first place; outlaws at their king's lair, else their first camp; the north at the Gate.
  9: d => {
    const w = d.world, now = w.time || 0, byPid = new Map((w.people || []).map(p => [p.pid, p]));
    const own = by => d.pois.filter(p => p.owner === by);
    const heldAt = by => {
      const H = d.houses[by], mine = own(by);
      if (!H) return null;
      if (H.bandit) { const lair = mine.find(p => p.id === w.brigands?.king?.lair); return (lair || mine[0])?.id ?? null; }
      if (H.invader) return (mine.find(p => p.kind === 'pass') || mine.find(p => p.kind === 'warcamp') || mine[0])?.id ?? null;
      const seat = H.seat?.$p !== undefined ? d.pois[H.seat.$p] : null;
      return (seat?.owner === by ? seat : mine[0])?.id ?? null;
    };
    // (a captor with nowhere left keeps nobody)
    const take = (p, by, asked) => {
      const at = by === null || by === undefined ? null : heldAt(by);
      if (p && at !== null) p.hold = { by, at, since: asked ?? now, askedAt: asked ?? now, kind: 'captive', movedAt: -1e9 };
    };
    for (const p of byPid.values()) {
      if (p.captive !== undefined && p.captive !== null) take(p, p.captive, p.askedAt);
      delete p.captive;
      delete p.askedAt;
      // (a hostage written by an early V2-4)
      if (p.held) { p.hold = { by: p.held.by, at: heldAt(p.held.by), since: p.held.since, askedAt: null, kind: 'hostage', until: p.held.until, movedAt: -1e9 }; delete p.held; }
    }
    d.houses.forEach(H => {
      if (!H) return;
      if (H.captive !== undefined && H.captive !== null) take(byPid.get(H.lordPid), H.captive, H.askedAt);
      delete H.captive;
      delete H.askedAt;
    });
    const you = byPid.get(d.houses[0]?.lordPid);
    if (w.lordCaptive !== undefined && w.lordCaptive !== null) take(you, w.lordCaptive, w.lordAskedAt);
    if (you && w.lordHurt > now) you.hurtUntil = w.lordHurt;
    delete w.lordCaptive;
    delete w.lordAskedAt;
    delete w.lordHurt;
    for (const p of byPid.values()) { p.hurtUntil ??= 0; p.hold ??= null; }
    return { ...d, version: 10 };
  },
  // 10 → 11: friendships and rivalries (world/ties.js). A save from before has none yet.
  10: d => { d.world.ties ||= []; return { ...d, version: 11 }; },
  11: d => { d.world.feasts ||= {}; return { ...d, version: 12 }; },   // (V2-4a: when each side last feasted)
  12: d => { d.world.betrayed ||= {}; return { ...d, version: 13 }; },   // (V2-4a: marriages between two houses broken by war)
  13: d => { d.world.backed ||= {}; return { ...d, version: 14 }; },   // (V2-4b: sides taken in feuds; wards are on people)
  // 14 → 15: death and succession (specs/V2_6). A leaning for everyone of a great family but yours and each house's first
  // leaning; captains and vassals have their years; nobody has a grace; the houses' old taunts, blurb and lordAlive go.
  // (A V1 save whose lord had fallen was already turned round by 4 → 5.)
  14: d => {
    const w = d.world, ctx = { seed: d.seed, time: w.time || 0, people: w.people, houses: d.houses, crownBid: w.crownBid };
    d.houses.forEach((H, h) => {
      delete H.lordAlive;
      if (H.invader) return;
      delete H.taunts;
      delete H.blurb;
      if (h && !H.bandit) H.founded ||= H.trait;
    });
    for (const p of w.people) {
      if (p.family > 0 && d.houses[p.family] && !d.houses[p.family].bandit && !d.houses[p.family].invader) {
        if (d.houses[p.family].lordPid === p.pid) p.leaning ||= d.houses[p.family].trait;
        else giveLeaning(ctx, p);
      }
      if (p.kind === 'vassal') p.grace ??= null;
      if ((p.kind === 'captain' || p.kind === 'vassal') && (p.born === null || p.born === undefined)) giveYears(ctx, p, p.kind === 'captain' ? SUCCESSION_T.captainAge : SUCCESSION_T.vassalAge);
    }
    return { ...d, version: 15 };
  },
  // 15 → 16: Norrhold's homeland (V3-6). A war with the north from before is in the realm stage; the homeland is made
  // from the seed with the map, so nothing of it is saved until it opens.
  15: d => { if (d.world.north) d.world.north.stage ||= 'realm'; return { ...d, version: 16 }; },
  // 16 → 17: your lord (V2-7). Every living lord of a great house gets a sheet; yours, still "You", a name rolled from the
  // seed and a man's look; every lord and captain the empty `upgrades` V3 will fill.
  16: d => {
    const w = d.world, ctx = { seed: d.seed, time: w.time || 0 };
    for (const p of w.people) if (p.kind === 'lord' || p.kind === 'captain') p.upgrades ||= [];
    d.houses.forEach((H, h) => {
      if (!H || H.bandit || H.invader) return;
      const L = w.people.find(p => p.pid === H.lordPid);
      if (!L || !L.alive) return;
      const bent = h === 0 ? 'stewardship' : bentFor(L.leaning || H.trait);
      if (h === 0 && L.name === 'You') makeYou(ctx, L, d.pois[H.seat?.$p]?.name || 'your house', { bent });
      if (!L.skills) startSheet(ctx, L, bent);
    });
    return { ...d, version: 17 };
  },
  // 17 → 18: the spells' forms and the path (V3-5). Every mage gets his empty book; your realm's forms start empty.
  17: d => {
    for (const p of d.world.people || []) if (p.magic) { p.magic.forms ||= {}; p.magic.casts ||= {}; }
    d.world.realmForms ||= {};
    return { ...d, version: 18 };
  },
  // 18 → 19: honours (V3-7). Everyone gets the list and the two choices; the first tick gives each what they are owed.
  18: d => {
    for (const p of d.world.people || []) { p.upgrades ||= []; p.honourPath ??= null; p.honourNext ??= null; }
    return { ...d, version: 19 };
  },
  // 19 → 20: hostages became wards (court.js), and the two plots (plots.js). A child held as a hostage is a ward made
  // to be given; a grown one goes home.
  19: d => {
    for (const p of d.world.people || []) if (p.hold?.kind === 'hostage') {
      if (p.born !== null && p.born !== undefined && (d.world.time || 0) - p.born < PEOPLE_T.CHILDHOOD) p.ward = { by: p.hold.by, since: p.hold.since, at: p.hold.at, forced: true };
      p.hold = null;
    }
    // (what was owed to the house for good is now loyalty that fades: creator, 2026-11-30)
    for (const p of d.world.people || []) for (const m of p.marks || []) if (m.kind === 'holds') Object.assign(m, { kind: 'loyalty', at: d.world.time || 0, fade: SUCCESSION_T.loyaltyFade });
    d.world.plots ||= {};
    return { ...d, version: 20 };
  },
};
export function migrate(data) {
  let d = data;
  while (d.version < VERSION) {
    const step = MIGRATIONS[d.version];
    if (!step) throw new Error(`no way to bring a version ${d.version} save up to ${VERSION}`);
    d = step(d);
  }
  return d;
}

const lsOrNull = () => { try { return localStorage; } catch { return null; } };

// What a stored string is, without trusting it. { status: 'ok' | 'old' | 'newer' | 'damaged', ... }
export function inspect(raw) {
  let d;
  try { d = JSON.parse(raw); } catch { return { status: 'damaged', reason: 'the file is not a readable save' }; }
  if (!d || typeof d !== 'object' || !d.world || !Array.isArray(d.pois) || typeof d.seed !== 'number') return { status: 'damaged', reason: 'it is not a campaign save' };
  const v = d.version;
  const info = { version: v, savedAt: d.savedAt || 0, time: d.world.time || 0, part: d.world.part || 1, seed: d.seed, id: d.id || `seed${d.seed}`, ironman: !!d.world.options?.ironman, test: !!d.world.options?.test };
  if (v > VERSION) return { status: 'newer', ...info, reason: 'it was saved by a newer version of the game' };
  if (v < VERSION || !Number.isInteger(v)) return { status: 'old', ...info };
  return { status: 'ok', ...info };
}

const get = (s, k) => { try { return s.getItem(k); } catch { return null; } };
function put(s, k, v) {
  try { s.setItem(k, v); return true; } catch { return false; }
}

// Writes `raw` as the current save, first keeping what it replaces. { ok, reason }.
// `force`: keep what is there even when the new save is older than it (restoring, importing).
export function store(raw, { test = false, force = false, storage = lsOrNull() } = {}) {
  if (!storage) return { ok: false, reason: 'The browser would not store it' };
  if (test) return put(storage, TEST_KEY, raw) ? { ok: true } : { ok: false, reason: 'The browser would not store it' };
  const cur = get(storage, KEY);
  if (cur && cur !== raw) keepOld(storage, cur, raw, force);
  if (put(storage, KEY, raw)) return { ok: true };
  // Out of room: let go of the oldest copies first, never the current save.
  for (const k of [...SHELF.slice().reverse(), ...BACKUPS.slice().reverse()]) {
    try { storage.removeItem(k); } catch { /* nothing */ }
    if (put(storage, KEY, raw)) return { ok: true, trimmed: true };
  }
  return { ok: false, reason: 'The browser would not store it' };
}

function push(storage, keys, raw) {
  for (let i = keys.length - 1; i > 0; i--) { const v = get(storage, keys[i - 1]); if (v !== null) put(storage, keys[i], v); }
  put(storage, keys[0], raw);
}

function keepOld(storage, cur, next, force) {
  const c = inspect(cur), n = inspect(next);
  if (c.status === 'damaged') return push(storage, SHELF, cur);      // kept for rescue, never overwritten
  if (n.status === 'damaged') return;
  if (c.id !== n.id) return push(storage, SHELF, cur);               // a different campaign: shelved
  if (c.ironman || n.ironman) return;                                 // ironman keeps no copies
  const last = inspect(get(storage, BACKUPS[0]) || '');
  const gap = last.savedAt ? c.savedAt - last.savedAt : Infinity;   // (what is being kept is the older save: space those)
  if (force || gap >= BACKUP_EVERY || last.id !== c.id) push(storage, BACKUPS, cur);
}

// Every slot that holds something, newest campaign first: [{ key, label, info, raw }]
export function listSaves(storage = lsOrNull()) {
  if (!storage) return [];
  const out = [];
  const add = (key, label) => { const raw = get(storage, key); if (raw) out.push({ key, label, info: inspect(raw), raw }); };
  add(KEY, 'Current');
  BACKUPS.forEach((k, i) => add(k, `Backup ${i + 1}`));
  SHELF.forEach((k, i) => add(k, i ? 'An earlier campaign' : 'The campaign before'));
  return out;
}

// Makes the save in slot `key` the current one, keeping the one it replaces.
export function restore(key, storage = lsOrNull()) {
  const raw = storage && get(storage, key);
  if (!raw) return { ok: false, reason: 'That save is gone' };
  const i = inspect(raw);
  if (i.status === 'damaged' || i.status === 'newer') return { ok: false, reason: `It can't be used: ${i.reason}` };
  const r = store(raw, { force: true, storage });
  // A campaign brought back off the shelf is no longer on it (the one it replaced took its place there).
  if (r.ok && SHELF.includes(key)) { const k = SHELF.find(o => get(storage, o) === raw); if (k) { try { storage.removeItem(k); } catch { /* nothing */ } } }
  return r;
}

// A save from a file. Checks it first; the current save is kept like any other.
export function importText(text, storage = lsOrNull()) {
  if (typeof text !== 'string' || text.length > MAX_IMPORT) return { ok: false, reason: 'That file is too big to be a save' };
  const i = inspect(text);
  if (i.status === 'damaged') return { ok: false, reason: `That file can't be used: ${i.reason}` };
  if (i.status === 'newer') return { ok: false, reason: 'That save is from a newer version of the game. Open the newer game to use it' };
  if (i.test) return { ok: false, reason: 'That is a test campaign, not a save' };
  const r = store(text, { force: true, storage });
  return r.ok ? { ok: true, info: i } : r;
}

export function fileName(info) {
  const when = info.savedAt ? new Date(info.savedAt).toISOString().slice(0, 16).replace(/[T:]/g, '-') : 'undated';
  return `rts-save-${when}-${Math.floor(info.time / 60)}min.json`;
}

// Ask the browser not to clear the saves when it is short of room or the site is left alone (once).
let asked = false;
export async function keepStorage() {
  if (asked) return null;
  asked = true;
  try { return (await navigator.storage?.persisted?.()) || (await navigator.storage?.persist?.()) || false; } catch { return null; }
}
export async function storageKept() { try { return !!(await navigator.storage?.persisted?.()); } catch { return null; } }

export const minutesIn = t => { const m = Math.floor(t / 60); return `${m >= 60 ? `${Math.floor(m / 60)}h ` : ''}${m % 60}m`; };
export function ago(at, now = Date.now()) {
  if (!at) return 'at an unknown time';
  const s = Math.max(0, (now - at) / 1000);
  if (s < 60) return 'under a minute ago';
  if (s < 90 * 60) return `${Math.round(s / 60)} min ago`;
  if (s < 36 * 3600) return `${Math.round(s / 3600)} hours ago`;
  return `${Math.round(s / 86400)} days ago`;
}
