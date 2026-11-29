// The run log (creator, 2026-11-28: "a test run save option that makes a snapshot of where the game is every like 5
// minutes so you can see what i have built and the enemies have at the same time"). Every RUNLOG.every minutes of game
// time it writes down what you and every great house have, in the same fields, with each of your places, the outlaws,
// the north, and the fights, captures and wars since the last one. A test tool: a house's figures are the true ones.
//
// Kept in the browser beside the campaign, one key for the campaign slot and one for the test slot, and downloaded from
// the game menu (tools/runlog/report.mjs reads the file). Nothing is sent anywhere. Every figure comes from where the
// game already reckons it; nothing here changes the world but `runNews`, the news since the last snapshot, which the
// world fills (World.note) while a log is kept and the save carries.
import { FACTIONS, headcount, SEASON_NEWS, sideId } from './world.js';
import { walledPlace } from './places.js';
import { rollOf, warScore } from './warbook.js';
import { houseFigures, VASSAL_TRIBUTE } from './diplomacy.js';
import { incomeOf, canPay, STAGES, stageOf } from './rivals.js';
import { rankOf, banState } from './arriere.js';
import { heldBy } from './charters.js';
import { wagesOf } from './treasury.js';
import { wage, WAGE as HIRED } from './companies.js';
import { spareHands } from './holdings.js';
import { hideouts, menOf as outlawMen, kingOf, kingMen, kingHost } from './outlaws.js';
import { campsStanding, nextSize, waveHosts } from './north.js';
import { villageRow, moneyOf } from '../realmscreen.js';
import { idleHands, stewardWord } from '../steward.js';
import { ELITE, DRILLED, HALL, GOOD_GROUPS } from '../economy.js';
import { BUILD } from '../version.js';
import { idOf } from './save.js';

const r1 = n => Math.round(n * 10) / 10;
const add = (to, from) => { for (const [k, n] of Object.entries(from || {})) if (n) to[k] = (to[k] || 0) + n; return to; };
const ARMS = GOOD_GROUPS.find(([name]) => name === 'Arms')[1];
const STORES = ['wood', 'stone', 'planks', 'iron', 'food', 'bread', ...ARMS];

const sidesLogged = w => FACTIONS.slice(0, w.bandits);   // you and the great houses

// What kind of soldier a unit is, in the game's own words: hired; knights (the knights' hall's men and your household);
// trained (the barracks' drilled serjeants and yeomen); and of the rest, which a barracks levies, veterans (blooded, and
// not in the arrière-ban) and levy.
export const soldierKind = u => (HIRED[u.key] ? 'hired' : ELITE[u.key] || u.elite || u.key === 'household' ? 'knights'
  : DRILLED[u.key] ? 'trained' : (!u.until || u.sworn !== undefined) && (u.xp || 0) >= HALL.veteran ? 'veterans' : 'levy');
const byKind = units => units.reduce((t, u) => ((t[soldierKind(u)] += u.count), t), { levy: 0, trained: 0, veterans: 0, knights: 0, hired: 0 });

// One place of a side, as the Realm screen measures it, with its buildings. (A place being stormed keeps its owner's
// numbers on the storm: town.hostile.)
function placeOf(w, p) {
  const storm = p.town?.hostile, town = storm ? null : p.town;
  const eco = storm ? storm.eco || { pop: storm.pop } : p.eco;
  const row = villageRow(w, storm ? { ...p, town: null, eco, garrison: rollOf(w, p.owner).garrison } : p);
  const buildings = town ? town.buildings.reduce((t, b) => (b.state === 'active' ? add(t, { [b.kind]: 1 }) : t), {}) : { ...eco?.buildings };
  const idle = town ? idleHands(town) : eco?.buildings ? spareHands(eco) : 0;
  return { p, town, row, buildings, idle };
}

// ---- what is logged ----

// Each side's fields, you and every great house alike: name → how it is read from { w, i, h, places }.
const SIDE = {
  id: c => sideId(c.w, c.i),
  name: c => (c.i === 0 ? 'You' : c.h.name),
  alive: c => c.h.alive !== false,
  rank: c => (c.i === 0 ? c.w.rank : rankOf(c.places.filter(x => x.p.kind !== 'camp').length)),
  stage: c => (c.i === 0 ? null : STAGES[stageOf(c.h)]),
  stance: c => (c.i === 0 ? null : c.h.ai?.stance || 'build'),
  places: c => (c.i === 0 ? c.places.length : houseFigures(c.w, c.h).places),
  byKind: c => c.places.reduce((t, x) => add(t, { [x.p.kind]: 1 }), {}),
  vassalPlaces: c => c.places.filter(x => x.p.vassal).length,
  walled: c => c.places.filter(x => walledPlace(x.p)).length,
  people: c => Math.round(c.places.reduce((n, x) => n + (x.row.pop || 0), 0)),
  idle: c => Math.round(c.places.reduce((n, x) => n + x.idle, 0)),
  soldiers: c => {
    const roll = rollOf(c.w, c.i), all = [...roll.garrison, ...roll.field];
    return { total: headcount(all), garrison: byKind(roll.garrison), field: byKind(roll.field), ban: headcount(all.filter(u => u.until)), units: all.reduce((t, u) => add(t, { [u.key]: u.count }), {}) };
  },
  strength: c => Math.round(c.w.strength(c.i)),
  gold: c => Math.floor(c.h.gold),
  // Gold a minute. `trade` is the trade done at its places (a house's lord takes part of it); `duesTotal` is all your
  // vassals have ever paid you.
  flows: c => {
    const { w, i, h } = c, trade = r1(c.places.reduce((n, x) => n + (x.p.tradeRate || 0), 0));
    const hired = (w.companies || []).filter(co => co.employer === i && !co.gone).reduce((n, co) => n + wage(co), 0);
    if (i === 0) {
      const m = moneyOf(w);
      return { taxes: r1(m.taxes), trade, tributeIn: m.tribute, tributeOut: 0, wages: r1(m.elites), hired: r1(m.wages), roads: r1(m.roads), duesTotal: Math.round((w.vassals || []).reduce((n, v) => n + (v.paid || 0), 0)) };
    }
    return { taxes: r1(incomeOf(w, h)), trade, tributeIn: 0, tributeOut: w.dip?.[i]?.vassal && h.gold > 0 ? VASSAL_TRIBUTE : 0, wages: r1(wagesOf(w, i).gold), hired: r1(hired), roads: 0, duesTotal: 0 };
  },
  canPay: c => (c.i === 0 ? null : canPay(c.h)),
  // Meals in store and the minutes they feed its people (a meal a head a minute).
  food: c => Math.round(c.places.reduce((n, x) => n + x.row.food * x.row.pop, 0)),
  foodMin: c => { const pop = c.places.reduce((n, x) => n + (x.row.pop || 0), 0); return pop ? r1(c.places.reduce((n, x) => n + x.row.food * x.row.pop, 0) / pop) : 0; },
  stores: c => Object.fromEntries(STORES.map(g => [g, Math.floor(c.places.reduce((n, x) => n + (x.row.stock?.[g] || 0), 0))])),
  buildings: c => c.places.reduce((t, x) => add(t, x.buildings), {}),
  banOut: c => c.places.some(x => banState(c.w, x.p).is === 'out'),
  charters: c => Object.values(heldBy(c.w, c.i)),
  wars: c => FACTIONS.map((o, j) => j).filter(j => j !== c.i && j !== c.w.bandits && FACTIONS[j].alive !== false && c.w.atWar(c.i, j))
    .map(j => ({ with: sideId(c.w, j), score: j === c.w.invader || c.i === c.w.invader ? null : Math.round(warScore(c.w, c.i, j)) })),
  opinion: c => (c.i === 0 ? null : Math.round(c.w.dip?.[c.i]?.opinion ?? 0)),
  ties: c => { const d = c.i === 0 ? null : c.w.dip?.[c.i]; return d ? ['allied', 'married', 'vassal', 'backs'].filter(k => d[k]) : []; },
};

// Each place of yours, one line.
const PLACE = {
  name: x => x.p.name,
  kind: x => x.p.kind,
  run: x => (x.p.vassal ? x.row.v?.name || 'a vassal' : 'you'),
  people: x => Math.round(x.row.pop || 0),
  idle: x => Math.round(x.idle),
  buildings: x => x.buildings,
  foodMin: x => r1(x.row.food || 0),
  garrison: x => x.row.men,
  held: x => (x.town ? stewardWord(x.town).text : x.row.trouble.map(([t]) => t).join(', ') || null),   // what holds it back
};

// Outlaws: the hideouts and their men, and a king's whole following and his host on the road.
function outlaws(w) {
  const k = kingOf(w), host = k && kingHost(w);
  return { hideouts: hideouts(w).map(p => ({ wood: p.wood, men: outlawMen(w, p) })),
    king: k ? { name: k.name, men: kingMen(w), host: host ? headcount(host.units) : 0, to: host?.target?.name || null } : null };
}
// The north, once it comes (Part 2).
function north(w) {
  if (w.invader === null || !w.north) return null;
  return { wave: w.north.wave, camps: campsStanding(w).length, nextSize: nextSize(w), nextIn: Math.max(0, Math.round(w.north.next - w.time)),
    hosts: waveHosts(w).map(x => ({ men: x.men, to: x.to?.name || null, mustering: x.mustering })) };
}

export const RUNLOG = {
  every: 5,                  // minutes of game time between snapshots
  settle: 10,                // game seconds after opening before the first (a village just loaded has not handed out its jobs)
  side: SIDE,                // what is logged of you and of each great house
  place: PLACE,              // ... of each place of yours
  maxChars: 1_500_000,       // the most room a log takes in the browser, which the save and its backups share
  keys: { campaign: 'rts.runlog.save', test: 'rts.runlog.test' },
  off: 'rts.runlog.off',     // set when "Keep a run log" is unticked
};

const read = (table, c) => Object.fromEntries(Object.entries(table).map(([k, f]) => [k, f(c)]));
const noNews = () => ({ battles: [], taken: [], wars: [], fell: [] });

// What the campaign holds now. `since`: the news since the last snapshot.
export function snapshotRun(w, since = w.runNews || noNews()) {
  const of = sidesLogged(w).map((h, i) => ({ w, i, h, places: w.pois.filter(p => p.owner === i).map(p => placeOf(w, p)) }));
  const o = w.options || {};
  return {
    t: Math.round(w.time), min: r1(w.time / 60), season: SEASON_NEWS[w.season]?.[0] ?? w.season, part: w.part,
    options: { size: o.size || 'normal', aggression: o.aggression || 'normal', rivals: w.bandits - 1, winter: o.winter || null, ironman: !!o.ironman, test: o.test || null },
    build: BUILD.sha === 'dev' ? null : BUILD.sha,
    sides: of.map(c => read(SIDE, c)),
    places: of[0].places.map(x => read(PLACE, x)),
    outlaws: outlaws(w), north: north(w),
    since,
  };
}

// ---- keeping it ----

const browser = () => { try { return localStorage; } catch { return null; } };
export function logOn(storage = browser()) { try { return storage?.getItem(RUNLOG.off) !== '1'; } catch { return true; } }
export function setLogOn(on, storage = browser()) {
  try { if (on) storage.removeItem(RUNLOG.off); else storage.setItem(RUNLOG.off, '1'); } catch { console.warn('[run log] the browser would not keep that choice'); }
}

// The log of campaign `w` in `storage`: what is there if it is this campaign's, else a new one. The old log in the slot is
// replaced only once this campaign has two snapshots or has been saved (flush), so opening a new campaign and leaving it
// again loses nothing. Snapshots later than the campaign's clock (an earlier save was loaded) are dropped.
export function openRunLog(w, { storage = browser() } = {}) {
  const key = RUNLOG.keys[w.options.test ? 'test' : 'campaign'], step = RUNLOG.every * 60;
  let rows = [], mine = false, warned = false, pending = null;
  const opened = w.time;
  const id = idOf(w);
  const head = { game: 'Hearth and Host', kind: 'run log', version: 1, id, seed: w.seed, test: w.options.test || null, every: RUNLOG.every };
  try {
    const kept = JSON.parse(storage?.getItem(key) || 'null');
    if (kept?.head?.id === id) {
      mine = true;
      rows = kept.snapshots.filter(s => s.t <= w.time + 1).map(s => ({ t: s.t, text: JSON.stringify(s) }));
    }
  } catch (e) { console.warn(`[run log] the log in the browser can't be read; a new one is begun (${e.message})`); }

  const text = () => `{"head":${JSON.stringify(head)},"snapshots":[${rows.map(r => r.text).join(',')}]}`;
  const put = () => { try { storage.setItem(key, text()); return true; } catch { return false; } };
  // Out of room: the oldest go, never the first.
  function flush() {
    clearTimeout(pending); pending = null;
    if (!storage || !rows.length || !logOn(storage)) return;
    let dropped = 0, ok = false;
    while (rows.length > 2 && text().length > RUNLOG.maxChars) { rows.splice(1, 1); dropped++; }
    while (!(ok = put()) && rows.length > 1) { rows.splice(1, 1); dropped++; }
    mine ||= ok;
    if ((dropped || !ok) && !warned) {
      warned = true;
      console.warn(ok ? `[run log] out of room: the oldest snapshots are being dropped (the first is kept)` : '[run log] the browser would not store the log; it is kept only until this page closes');
    }
  }
  // Called as the game runs: a snapshot when one is due. The writing waits until the frame is done.
  function tick() {
    if (!logOn(storage)) { delete w.runNews; return false; }
    w.runNews ||= noNews();
    if (w.time < opened + RUNLOG.settle) return false;
    const last = rows.at(-1)?.t;
    if (last !== undefined && w.time < (Math.floor(last / step) + 1) * step) return false;
    const s = snapshotRun(w);
    rows.push({ t: s.t, text: JSON.stringify(s) });
    w.runNews = noNews();
    if (mine || rows.length > 1) pending ??= setTimeout(flush, 0);
    return true;
  }
  return {
    key, tick, flush, text,
    get count() { return rows.length; },
    // (the date as the calendar on this computer has it)
    fileName: (now = new Date()) => `hearth-run-${now.toLocaleDateString('en-CA')}-${Math.floor(w.time / 60)}min.json`,
  };
}
