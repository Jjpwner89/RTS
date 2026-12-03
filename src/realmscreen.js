// The sheet behind your lord's four doors (the approved mock-ups, tools/mockups/screens.html: realm, holdings, people,
// houses), opened by a door beside your lord (or Tab). One sheet down the left, the thing you picked beside it, the map
// still showing. This file holds the sheet itself and the Realm door; the other doors are in sheet/holdings.js,
// sheet/people.js and sheet/houses.js, a mage's page in spellpage.js, the skill tree in honoursheet.js.
// Actions here are the same ones the map's cards use (world.vassalAct, supply.js, diplomacy.js act).
import { courtHonour } from './world/lordsheet.js';
import { homelandLine, inHomeland } from './world/homeland.js';
import { charterOf, charterText, chartersAt, nextRank } from './world/charters.js';
import { arrierePlan, musterPlace, banState, isLevy } from './world/arriere.js';
import { armedIn, rosterOf, nameOf as armedName } from './world/ban.js';
import { musterRows } from './world/muster.js';
import { eyesOnYou, minutes as eyeMinutes, pounceOf } from './world/pounce.js';
import { FACTIONS, headcount, seenAs } from './world/world.js';
import { TYPES } from './battle.js';
import { armsCount, DRILLED, ELITE, TAXES } from './economy.js';
import { living, holdingsOf, opinion, outlook, powerOf, factionView, yourMen, seatHolder, seatPower, seatRival,
  moodWord as vassalWord, WANTS, KNACKS, SEATS, claimant, kingGift } from './world/vassals.js';
import { wagesOf } from './world/treasury.js';
import { wage } from './world/companies.js';
import { runCheck, runLoad, sendRun, loadText } from './world/supply.js';
import { KINDS } from './world/realm.js';
import { VASSAL_TRIBUTE, houseOpinion } from './world/diplomacy.js';
import { married, lordOf, heirOf, personOf, toldYears, lifeWord } from './world/people.js';
import { opinionOf } from './world/opinion.js';
import { ROAD_UPKEEP, DECREES, decreed, decreeCheck, toggleDecree, canDecree } from './world/decrees.js';
import { northState } from './world/goals.js';
import { waveHosts, nextWords } from './world/north.js';
import { claimShows, claimRows, pressed, canPress } from './world/crown.js';
import { trialOffer } from './world/trial.js';
import { unlocked } from './ui/unlocks.js';
import { MusterSheet } from './mustersheet.js';
import { openHonours } from './honoursheet.js';
import { magePage, mageClick } from './spellpage.js';
import { holdings } from './sheet/holdings.js';
import { people } from './sheet/people.js';
import { plotCardPart } from './sheet/plot.js';
import { houses } from './sheet/houses.js';
import { ico, num, also, esc, fig, signed, plural, cap, clock, face, houseFace, mark, row, op, plain, btn, tag, heading, h5, menuRow, skillsRow, lordTraitTags, bigFace } from './sheet/parts.js';

const STUCK = /^(No workers|No haulers|Waiting for|Yard full|Store full|Deposit worked out|Game hunted out|No trees left|Nothing left)/;
export const townMood = m => m >= 80 ? 'Joyful' : m >= 62 ? 'Content' : m >= 45 ? 'Settled' : m >= 30 ? 'Uneasy' : m >= 18 ? 'Unhappy' : 'Miserable';
// The doors: the same four as beside your lord (ui/campaignhud.js). 'villages' is the Holdings door.
const DOORS = [['realm', 'Realm'], ['villages', 'Holdings'], ['people', 'People'], ['houses', 'Houses']];
// Your places' pictures on a line.
export const placeIcon = (w, p) => (p === w.home ? 'keep' : { castle: 'castle', crown: 'crown', market: 'market', abbey: 'monastery', pass: 'pass', quarry: 'quarry', warcamp: 'warcamp' }[p.kind] || 'village');
export const aKind = p => { const k = (KINDS[p.kind]?.name || 'village').toLowerCase(); return `${/^[aeiou]/.test(k) ? 'an' : 'a'} ${k}`; };

// One of your places, measured. A vassal's place is measured from its tally.
export function villageRow(w, p) {
  const t = p.town, v = p.vassal ? w.vassals.find(o => o.id === p.vassal) : null;
  if (!t) {
    const e = p.eco, s = e?.stock || {}, pop = e?.pop ?? 0;
    return { p, v, pop, meals: (s.food || 0) + (s.bread || 0), food: pop ? ((s.food || 0) + (s.bread || 0)) / pop : 0, wood: s.wood || 0, stone: s.stone || 0, iron: s.iron || 0,
      arms: armsCount(s), stock: s, men: headcount(p.garrison || []), tax: 0, mood: v ? opinion(w, v).total : 0, trouble: vassalTrouble(w, v) };
  }
  const stores = t.stores();
  const meals = stores.reduce((n, b) => n + (b.store.food || 0) + (b.store.bread || 0), 0);
  const s = t.stock, rate = t.settlers();
  const stuck = t.buildings.filter(b => b.state === 'active' && STUCK.test(b.status || ''));
  const men = t.battle.regs.filter(r => r.side === 0 && !r.gone).reduce((n, r) => n + r.alive, 0) + headcount(p.garrison || []);
  const trouble = [];
  if (t.underAttack || t.hostile) trouble.push(['Under attack', 5]);
  if (t.revolt) trouble.push(['In revolt', 5]);
  if (t.starving) trouble.push(['Hungry', 4]);
  if (t.cold) trouble.push(['Cold hearths', 3]);
  if (t.mood < 30) trouble.push([townMood(t.mood), 3]);
  if (stuck.length) trouble.push([`${stuck.length} stuck: ${[...new Set(stuck.map(b => b.status.replace(/:.*/, '')))].slice(0, 2).join(', ')}`, 2]);
  if (t.population >= t.housing) trouble.push(['No room', 1]);
  return {
    p, v, t, pop: t.population, room: t.housing, newcomers: rate.rate, newWhy: rate.block, mood: t.mood,
    meals, food: t.population ? meals / t.population : 0, wood: t.goodCount('wood').spend, stone: t.goodCount('stone').spend, iron: t.goodCount('iron').spend,
    arms: armsCount(s), stock: s, vets: t.veterans().length, men, tax: w.taxOf(p) * 60, governor: t.governor !== false, trouble,
  };
}

function vassalTrouble(w, v) {
  if (!v) return [];
  const out = [], o = outlook(w, v);
  if (v.refusing) out.push(['Refusing dues', 4]);
  if (w.faction?.members.includes(v.id)) out.push(['In a faction', 4]);
  if (v.feud) out.push(['Feuding', 2]);
  if (o.warn) out.push([o.warn, 2]);
  return out;
}

// Brings `el`'s children in line with `to`'s, changing only the text, attributes and nodes that differ (`el`'s own
// attributes are left alone), so hover, tooltips and scroll stay put.
function patch(el, to) {
  const was = [...el.childNodes], now = [...to.childNodes];
  now.forEach((n, i) => {
    const o = was[i];
    if (!o) el.appendChild(n);
    else if (o.nodeType !== n.nodeType || o.nodeName !== n.nodeName) el.replaceChild(n, o);
    else if (o.nodeType !== Node.ELEMENT_NODE) { if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue; }
    else {
      // (a title lifted into the tooltip stays lifted: ui/tooltip.js puts it back)
      const held = o.dataset.tipHeld;
      for (const a of [...o.attributes]) if (!n.hasAttribute(a.name) && !(held && a.name === 'data-tip-held')) o.removeAttribute(a.name);
      for (const a of n.attributes) if (!(held && a.name === 'title') && o.getAttribute(a.name) !== a.value) o.setAttribute(a.name, a.value);
      patch(o, n);
    }
  });
  for (const o of was.slice(now.length)) o.remove();
}

// Your gold a minute as the game plans it (vassals' dues are measured from what they pay: RealmScreen.money).
export function moneyOf(w) {
  const towns = w.pois.filter(p => p.owner === 0 && p.town && !p.vassal && !p.town.hostile);
  const taxes = towns.reduce((n, p) => n + w.taxOf(p) * 60, 0);
  const pay = wagesOf(w, 0), elites = pay.gold, paidMen = pay.men;
  const hired = (w.companies || []).filter(c => c.employer === 0 && !c.gone);
  const wages = hired.reduce((n, c) => n + wage(c), 0);
  const roads = decreed(w, 'roads') ? ROAD_UPKEEP * 60 : 0;
  const tribute = FACTIONS.filter(h => w.dip?.[h.index]?.vassal && h.alive && h.gold > 0).length * VASSAL_TRIBUTE;
  return { towns, taxes, elites, paidMen, hired, wages, roads, tribute, planned: taxes + tribute - elites - wages - roads };
}

// Your men under arms, sorted into what they are.
export function underArms(w) {
  const out = { levies: {}, drilled: {}, guard: 0, guardArmour: '', maa: 0, knights: 0, hired: 0 };
  const add = (key, n, u) => {
    if (!n) return;
    if (key === 'household') { out.guard += n; out.guardArmour ||= u.armour; }
    else if (key === 'knight') out.knights += n;
    else if (TYPES[key]?.merc) out.hired += n;
    else if (ELITE[key] || u.elite) out.maa += n;
    else if (DRILLED[key]) out.drilled[key] = (out.drilled[key] || 0) + n;
    else if (!TYPES[key]?.lone) out.levies[key] = (out.levies[key] || 0) + n;
  };
  for (const p of w.pois) {
    if (p.owner !== 0 || p.vassal) continue;
    if (p.town) for (const r of p.town.garrison()) add(r.T.key, r.alive, r);
    for (const u of p.garrison || []) add(u.key, u.count, u);
  }
  for (const a of w.armies) if (a.side === 0 && !a.gone && !a.wagon) for (const u of a.units) if (u.vas === undefined && !isLevy(u)) add(u.key, u.count, u);
  return out;
}
const SHORT = { spear: 'spears', sword: 'swords', archer: 'bows', crossbow: 'crossbows', serjeant: 'serjeants', yeoman: 'yeomen', militia: 'militia', lightcav: 'light horse', cav: 'horse' };

export class RealmScreen {
  // hooks: enter(place), find(place, building), select(place or army), visit(place), muster(opts), press(), trial(h),
  // flash(text, good), frame(a, b, from) to bring two places into the open part of the map.
  constructor(world, hooks) {
    this.w = world;
    this.hooks = hooks;
    this.tab = 'realm';
    this.part = null;          // Realm: the part opened beside the sheet
    this.pick = undefined;     // People: whose card is beside (undefined: the one who most needs you; null: none)
    this.house = undefined;    // Houses: likewise
    this.hview = 'summary';
    this.hpick = null;
    this.sort = null;
    this.run = { from: null, to: null, mode: 'basket', basket: 'basics', part: 0.5, good: null, amount: null, fam: false };
    this.page = null;          // a mage's page over the sheet: { pid }
    this.menu = null;          // the opened list of actions
    this.confirm = null;       // an act waiting for a second click
    this.folds = new Set();    // folds opened (a ban, a house's lines, workshops)
    this.ledger = [];          // the purse, dues, food and purses every ten seconds, for the figures that move
    RealmScreen.shown = this;  // the one screen, for checks()
    this.el = document.createElement('aside');
    this.el.id = 'realm';
    this.el.className = 'kit sheetkit';
    this.el.hidden = true;
    document.body.appendChild(this.el);
    this.el.addEventListener('click', e => this.click(e));
    // Never redrawn under a pressed button, or the press would land on a replaced one.
    this.el.addEventListener('pointerdown', () => { this.pressed = true; });
    addEventListener('pointerup', () => { this.pressed = false; });
    // Esc shuts what is open on top first: a list of actions, then a page.
    addEventListener('keydown', e => {
      if (e.key !== 'Escape' || !this.open || !(this.menu || this.page || this.plot)) return;
      e.escUsed = true; e.stopImmediatePropagation();
      if (this.menu) this.menu = this.confirm = null; else if (this.shaping) this.shaping = null; else if (this.page) this.page = null; else this.plot = null;
      this.update(true);
    }, true);
    this.at = 0;
  }

  get open() { return !this.el.hidden; }

  // A card asking for an answer (a charter, an offer, a small matter, how a fight went) is never covered (ui/stack.js):
  // the doors wait until it is answered, and an open sheet stands aside for it (ui/kit.css). checks() draws the sheet
  // under any card.
  cardUp() { return !window.checking && !!document.querySelector('#prompt.open, #result.open'); }

  // show('realm' | 'villages' | 'people' | 'houses', what). Older names of the same places still open them.
  show(tab, arg) {
    if (this.cardUp()) return this.hooks.flash?.('Answer the card first.', false);
    if (tab === 'supplies') tab = 'villages';
    if (tab === 'council' || tab === 'treasury') { this.part = tab === 'council' ? 'council' : 'purse'; tab = 'realm'; }
    if (tab) this.tab = tab;
    if (tab === 'people' && arg !== undefined) this.pick = arg;
    if (tab === 'houses' && arg !== undefined) this.house = arg;
    this.page = this.menu = this.confirm = this.feast = this.shaping = this.plot = null;
    this.el.hidden = false;
    this.at = 0;
    this.update(true);
  }
  // A mage's own page, from the Academy's list or their regiment; their card instead while they have no page (held).
  showMage(pid) {
    this.show('people', pid);
    if (this.cardUp()) return;
    const m = this.w.people.find(o => o.pid === pid);
    if (m?.magic && m.alive && m.side === 0 && !m.hold && !m.magic.north) { this.page = { pid }; this.update(true); }
  }
  // A great house, from its card on the map ("and N more").
  showHouse(h) { this.show('houses', h); }
  // A vassal's card, by their vassal number (the People door picks people by pid).
  showVassal(id) {
    const v = this.w.vassals.find(o => o.id === id);
    if (!v) console.warn(`[realm] no vassal ${id} to show`);
    this.show('people', v ? v.pid : undefined);
  }
  hide() { this.el.hidden = true; this.confirm = this.menu = this.page = this.shaping = null; this.road(); }
  toggle() { if (this.open) this.hide(); else this.show(); }
  // What a dealing did: a refusal always says why (world.vassalAct warns in the console).
  say(r) { if (r?.ok) { if (r.text) this.hooks.flash?.(r.text, true); } else this.hooks.flash?.(r?.text || r?.why || 'That cannot be done now.', false); }
  refuse(why) { console.warn(`[realm] ${why}`); this.hooks.flash?.(why, false); this.update(true); }
  // An act that asks twice: false the first time (and the line turns into the question).
  sure(key) {
    if (this.confirm !== key) { this.confirm = key; return false; }
    this.confirm = null;
    return true;
  }
  fold(key) { if (!this.folds.delete(key)) this.folds.add(key); }

  // The village of yours best able to spare `what` for `to` (most of it in store), or null.
  giver(to, what = 'all') {
    const w = this.w, dest = w.byId[to], load = p => Object.values(runLoad(p, what, false).goods).reduce((n, k) => n + k, 0);
    return w.pois.filter(p => p.owner === 0 && p.town && !p.vassal && p !== dest && runCheck(w, p, dest, what, false).ok)
      .sort((a, b) => load(b) - load(a))[0] || null;
  }

  click(e) {
    const b = e.target.closest('[data-act]');
    // A click elsewhere on the sheet shuts an opened list.
    if (this.menu && !e.target.closest('.menu') && b?.dataset.act !== `menu:${this.menu}`) { this.menu = this.confirm = null; if (!b) return this.update(true); }
    if (!b || b.disabled) return;
    const [act, ...a] = b.dataset.act.split(':'), w = this.w, [id] = a;
    if (act === 'close') return this.hide();
    if (act === 'tab') { this.tab = id; this.menu = this.confirm = this.feast = this.page = this.shaping = this.plot = null; return this.update(true); }
    if (act === 'menu') { this.menu = this.menu === a.join(':') ? null : a.join(':'); this.confirm = null; return this.update(true); }
    if (act === 'cancel') { this.confirm = null; return this.update(true); }
    if (act === 'fold') { this.fold(a.join(':')); return this.update(true); }
    if (act === 'go') { this.hide(); return this.hooks.enter(w.byId[id]); }
    if (act === 'map') { this.hide(); return this.hooks.select(w.byId[id]); }
    if (act === 'army') { const o = w.armies.find(q => q.id === +id && !q.gone); if (!o) return this.refuse('That army is no longer on the map.'); this.hide(); return this.hooks.select(o); }
    if (act === 'visit') { this.hide(); return this.hooks.visit?.(w.byId[id]); }
    if (act === 'honours') return openHonours(w, +id);
    // pick:<vassal number> from anywhere; who:<pid> for anyone; house:<index> for a great house.
    if (act === 'pick') { const v = w.vassals.find(o => o.id === +id); return this.show('people', v?.pid); }
    if (act === 'who') { this.why = this.others = false; return this.show('people', +id); }
    if (act === 'house') { this.why = false; return this.show('houses', +id); }
    if (act === 'mage') { this.page = { pid: +id }; this.menu = this.shaping = null; return this.update(true); }
    if (act === 'back-page') { this.page = this.shaping = null; return this.update(true); }
    if (mageClick(this, act, a)) return this.update(true);
    if (this.realmClick(act, a)) return;
    if (this.holdingsClick(act, a)) return;
    if (this.peopleClick(act, a)) return;
    if (this.housesClick(act, a)) return;
    console.warn(`[realm] no such act: ${b.dataset.act}`);
  }

  // The purse, what vassals have paid, food and purses, every ten seconds of game time, two minutes kept.
  sample() {
    const w = this.w, L = this.ledger, last = L.at(-1);
    if (last && w.time < last.t) L.length = 0;
    if (L.length && w.time - L.at(-1).t < 10) return;
    const meals = {}, purses = {};
    for (const p of w.pois) if (p.owner === 0) meals[p.id] = p.town ? p.town.stores().reduce((n, b) => n + (b.store.food || 0) + (b.store.bread || 0), 0) : (p.eco?.stock?.food || 0) + (p.eco?.stock?.bread || 0);
    for (const v of w.vassals) purses[`v${v.id}`] = v.gold || 0;
    for (const H of FACTIONS.slice(1, w.bandits)) purses[`h${H.index}`] = H.gold || 0;
    L.push({ t: w.time, gold: FACTIONS[0].gold, paid: w.vassals.reduce((n, v) => n + (v.paid || 0), 0), meals, purses });
    if (L.length > 13) L.shift();
  }
  // How a figure of the ledger has moved, a minute; null until twenty seconds have been watched.
  rate(of) {
    const L = this.ledger;
    if (L.length < 3) return null;
    const read = typeof of === 'function' ? of : s => s[of], a = read(L[0]), b = read(L.at(-1));
    if (a === undefined || b === undefined) return null;
    return (b - a) / Math.max(1, L.at(-1).t - L[0].t) * 60;
  }
  money() {
    const m = moneyOf(this.w), dues = this.rate('paid');
    return { ...m, dues, net: m.planned + (dues || 0), observed: this.rate('gold') };
  }
  // "+9" after a figure, or nothing.
  gain(n) { const r = n === null || n === undefined ? 0 : Math.round(n); return r ? `<span class="${r > 0 ? 'up' : 'down'}">${signed(r)}</span>` : ''; }

  // Redrawn about once a second while open.
  update(now = false) {
    this.sample();
    if (!this.open) return;
    const t = performance.now();
    if (!now && (t - this.at < 1000 || this.pressed)) return this.road();
    this.at = t;
    const w = this.w;
    // A door shows once what is behind it has arrived (ui/unlocks.js): before the rank of Lord, only your people.
    const early = !unlocked(w, 'realm'), may = k => (early ? k === 'people' : k === 'houses' ? unlocked(w, 'tab:houses') : true);
    if (!may(this.tab)) this.tab = early ? 'people' : 'realm';
    const doors = `<div class="tabs doors">${DOORS.map(([k, name]) => `<button class="btn${this.tab === k ? ' on' : ''}" data-act="tab:${k}" data-tab="${k}"${may(k) ? '' : ` disabled data-why="${early ? 'From the rank of Lord' : 'Once you have found a great house'}"`}>${name}</button>`).join('')}</div>`;
    const html = this.page ? magePage(this, this.page.pid) : this[`sheet_${this.tab}`](doors);
    if (html !== this.html) {
      this.html = html;
      const next = document.createElement('aside');
      next.innerHTML = html;
      patch(this.el, next);
    }
    this.fit();
    this.road();
  }

  // An opened list stays on the screen and is not cut off by the panel it hangs from: under its button, or over it
  // where there is more room above, and set over at the screen's edge. (A panel's shadow filter makes it the box its
  // own fixed children are placed in, so the sums are from the panel's inner corner.)
  fit() {
    for (const m of this.el.querySelectorAll('.menu')) {
      const host = m.parentElement.getBoundingClientRect(), z = host.width / (m.parentElement.offsetWidth || 1) || 1;
      const panel = m.closest('.panel'), box = panel.getBoundingClientRect(), edge = panel.clientLeft;
      const below = innerHeight - host.bottom - 14, above = host.top - 14, tall = m.scrollHeight * z;
      const up = tall > below && below < 240 && above > below;   // (under its button, scrolling, while there is room for a few lines)
      const left = Math.min(host.left, innerWidth - 8 - m.offsetWidth * z);
      const css = `left:${Math.round((left - box.left) / z - edge)}px;${up ? `bottom:${Math.round((box.bottom - host.top + 4) / z - edge)}px` : `top:${Math.round((host.bottom + 4 - box.top) / z - edge)}px`};max-height:${Math.round((up ? above : below) / z)}px`;
      if (m.getAttribute('style') !== css) m.setAttribute('style', css);
    }
  }

  // The standard sheet down the left, and what is beside it.
  down(doors, inner, beside = '', width = 400) {
    return `<div class="panel sheet">${doors}<div class="scroll">${inner}</div></div>${beside ? `<div class="panel beside" style="width:${width}px"><div class="scroll">${beside}</div></div>` : ''}`;
  }

  // ---- Realm: one line for each part; a click opens that part beside the sheet ----

  sheet_realm(doors) {
    const w = this.w, me = lordOf(w, 0), heir = heirOf(w, 0);
    const heirWords = heir ? `heir: <span class="link" data-act="who:${heir.pid}">${esc(heir.name.split(' ')[0])}, ${toldYears(w, heir) ?? lifeWord(w, heir)}</span>` : '<span class="bad" title="If you fall, a cousin from the cadet line will come, a stranger to all">no heir of your blood</span>';
    const age = me ? toldYears(w, me) : null;
    const charters = charterOf(w, 0).map(C => tag(esc(C.name), '', charterText(C.key))).join('');
    const traits = me && unlocked(w, 'lordsheet') ? lordTraitTags(w, me) : '';
    const head = me ? `<div class="lordhead">${bigFace(w, me, ` data-act="who:${me.pid}" title="Your card"`)}<div class="grow"><h4>${esc(me.name)}</h4><p class="sub">${esc(w.crowned ? 'King' : w.rank)}${age ? ` · ${age} years` : ''} · ${heirWords}</p>
      <div class="skillline">${unlocked(w, 'lordsheet') ? skillsRow(w, me) : ''}</div>${traits || charters ? `<div class="tags">${traits}${charters}</div>` : ''}</div></div>` : '';
    const counsel = unlocked(w, 'tab:council') ? this.counsel().filter(c => seatHolder(w, c.seat)) : [];
    const fv = factionView(w);
    const faction = fv.F && fv.members.length ? [{ cls: 'red', short: `${plural(fv.members.length, 'vassal')} in a faction against you`, text: this.factionWords(fv), btn: ['part:vassals', 'See them'] }]
      : fv.close.length >= 2 ? [{ cls: 'amb', short: `${fv.close.map(v => v.name).join(', ')} near to banding together`, text: 'An opinion of −10 or worse makes a faction', btn: ['part:vassals', 'See them'] }] : [];
    const says = [...faction, ...counsel];
    const advice = says.length ? `${h5('Your council says')}${says.map(c => `<div class="item ${c.cls || 'ink'}"><b title="${esc(c.text)}">${esc(c.short)}</b>${c.btn ? btn(c.btn[0], esc(c.btn[1])) : ''}</div>`).join('')}` : '';
    const line = (key, icon, title, sub, figure = '', tip = '') => row({ lead: mark(icon), title, sub, end: figure === '' ? '' : plain(figure), act: `part:${key}`, on: this.part === key, tip });
    const claim = claimShows(w), north = northState(w);
    const rows = claim ? claimRows(w) : [], backing = rows.filter(r => r.stand === 'backs' || r.stand === 'broken').length;
    const money = this.money(), seats = Object.keys(SEATS), filled = seats.filter(k => seatHolder(w, k)).length;
    const army = this.armyFigures();
    const vs = living(w), sworn = FACTIONS.filter(h => w.sworn?.(h.index));
    const lines = [
      north ? line('crown', 'invader', 'The north', inHomeland(w) ? 'beyond the Gate' : `${north.camps} of ${north.campsOf} war camps stand`)
        : claim ? line('crown', 'crown', 'The crown', pressed(w) ? 'houses backing you or broken' : 'houses that back your claim', `${backing}${also(rows.length)}`) : '',
      line('purse', 'gold', 'The purse', `${fig(FACTIONS[0].gold)} gold`, signed(money.net), 'Gold a minute'),
      unlocked(w, 'tab:council') ? line('council', 'chronicle', 'The council', 'seats filled', `${filled}${also(seats.length)}`) : '',
      line('army', 'shields', 'The army', 'under arms, and on call', `${fig(army.own)}${army.all > army.own ? also(fig(army.all)) : ''}`),
      vs.length || sworn.length || w.vassals.some(v => v.prison && !v.gone) ? line('vassals', 'people', 'Vassals', this.vassalSummary(vs, sworn), vs.length + sworn.length) : '',
      canDecree(w) ? line('decrees', 'flag', 'Royal decrees', Object.keys(DECREES).filter(k => decreed(w, k)).map(k => DECREES[k].name).join(', ') || 'none in force') : '',
    ].join('');
    const held = w.pois.filter(p => p.owner === 0).sort((a, b) => (b === w.home) - (a === w.home) || !!a.vassal - !!b.vassal);
    const all = this.folds.has('places'), shown = all ? held : held.slice(0, 3);
    const places = shown.map(p => {
      const v = p.vassal ? w.vassals.find(o => o.id === p.vassal) : null;
      const pop = Math.round(p.town ? p.town.population : p.eco?.pop || 0);
      const gold = p.town && !v ? Math.round(w.taxOf(p) * 60) : null;
      return row({ lead: v ? face(w, personOf(w, v.pid), `${v.name} holds it`) : mark(placeIcon(w, p)), title: esc(p.name),
        sub: v ? `${esc(v.name)} holds it` : `${p === w.home ? 'your seat' : aKind(p)} · ${pop} people`,
        end: gold === null ? '' : plain(signed(gold), 'Gold a minute to you'), act: `part:place:${p.id}`, on: this.part === `place:${p.id}` });
    }).join('') + (held.length > 3 ? `<button class="more" data-act="fold:places">${all ? 'Fewer' : `and ${held.length - 3} more`}</button>` : '');
    const inner = `${head}${this.rankLine()}${advice}${h5('Your realm')}${lines}${h5('What you hold')}${places}`;
    return this.down(doors, inner, this.part ? this.realmPart() : '');
  }

  // How far to the next rank, or to the crown.
  rankLine() {
    const w = this.w;
    if (w.crowned) return '';
    const bar = (to, at, of, words, tip) => `<div class="bar-line" title="${esc(tip)}"><span class="to">To ${to}</span><div class="track"><i style="width:${Math.round(Math.min(1, at / Math.max(1, of)) * 100)}%"></i></div><span>${words}</span></div>`;
    const need = { Reeve: ['Lord', 2], Lord: ['Count', 5], Count: ['Duke', 11] }[w.rank];
    const next = nextRank(w, 0), charter = next ? `\nAt ${next}, one of these charters: ${chartersAt(next).map(C => `${C.name} (${charterText(C.key)})`).join('; ')}` : '';
    const n = w.pois.filter(p => p.owner === 0).length;
    if (need) return bar(need[0], n, need[1], `${n} of ${need[1]} places`, `${plural(need[1] - n, 'more place')} makes you ${need[0]}.${charter}`);
    const rows = claimRows(w), done = rows.filter(r => r.stand === 'backs' || r.stand === 'broken').length;
    return bar('King', done, rows.length, `${done} of ${rows.length} houses`, 'Houses backing your claim, or broken');
  }

  vassalSummary(vs, sworn) {
    const w = this.w, groups = {};
    for (const v of vs) { const k = vassalWord(opinion(w, v).total); groups[k] = (groups[k] || 0) + 1; }
    const words = ['Devoted', 'Loyal', 'Content', 'Wary', 'Resentful', 'Defiant'].filter(k => groups[k]).map(k => `${groups[k]} ${k.toLowerCase()}`);
    if (sworn.length) words.push(`${plural(sworn.length, 'house')} sworn`);
    const jail = w.vassals.filter(v => v.prison && !v.gone).length;
    if (jail) words.push(`${jail} in your dungeon`);
    return words.join(', ') || 'none yet';
  }

  factionWords(fv) {
    const w = this.w, risk = fv.men / Math.max(1, fv.yours), king = fv.members.length >= 2 && claimant(w, fv.members), K = king && FACTIONS[king.house];
    return [`${fv.members.map(v => v.name).join(', ')}.`,
      fv.members.length < 2 ? 'Alone for now; it needs a second to make a demand.' : fv.demandIn !== null ? `They will make their demand in ${clock(fv.demandIn)}.` : 'They have made their demand.',
      K ? `They would have ${K.lord} of ${K.name} for king (${king.why}). Give way: light dues and levies, ${K.name} your ally, about ${kingGift(w)} gold to it, no place lost. Refuse: they rise, their villages go over to ${K.name}, which goes to war on you.` : '',
      `Their men: ${fig(fv.men)}${fv.members.some(v => v.title) ? ' (a titled lord’s count double)' : ''} against your ${fig(fv.yours)} (${risk > 0.6 ? 'a grave threat' : risk > 0.25 ? 'a real threat' : 'a small threat'}).`,
      'Win members back with gifts, honours and what they want, or arrest the worst of them.'].filter(Boolean).join(' ');
  }

  // One line from each seat: the steward (stores and coffers), the marshal (who marches), the envoy (the houses). Said
  // short, with the whole of it in the tooltip.
  counsel() {
    const w = this.w, out = [];
    const rows = w.pois.filter(p => p.owner === 0 && p.town && !p.vassal).map(p => villageRow(w, p));
    const add = (seat, short, text, button = null, cls = 'ink') => {
      const v = seatHolder(w, seat);
      out.push({ seat, short, text: `${SEATS[seat].name}${v ? `, ${v.name}` : ''}: ${text}`, btn: button, cls });
    };
    {
      const short = rows.filter(r => r.food < 3 || r.t.starving).sort((a, b) => a.food - b.food)[0];
      const cold = rows.filter(r => r.t.cold || r.wood < 10).sort((a, b) => a.wood - b.wood)[0];
      if (short) {
        const g = this.giver(short.p.id, 'food');
        add('steward', `${short.p.name} has food for ${plural(Math.round(short.food), 'minute')}`, g ? `${g.name} can spare some.` : 'No village can spare any. Build farms or buy grain.', g ? [`run:${g.id}:${short.p.id}:food`, `Send food from ${g.name}`] : null, 'amb');
      } else if (cold) {
        const g = this.giver(cold.p.id, 'build');
        add('steward', `${cold.p.name} is short of wood`, `${cold.t.cold ? 'Its hearths are cold. ' : ''}${g ? `${g.name} can spare some.` : 'Nobody can spare any.'}`, g ? [`run:${g.id}:${cold.p.id}:build`, `Send goods from ${g.name}`] : null, 'amb');
      } else {
        const m = this.money();
        add('steward', m.net >= 0 ? 'The coffers fill' : 'We pay out more than we take in', m.net >= 0 ? `${signed(m.net)} gold a minute, and the stores hold.` : `${signed(m.net)} gold a minute. Raise taxes, or let some knights or sellswords go.`, ['part:purse', 'The purse'], m.net >= 0 ? 'ink' : 'amb');
      }
    }
    {
      const threat = w.armies.filter(a => !a.gone && a.side !== 0 && !a.wagon && a.visible && !a.retreating && a.target?.owner === 0)
        .sort((a, b) => headcount(b.units) - headcount(a.units))[0];
      const eye = eyesOnYou(w)[0];
      if (eye) {
        // Outriders at a place of yours: say what would close the opening, only what can be done (pounce.js).
        const p = eye.p, ours = p.town ? p.town.garrison().reduce((n, r) => n + r.alive, 0) : headcount(p.garrison || []);
        const answers = ['bring an army back within reach of it'];
        if (arrierePlan(w, p, [p]).men) answers.push('call its arrière-ban to its own gates (Muster)');
        if (p.town && !p.town.battle.walls.any) answers.push('finish a wall');
        answers.push(`pay them off (${pounceOf(w).pay} gold)`);
        add('marshal', `${eye.h.short}’s outriders are at ${p.name}`, `They are counting the men there, where we have ${ours}. We have ${eyeMinutes(eye.left)}: ${answers.slice(0, -1).join(', ')}, or ${answers.at(-1)}.`, [`house:${eye.h.index}`, `Deal with ${eye.h.short}`], 'red');
      } else if (threat) {
        const S = seenAs(threat), to = threat.target, ours = to.town ? to.town.garrison().reduce((n, r) => n + r.alive, 0) : headcount(to.garrison || []);
        add('marshal', `${S.name} marches on ${to.name}`, `${S.men ? `${S.men} men, against our ` : 'We have '}${ours} there.`, [`map:${to.id}`, `Look at ${to.name}`], 'red');
      } else {
        const north = northState(w);
        const top = north ? null : FACTIONS.slice(1, w.bandits).filter(h => h.alive && w.knows(h.index)).sort((a, b) => w.strength(b.index) - w.strength(a.index))[0];
        const wave = north ? waveHosts(w)[0] : null;
        const bare = rows.filter(r => !r.t.battle.walls.any);
        let text = `${fig(yourMen(w))} men stand under your banners${north ? `; Norrhold is ${w.strength(w.invader) > w.strength(0) ? 'stronger than us' : 'weaker than us'}` : top ? `; ${top.name}, the strongest house we know, is ${w.strength(top.index) > w.strength(0) ? 'stronger than us' : 'weaker than us'}` : ''}.`;
        // Raids grow with the realm: a wall is the cheap answer, and the one thing the player may not have found.
        if (bare.length && rows.length) text += ` ${bare.length === rows.length ? 'No village of ours has a wall' : bare.length === 1 ? `${bare[0].p.name} has no wall` : `${bare.length} of our villages have no wall`}: the Walls mark in a village builds palisades, towers and gates.`;
        add('marshal', wave ? wave.text : 'No foe marches on us', text, ['part:army', 'The army']);
      }
    }
    {
      const met = FACTIONS.slice(1, w.bandits).filter(h => h.alive && w.knows(h.index));
      const opn = h => houseOpinion(w, h.index);
      const sour = met.filter(h => !w.atWar(0, h.index) && opn(h) < -15).sort((a, b) => opn(a) - opn(b))[0];
      const warm = met.filter(h => !w.atWar(0, h.index) && !w.dip[h.index].allied && !married(w, h.index) && !w.dip[h.index].vassal && opn(h) >= 20).sort((a, b) => opn(b) - opn(a))[0];
      const war = met.filter(h => w.atWar(0, h.index));
      const deal = h => [`house:${h.index}`, `Deal with ${h.short || h.name}`];
      if (sour) add('envoy', `${sour.name} grows cold toward us`, `A gift to ${sour.lord} would cool them.`, deal(sour), 'amb');
      else if (warm) add('envoy', `${warm.name} is warm toward us`, `${warm.lord} thinks ${signed(opn(warm))} of you: an alliance or a marriage may be had.`, deal(warm));
      else if (war.length) add('envoy', `At war with ${war.map(h => h.short || h.name).join(', ')}`, 'Peace can be bought when they tire of it.', deal(war[0]), 'amb');
      else add('envoy', met.length ? 'The houses are quiet' : 'No great house met yet', met.length ? 'Nothing from them calls for you.' : 'Explore to find their lands.');
    }
    return out;
  }

  realmPart() {
    const [key, id] = this.part.split(':');
    return this[`part_${key}`]?.(id) || '';
  }

  // Your claim to the crown, house by house; once the north has come, how that war stands.
  part_crown() {
    const w = this.w, north = northState(w), close = 'part:crown';
    if (north) {
      const waves = waveHosts(w).map(x => x.text).join('; ') || nextWords(w);
      return `${heading('The north', close)}${row({ lead: mark('invader'), title: 'Norrhold’s strength', end: plain(fig(w.strength(w.invader))) })}
        ${row({ lead: mark('shields'), title: 'Yours', end: plain(fig(w.strength(0))) })}
        ${row({ lead: mark('warcamp'), title: inHomeland(w) ? esc(homelandLine(w)) : `${north.camps} of ${north.campsOf} war camps stand`, sub: esc(waves || '') })}
        ${!inHomeland(w) && w.homeland ? row({ lead: mark('gate'), title: 'Beyond the Gate', sub: `${w.homeland.gateRoads.length} jarldoms and the Winter Throne` }) : ''}`;
    }
    if (!claimShows(w)) return `${heading('Your claim to the crown', close)}<p class="sub">From the rank of Duke (eleven places).</p>`;
    const rows = claimRows(w), done = rows.filter(r => r.stand === 'backs' || r.stand === 'broken').length;
    const list = rows.map(r => {
      const settled = r.stand === 'backs' || r.stand === 'broken';
      const word = r.stand === 'backs' ? 'backs you' : r.stand === 'broken' ? 'broken' : pressed(w) || w.atWar(0, r.h) ? 'against' : 'waits';
      const trial = !settled && !pressed(w) && r.deed === 'host' && !r.done;
      const offer = trial ? trialOffer(w, r.h) : null;
      const sub = settled ? esc(r.why) : pressed(w) || r.pending ? esc(r.progress) : esc(r.words);
      return row({ lead: houseFace(w, r.h, r.H.lord), title: `${esc(r.H.name)} ${tag(word, settled ? 'pos' : word === 'waits' ? '' : 'neg')}`, sub,
        tip: settled ? r.why : `${r.ask}. ${r.progress}`,
        end: settled ? '' : trial ? btn(`trial:${r.h}`, 'Meet them in the field', { why: offer.ok ? '' : offer.why }) : btn(`house:${r.h}`, 'Deal') });
    }).join('');
    const can = canPress(w);
    return `${heading('Your claim to the crown', close)}<p class="sub">${done} of ${rows.length} houses ${pressed(w) ? `backing you or broken · Kingsbridge ${w.crown.owner === 0 ? 'yours' : 'not yours'}` : 'back you'}.</p>
      ${list}${pressed(w) ? '' : `<div class="acts">${btn('press', 'Press your claim', { why: can.ok ? '' : can.why, tip: 'Said once. Every house that does not back you takes the field against you; deeds count only if done first' })}</div>`}`;
  }

  // Where the gold comes from and goes.
  part_purse() {
    const w = this.w, m = this.money(), steward = seatPower(w, 'steward');
    const line = (title, n, { tip = '', act = '' } = {}) => row({ title: `<span class="light">${title}</span>`, end: n === null ? plain('…', 'Measuring') : Math.abs(n) >= 0.5 ? op(Math.round(n)) : plain('0'), tip, act });
    const byTown = m.towns.map(p => [p, w.taxOf(p) * 60]).sort((a, b) => b[1] - a[1]);
    const open = this.folds.has('taxes');
    const towns = open ? byTown.map(([p, n]) => `<div class="sline" data-act="go:${p.id}" title="${p.town.population} people. Click to go there"><b>${esc(p.name)}</b> <span class="sub">${esc(TAXES[p.town.taxes]?.name || '')}</span><span class="end">${n.toFixed(0)}</span></div>`).join('') : '';
    const vg = living(w).reduce((n, v) => n + (v.gold || 0), 0), lasts = m.net < -0.5 ? FACTIONS[0].gold / -m.net : null;
    const why = [decreed(w, 'tithe') ? 'The royal tithe adds a quarter' : '', steward ? `Your steward adds ${Math.round(steward * 100)}%` : 'No steward on your council', courtHonour(w) ? 'Your lord is at court' : ''].filter(Boolean).join('. ');
    return `${heading('The purse', 'part:purse')}
      ${line(`Taxes from your places ${open ? '▴' : '▾'}`, m.taxes, { act: 'fold:taxes', tip: why })}${towns}
      ${line('Dues from your vassals', m.dues, { tip: 'As paid over the last two minutes' })}
      ${m.tribute ? line('Tribute from vassal houses', m.tribute) : ''}
      ${line('Wages: household and knights', -m.elites, { tip: `${fig(m.paidMen)} men beyond each place’s home guard` })}
      ${line('Hired companies', -m.wages, { tip: plural(m.hired.length, 'company', 'companies') })}
      ${m.roads ? line('Wardens of the king’s roads', -m.roads) : ''}
      <div class="total"><b>A minute</b>${op(Math.round(m.net), '', 'As planned')}</div>
      ${row({ title: '<span class="light">Seen in the purse</span>', end: m.observed === null ? plain('…', 'Measuring') : op(Math.round(m.observed)), tip: 'The last two minutes, with markets, caravans and what you spent' })}
      ${row({ title: '<span class="light">In the purse</span>', sub: lasts ? `<span class="bad">lasts about ${Math.round(lasts)} min</span>` : '', end: plain(fig(FACTIONS[0].gold)) })}
      ${living(w).length ? row({ title: '<span class="light">In your vassals’ purses</span>', end: plain(fig(vg)), tip: 'You can demand half of each' }) : ''}`;
  }

  // The three seats, and who could sit in the one you picked.
  part_council() {
    const w = this.w, keys = Object.keys(SEATS);
    const seat = keys.includes(this.seat) ? this.seat : keys.find(k => !seatHolder(w, k)) || keys[0];
    const S = SEATS[seat], holder = seatHolder(w, seat), me = lordOf(w, 0);
    const gives = (k, n) => (k === 'envoy' ? `+${n}` : `+${Math.round(n * 100)}%`);
    const seats = keys.map(k => {
      const v = seatHolder(w, k), n = v ? seatPower(w, k) : 0;
      return row({ lead: v ? face(w, personOf(w, v.pid) || v, v.name) : '<span class="face empty">—</span>', title: SEATS[k].name, sub: v ? esc(v.name) : 'empty',
        end: v ? `<span class="num small">${ico({ steward: 'gold', marshal: 'shields', envoy: 'castle' }[k])}<b>${n ? gives(k, n) : '0'}</b></span>` : '', act: `seat:${k}`, on: k === seat,
        tip: v ? (n ? SEATS[k].does(n) : 'Does nothing while refusing you') : `${SEATS[k].does(SEATS[k].full)} with one who has ${KNACKS[SEATS[k].knack].name}; half that with anyone else` });
    }).join('');
    const cands = [...living(w), ...w.kinAtCourt().filter(q => q.kind === 'kin')].filter(o => o !== holder)
      .sort((a, b) => (b.knack === S.knack) - (a.knack === S.knack) || opinionOf(w, b, me).total - opinionOf(w, a, me).total);
    const list = cands.map(o => {
      const kin = o.kind === 'kin', beside = kin ? null : seatRival(w, o, holder), suits = o.knack === S.knack;
      const what = `${kin ? 'your blood' : 'your vassal'}${o.council ? `, now ${SEATS[o.seat]?.name.toLowerCase() || 'seated'}` : kin ? '' : ' · it would please them'}`;
      return row({ lead: face(w, personOf(w, o.pid) || o, o.name, ` data-act="who:${o.pid}"`), title: `${esc(o.name)}${suits ? ` ${tag('suits', 'pos', `Has ${KNACKS[o.knack].name}: the seat does its full work`)}` : ''}`, sub: what,
        end: btn(`${kin ? `kin:${o.pid}` : `v:${o.id}`}:seat:${seat}`, 'Seat', { why: beside ? `Will not sit with ${beside.name}` : '', tip: `${S.does(suits ? S.full : S.half)}${holder ? `. Puts ${holder.name} off the council (−10 with them).` : ''}` }) });
    }).join('') || '<p class="sub">Nobody else could sit.</p>';
    const off = holder ? `<div class="acts">${btn(`${holder.kind === 'kin' ? `kin:${holder.pid}` : `v:${holder.id}`}:unseat`, `Put ${esc(holder.name)} off the council`, { tip: 'They will mind it (−10)' })}</div>` : '';
    return `${heading('The council', 'part:council')}${seats}${h5(`For ${S.name}`, `${S.does(S.full)} with one who has ${KNACKS[S.knack].name}; half that with anyone else`)}${list}${off}`;
  }

  armyFigures() {
    const w = this.w, mine = w.pois.filter(p => p.owner === 0 && !p.vassal);
    const menAt = p => (p.town ? p.town.garrison().reduce((k, r) => k + r.alive, 0) : headcount(p.garrison));
    const own = mine.reduce((n, p) => n + menAt(p), 0) + w.armies.filter(a => a.side === 0 && !a.gone && !a.wagon).reduce((n, a) => n + headcount(a.units), 0);
    const ban = mine.reduce((n, p) => n + (p.town?.banInfo?.().per || 0), 0), vassals = living(w).reduce((n, v) => n + powerOf(w, v).men, 0);
    return { mine, own, ban, vassals, all: own + ban + vassals };
  }

  // Who stands, who would come, and who could be more.
  part_army() {
    const w = this.w, A = underArms(w), line = (icon, title, sub, n) => row({ lead: mark(icon), title, sub, end: plain(fig(n)), cls: 'tight' });
    const levies = Object.entries(A.levies), nLevy = levies.reduce((n, [, k]) => n + k, 0);
    const mages = w.people.filter(m => m.alive && !m.gone && m.kind === 'mage' && m.side === 0 && !m.hold);
    const schools = {};
    for (const m of mages) { const s = m.magic.school || 'mage'; schools[s] = (schools[s] || 0) + 1; }
    const up = [nLevy ? line('spears', 'Levies', levies.map(([k, n]) => `${SHORT[k] || TYPES[k]?.name.toLowerCase() || k} ${n}`).join(' · '), nLevy) : '',
      ...Object.entries(A.drilled).map(([key, n]) => line(key === 'yeoman' ? 'bows' : 'spears', TYPES[key].name, 'Drilled at the barracks', n)),
      A.guard ? line('shields', 'Household guard', A.guardArmour && A.guardArmour !== 'none' ? `in ${A.guardArmour}` : '', A.guard) : '',
      A.maa ? line('swords', 'Men-at-arms', 'trained from veterans', A.maa) : '',
      A.knights ? line('horses', 'Knights', '', A.knights) : '',
      A.hired ? line('gold', 'Hired men', 'sellsword companies', A.hired) : '',
      mages.length ? line('academy', 'Mages', Object.entries(schools).map(([s, n]) => plural(n, s)).join(', '), mages.length) : ''].join('') || '<p class="sub">Nobody is under arms.</p>';
    const plan = arrierePlan(w, musterPlace(w)), per = this.armyFigures();
    const open = this.folds.has('ban'), each = p => p.town?.banInfo?.().per ?? 0;
    const banRows = open ? plan.all.map(p => {
      const kit = rosterOf(p).map(u => `${armedName(u.key, u.armour).toLowerCase()} ${u.count}`).join(' · ') || 'none armed', S = banState(w, p);
      return `<div class="sline indent"><b>${esc(p.name)}</b> <span class="sub">${esc(S.is === 'ready' ? kit : S.is === 'out' ? 'out' : 'back at its fields')}</span><span class="end" title="Armed, and all who would come">${armedIn(p)}${each(p) ? also(each(p)) : ''}</span></div>`;
    }).join('') : '';
    const banMen = per.ban || plan.men;
    const ban = banMen || plan.all.length && plan.per ? row({ lead: mark('flag'), title: `The ban ${open ? '▴' : '▾'}`, sub: plan.ok ? plural(plan.places.length, 'place') : esc(plan.why), end: plain(fig(banMen)), act: 'fold:ban', on: open, cls: 'tight' }) : '';
    const theirs = per.vassals ? line('people', 'Your vassals’ men', living(w).map(v => [v, powerOf(w, v).men]).filter(([, n]) => n).map(([v, n]) => `${esc(v.name.split(' ').at(-1))} ${n}`).join(' · '), per.vassals) : '';
    const would = `${ban}${banRows}${theirs}` || '<p class="sub">Nobody to call yet.</p>';
    const vets = w.pois.reduce((n, p) => n + (p.owner === 0 && p.town && !p.vassal ? p.town.veterans().length : 0), 0);
    const rivals = FACTIONS.slice(1, w.bandits).filter(h => h.alive && w.knows(h.index)).sort((a, b) => w.strength(b.index) - w.strength(a.index));
    const top = northState(w) ? ['Norrhold', w.strength(w.invader)] : rivals[0] ? [rivals[0].short || rivals[0].name, w.strength(rivals[0].index)] : null;
    const rank = w.rank === 'Reeve' ? 'From the rank of Lord' : '';
    return `${heading('The army', 'part:army')}${h5('Under arms', top ? `Your strength ${fig(w.strength(0))}; ${top[0]}, the strongest you know, ${fig(top[1])}` : `Your strength ${fig(w.strength(0))}`)}${up}
      ${h5('Would come if called')}${would}
      ${vets ? `${h5('Could be more')}${line('swords', 'Veterans at home', 'drill them, or knight them', vets)}` : ''}
      <div class="acts">${btn('muster', 'Muster a host', { why: rank })}${btn('callban', 'Call the ban', { why: rank || (plan.ok ? '' : plan.why), tip: plan.ok ? `Opens the muster with the ban ticked: ${plan.gold} gold` : '' })}</div>`;
  }

  // Your vassals, houses sworn to you, and who sits in your dungeon.
  part_vassals() {
    const w = this.w, fv = factionView(w), vs = living(w).map(v => [v, outlook(w, v)]).sort((a, b) => a[1].now - b[1].now);
    const list = vs.map(([v, o]) => {
      const want = WANTS[v.want];
      const warn = v.refusing ? '<span class="bad">Refuses dues and men</span>' : w.faction?.members.includes(v.id) ? '<span class="bad">In a faction</span>' : o.warn ? `<span class="bad">${esc(o.warn)}</span>` : want ? `${want.met(w, v) ? 'Has' : 'Wants'} ${esc(want.text)}` : '';
      const land = v.landless ? 'landless, at your court' : holdingsOf(w, v).map(p => p.name).join(', ');
      return row({ lead: face(w, personOf(w, v.pid) || v, v.name), title: esc(v.name), sub: `${esc(land)} · ${warn}`, end: op(o.now, '', vassalWord(o.now)), act: `who:${v.pid}`, tip: want && !want.met(w, v) ? want.how : '' });
    }).join('');
    const jail = w.vassals.filter(v => v.prison && !v.gone);
    const cells = jail.map(v => row({ lead: face(w, personOf(w, v.pid) || v, v.name), title: esc(v.name), sub: 'in your dungeon', act: `who:${v.pid}`, end: btn(`v:${v.id}:pardon`, 'Pardon', { tip: 'Out and grateful, home to their lands if any are left them' }) })).join('');
    const faction = fv.F && fv.members.length ? `<div class="item red"><b class="wrap">A faction against you: ${esc(this.factionWords(fv))}</b></div>` : '';
    const none = !vs.length ? `<p class="sub">${w.rank === 'Reeve' ? 'From the rank of Lord you can give villages to vassals.' : 'Select one of your villages and give it to a vassal.'}</p>` : '';
    return `${heading('Vassals', 'part:vassals')}${faction}${list}${none}${jail.length ? `${h5('In your dungeon')}${cells}` : ''}${this.houseVassals()}`;
  }

  // Great houses that have bent the knee, with their terms and a look round each place (world.overseer: read only).
  houseVassals() {
    const w = this.w, hs = FACTIONS.filter(h => w.sworn(h.index));
    if (!hs.length) return '';
    const rows = hs.map(h => {
      const places = w.pois.filter(p => p.owner === h.index).sort((a, b) => (b === h.seat) - (a === h.seat));
      const men = places.reduce((n, p) => n + (p.town ? p.town.garrison().reduce((k, r) => k + r.alive, 0) : headcount(p.garrison || [])), 0)
        + w.armies.filter(a => a.side === h.index && !a.gone).reduce((n, a) => n + headcount(a.units), 0);
      const terms = `Peace with you · ${VASSAL_TRIBUTE} gold a minute while its coffers last${h.gold > 0 ? ` (${Math.round(h.gold)} in them)` : ' (empty now)'} · backs your claim · its places and armies light your map`;
      return `<div class="sworn">${row({ lead: houseFace(w, h.index, h.lord), title: `${esc(h.name)} ${tag('sworn to you', 'pos', terms)}`, sub: `${plural(places.length, 'place')} · ${fig(men)} men · ${VASSAL_TRIBUTE} gold a minute`, act: `house:${h.index}`, tip: terms })}${this.swornActs(h)}</div>`;
    }).join('');
    return `${h5('Houses sworn to you')}${rows}`;
  }

  // A look round each of a sworn house's places, and a village of yours given to them, as to a knight.
  swornActs(h) {
    const w = this.w, places = w.pois.filter(p => p.owner === h.index).sort((a, b) => (b === h.seat) - (a === h.seat));
    const look = places.map(p => `<button class="btn sm" data-act="visit:${p.id}" title="Look round ${esc(p.name)}: you can look, not build or give orders">${esc(p.name)}</button>`).join('');
    const gives = w.rank === 'Reeve' ? [] : w.pois.filter(p => p.owner === 0 && p.town && p !== w.home && w.canGrantTo(p, h.index).ok);
    const give = gives.map(p => {
      const key = `hg:${p.id}:${h.index}`;
      return this.confirm === key
        ? `<p class="bad">${esc(p.name)} becomes ${esc(h.short)}’s to hold (+20 with them). They keep it if they ever break faith.</p>${btn(key, 'Yes, give it', { on: true })}${btn('cancel', 'No')}`
        : btn(key, `Give ${esc(p.name)}`, { tip: w.canGrantTo(p, h.index).warn });
    }).join('');
    const key = `give:${h.index}`, open = this.folds.has(key);
    return `<div class="acts"><span class="sub">Look round</span>${look}</div>${give ? `<div class="acts">${btn(`fold:${key}`, `Give them a village ${open ? '▴' : '▾'}`, { on: open })}${open ? give : ''}</div>` : ''}`;
  }

  // The king's laws: any may be in force at once.
  part_decrees() {
    const w = this.w;
    return `${heading('Royal decrees', 'part:decrees')}${Object.entries(DECREES).map(([k, D]) => {
      const on = decreed(w, k), c = decreeCheck(w, k);
      return row({ lead: mark(D.icon), title: esc(D.name), tip: `${D.good} ${D.bad}`, end: btn(`decree:${k}`, on ? 'In force' : 'Decree', { on, why: c.ok ? '' : c.why, tip: `${D.good} ${D.bad}` }) });
    }).join('')}`;
  }

  // One of your places, from the list of what you hold.
  part_place(id) {
    const w = this.w, p = w.byId[id];
    if (!p || p.owner !== 0) return '';
    const R = villageRow(w, p), v = R.v;
    const nums = `<div class="nums">${num('people', fig(R.pop), '', 'People')}${num('shields', fig(R.men), '', 'Men')}${num('food', fig(R.meals), this.gain(this.rate(s => s.meals[p.id])), 'Food in store, and how it is moving a minute')}${R.t && !v ? num('gold', `<span class="up">${signed(R.tax)}</span>`, '', 'Gold a minute to you') : ''}</div>`;
    return `${heading(esc(p.name), `part:place:${p.id}`)}<p class="sub">${v ? `Held by <span class="link" data-act="who:${v.pid}">${esc(v.name)}</span>` : `Yours · ${p === w.home ? 'your seat' : aKind(p)}`}</p>${nums}${this.placeActs(p)}`;
  }

  // Enter, muster, the steward's hand, and giving it away: on a place's card here and on the Holdings door.
  placeActs(p, extra = '') {
    const w = this.w, v = p.vassal ? w.vassals.find(o => o.id === p.vassal) : null, t = p.town;
    if (v) return `<div class="acts">${btn(`visit:${p.id}`, 'Look round', { tip: 'You can look, not build or give orders' })}${btn(`who:${v.pid}`, esc(v.name))}${btn(`map:${p.id}`, 'On the map')}</div>`;
    const rank = w.rank === 'Reeve' ? 'From the rank of Lord' : '';
    const grant = w.canGrant(p), key = `grant:${p.id}`;
    const give = p === w.home ? '' : `<span class="has-menu">${btn(`menu:${key}`, 'Give it to a vassal', { why: rank || (grant.ok ? '' : grant.why), on: this.menu === key })}${this.menu === key ? `<div class="menu">${this.grantRows(p)}</div>` : ''}</span>`;
    return `<div class="acts">${t ? btn(`go:${p.id}`, 'Enter') : ''}${t ? btn(`steward:${p.id}`, 'Steward builds', { on: t.governor !== false, tip: 'Builds houses, farms and the like while you are away, and now and then a workshop to raise the tax' }) : ''}${btn(`musterat:${p.id}`, 'Muster here', { why: rank })}${give}${extra}</div>`;
  }

  grantRows(p) {
    const w = this.w;
    return [menuRow(`give:${p.id}:new`, 'A new vassal', { tip: w.canGrant(p).warn || '' }),
      ...living(w).map(v => menuRow(`give:${p.id}:v:${v.id}`, esc(v.name))),
      ...w.kinAtCourt().map(q => menuRow(`give:${p.id}:kin:${q.pid}`, esc(cap(w.kinWords(q))), { tip: 'Loyal for good, and never in a faction or a rising' })),
      ...w.knightable().map(c => (c.kind === 'mage' ? menuRow(`give:${p.id}:mage:${c.pid}`, `Raise ${esc(c.name)} to ${c.sex === 'f' ? 'lady' : 'lord'}`, { tip: 'They keep their spells and ride to war on horseback' })
        : menuRow(`give:${p.id}:captain:${c.id}`, `Knight Captain ${esc(c.name)}`, { tip: 'A loyal vassal, who leaves the army' }))),
      ...FACTIONS.filter(h => h.index && w.sworn(h.index) && w.canGrantTo(p, h.index).ok).map(h => (this.confirm === `hg:${p.id}:${h.index}`
        ? menuRow(`hg:${p.id}:${h.index}`, `Yes: ${esc(p.name)} is theirs to keep`, { cls: 'warn' }) : menuRow(`hg:${p.id}:${h.index}`, esc(h.name), { tip: w.canGrantTo(p, h.index).warn })))].join('');
  }

  realmClick(act, a) {
    const w = this.w, [id, x, y] = a;
    if (act === 'part') { const key = a.join(':'); this.part = this.part === key ? null : key; this.menu = this.confirm = null; this.update(true); return true; }
    if (act === 'seat') { this.seat = id; this.update(true); return true; }
    if (act === 'press') { this.hide(); this.hooks.press(); return true; }
    if (act === 'trial') { this.hide(); this.hooks.trial(+id); return true; }
    if (act === 'decree') { const r = toggleDecree(w, id); if (!r.ok) this.refuse(r.why); else this.update(true); return true; }
    if (act === 'muster') { this.hide(); this.hooks.muster({}); return true; }
    if (act === 'musterat') { this.hide(); this.hooks.muster({ dest: w.byId[id] }); return true; }
    if (act === 'callban') { this.callBan(); return true; }
    if (act === 'run') {
      // run:from:to:what, the counsel's one click (supply.js sendRun).
      const from = w.byId[id], to = w.byId[x];
      if (!from || !to) { this.refuse(`No such village: ${!from ? id : x}.`); return true; }
      const r = sendRun(w, from, to, y, false);
      if (!r.ok) this.refuse(r.why); else { this.hooks.flash?.(`A wagon sets out from ${from.name} for ${to.name}: ${loadText(r.wagon.wagon)}.`, true); this.update(true); }
      return true;
    }
    if (act === 'steward') { const t = w.byId[id]?.town; if (t) t.governor = t.governor === false; this.update(true); return true; }
    if (act === 'hg') {
      // hg:place:house. Asks twice: a village given to a house is theirs to keep.
      if (!this.sure(`hg:${id}:${x}`)) { this.update(true); return true; }
      const p = w.byId[id], H = w.grantToHouse(p, +x);
      this.menu = null;
      if (!H) this.refuse(w.canGrantTo(p, +x).why || `${p?.name} cannot be given now`);
      else { this.hooks.flash?.(`${p.name} is now held for you by ${H.name}.`, true); this.update(true); }
      return true;
    }
    if (act === 'give') {
      const p = w.byId[id];
      const v = x === 'new' ? w.grant(p, null) : x === 'v' ? w.grant(p, w.vassals.find(o => o.id === +y)) : x === 'kin' ? w.grantToKin(p, w.kinAtCourt().find(q => q.pid === +y))
        : x === 'mage' ? w.knight(p, personOf(w, +y)) : w.knight(p, w.captains.find(c => c.id === +y));
      this.menu = null;
      if (v) { this.hooks.flash?.(`${p.name} is now held for you by ${v.name}.`, true); this.update(true); }
      else this.refuse(w.canGrant(p).why || `${p?.name} cannot be given now`);
      return true;
    }
    return false;
  }

  // The muster sheet opened with the arrière-ban ticked.
  callBan() {
    this.hide();
    this.hooks.muster({});
    const S = MusterSheet.shown;
    if (!S?.open || !S.dest) return;
    for (const r of musterRows(this.w, S.dest)) if (r.group === 'ban' && r.ok !== false) S.picks.add(r.key);
    S.update(true);
  }
}

Object.assign(RealmScreen.prototype, holdings, people, houses, plotCardPart);
