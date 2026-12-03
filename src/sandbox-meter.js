// The practice ground's cast read-out: what each cast did, counted by watching one battle's own methods (the battle
// and the spells are not changed: each method is wrapped, on this battle alone). Effects that run on (burning ground,
// a rot, a storm, walls on fire) are counted to the cast that laid them as they happen. Bolts are not casts.
import { FIRE_WOOD, SPELLS } from './spells.js';

export const KEEP = 8;   // casts listed

const live = s => s.alive && !s.gone;
const drop = (before, after) => Math.max(0, Math.max(0, before) - Math.max(0, after));   // (nerve below nothing is nothing)

// list: the casts, newest first (kept by the caller, so a Restart doesn't wipe what you are comparing).
export function meter(b, list) {
  let cur = null, inFire = false, inTrees = false;
  const recent = [];                       // this battle's casts, newest first
  const latest = new Map();                // `${mage's id}:${spell}` → cast
  const alight = new Map();                // what is burning → the cast that set it
  const of = (from, key) => (from?.T?.mage && key ? latest.get(`${from.id}:${key}`) : null) || null;
  const on = (reg, keys) => recent.find(c => keys.includes(c.key) && c.laid.has(reg)) || null;
  const wrap = (name, fn) => { const orig = b[name].bind(b); b[name] = (...args) => fn(orig, ...args); };
  const during = (rec, run) => { const was = cur; cur = rec; try { return run(); } finally { cur = was; } };

  wrap('release', (orig, r) => {
    const k = r.casting?.key;
    if (!k) return orig(r);
    const T = b.magicTally(), last = T.log[T.log.length - 1], target = r.casting.target;
    const rec = {
      key: k, name: b.spellOf(r, k).name, time: b.time, side: r.side, caster: `${r.name} (${r.school})`,
      strength: (b.magic.power ?? 1) * (b.magic.each?.[k] ?? 1), aimed: target.soldiers ? target : null,
      regs: new Set(), laid: new Set(), men: new Set(), dead: new Set(), wounded: new Set(), damage: 0, nerve: 0, wall: 0,
      healed: 0, raised: 0, ownDead: new Set(), ownWounded: new Set(), label: x => b.label(x),
    };
    latest.set(`${r.id}:${k}`, rec);
    recent.unshift(rec);
    during(rec, () => orig(r));
    if (T.log[T.log.length - 1] === last) { recent.splice(recent.indexOf(rec), 1); return; }   // (he thought better of it)
    if (recent.length > 60) recent.pop();
    list.unshift(rec);
    list.length = Math.min(list.length, KEEP);
    // What it left behind is its own.
    for (const m of b.missiles) if (m.from === r && m.kind === k) m.rec ||= rec;
    for (const z of b.zones) if (z.from === r && z.k === k) {
      z.rec ||= rec;
      if (k === 'sanctuary' || k === 'hallowed') for (const s of b.soldiersIn(z)) if (s.reg.side === r.side) { rec.men.add(s); rec.regs.add(s.reg); }
    }
    for (const w of b.renews) w.rec ||= rec;
  });

  wrap('hurt', (orig, t, dmg, by, cause, how) => {
    // (blows between men of one side are Madness: the mad turn on their neighbour, and the neighbour strikes back)
    const mad = !cause && by && by.side === t.reg.side && (by.mad || t.reg.mad) ? on(by, ['madness']) || on(t.reg, ['madness']) : null;
    let rec = cur || of(by, cause) || mad;
    if (cause === 'bolt') rec = null;
    if (!rec || !t.alive) return orig(t, dmg, by, cause, how);
    if (inFire) cur = rec;   // (the fear that follows these wounds is this cast's too)
    const hp = t.hp, nerve = t.reg.morale;
    orig(t, dmg, by, cause, how);
    const taken = Math.max(0, hp - Math.max(0, t.hp)), own = t.reg.side === rec.side && rec.key !== 'madness';
    rec.men.add(t);
    rec.regs.add(t.reg);
    if (!t.alive) (own ? rec.ownDead : rec.dead).add(t);
    else if (taken > 0.01) (own ? rec.ownWounded : rec.wounded).add(t);
    rec.damage += t.alive ? taken : hp;
    if (!own) rec.nerve += drop(nerve, t.reg.morale);
  });

  const nerveOn = (rec, o, run) => {
    const before = o.morale;
    const out = run();
    if (rec && o.side !== rec.side) { rec.nerve += drop(before, o.morale); rec.regs.add(o); }
    return out;
  };
  wrap('daunt', (orig, o, by) => nerveOn(cur, o, () => orig(o, by)));
  wrap('terrify', (orig, r, o, S) => nerveOn(cur, o, () => orig(r, o, S)));
  // (a fear that goes on eating is the latest Dread's or Terror's on that regiment)
  wrap('nerveBite', (orig, o, by) => nerveOn(cur && (cur.key === 'dread' || cur.key === 'terror') ? cur : on(o, ['dread', 'terror']), o, () => orig(o, by)));

  wrap('touch', (orig, r, o, S, part) => {
    const rec = cur;
    if (!rec) return orig(r, o, S, part);
    rec.regs.add(o);
    rec.laid.add(o);
    const n = rec.men.size + rec.raised, hp = o.soldiers.map(s => (live(s) ? s.hp : null));
    orig(r, o, S, part);
    if (SPELLS[rec.key].fx?.includes('heal')) for (const [i, s] of o.soldiers.entries()) if (hp[i] !== null && s.hp > hp[i]) rec.healed += s.hp - hp[i];
    // A spell on the whole regiment catches everyone in it.
    if (rec.men.size + rec.raised === n && !['mend', 'raise', 'wither', 'rot', 'renew', 'chill', 'strike', 'chain'].includes(rec.key)) for (const s of o.soldiers) if (live(s)) rec.men.add(s);
  });
  // (an ice wall catches those it rises among: they are chilled)
  wrap('setHex', (orig, o, k, ...rest) => {
    if (cur?.key === 'icewall') { cur.regs.add(o); for (const s of o.soldiers) if (live(s)) cur.men.add(s); }
    return orig(o, k, ...rest);
  });
  wrap('pickMen', (orig, ...args) => { const out = orig(...args); if (cur) for (const s of out) cur.men.add(s); return out; });
  wrap('knockDown', (orig, s, secs) => { if (cur) { cur.men.add(s); cur.regs.add(s.reg); } return orig(s, secs); });
  wrap('stand', (orig, s) => { orig(s); if (cur) { cur.raised++; cur.men.add(s); } });

  wrap('burst', (orig, m) => {
    const rec = m.rec || of(m.from, m.kind), fires = new Set(b.spellFires);
    during(rec, () => orig(m));
    for (const f of b.spellFires) if (!fires.has(f)) f.rec = rec;
  });
  for (const name of ['updateSpellFires', 'updateWithers']) {
    wrap(name, orig => { inFire = true; try { return during(null, () => orig()); } finally { inFire = false; } });
  }
  wrap('updateTrees', (orig, dt) => {
    const renews = b.renews.filter(w => w.rec).map(w => ({ rec: w.rec, hp: w.men.map(s => [s, s.hp]) }));
    inTrees = true;
    try { during(null, () => orig(dt)); } finally { inTrees = false; }
    for (const w of renews) for (const [s, hp] of w.hp) if (s.alive && s.hp > hp) w.rec.healed += s.hp - hp;
  });
  // (a storm, a blizzard or a quake going on says whose it is by the circle it looks in)
  wrap('within', (orig, z, fn, spare) => { if (inTrees && z.rec) cur = z.rec; return orig(z, fn, spare); });

  wrap('setAlight', (orig, things) => { if (cur) for (const t of things) if (t.material !== 'stone') alight.set(t, cur); return orig(things); });
  wrap('batter', (orig, thing, dmg) => {
    const rec = inTrees && dmg === FIRE_WOOD.hp * 0.5 ? alight.get(thing) : cur;
    const hp = () => (thing.engine ? thing.engine.hp : thing.hp), before = hp();
    orig(thing, dmg);
    if (rec) rec.wall += Math.max(0, before - Math.max(0, hp()));
  });
}

// ---- the lines ----

const n = v => Math.round(v);
const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

function targetOf(c) {
  if (c.aimed) return c.label(c.aimed);
  const hit = [...c.regs].filter(r => (SPELLS[c.key].kind === 'aid') === (r.side === c.side));
  if (hit.length) return hit.slice(0, 2).map(r => c.label(r)).join(', ') + (hit.length > 2 ? ` +${hit.length - 2}` : '');
  return c.wall ? 'the wall' : 'the ground';
}

// One cast in words: what the panel shows.
export function castWords(c) {
  // (a spell for your own side says what it did for them; the rest say all six, noughts too)
  const harm = SPELLS[c.key].kind !== 'aid' || c.damage > 0;
  const bits = [`caught ${c.men.size}`, ...(harm ? [`killed ${c.dead.size}`, `hurt ${[...c.wounded].filter(s => s.alive).length}`, `damage ${n(c.damage)}`, `nerve ${n(c.nerve) ? '−' : ''}${n(c.nerve)}`, `wall ${n(c.wall)}`] : [])];
  if (c.healed >= 1) bits.push(`healed ${n(c.healed)}`);
  if (c.raised) bits.push(`raised ${c.raised}`);
  const own = c.ownDead.size + [...c.ownWounded].filter(s => s.alive).length;
  if (own) bits.push(`own side: ${c.ownDead.size} killed, ${own - c.ownDead.size} hurt`);
  return { head: `${c.name}${Math.abs(c.strength - 1) > 1e-6 ? ` ×${+c.strength.toFixed(2)}` : ''}`, who: `${clock(c.time)} · ${c.side ? 'Red ' : ''}${c.caster} → ${targetOf(c)}`, did: bits.join(' · ') };
}

export function castList(list) {
  if (!list.length) return '<small>No casts yet. Pick a mage, press a spell, click a target.</small>';
  return list.map(c => { const w = castWords(c); return `<div class="cast"><b>${w.head}</b> <small>${w.who}</small><div>${w.did}</div></div>`; }).join('');
}
