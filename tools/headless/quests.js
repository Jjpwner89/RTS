// The feature quests (src/world/quests.js) played by a script, with nothing drawn: each world is made, a plain player
// does the steps through the game's own rules (builds, switches recipes, drills, marches, storms), and every goal's
// tick is timed. It plays carefully but not cleverly. `careless` skips the care each quest asks for.
//
//     python3 tools/headless/run.py quest sorcerer knights north [--careless]
import { makeTestCampaign } from '/src/world/testsaves.js';
import { feastPlan, holdFeast, askFoster, fosterBar } from '/src/world/court.js';
import { living, opinion, seatHolder, SEATS } from '/src/world/vassals.js';
import { childHeld } from '/src/world/ties.js';
import { lesserMatch, familyOf } from '/src/world/people.js';
import { updateQuest, questView, menOf, mailIn } from '/src/world/quests.js';
import { FACTIONS, headcount } from '/src/world/world.js';
import { learnable, owed, learned, learnSpell } from '/src/world/spellbook.js';
import { schoolMage } from '/src/world/schools.js';
import { startTraining, academiesOf } from '/src/world/wyrd.js';
import { board } from '/src/world/captains.js';
import { trainHero } from '/src/world/herotraining.js';
import { spendHonour } from '/src/world/honours.js';
import { holds, throneOf } from '/src/world/homeland.js';
import { gateOf, waveHosts } from '/src/world/north.js';
import { Battle, TYPES } from '/src/battle.js';
import { unwatched } from '/src/ai.js';
import { personOf } from '/src/world/people.js';

const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// A building laid on the first open ground round the keep, as a player would click one down.
function lay(t, kind) {
  if (t.buildings.some(b => b.kind === kind && b.state !== 'ruined')) return t.buildings.find(b => b.kind === kind);
  for (let r = 24; r < 130; r += 4) for (let a = 0; a < Math.PI * 2; a += 0.25) {
    const x = t.keep.x + Math.cos(a) * r, z = t.keep.z + Math.sin(a) * r;
    if (!t.canPlace(kind, x, z).ok) continue;
    if (t.place(kind, x, z).ok) return t.buildings.find(b => b.kind === kind);
  }
  return null;
}
const built = (t, kind) => t.buildings.find(b => b.kind === kind && b.state === 'active');
const site = (t, kinds) => t.buildings.find(b => b.state === 'site' && kinds.includes(b.kind));
function prioritise(t, kinds) { const b = site(t, kinds); if (b && t.priority !== b) t.setPriority(b); }

const myArmy = (w, name) => w.armies.find(a => a.side === 0 && !a.gone && !a.wagon && (!name || a.name === name));
const send = (w, a, p) => { if (a && p && a.target !== p && !(a.at === p && !a.path.length)) w.order(a, p); };

// A plain careful storm: engines break one gate of the outer ring, then one of the inner; foot and horse stand clear
// of the bows until there is a way through, then go for whoever is nearest.
export function careful(b, st) {
  const mine = b.regs.filter(r => r.side === 0 && !r.gone && !r.routing && !r.T.mage);
  const foes = b.regs.filter(r => r.side === 1 && !r.gone && !r.routing && !r.truce && r.alive > 0);
  const home = b.fortHome(1);
  if (!mine.length) return;
  const man = mine.filter(r => !r.engine), engines = mine.filter(r => r.engine && r.engine.kind !== 'ladder');
  const cx = mine.reduce((n, r) => n + r.cx, 0) / mine.length, cz = mine.reduce((n, r) => n + r.cz, 0) / mine.length;
  const lead = man[0] || mine[0];
  const open = b.nav.reachable(0, lead.cx, lead.cz, home.x, home.z);
  const gates = b.walls.pieces.filter(p => p.side === 1 && p.gate && p.state === 'up' && !p.forced);
  const rad = p => Math.hypot(p.x - home.x, p.z - home.z);
  const outer = st.outer ??= Math.max(0, ...gates.map(rad));
  // one gate of the outer ring first, the nearest of the farthest; once one is down, the innermost nearest them
  const from = p => Math.hypot(p.x - cx, p.z - cz);
  const broke = (st.all ??= gates.length) > gates.length;
  const pick = [...gates].sort((p, q) => (broke ? Math.round(rad(p) / 12) - Math.round(rad(q) / 12) : Math.round(rad(q) / 12) - Math.round(rad(p) / 12)) || from(p) - from(q))[0];
  const g = st.g && st.g.state === 'up' && !st.g.forced && !open ? st.g : pick;
  st.g = g;
  const go = open || !engines.length || !gates.length;
  if (!go && !st.back) { st.back = true; for (const r of man) { const k = Math.hypot(r.cx - home.x, r.cz - home.z) || 1, f = Math.max(k, outer + 115) / k; b.orderMove([r], home.x + (r.cx - home.x) * f, home.z + (r.cz - home.z) * f, Math.atan2(home.x - r.cx, home.z - r.cz)); } }
  for (const r of engines) {
    if (g && !open) { if (r.targetWall !== g) b.orderAttackWall([r], g, g.x, g.z); }
    else if (foes.length && r.targetReg !== foes[0]) b.orderAttack([r], foes[0]);
  }
  if (!go) return;
  for (const r of man) {
    const ground = foes.filter(o => !o.posts), list = ground.length ? ground : foes;
    let best = null, d = Infinity;
    for (const o of list) { const k = Math.hypot(o.cx - r.cx, o.cz - r.cz); if (k < d) { d = k; best = o; } }
    if (best && r.targetReg !== best) b.orderAttack([r], best);
    else if (!best && !r.dest) b.orderMove([r], home.x, home.z, 0);
  }
}

// A fight in the open led by the captains, as "Leave it to the captain" would: the game's own Battle on flat ground
// (the campaign's field itself is drawn, so it is not here), then settled in the world by what is left standing.
const FLAT = () => 0;
FLAT.cached = true; FLAT.raw = FLAT;
function fieldFight(w, e) {
  const b = new Battle(FLAT, 7, { deploy: false, homes: [{ x: 0, z: 240 }, { x: 0, z: -240 }] });
  const sides = [e.army, e.enemy], regs = [[], []];
  sides.forEach((a, side) => {
    const z = side === 0 ? 70 : -70, angle = side === 0 ? Math.PI : 0;
    let i = 0;
    for (const u of a.units) {
      if (TYPES[u.key].giant) { b.addLone(side, u.key, u.count); continue; }
      for (let left = u.count; left > 0; left -= TYPES[u.key].count || left) {
        const x = (i % 8 - 3.5) * 30, count = Math.min(left, TYPES[u.key].count || left);
        regs[side].push({ u, r: b.addRegiment(side, u.key, side ? x : -x, z + (side ? -1 : 1) * Math.floor(i / 8) * 18, angle, { count }) });
        i++;
      }
    }
    for (const pid of a.riders || []) { const m = personOf(w, pid); if (m?.magic && m.alive) b.addMages(side, 1, { school: m.magic.school }); }
  });
  b.step(0.001);
  const run = unwatched(b, { limit: 600 });
  while (!run.run(50)) { /* to the end */ }
  const left = side => sides[side].units.map(u => ({ ...u, count: TYPES[u.key].giant ? (b.winner === side ? u.count : 0) : regs[side].filter(x => x.u === u).reduce((n, x) => n + (x.r.gone && b.winner !== side ? 0 : x.r.alive), 0) })).filter(u => u.count > 0);
  const won = b.winner === 0, mine = left(0), theirs = left(1);
  w.settle(e, won, mine, theirs);
  return won;
}

// ---- the three players ----

const PLAYERS = {
  heroes(w, S, say) {
    if (S.trained) return;
    const q = w.options.q, people = Object.fromEntries(Object.entries(q.party).map(([role, pid]) => [role, w.people.find(p => p.pid === pid)]));
    for (const skill of ['command', 'command', 'command', 'prowess', 'prowess', 'prowess']) trainHero(w, 'lord', skill);
    for (const role of ['captain', 'wizard']) while (trainHero(w, role)) {}
    for (const [p, keys] of [[people.lord, ['loose', 'longshafts', 'galling']], [people.captain, ['hardy', 'heavy', 'mail', 'fearsome', 'duelist', 'hardtokill', 'mountain']]]) {
      for (const key of keys) spendHonour(w, p, key);
    }
    while (owed(people.wizard) && learnable(people.wizard).length) learnSpell(w, people.wizard.pid, learnable(people.wizard)[0]);
    S.trained = true;
    say('The three defenders trained and took their places at Ashford.');
  },
  // The court quests, played plainly: only the buttons a player has, one a second or two.
  vassals(w, S, say) {
    const Q = w.options.q, me = w.houses[0], sour = w.vassals.find(v => v.id === Q.sullen);
    S.step = (S.step || 0) + 1;
    if (S.step % 3) return;
    const did = (what, r) => { if (r?.ok) say(`${what}: ${r.text || 'done'}`); else S.why = `${what}: ${r?.text || r?.why}`; };
    if (feastPlan(w, 0).ok) return did('feast', holdFeast(w, 0, []));
    const seat = Object.keys(SEATS).find(k => !seatHolder(w, k));
    if (seat && !sour.council) return did(`seat ${sour.name}`, w.vassalAct(sour, 'seat', seat));
    if (!S.careless && !childHeld(w, sour) && !sour.prison && opinion(w, sour).total < 5 && !S.asked) { S.asked = true; return did('ward', w.vassalAct(sour, 'ward')); }
    for (const v of living(w).sort((a, b) => opinion(w, a).total - opinion(w, b).total)) {
      if (opinion(w, v).total >= 5 && !v.refusing) continue;
      if (me.gold >= 100 && w.time - (v.gifted ?? -1e9) >= 120) return did(`gift to ${v.name}`, w.vassalAct(v, 'gift'));
      if (w.time - (v.honoured ?? -1e9) >= 600) return did(`honour ${v.name}`, w.vassalAct(v, 'honour'));
      if (v.dues > 0) return did(`lighter dues for ${v.name}`, w.vassalAct(v, 'dues-'));
      if (v.levy > 0) return did(`lighter levies for ${v.name}`, w.vassalAct(v, 'levy-'));
    }
  },
  heir(w, S, say) {
    const Q = w.options.q, me = w.houses[0], heir = w.people.find(p => p.pid === Q.heir);
    S.step = (S.step || 0) + 1;
    if (S.step % 3) return;
    const did = (what, r) => { if (r?.ok) say(`${what}: ${r.text || 'done'}`); else S.why = `${what}: ${r?.text || r?.why}`; };
    if (heir && !heir.spouse) return did('match', lesserMatch(w, heir));
    if (Q.done[1] === null && !w.people.some(p => p.alive && p.ward?.by === 0 && !p.ward.forced)) {
      const kid = familyOf(w, Q.house).find(p => fosterBar(w, 0, p) === '');
      if (kid) return did('foster', askFoster(w, kid.pid));
      S.why = `foster: ${familyOf(w, Q.house).map(p => fosterBar(w, 0, p)).filter(x => x !== null).join('; ') || 'no child of theirs'}`;
    }
    if (Q.died === undefined) return;
    if (!S.told) { S.told = true; say(`the old lord is dead; vassals ${living(w).map(v => `${v.name} ${opinion(w, v).total}`).join(', ')}`); }
    if (S.careless) return;
    const confirm = living(w).find(v => v.council && v.oldSeat);
    if (confirm) return did(`confirm ${confirm.name}`, w.vassalAct(confirm, 'seat', confirm.seat));
    if (feastPlan(w, 0).ok) return did('feast', holdFeast(w, 0, []));
    const own = v => opinion(w, v).total - Math.round((v.marks || []).filter(m => m.kind === 'loyalty').reduce((n, m) => n + m.n * Math.max(0, 1 - (w.time - m.at) / m.fade), 0));
    for (const v of living(w).sort((a, b) => own(a) - own(b))) {
      if (own(v) >= 0 && !v.refusing) continue;
      if (me.gold >= 100 && w.time - (v.gifted ?? -1e9) >= 120) return did(`gift to ${v.name}`, w.vassalAct(v, 'gift'));
      if (w.time - (v.honoured ?? -1e9) >= 600) return did(`honour ${v.name}`, w.vassalAct(v, 'honour'));
      if (v.dues > 0) return did(`lighter dues for ${v.name}`, w.vassalAct(v, 'dues-'));
      if (v.levy > 0) return did(`lighter levies for ${v.name}`, w.vassalAct(v, 'levy-'));
    }
  },
  sorcerer(w, S, say) {
    const t = w.home.town, Q = w.options.q, lode = w.byId[Q.lode], mark = w.byId[Q.mark];
    const host = myArmy(w, 'Your host');
    if (host && lode.owner !== 0 && !S.careless) send(w, host, lode);
    if (host && lode.owner !== 0 && S.careless) send(w, host, lode);
    if (t && !t.underAttack) {
      if ((w.wyrd?.[0] || 0) >= 6 || t.buildings.some(b => b.kind === 'academy')) lay(t, 'academy');
      if (built(t, 'academy')) lay(t, 'conclave');
      if (!t.buildings.some(b => b.kind === 'academy')) S.why = `no academy: wyrd ${w.wyrd?.[0]} pop ${t.population} stone ${Math.floor(t.free('stone'))} planks ${Math.floor(t.free('planks'))} iron ${Math.floor(t.free('iron'))} ${t.canPlace('academy', t.keep.x - 55.4, t.keep.z + 22.9).reason}`;
    } else if (t) { S.why = `under attack ${t.underAttack} ${w.pois.filter(p => p.town?.underAttack).map(p => p.name)}`;
      prioritise(t, ['academy', 'conclave']);
    }
    // the player enters the lode once it is theirs and builds a Wyrdstone pit beside the outcrop
    const dig = lode.owner === 0 && lode.town;
    if (dig && !dig.underAttack && !dig.buildings.some(b => b.kind === 'wyrdpit' && b.state !== 'ruined')) {
      const at = dig.wyrdSpot();
      for (let r = 6; at && r <= 16 && !dig.buildings.some(b => b.kind === 'wyrdpit'); r += 2) for (let a = 0; a < Math.PI * 2; a += 0.4) {
        if (dig.place('wyrdpit', at.x + Math.sin(a) * r, at.z + Math.cos(a) * r).ok) { say(`a Wyrdstone pit laid at ${lode.name}`); break; }
      }
    }
    // (the player presses Train a mage: nothing is trained by itself)
    if (!w.people.some(p => p.alive && p.magic && p.side === 0)) for (const q of academiesOf(w, 0)) startTraining(w, q);
    const m = w.people.find(p => p.alive && p.magic && p.side === 0);
    if (m && m.magic.school === 'mage' && !m.magic.training && built(t, 'conclave')) schoolMage(w, m.pid, { p: w.home, kind: 'conclave' });
    if (m && m.magic.school === 'sorcerer') {
      if (owed(m) && !learned(m)) { const k = learnable(m)[0]; if (k) { learnSpell(w, m.pid, k); say(`${m.name} taught ${k}`); } }
      if (learned(m) && !S.out && mark) {
        // muster a host with the sorcerer in it and take it to the enemy
        const regs = t.battle.regs.filter(r => r.side === 0 && !r.gone && !r.T.militia && !r.T.mage);
        let a = myArmy(w, 'Your host');
        if (a && a.at !== w.home) { a = null; }
        if (!a && regs.length) a = w.muster(w.home, regs, { name: 'The sorcerer’s host' });
        if (a && !m.army) board(w, a, m);
        if (a && a.riders.includes(m.pid)) { S.out = a.id; say(`${m.name} marches on ${mark.name} with ${headcount(a.units)} men`); }
      }
      const a = S.out && w.armies.find(x => x.id === S.out && !x.gone);
      if (a && mark.owner !== 0) send(w, a, mark);
    }
  },
  knights(w, S, say) {
    const t = w.home.town, camp = w.byId[w.options.q.camp];
    if (!t || t.hostile) return;
    for (const kind of ['armourer', 'tanner', 'weaponsmith', 'hall', 'stable']) lay(t, kind);
    prioritise(t, ['hall']) || prioritise(t, ['armourer', 'weaponsmith', 'stable', 'tanner']);
    const smith = built(t, 'weaponsmith');
    if (smith && !S.smith) { S.smith = true; if (smith.off.has(4) || t.defaultOff('weaponsmith').has(4)) t.toggleRecipe(smith, 4); if (!t.defaultOff('weaponsmith').has(0)) t.toggleRecipe(smith, 0); }
    const bar = built(t, 'barracks'), hall = built(t, 'hall');
    if (bar && !bar.training && !menOf(w, 'serjeant') && (t.trainCheck('serjeant', bar).n || 0) >= 10) t.train('serjeant', bar);
    if (hall && !hall.training) {
      const want = !menOf(w, 'maa') ? 'maa' : !menOf(w, 'knight') ? 'knight' : null;
      if (want) { const c = t.trainCheck(want, hall); if (c.ok && c.n >= 6) t.train(want, hall); else S.why = `${want}: ${c.reason || c.n}`; }
    }
    if (menOf(w, 'knight') && !S.out && !t.underAttack) {
      const keys = S.careless ? ['knight'] : ['knight', 'maa', 'serjeant', 'sword'];
      const regs = t.battle.regs.filter(r => r.side === 0 && !r.gone && keys.includes(r.T.key));
      const a = w.muster(w.home, regs, { name: 'The knights’ ride' });
      if (a) { S.out = a.id; say(`${headcount(a.units)} men ride for ${camp.name}`); }
    }
    const a = S.out && w.armies.find(x => x.id === S.out && !x.gone);
    if (a && camp.owner === w.bandits) send(w, a, camp);
  },
  north(w, S, say) {
    const Q = w.options.q, gate = gateOf(w);
    let a = myArmy(w, 'The king’s host') || myArmy(w);
    if (!a) {
      // the men who stormed a place stand in it: march them out again
      const from = w.pois.filter(p => (p.homeland || p.beyond) && p.owner === 0 && p.town && !p.town.hostile).map(p => ({ p, regs: p.town.battle.regs.filter(r => r.side === 0 && !r.gone && !r.T.militia && !r.T.mage) }))
        .map(o => ({ ...o, n: o.regs.reduce((k, r) => k + r.alive, 0) })).sort((x, y) => y.n - x.n)[0];
      if (!from?.n) return;
      a = w.muster(from.p, from.regs, { name: 'The king’s host', riders: (from.p.riders || []).slice() });
      if (!a) return;
      say(`the host marches out of ${from.p.name} again: ${headcount(a.units)} men, ${a.riders.length} riders`);
    }
    if (S.careless) { send(w, a, throneOf(w)); return; }
    if (!Q.held) {
      // meet the wave at the Gate
      send(w, a, gate);
      return;
    }
    const hold = [...holds(w)].filter(p => p.owner === w.invader).sort((p, q) => headcount(p.garrison) - headcount(q.garrison))[0];
    const target = holds(w).some(p => p.owner === 0) ? throneOf(w) : hold;
    if (target && target.owner !== 0) { if (S.to !== target.id) { S.to = target.id; say(`the host (${headcount(a.units)}) marches on ${target.name}`); } send(w, a, target); }
  },
};

export async function play(key, { careless = false, minutes = 50 } = {}) {
  const t0 = performance.now();
  const w = await makeTestCampaign(key);
  const made = Math.round((performance.now() - t0) / 1000);
  const start = w.time, log = [], S = { careless };
  let ask = null, watching = null, storm = null;
  const say = text => log.push(`${clock(w.time - start)}  ${text}`);
  w.hooks = new Proxy({
    watching: () => watching,
    ask: e => { ask = e; },
    choice: ev => { ev.choices.at(-1).run?.(); },
    offer: o => o.decline?.(),
    herald: h => say(`[card] ${h.title}`),
  }, { get: (o, k) => (k in o ? o[k] : () => {}) });
  const ticked = [];
  let next = 0, slice = performance.now();
  while (w.time - start < minutes * 60) {
    const fighting = w.pois.some(p => p.town && (p.town.hostile || p.town.underAttack));
    if (w.winner === null) w.update(fighting ? 0.05 : 0.1); else w.time += 0.1;
    if (ask) {
      const e = ask;
      ask = null;
      if (w.encounter === e) {
        const where = e.poi?.name || 'the road', us = headcount(e.army.units);
        if (e.kind === 'assault' && !w.wouldYield(e)) {
          const them = headcount(e.poi.garrison);
          say(`storm ${where}: ${us} against ${them}`);
          const p = e.poi;
          w.storm(e);
          p.town.battle.beginBattle();
          storm = { p, at: w.time, g: {}, clock: 0, name: where };
          if (key === 'north') watching = p;
        } else {
          const o = w.autoOdds(e), led = !careless && e.kind === 'field' && o.them > 100;
          const won = led ? fieldFight(w, e) : w.autoResolve(e);
          say(`fight at ${where}${led ? ' (captain)' : ''}: ${us} against ${o.them} (odds ${Math.round(o.chance * 100)}%): ${won ? 'won' : 'lost'}, ${e.army.gone ? 0 : headcount(e.army.units)} left`);
        }
      }
    }
    if (storm) {
      const p = storm.p, b = p.town?.battle;
      if (!p.town || !p.town.hostile) {
        say(`storm of ${storm.name} ${p.owner === 0 || p.gone ? 'WON' : 'lost'} after ${clock(w.time - storm.at)}`);
        storm = null; watching = null;
      } else {
        if (b.terms) b.acceptTerms();
        if (key === 'north' && (storm.clock -= 0.05) <= 0 && p.town?.hostile) { storm.clock = 2; careful(b, storm.g); }
        if (w.time - storm.at > 1200) { say(`storm of ${storm.name} stalls: pull back`); w.endStorm(p, true); storm = null; watching = null; }
      }
    }
    if (w.time >= next) {
      next = w.time + 1;
      updateQuest(w);
      if (w.winner === null && !storm) PLAYERS[key](w, S, say);
      const v = questView(w);
      v.rows.forEach((r, i) => { if (r.state === 'done' && ticked[i] === undefined) { ticked[i] = Math.round(w.time - start); say(`GOAL ${i + 1} done: ${r.text}`); } });
      if (v.closing || v.lost) { say(v.closing ? `DONE: ${v.closing}` : `LOST: ${v.lost}`); break; }
    }
    // (let the page breathe now and then, so a long run is not taken for a hang)
    if (performance.now() - slice > 4000) { await new Promise(r => setTimeout(r, 0)); slice = performance.now(); }
  }
  const v = questView(w);
  return { key, careless, made, time: Math.round(w.time - start), done: v.done, of: v.of, closed: !!v.closing, lost: v.lost, why: S.why || '', mail: mailIn(w), log, ms: Math.round(performance.now() - t0) };
}
window.QUESTS_PLAY = play;
