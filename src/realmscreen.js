// The realm at a glance (creator, 2026-11-20): "somewhere to manage the realm as a count or
// duke", then "look to crusader kings for this, vassal management and how to centralize
// this info" and "i should be able to send supplies from this menu". Opened from the top bar
// (or Tab) in any mode. Seven tabs:
//   Realm     the overview: what needs you, your council's counsel, vassals and houses
//   Villages  every place side by side, sortable, with what each needs
//   Supplies  send a wagon of goods between your villages, see who is short and what is on the road
//   Vassals   each vassal's opinion and its reasons, wants, power and every dealing with them
//   Council   the three seats, who sits in them and what they do
//   Houses    the great houses and your ties
//   Treasury  where the gold comes from and where it goes
// Actions here are the same ones the map panels use (world.vassalAct, supply.js sendRun).
import { courtHonour, lordTaxWords, SKILLS, LORD_T, levelOf, skillTip, pips, lordTraits, lordTraitName, traitTip, lordWhere, sheetLine, heirBest, skillWords } from './world/lordsheet.js';
import { inHomeland, homelandLine } from './world/homeland.js';
import { charterAhead } from './world/charters.js';
import { arrierePlan } from './world/arriere.js';
import { eyesOnYou, minutes, pounceOf } from './world/pounce.js';
import { FACTIONS, headcount, seenAs } from './world/world.js';
import { TAXES, armsCount, ARMS_LOAD, BUILDINGS, GOODS } from './economy.js';
import { living, prisoners, holdingsOf, opinion, outlook, powerOf, factionView, arrestOdds, yourMen, seatHolder, seatPower, seatRival,
  moodWord as vassalWord, TEMPERS, DUES, LEVIES, WANTS, KNACKS, SEATS, TITLES, TITLED, titleCap, titleName, duesShare, levyShare, GIFT, RECONCILE, HONOUR_EVERY, DEMAND_MIN,
  suitors, matchCost, claimant, kinWar, kingGift, KIN_WARMTH, WAR_ON_KIN, MATCH_WARM, graceWords } from './world/vassals.js';
import { wagesOf, HOME_GUARD } from './world/treasury.js';
import { wage } from './world/companies.js';
import { runCheck, runLoad, runTime, sendRun, loadText, RUN_KINDS, RUN_GROUPS, wagonsOf, outFrom, wagonPlan, buyWagons, runCap, runsFrom, orderCheck, sendOrder, cancelOrder, orderSpare, orderStatus, ordersOf } from './world/supply.js';
import { alerts } from './world/alerts.js';
import { VASSAL_TRIBUTE, strengthWords, houseOpinion, mood } from './world/diplomacy.js';
import { houseWhy, opinionOf, reasonsTip, OPINION_T, peopleGroups, allShown, troubled, tiedTo, tooYoung, kinOf, met, familyMark } from './world/opinion.js';
import { traitName } from './battle.js';
import { warView, duesLine } from './warpanel.js';
import { ROAD_UPKEEP, decreed } from './world/decrees.js';
import { ico } from './icons.js';
import { northState } from './world/goals.js';
import { waveHosts, nextWords } from './world/north.js';
import { claimOn, isGreat, CLAIM, GREAT } from './world/claims.js';
import { stewardWord } from './steward.js';
import { unlocked } from './ui/unlocks.js';

import { claimBox } from './world/crown.js';
import { yearName } from './world/yearpage.js';
import { miniFace, familyLine, ageWords } from './world/realm.js';
import { lordOf, relationTo, isHeir, heirOf, heirReason, grownIn, isGrown, canWed, lesserMatch, married, personOf, toldYears, lifeWord, bornElsewhere, PEOPLE_T, firstName, hurtLeft, SUCCESSION_T, band } from './world/people.js';
import { lordName } from './world/captains.js';
import { friends, courtWord, tiedWith } from './world/ties.js';
import { waitingAt, magesWhere, spellWords, mageWord, MADE_FOR_GOOD } from './world/mages.js';
import { spellBlock, spellClick } from './spellpage.js';
import { choiceWords } from './world/spellbook.js';
import { SCHOOLS, SCHOOL_T, schoolChoices, schoolMage, studyWords, pronouns } from './world/schools.js';
import { COURT_T, feastPlan, holdFeast, askable, declines, giftBar, giftPerson, mayRelease, releaseCaptive, isHostage, sendHome, suretyLine, isWard, fosterBar, askFoster, sendWardHome, backBar, backByYou, wardLine } from './world/court.js';
import { openHonours, leads } from './honoursheet.js';
import { HONOUR_T } from './world/honourst.js';
import { honourNames } from './world/honours.js';
const TABS = [['realm', 'Realm'], ['villages', 'Villages'], ['supplies', 'Supplies'], ['people', 'People'], ['council', 'Council'], ['houses', 'Houses'], ['treasury', 'Treasury']];
// Arms in a stock or a wagon load (economy.js armsCount), with the loose arrows and bolts said apart.
const armsNote = (...stocks) => {
  const loose = g => Math.floor(stocks.reduce((n, s) => n + (s?.[g] || 0), 0));
  return `Weapons and armour. A man's load of arrows or bolts (${ARMS_LOAD.arrows}) counts as one: ${loose('arrows')} arrows and ${loose('bolts')} bolts here.`;
};
const STUCK = /^(No workers|No haulers|Waiting for|Yard full|Store full|Deposit worked out|Game hunted out|No trees left|Nothing left)/;
const townMood = m => m >= 80 ? 'Joyful' : m >= 62 ? 'Content' : m >= 45 ? 'Settled' : m >= 30 ? 'Uneasy' : m >= 18 ? 'Unhappy' : 'Miserable';
const houseFeel = n => n >= 50 ? 'Friendly' : n >= 15 ? 'Warm' : n > -10 ? 'Neutral' : n > -15 ? 'Cool' : n > -50 ? 'Hostile' : 'Bitter';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const num = n => Math.round(n).toLocaleString();
const signed = n => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(Math.round(n))}`;
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const opClass = n => n >= 5 ? 'good' : n > -10 ? 'warn' : 'bad';
const shield = v => `<i class="shield" style="background:${v.color}"></i>`;
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const cap = s => s[0].toUpperCase() + s.slice(1);
// A wagon tier in a few words: "twice the load, one out per village".
const loadSize = t => `${t.size === 1 ? 'the plain load' : `${t.size === 2 ? 'twice' : 'three times'} the load`}, ${t.out === 1 ? 'one' : 'two'} out per village`;

// One of your places, measured. A vassal's place is measured from its tally.
export function villageRow(w, p) {
  const t = p.town, v = p.vassal ? w.vassals.find(o => o.id === p.vassal) : null;
  if (!t) {
    const e = p.eco, s = e?.stock || {}, pop = e?.pop ?? 0;
    return { p, v, pop, food: pop ? ((s.food || 0) + (s.bread || 0)) / pop : 0, wood: s.wood || 0, stone: s.stone || 0, iron: s.iron || 0,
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
    food: t.population ? meals / t.population : 0, wood: t.goodCount('wood').spend, stone: t.goodCount('stone').spend, iron: t.goodCount('iron').spend,
    arms: armsCount(s), stock: s, vets: t.veterans().length, men, tax: w.taxOf(p) * 60, governor: t.governor !== false, trouble,
    word: v ? null : stewardWord(t),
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

// Brings `el`'s children in line with `to`'s, changing only the text, attributes and nodes
// that differ (`el`'s own attributes are left alone). A node of another kind is replaced;
// selects and checkboxes follow their attributes, which say what is chosen.
function patch(el, to) {
  const was = [...el.childNodes], now = [...to.childNodes];
  now.forEach((n, i) => {
    const o = was[i];
    if (!o) el.appendChild(n);
    else if (o.nodeType !== n.nodeType || o.nodeName !== n.nodeName) el.replaceChild(n, o);
    else if (o.nodeType !== Node.ELEMENT_NODE) { if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue; }
    else {
      const pick = o.tagName === 'SELECT' ? (n.querySelector('option[selected]') || n.querySelector('option'))?.value : null;
      for (const a of [...o.attributes]) if (!n.hasAttribute(a.name)) o.removeAttribute(a.name);
      for (const a of n.attributes) if (o.getAttribute(a.name) !== a.value) o.setAttribute(a.name, a.value);
      patch(o, n);
      if (pick != null && o.value !== pick) o.value = pick;
      if (o.tagName === 'INPUT' && o.type === 'checkbox') o.checked = o.hasAttribute('checked');
      if (o.tagName === 'INPUT' && o.type === 'number' && o.value !== o.getAttribute('value')) o.value = o.getAttribute('value') ?? '';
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
  const tribute = FACTIONS.filter(h => w.dip?.[h.index]?.vassal && h.alive && h.gold > 0).length * 36;
  return { towns, taxes, elites, paidMen, hired, wages, roads, tribute, planned: taxes + tribute - elites - wages - roads };
}

export class RealmScreen {
  // hooks: enter(place), select(place, army or { house }), visit(place), flash(text, good).
  constructor(world, hooks) {
    this.w = world;
    this.hooks = hooks;
    this.tab = 'realm';
    this.sort = 'pop';
    this.pick = null;          // the vassal shown in full
    this.confirm = null;       // an act waiting for a second click
    this.shops = new Set();    // villages whose Workshops fold is open (Villages tab)
    this.run = { from: null, to: null, what: 'all', fam: true, mode: 'share', good: null, amount: null };   // amount null: all the sender can spare
    this.ledger = [];          // the purse and dues every ten seconds, for the treasury
    RealmScreen.shown = this;  // the one screen, for checks()
    this.el = document.createElement('aside');
    this.el.id = 'realm';
    this.el.hidden = true;
    document.body.appendChild(this.el);
    this.el.addEventListener('click', e => this.click(e));
    this.el.addEventListener('change', e => this.change(e));
    // Never redrawn under a pressed button, or the press would land on a replaced one.
    this.el.addEventListener('pointerdown', () => { this.pressed = true; });
    addEventListener('pointerup', () => { this.pressed = false; });
    this.at = 0;
  }

  get open() { return !this.el.hidden; }
  show(tab, pick) { if (tab) this.tab = tab; if (pick !== undefined) this.pick = pick; this.el.hidden = false; this.at = 0; this.update(true); }
  // The People tab at one great house: opened out, its lord picked, its name brought to the top.
  showHouse(h) {
    (this.openHouses ||= new Set()).add(h);
    this.filter = this.confirm = this.feast = null;
    this.show('people', lordOf(this.w, h)?.pid ?? null);
    this.el.querySelector(`[data-house-head="${h}"]`)?.scrollIntoView({ block: 'start' });
  }
  // A vassal's page, by their vassal number (the People tab picks people by pid).
  showVassal(id) {
    const v = this.w.vassals.find(o => o.id === id);
    if (!v) console.warn(`[realm] no vassal ${id} to show`);
    this.show('people', v ? v.pid : null);
  }
  hide() { this.el.hidden = true; this.confirm = null; }
  toggle() { if (this.open) this.hide(); else this.show(); }
  // What a dealing did: a refusal always says why (world.vassalAct warns in the console).
  say(r) { if (r?.ok) { if (r.text) this.hooks.flash?.(r.text, true); } else this.hooks.flash?.(r?.text || 'That cannot be done now.', false); }
  refuse(why) { console.warn(`[realm] ${why}`); this.hooks.flash?.(why, false); this.update(true); }

  // The village of yours best able to spare `what` for `to` (most of it in store), or null.
  giver(to, what = 'all') {
    const w = this.w, dest = w.byId[to], load = p => Object.values(runLoad(p, what, false).goods).reduce((n, k) => n + k, 0);
    return w.pois.filter(p => p.owner === 0 && p.town && !p.vassal && p !== dest && runCheck(w, p, dest, what, false).ok)
      .sort((a, b) => load(b) - load(a))[0] || null;
  }

  change(e) {
    const k = e.target.dataset.set;
    if (!k) return;
    const val = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    // Place ids are strings ('p12'): kept as they are.
    this.run[k] = k === 'amount' ? (val === '' ? null : Math.max(0, Math.round(+val) || 0)) : val;
    if (k === 'from' || k === 'good') this.run.amount = null;
    this.update(true);
  }

  click(e) {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const [act, id, x, y, z] = b.dataset.act.split(':');
    const w = this.w;
    if (act === 'close') return this.hide();
    if (act === 'tab') { this.tab = id; this.confirm = null; return this.update(true); }
    if (act === 'sort') { this.sort = id; return this.update(true); }
    if (act === 'word') {
      const p = w.byId[id], b = p?.town && stewardWord(p.town).at[0];
      this.hide();
      return b ? this.hooks.find(p, b) : this.hooks.enter(p);
    }
    if (act === 'shops') { if (!this.shops.delete(id)) this.shops.add(id); return this.update(true); }
    if (act === 'recipe') {
      // recipe:place:kind:index: the village's switches, as a following workshop's panel would.
      const t = w.byId[id]?.town;
      if (!t || w.byId[id].owner !== 0 || t.readOnly) return this.refuse(`${w.byId[id]?.name ?? id} is not yours to set.`);
      t.toggleDefault(x, +y);
      return this.update(true);
    }
    if (act === 'go') { this.hide(); return this.hooks.enter(w.byId[id]); }
    if (act === 'map') { this.hide(); return this.hooks.select(w.byId[id]); }
    if (act === 'army') { const a = w.armies.find(o => o.id === +id && !o.gone); if (!a) return this.refuse('That army is no longer on the map.'); this.hide(); return this.hooks.select(a); }
    if (act === 'visit') { this.hide(); return this.hooks.visit?.(w.byId[id]); }
    if (act === 'house') { this.hide(); return this.hooks.select({ house: FACTIONS[+id] }); }
    if (act === 'press') { this.hide(); return this.hooks.press(); }
    if (act === 'trial') { this.hide(); return this.hooks.trial(+id); }
    if (act === 'hg') {
      // hg:place:house. Asks twice: a village given to a house is theirs to keep.
      const key = b.dataset.act, p = w.byId[id];
      if (this.confirm !== key) { this.confirm = key; return this.update(true); }
      this.confirm = null;
      const H = w.grantToHouse(p, +x);
      if (!H) return this.refuse(w.canGrantTo(p, +x).why || `${p?.name} cannot be given now`);
      this.hooks.flash?.(`${p.name} is now held for you by ${H.name}.`, true);
      return this.update(true);
    }
    // pick:<vassal number> from anywhere; who:<pid> for anyone on the People tab.
    if (act === 'pick') { this.pick = w.vassals.find(o => o.id === +id)?.pid ?? null; this.tab = 'people'; this.confirm = null; this.feast = null; return this.update(true); }
    if (act === 'who') { this.pick = +id; this.tab = 'people'; this.confirm = null; this.feast = null; return this.update(true); }
    if (act === 'honours') return openHonours(w, +id);
    if (act === 'filter') { this.filter = this.filter === id ? null : id; return this.update(true); }
    if (act === 'open') { this.openHouses ||= new Set(); if (!this.openHouses.delete(+id)) this.openHouses.add(+id); return this.update(true); }
    if (act === 'kin') {
      // kin:pid:seat:key, or kin:pid:unseat.
      const q = personOf(w, +id);
      if (!q) return this.refuse(`No such person (${id}).`);
      this.say(x === 'unseat' ? w.unseatKin(q) : w.seatKin(q, y));
      return this.update(true);
    }
    if (act === 'supply') {
      // supply:from[:to[:what]]; with no sender (supply::to:what), the village best able to spare it.
      const R = this.run;
      if (y) R.what = y;
      if (x) R.to = x;
      R.from = id || this.giver(R.to, R.what)?.id || null;
      this.tab = 'supplies';
      return this.update(true);
    }
    if (act === 'run') {
      // run:from:to[:what:families]; from the form when no places are given.
      const R = this.run, from = w.byId[id || R.from], to = w.byId[x || R.to];
      if (!from || !to) return this.refuse(`No such village: ${!from ? id || R.from : x || R.to}.`);
      const r = sendRun(w, from, to, y || R.what, z !== undefined ? z === '1' : R.fam);
      if (!r.ok) return this.refuse(r.why);
      this.hooks.flash?.(`A wagon sets out from ${from.name} for ${to.name}: ${loadText(r.wagon.wagon)}.`, true);
      return this.update(true);
    }
    if (act === 'mode') { this.run.mode = id; return this.update(true); }
    if (act === 'amt') {
      const R = this.run, t = w.byId[R.from]?.town;
      R.amount = id === 'all' || !t ? null : Math.max(0, (R.amount ?? orderSpare(t, R.good)) + +id);
      return this.update(true);
    }
    if (act === 'order') {
      const R = this.run, from = w.byId[R.from], to = w.byId[R.to];
      if (!from?.town || !to) return this.refuse('Pick both villages.');
      const n = R.amount ?? orderSpare(from.town, R.good), r = sendOrder(w, from, to, R.good, n);
      if (!r.ok) return this.refuse(r.why);
      this.hooks.flash?.(`A wagon sets out from ${from.name} for ${to.name}: ${r.order.want} ${GOODS[r.order.good].name.toLowerCase()} ordered.`, true);
      R.amount = null;
      return this.update(true);
    }
    if (act === 'ocancel') {
      const r = cancelOrder(w, +id);
      if (!r.ok) return this.refuse(r.why);
      return this.update(true);
    }
    if (act === 'wagons') {
      // Better wagons for the realm, their planks and iron from the village sending, or your seat.
      const r = buyWagons(w, 0, w.byId[this.run.from]);
      if (!r.ok) return this.refuse(r.why);
      this.hooks.flash?.(`Your realm now drives ${r.next.name.toLowerCase()}: ${loadSize(r.next)}.`, true);
      return this.update(true);
    }
    if (act === 'match') {
      const p = personOf(w, +id), r = p ? lesserMatch(w, p) : { ok: false, why: 'Nobody to match' };
      if (!r.ok) return this.refuse(r.why);
      const words = `${p === lordOf(w, 0) ? 'You are' : `${p.name} is`} wed to ${r.spouse.name}, of a lesser family.`;
      w.chron(words);
      w.log(words, 1);
      this.hooks.flash?.(words, true);
      return this.update(true);
    }
    // The feast's card (court.js): opened, its guests chosen, held or put away.
    if (act === 'feast') {
      if (!id) { this.feast = { ask: new Set(), choosing: false }; return this.update(true); }
      if (id === 'no') this.feast = null;
      else if (id === 'choose') this.feast.choosing = !this.feast.choosing;
      else if (id === 'ask') { const h = +x; this.feast.ask.has(h) ? this.feast.ask.delete(h) : this.feast.ask.add(h); }
      else if (id === 'hold') {
        const r = holdFeast(w, 0, [...this.feast.ask]);
        this.say(r);
        if (r.ok) this.feast = null;
      }
      return this.update(true);
    }
    if (act === 'gift') { this.say(giftPerson(w, +id)); return this.update(true); }
    if (act === 'school') { const r = schoolMage(w, +id, { p: w.byId[y], kind: x }); this.say(r.ok ? { ok: true, text: `Sent to the ${BUILDINGS[x].name} of ${w.byId[y].name}.` } : { ok: false, text: r.why }); return this.update(true); }
    if (act === 'sendhome') { this.say(sendHome(w, +id)); return this.update(true); }
    if (act === 'learn' || act === 'form' || act === 'teach') { spellClick(w, this, act, id, x, y); return this.update(true); }
    if (act === 'foster') { this.say(askFoster(w, +id)); return this.update(true); }
    if (act === 'wardhome') { this.say(sendWardHome(w, +id)); return this.update(true); }
    if (act === 'back') { this.say(backByYou(w, +id, +x)); return this.update(true); }
    if (act === 'release') {
      const key = `release:${id}`;
      if (this.confirm !== key) { this.confirm = key; return this.update(true); }
      this.confirm = null;
      this.say(releaseCaptive(w, +id));
      return this.update(true);
    }
    if (act === 'insult') {
      const key = `insult:${id}`;
      if (this.confirm !== key) { this.confirm = key; return this.update(true); }
      this.confirm = null;
      this.say(w.insultByYou(+id));
      return this.update(true);
    }
    if (act === 'v') {
      // v:vassal:act[:arg]. Arrests and taking land back ask twice.
      const v = w.vassals.find(o => o.id === +id);
      if (!v) return this.refuse(`No such vassal (${id}).`);
      const key = b.dataset.act;
      if ((x === 'arrest' || x === 'revoke' || x === 'marry' || x === 'claim') && this.confirm !== key) { this.confirm = key; return this.update(true); }
      this.confirm = null;
      // Their men are called by the Muster sheet, with only their share ticked.
      if (x === 'muster') { this.hide(); return this.hooks.muster({ vassal: v.id }); }
      const arg = x === 'grant' || x === 'revoke' ? w.byId[y] : y;
      this.say(w.vassalAct(v, x, arg));
      return this.update(true);
    }
    if (act === 'cancel') { this.confirm = null; return this.update(true); }
  }

  // The purse and what vassals have paid, every ten seconds of game time, two minutes kept.
  sample() {
    const w = this.w, L = this.ledger, last = L.at(-1);
    if (last && w.time < last.t) L.length = 0;
    if (last && w.time - last.t < 10) return;
    L.push({ t: w.time, gold: FACTIONS[0].gold, paid: w.vassals.reduce((n, v) => n + (v.paid || 0), 0) });
    if (L.length > 13) L.shift();
  }
  rate(k) {
    const L = this.ledger;
    if (L.length < 3) return null;
    const a = L[0], b = L.at(-1);
    return (b[k] - a[k]) / Math.max(1, b.t - a.t) * 60;
  }

  // Redrawn about once a second while open, never while a list is dropped down.
  update(now = false) {
    this.sample();
    if (!this.open) return;
    const t = performance.now();
    if (!now && (t - this.at < 1000 || this.pressed || this.el.contains(document.activeElement) && (document.activeElement.tagName === 'SELECT' || document.activeElement.type === 'number'))) return;
    this.at = t;
    const w = this.w;
    // A tab shows once what it is about has arrived (ui/unlocks.js); one that has not is never offered.
    // (before the rank of Lord the screen holds only your people: you have a lord, an heir and captains from the first)
    const early = !unlocked(w, 'realm'), shown = ([k]) => (early ? k === 'people' : unlocked(w, `tab:${k}`));
    if (!shown([this.tab])) this.tab = early ? 'people' : 'realm';
    const tabs = TABS.filter(shown).map(([k, name]) => `<button data-act="tab:${k}" class="${this.tab === k ? 'on' : ''}">${name}${this.badge(k)}</button>`).join('');
    const body = this[`tab_${this.tab}`]?.() ?? this.tab_realm();
    const html = `<header><h2>${ico('crown', '#e8c45a')} Your realm <small>${esc(w.rank)} · ${plural(w.pois.filter(p => p.owner === 0).length, 'place')} · ${num(FACTIONS[0].gold)} gold</small></h2>
      <nav>${tabs}</nav><button data-act="close" class="close" title="Close (Tab or Esc)">✕</button></header><div class="body">${body}</div>`;
    if (html === this.html) return;
    this.html = html;
    if (!this.el.firstChild) { this.el.innerHTML = html; return; }
    // Only what changed is touched, so hover, focus, tooltips and scroll stay put.
    const next = document.createElement('aside');
    next.innerHTML = html;
    patch(this.el, next);
  }

  // A count on a tab when something there needs you.
  badge(k) {
    const w = this.w;
    let n = 0;
    if (k === 'people') n = allShown(peopleGroups(w)).filter(p => troubled(w, p)).length;
    if (k === 'villages') n = w.pois.filter(p => p.owner === 0 && p.town && (p.town.starving || p.town.revolt || p.town.underAttack || p.town.mood < 30)).length;
    if (k === 'council') n = Object.keys(SEATS).filter(s => !seatHolder(w, s)).length && (living(w).some(v => !v.council) || w.kinAtCourt().some(q => !q.council)) ? 1 : 0;
    return n ? ` <b class="badge">${n}</b>` : '';
  }

  // ---- Realm: the overview ----

  tab_realm() {
    const w = this.w;
    const towns = w.pois.filter(p => p.owner === 0);
    const people = towns.reduce((n, p) => n + (p.town ? p.town.population : p.eco?.pop || 0), 0);
    const vmen = living(w).reduce((n, v) => n + powerOf(w, v).men, 0);
    const money = this.money();
    const rivals = FACTIONS.slice(1, w.bandits).filter(h => h.alive);
    const top = rivals.sort((a, b) => w.strength(b.index) - w.strength(a.index))[0];
    // (after the crowning the one to measure yourself by is the north: the houses are sworn to you)
    const north = northState(w);
    const waves = north ? waveHosts(w).map(x => x.text).join('; ') || nextWords(w) : '';
    // (past the Gate is Norrhold's own land, counted from the start: specs/V3_6 rule 30)
    const beyondGate = north && !inHomeland(w) ? `<br>Beyond the Gate: ${w.homeland.gateRoads.length} jarldoms and the Winter Throne` : '';
    const against = north ? `Norrhold: ${num(w.strength(w.invader))} · ${inHomeland(w) ? homelandLine(w) : `${north.camps} of ${north.campsOf} war camps stand`}${waves ? `<br>${esc(waves)}` : ''}${beyondGate}`
      : top ? `${esc(top.short || top.name)}: ${num(w.strength(top.index))}` : 'no rival left';
    const tile = (label, value, sub = '', cls = '') => `<div class="tile ${cls}"><small>${label}</small><b>${value}</b><small>${sub}</small></div>`;
    const tiles = `<div class="tiles">${tile('Places', towns.length, `${towns.filter(p => p.vassal).length} held by vassals`)}
      ${tile('People', num(people), 'in all your places')}
      ${tile('Soldiers', num(yourMen(w) + vmen), vmen ? `${num(vmen)} of them vassals' men` : 'under your banners')}
      ${tile('Gold a minute', signed(money.net), money.observed !== null ? `${signed(money.observed)} seen in the purse` : 'planned', money.net >= 0 ? 'good' : 'bad')}
      ${tile('Strength', num(w.strength(0)), against)}</div>`;

    const needs = alerts(w).filter(a => a.level >= 2).sort((a, b) => b.level - a.level).slice(0, 7);
    const go = at => !at ? '' : at.vassal && at.owner === 0 ? `<button data-act="pick:${at.vassal}">Deal</button><button data-act="map:${at.id}">Map</button>` : at.units ? `<button data-act="army:${at.id}">Find</button>` : at.town && !at.vassal ? `<button data-act="go:${at.id}">Go</button><button data-act="map:${at.id}">Map</button>` : `<button data-act="map:${at.id}">Map</button>`;
    const needBox = `<section class="box"><h4>${ico('warning')} Needs you</h4>${needs.length ? needs.map(a => `<div class="line"><span class="lvl l${a.level}"></span><span class="grow">${esc(a.text)}</span><span class="acts">${go(a.at)}</span></div>`).join('') : '<p class="ok">Nothing pressing. The realm is quiet.</p>'}</section>`;

    const counsel = `<section class="box"><h4>${ico('chronicle')} Your council advises</h4>${this.counsel().map(c => this.counselLine(c)).join('')}<p class="note"><button data-act="tab:council">See the council</button></p></section>`;

    const vs = living(w).filter(v => !v.landless), fv = factionView(w);
    const groups = {};
    for (const v of vs) { const k = vassalWord(opinion(w, v).total); groups[k] = (groups[k] || 0) + 1; }
    const order = ['Devoted', 'Loyal', 'Content', 'Wary', 'Resentful', 'Defiant'];
    const vbox = `<section class="box"><h4>${ico('crown')} Vassals</h4>${!vs.length ? `<p class="note">${w.rank === 'Reeve' ? 'From the rank of Lord you can give villages to vassals.' : 'None yet: select one of your villages on the map and give it to a vassal.'}</p>`
      : `<p>${order.filter(k => groups[k]).map(k => `<span class="chip ${k === 'Devoted' || k === 'Loyal' || k === 'Content' ? 'good' : k === 'Wary' ? 'warn' : 'bad'}">${groups[k]} ${k.toLowerCase()}</span>`).join(' ')}</p>`
        + this.factionLine(fv)
        + vs.map(v => [v, outlook(w, v)]).sort((a, b) => a[1].now - b[1].now).slice(0, 6).map(([v, o]) => `<div class="line">${shield(v)}<span class="grow">${esc(v.name)}<br><small>${v.refusing ? '<b class="bad">Refuses dues and men</b>' : o.warn ? `<b class="warn">${esc(o.warn)}</b>` : `${WANTS[v.want]?.met(w, v) ? 'Has' : 'Wants'} ${esc(WANTS[v.want]?.text || '')}`}</small></span><span class="${opClass(o.now)}">${signed(o.now)} ${vassalWord(o.now)}</span><span class="acts"><button data-act="pick:${v.id}">Deal</button></span></div>`).join('')
        + (vs.length > 6 ? `<p class="note"><button data-act="tab:people">All ${vs.length} vassals</button></p>` : '')}${this.houseVassals(true)}</section>`;

    const met = FACTIONS.slice(1, w.bandits).filter(h => h.alive && w.knows(h.index));
    const war = met.filter(h => w.atWar(0, h.index)), friends = met.filter(h => w.dip[h.index].allied || married(w, h.index) || w.dip[h.index].vassal);
    const hbox = `<section class="box"><h4>${ico('castle')} Great houses</h4>${!met.length ? '<p class="note">You have met no great house yet.</p>'
      : `<p>${war.length ? `<b class="bad">At war with ${war.map(h => esc(h.short || h.name)).join(', ')}</b>` : 'At peace with every house you know.'}${w.coalition?.members.length ? ` <span class="chip bad">a coalition of ${w.coalition.members.length} stands against you</span>` : ''}</p>`
        + (friends.length ? `<p>Friends: ${friends.map(h => esc(h.short || h.name)).join(', ')}</p>` : '')
        + met.map(h => `<div class="line">${shield(h)}<span class="grow">${esc(h.lord)} <small>${esc(h.name)}</small></span><span class="${w.atWar(0, h.index) ? 'bad' : opClass(houseOpinion(w, h.index))}" title="${esc(houseWhy(w, h.index))}">${houseFeel(houseOpinion(w, h.index))}</span><span class="acts"><button data-act="house:${h.index}">Deal</button></span></div>`).join('')}</section>`;

    const rows = towns.filter(p => p.town && !p.vassal).map(p => villageRow(w, p));
    const worst = [...rows].sort((a, b) => a.mood - b.mood).filter((r, i) => i === 0 || r.mood < 45).slice(0, 2), hungry = [...rows].sort((a, b) => a.food - b.food)[0];
    const vilbox = `<section class="box"><h4>${ico('village')} Villages</h4>${rows.length ? `<p>${num(rows.reduce((n, r) => n + r.pop, 0))} people in ${plural(rows.length, 'village')} you run, paying ${num(rows.reduce((n, r) => n + r.tax, 0))} gold a minute.</p>`
      + worst.map(r => `<div class="line"><span class="grow">Least content: <b>${esc(r.p.name)}</b></span><span class="${r.mood >= 45 ? 'good' : r.mood >= 30 ? 'warn' : 'bad'}">${townMood(r.mood)} (${Math.round(r.mood)})</span></div>`).join('')
      + (hungry ? `<div class="line"><span class="grow">Shortest of food: <b>${esc(hungry.p.name)}</b></span><span class="${hungry.food < 3 ? 'bad' : ''}">${Math.round(hungry.food)} min</span><span class="acts"><button data-act="supply::${hungry.p.id}:food">Send food</button></span></div>` : '') : '<p class="note">You run no village yourself.</p>'}<p class="note"><button data-act="tab:villages">All villages</button></p></section>`;

    // (your lord's sheet stands where the Charters box did, the charters under it: V2-7 rule 10)
    const ahead = charterAhead(w, true), cbox = this.lordBox(ahead);
    return tiles + `<div class="boxes">${claimBox(w, { shield: h => `<i style="background:${h.color}"></i>`, ico })}${needBox}${cbox}${unlocked(w, 'tab:council') ? counsel : ''}${this.heirBox()}${vbox}${vilbox}${unlocked(w, 'tab:houses') ? hbox : ''}</div>`;
  }

  // Your lord's sheet: no buttons. Each skill and trait explains itself on hover.
  lordBox(charters) {
    const w = this.w, me = lordOf(w, 0);
    if (!me?.skills || !unlocked(w, 'lordsheet')) return charters ? `<section class="box"><h4>${ico('crown')} Charters</h4>${charters}</section>` : '';
    return `<section class="box yourlord" data-f="yourlord"><h4>${ico('crown')} Your lord</h4><div class="vhead">${miniFace(w, me, 0)}<div class="grow"><b>${esc(me.name)}</b> · Lord of ${esc((w.home.owner === 0 ? w.home : w.houses[0].seat || w.home).name)} · ${esc(lordWhere(w).text)}${this.sheetRows(me)}${this.honourLine(me)}</div></div>${charters || ''}</section>`;
  }

  // Your lord's four skills and traits, each explained on hover: in the Realm tab's box and on their People card.
  sheetRows(me) {
    const w = this.w;
    const rows = SKILLS.map(k => { const L = levelOf(me.skills[k]), tip = esc(skillTip(w, me, k)); return `<div><span title="${tip}">${cap(k)}</span><i title="${tip}">${pips(L)}</i><span title="${tip}">${LORD_T.words[L]}</span></div>`; }).join('');
    const traits = lordTraits(me).map(k => `<span title="${esc(traitTip(w, me, k))}">${esc(lordTraitName(k))}</span>`).join(' · ');
    return `<div class="lordrows"><div class="skills">${rows}</div>${traits ? `<div class="traits">${traits}</div>` : ''}</div>`;
  }

  // Your heir, in a line: the rest of your family is on the People tab.
  heirBox() {
    const w = this.w, heir = heirOf(w, 0);
    if (!heir) return '';
    const best = unlocked(w, 'heirsheets') && isGrown(w, heir) ? heirBest(w, 0, heir) : null;
    return `<section class="box heir-box"${best ? ` title="${esc(`Would take up your house as a ${skillWords(...best)}.`)}"` : ''}><div class="line">${miniFace(w, heir, 0)}<span class="grow">Your heir: <b>${esc(heir.name)}</b>, ${toldYears(w, heir) ?? lifeWord(w, heir)}</span><span class="acts"><button data-act="who:${heir.pid}">see People</button></span></div></section>`;
  }

  factionLine(fv) {
    if (fv.F && fv.members.length) {
      const risk = fv.men / Math.max(1, fv.yours), king = fv.members.length >= 2 && claimant(this.w, fv.members), K = king && FACTIONS[king.house];
      return `<div class="faction"><b class="bad">⚑ A faction against you</b>: ${fv.members.map(v => esc(v.name)).join(', ')}.
        ${fv.members.length < 2 ? 'Alone for now; it needs a second to make a demand.' : fv.demandIn !== null ? `They will make their demand in ${clock(fv.demandIn)}.` : 'They have made their demand.'}
        ${K ? `<b class="warn">They would have ${esc(K.lord)} of ${esc(K.name)} for king</b> (${esc(king.why)}).<br>Give way: light dues and levies, ${esc(K.name)} your ally, about ${kingGift(this.w)} gold to it, no place lost.<br>Refuse: they rise, their villages go over to ${esc(K.name)}, which goes to war on you.` : ''}
        Their men: ${num(fv.men)}${fv.members.some(v => v.title) ? ' (a titled lord\'s count double)' : ''} against your ${num(fv.yours)} (${risk > 0.6 ? '<b class="bad">a grave threat</b>' : risk > 0.25 ? '<b class="warn">a real threat</b>' : 'a small threat'}).
        <small>Win members back with gifts, honours and what they want, or arrest the worst of them.</small></div>`;
    }
    if (fv.close.length >= 2) return `<div class="faction"><b class="warn">Discontent</b>: ${fv.close.map(v => esc(v.name)).join(', ')} are near to banding together (opinion −10 or worse makes a faction).</div>`;
    return '';
  }

  // ---- the council's counsel: one line from each seat ----

  counsel() {
    const w = this.w;
    const out = [];
    const rows = w.pois.filter(p => p.owner === 0 && p.town && !p.vassal).map(p => villageRow(w, p));
    // The steward: food and building goods short anywhere, and the coffers.
    {
      let text = null, btn = null;
      const short = rows.filter(r => r.food < 3 || r.t.starving).sort((a, b) => a.food - b.food)[0];
      const cold = rows.filter(r => r.t.cold || r.wood < 10).sort((a, b) => a.wood - b.wood)[0];
      if (short) {
        const g = this.giver(short.p.id, 'food');
        text = `${short.p.name} has food for ${Math.round(short.food)} minutes${g ? `; ${g.name} can spare some.` : ', and no village can spare any. Build farms or buy grain.'}`;
        if (g) btn = [`run:${g.id}:${short.p.id}:food:0`, `Send food from ${g.name}`];
      } else if (cold) {
        const g = this.giver(cold.p.id, 'build');
        text = `${cold.p.name} is short of wood${cold.t.cold ? ' and its hearths are cold' : ''}${g ? `; ${g.name} can spare some.` : '.'}`;
        if (g) btn = [`run:${g.id}:${cold.p.id}:build:0`, `Send goods from ${g.name}`];
      } else {
        const m = this.money();
        text = m.net >= 0 ? `The stores hold and the coffers fill: ${signed(m.net)} gold a minute.` : `We pay out more than we take in: ${signed(m.net)} gold a minute. Raise taxes, or let some knights or sellswords go.`;
      }
      out.push({ seat: 'steward', text, btn });
    }
    // The marshal: who marches on us, or how we stand.
    {
      const threat = w.armies.filter(a => !a.gone && a.side !== 0 && !a.wagon && a.visible && !a.retreating && a.target?.owner === 0)
        .sort((a, b) => headcount(b.units) - headcount(a.units))[0];
      let text, btn = null;
      const eye = eyesOnYou(w)[0];
      if (eye) {
        // Outriders at a place of yours: say what would close the opening, only what can be done (pounce.js).
        const p = eye.p, ours = p.town ? p.town.garrison().reduce((n, r) => n + r.alive, 0) : headcount(p.garrison || []);
        const answers = ['bring an army back within reach of it'];
        if (arrierePlan(w, p, [p]).men) answers.push('call its arrière-ban to its own gates (Muster)');
        if (p.town && !p.town.battle.walls.any) answers.push('finish a wall');
        answers.push(`pay them off (${pounceOf(w).pay} gold)`);
        text = `${eye.h.short}'s outriders are counting the men at ${p.name}, where we have ${ours}. We have ${minutes(eye.left)}: ${answers.slice(0, -1).join(', ')}, or ${answers.at(-1)}.`;
        btn = [`house:${eye.h.index}`, `Deal with ${eye.h.short}`];
      } else if (threat) {
        const S = seenAs(threat), to = threat.target, ours = to.town ? to.town.garrison().reduce((n, r) => n + r.alive, 0) : headcount(to.garrison || []);
        text = `${S.name}${S.men ? ` (${S.men} men)` : ''} marches on ${to.name}, where we have ${ours} men.`;
        btn = [`map:${to.id}`, `Look at ${to.name}`];
      } else {
        const north = northState(w);
        const top = north ? null : FACTIONS.slice(1, w.bandits).filter(h => h.alive && w.knows(h.index)).sort((a, b) => w.strength(b.index) - w.strength(a.index))[0];
        const wave = north ? waveHosts(w)[0] : null;
        text = `${wave ? `${wave.text}.` : 'No foe marches on us.'} ${num(yourMen(w))} men stand under your banners${north ? `; Norrhold is ${w.strength(w.invader) > w.strength(0) ? 'stronger than us' : 'weaker than us'}` : top ? `; ${top.name}, the strongest house we know, is ${w.strength(top.index) > w.strength(0) ? 'stronger than us' : 'weaker than us'}` : ''}.`;
        // Raids grow with the realm: a wall is the cheap answer, and the one thing the player may not have found.
        const bare = rows.filter(r => !r.t.battle.walls.any);
        if (bare.length && rows.length) text += ` ${bare.length === rows.length ? 'No village of ours has a wall' : bare.length === 1 ? `${bare[0].p.name} has no wall` : `${bare.length} of our villages have no wall`}: the Walls tab in a village builds palisades, towers and gates.`;
      }
      out.push({ seat: 'marshal', text, btn });
    }
    // The envoy: a house turning against us, or one ready to be a friend.
    {
      const met = FACTIONS.slice(1, w.bandits).filter(h => h.alive && w.knows(h.index));
      const op = h => houseOpinion(w, h.index);
      const sour = met.filter(h => !w.atWar(0, h.index) && op(h) < -15).sort((a, b) => op(a) - op(b))[0];
      const warm = met.filter(h => !w.atWar(0, h.index) && !w.dip[h.index].allied && !married(w, h.index) && !w.dip[h.index].vassal && op(h) >= 20).sort((a, b) => op(b) - op(a))[0];
      const war = met.filter(h => w.atWar(0, h.index));
      let text, btn = null;
      if (sour) { text = `${sour.lord} of ${sour.name} grows ${houseFeel(op(sour)).toLowerCase()} toward us. A gift would cool them.`; btn = [`house:${sour.index}`, `Deal with ${sour.short || sour.name}`]; }
      else if (warm) { text = `${warm.lord} is warm toward us (${op(warm)}): an alliance or a marriage may be had.`; btn = [`house:${warm.index}`, `Deal with ${warm.short || warm.name}`]; }
      else if (war.length) { text = `We are at war with ${war.map(h => h.name).join(', ')}. Peace can be bought when they tire of it.`; btn = [`house:${war[0].index}`, `Deal with ${war[0].short || war[0].name}`]; }
      else text = met.length ? 'The houses are quiet toward us.' : 'We have met no great house yet.';
      out.push({ seat: 'envoy', text, btn });
    }
    return out;
  }

  counselLine(c) {
    const w = this.w, S = SEATS[c.seat], v = seatHolder(w, c.seat);
    if (!v) return `<div class="line counsel dim"><b>${S.name}</b><span class="grow">The seat is empty: ${c.seat === 'steward' ? 'nobody counts the stores for you' : c.seat === 'marshal' ? 'nobody watches the roads for you' : 'nobody listens at the houses\' doors'}.</span></div>`;
    return `<div class="line counsel"><b>${S.name}</b><span class="grow">${esc(c.text)} <small>— ${esc(v.name)}</small></span>${c.btn ? `<span class="acts"><button data-act="${c.btn[0]}">${esc(c.btn[1])}</button></span>` : ''}</div>`;
  }

  // ---- Villages ----

  tab_villages() {
    const w = this.w;
    const rows = w.pois.filter(p => p.owner === 0).map(p => villageRow(w, p));
    const by = { name: r => r.p.name, pop: r => -r.pop, mood: r => r.t ? r.mood : 999, food: r => r.food, tax: r => -r.tax, men: r => -r.men, vets: r => -(r.vets || 0), needs: r => (r.word ? r.word.rank : 10 - Math.max(0, ...r.trouble.map(t => t[1]))) }[this.sort] || (r => -r.pop);
    rows.sort((a, b) => (b.p === w.home) - (a.p === w.home) || (!!a.v - !!b.v) || (by(a) < by(b) ? -1 : by(a) > by(b) ? 1 : 0));
    const tot = k => rows.filter(r => r.t).reduce((n, r) => n + (r[k] || 0), 0);
    const head = (k, label, tip = '') => `<th title="${tip}">${k ? `<button class="sort${this.sort === k ? ' on' : ''}" data-act="sort:${k}">${label}</button>` : label}</th>`;
    const runs = rows.filter(r => r.t && !r.v);
    const tr = r => {
      const T = r.trouble.sort((a, b) => b[1] - a[1]).map(([s, l]) => `<span class="l${l}">${esc(s)}</span>`).join('') || '<span class="ok">All well</span>';
      const who = r.v ? `Held by ${esc(r.v.name)}` : r.p === w.home ? 'Your seat' : r.governor ? 'Governor on' : 'You run it';
      const room = r.t ? `<div class="bar" title="${r.pop} of ${r.room} homes filled"><i style="width:${Math.min(100, r.pop / Math.max(1, r.room) * 100)}%"></i></div>` : '';
      const mood = r.t ? `<td class="${r.mood >= 45 ? 'good' : r.mood >= 30 ? 'warn' : 'bad'}">${townMood(r.mood)} <small>${Math.round(r.mood)}</small></td>`
        : `<td class="${opClass(r.mood)}" title="The vassal's opinion of you">${r.v ? `${signed(r.mood)} ${vassalWord(r.mood)}` : ''}</td>`;
      return `<tr class="${r.v ? 'vas' : ''}"><th>${r.v ? shield(r.v) : ''}<b>${esc(r.p.name)}</b><br><small>${who}</small></th>
        <td title="${r.t ? (r.newcomers > 0.05 ? `About ${r.newcomers.toFixed(1)} newcomers a minute` : `No newcomers${r.newWhy ? `: ${r.newWhy}` : ''}`) : ''}">${num(r.pop)}${r.t ? `<small>/${num(r.room)}</small>${r.newcomers > 0.05 ? ` <small class="good">+${r.newcomers.toFixed(1)}</small>` : ''}` : ''}${room}</td>
        ${mood}
        <td class="${r.food < 1 ? 'bad' : r.food < 3 ? 'warn' : ''}" title="Food in the stores lasts this long: each person eats once a minute${r.t?.yardMeals() ? `. ${r.t.yardMeals()} more meals lie ${r.t.yardPlaces()}` : ''}">${Math.round(r.food)} min</td>
        <td class="goods">${ico('wood')}${num(r.wood)} ${ico('stone')}${num(r.stone)} ${ico('iron')}${num(r.iron)} <span title="${armsNote(r.stock)}">${ico('swords')}${num(r.arms)}</span></td>
        <td>${num(r.men)}</td><td>${r.vets === undefined ? '' : num(r.vets)}</td><td>${r.t ? r.tax.toFixed(0) : r.v ? '<small>dues</small>' : ''}</td>
        <td class="trouble">${r.word ? r.word.cause === 'well' ? `<span class="ok">${esc(r.word.text)}</span>` : `<button class="word" data-act="word:${r.p.id}" title="Click to be shown in ${esc(r.p.name)}">${esc(r.word.text)}</button>` : T}</td>
        <td class="acts">${r.t && !r.v && r.t.buildings.some(b => b.B.recipes) ? `<button data-act="shops:${r.p.id}" class="${this.shops.has(r.p.id) ? 'on' : ''}" title="What ${esc(r.p.name)}'s workshops make">Workshops ${this.shops.has(r.p.id) ? '▴' : '▾'}</button>` : ''}${r.t && !r.v ? `<button data-act="go:${r.p.id}">Go</button>` : ''}${r.v ? `<button data-act="pick:${r.v.id}">Vassal</button>` : ''}<button data-act="map:${r.p.id}">Map</button>${r.t && !r.v && runs.length > 1 ? `<button data-act="supply:${r.p.id}" title="Send a wagon of goods from ${esc(r.p.name)} to another village">Send</button>` : ''}</td></tr>${r.t && !r.v && this.shops.has(r.p.id) ? this.workshops(r.p) : ''}`;
    };
    return `<table class="villages"><thead><tr>${head('name', 'Place')}${head('pop', 'People', 'People / homes, and newcomers a minute')}${head('mood', 'Mood')}${head('food', 'Food', 'How long the stores feed everyone')}
      <th title="Wood, stone and iron free in store; weapons and armour">Goods</th>${head('men', 'Men', 'Soldiers in and around it')}${head('vets', 'Veterans', 'Villagers at home who have fought as levies: they can drill or train as elite men')}${head('tax', 'Tax', 'Tax gold a minute')}${head('needs', "Steward's word", 'The one thing holding each village back; for a vassal, what is wrong there')}<th></th></tr></thead>
      <tbody>${rows.map(tr).join('')}</tbody>
      <tfoot><tr><th>${plural(runs.length, 'village')} you run</th><td>${num(tot('pop'))}</td><td></td><td></td><td class="goods">${ico('wood')}${num(tot('wood'))} ${ico('stone')}${num(tot('stone'))} ${ico('iron')}${num(tot('iron'))} <span title="${armsNote(...rows.filter(r => r.t).map(r => r.stock))}">${ico('swords')}${num(tot('arms'))}</span></td><td>${num(tot('men'))}</td><td>${num(tot('vets'))}</td><td>${tot('tax').toFixed(0)}</td><td></td><td></td></tr></tfoot></table>
      <p class="note">Click a column to sort. Food is how long the stores feed everyone. The steward's word names what holds a village back: click it to be shown. A vassal's place shows its tally and the vassal's opinion of you.</p>`;
  }

  // A village's recipe switches, each kind of workshop once (Town.toggleDefault).
  workshops(p) {
    const t = p.town, kinds = new Map();
    for (const b of t.buildings) if (b.B.recipes) (kinds.get(b.kind) || kinds.set(b.kind, []).get(b.kind)).push(b);
    const goods = o => Object.entries(o).map(([g, n]) => `${n} ${ico(GOODS[g].icon, GOODS[g].color, GOODS[g].name.toLowerCase())}`).join(' + ');
    const lines = [...kinds].map(([kind, list]) => {
      const B = BUILDINGS[kind], off = t.defaultOff(kind), hand = list.filter(b => b.hand).length;
      const switches = B.recipes.map((r, i) => {
        const made = r.buy ? `buys ${Object.keys(r.out).map(g => GOODS[g].name.toLowerCase()).join()}` : r.gold ? `sells ${Object.keys(r.in).map(g => GOODS[g].name.toLowerCase()).join()}` : `makes ${Object.keys(r.out).map(g => GOODS[g].name.toLowerCase()).join()}`;
        return `<button data-act="recipe:${p.id}:${kind}:${i}" class="shop${off.has(i) ? '' : ' on'}" title="${cap(made)}: ${off.has(i) ? 'off' : 'on'}">${r.buy ? `${ico('gold')} → ${goods(r.out)}` : `${goods(r.in)} → ${r.gold ? `${r.gold} ${ico('gold')}` : goods(r.out)}`}</button>`;
      }).join('');
      return `<div class="shopline"><span class="kind">${ico(B.icon)} ${B.name} <small>×${list.length}${hand ? ` · ${hand} set by hand` : ''}</small></span><span class="switches">${switches}</span></div>`;
    });
    return `<tr class="shops"><td colspan="10">${lines.join('')}</td></tr>`;
  }

  // ---- Supplies ----

  // The one-good half of the form: which good, how much, and what that will take (supply.js sendOrder).
  oneGood(from, to, ends) {
    const w = this.w, R = this.run, t = from.town;
    const held = Object.keys(GOODS).filter(g => orderSpare(t, g) >= 1);
    // (a good you picked stays picked when it runs out, so the form says so rather than switching under you)
    if (!R.good || !GOODS[R.good]) R.good = held[0] || 'wood';
    const list = held.includes(R.good) ? held : [R.good, ...held];
    const spare = orderSpare(t, R.good), n = R.amount ?? spare, c = orderCheck(w, from, to, R.good, n), name = GOODS[R.good].name.toLowerCase();
    return `<div class="form">${ends}
      <label>Good <select data-set="good">${list.map(g => `<option value="${g}" ${g === R.good ? 'selected' : ''}>${GOODS[g].name} (${num(orderSpare(t, g))})</option>`).join('')}</select></label>
      <span class="amount">Amount <button data-act="amt:-10" title="Ten fewer">−</button><input type="number" min="0" step="1" data-set="amount" value="${n}"><button data-act="amt:10" title="Ten more">+</button><button data-act="amt:all" class="${R.amount === null ? 'on' : ''}" title="All ${esc(from.name)} can load now">All spare</button></span></div>
      <p class="${c.ok ? '' : 'warn'}">${c.ok ? `${c.trips === 1 ? 'One trip' : `${c.trips} trips of up to ${c.cap}`}: the last arrives in about ${clock(c.eta)}.${n > spare ? ` ${esc(from.name)} has ${num(spare)} now; the order ends when it has no more to give.` : ''}` : esc(c.why)}</p>
      <button data-act="order" class="on" ${c.ok ? '' : 'disabled'}>${ico('caravan')} Send ${num(n)} ${name}</button>
      <p class="note">The wagon goes there and back until it has all arrived, loading at each visit, and holds one of the village's wagon places meanwhile. A raider who meets it takes that load.</p></section>`;
  }

  tab_supplies() {
    const w = this.w;
    const runs = w.pois.filter(p => p.owner === 0 && p.town && !p.vassal);
    if (runs.length < 2) return '<p class="note">Supplies go between villages you run. Once you hold two, you can send a wagon of food, building goods and a few families from one to the other here.</p>';
    const R = this.run;
    if (!runs.some(p => p.id === R.from)) R.from = (w.home?.town && w.home.id !== R.to ? w.home : runs.find(p => p.id !== R.to)).id;
    if (!runs.some(p => p.id === R.to) || R.to === R.from) R.to = runs.find(p => p.id !== R.from).id;
    const from = w.byId[R.from], to = w.byId[R.to];
    const opts = (sel, skip) => runs.filter(p => p.id !== skip).map(p => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${esc(p.name)}</option>`).join('');
    const c = runCheck(w, from, to, R.what, R.fam);
    const modes = [['share', 'A share of each good'], ['one', 'One good']].map(([k, n]) => `<button data-act="mode:${k}" class="${R.mode === k ? 'on' : ''}">${n}</button>`).join('');
    const ends = `<label>From <select data-set="from">${opts(R.from)}</select></label><span class="arrow">→</span>
      <label>To <select data-set="to">${opts(R.to, R.from)}</select></label>`;
    const head = `<section class="box supply"><h4>${ico('caravan')} Send a wagon</h4><p class="acts-row">${modes}</p>`;
    const form = R.mode === 'one' ? head + this.oneGood(from, to, ends) : head + `
      <div class="form">${ends}
      <label>Carry <select data-set="what">${Object.entries(RUN_KINDS).map(([k, n]) => `<option value="${k}" ${k === R.what ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="check"><input type="checkbox" data-set="fam" ${R.fam ? 'checked' : ''}> and four families, if it can spare them</label></div>
      <p class="${c.ok ? '' : 'warn'}">${c.ok ? `It would carry ${loadText(c.load)}: about ${clock(c.eta)} on the road.` : esc(c.why)}</p>
      <button data-act="run" class="on" ${c.ok ? '' : 'disabled'}>${ico('caravan')} Send the wagon</button>
      <p class="note">A village sends half of what it has spare of each good, and keeps the rest. ${['', 'One wagon', 'Two wagons', 'Three wagons'][outFrom(w, 0)]} out from a village at once. A raider who meets it on the road takes the lot; one of your armies can ride with it.</p></section>`;
    // Better wagons, bought once for the whole realm, as a keep is raised.
    const tier = wagonsOf(0), plan = wagonPlan(w, 0, from), nx = plan.next;
    const wagons = `<section class="box"><h4>${ico('caravan')} Wagons</h4><p>Your realm drives <b>${esc(tier.name.toLowerCase())}</b>: ${loadSize(tier)}.</p>
      ${nx ? `<button data-act="wagons" ${plan.ok ? '' : 'disabled'} title="${esc(plan.ok ? `Planks and iron from ${plan.src.name}` : plan.why)}">${ico('caravan')} Buy ${esc(nx.name.toLowerCase())}: ${nx.gold} gold, ${nx.planks} planks, ${nx.iron} iron</button>
      <p class="${plan.ok ? 'note' : 'warn'}">${plan.ok ? `${cap(loadSize(nx))}. The planks and iron come from ${esc(plan.src.name)}.` : esc(plan.why)}</p>` : '<p class="note">These are the best wagons there are.</p>'}
      <p class="note">A bigger load tempts raiders more.</p></section>`;

    const rows = runs.map(p => villageRow(w, p));
    const short = [];
    for (const r of rows) {
      if (r.food < 4) short.push([r, 'food', `Food for ${Math.round(r.food)} min`]);
      if (r.wood < 20 || r.t.cold) short.push([r, 'build', r.t.cold ? 'Cold hearths' : `Only ${num(r.wood)} wood`]);
    }
    const shortBox = `<section class="box"><h4>${ico('warning')} Short of</h4>${short.length ? short.map(([r, what, why]) => {
      const g = this.giver(r.p.id, what);
      const coming = w.armies.some(a => a.wagon?.run && a.wagon.to === r.p && !a.gone);
      return `<div class="line"><b>${esc(r.p.name)}</b><span class="grow warn">${why}${coming ? ' <small class="good">· a wagon is on its way</small>' : ''}</span><span class="acts">${g ? `<button data-act="run:${g.id}:${r.p.id}:${what}:0">Send ${what === 'food' ? 'food' : 'goods'} from ${esc(g.name)}</button>` : '<small>nobody can spare any</small>'}</span></div>`;
    }).join('') : '<p class="ok">Every village has food and wood enough.</p>'}</section>`;

    const carts = w.armies.filter(a => a.wagon?.run && !a.wagon.order && a.side === 0 && !a.gone);
    const orders = ordersOf(w).map(o => {
      const S = orderStatus(w, o), guard = S.cart && w.armies.find(a => a.escort === S.cart.id && !a.gone);
      const trips = S.trips ? `, ${plural(S.trips, 'more trip')}, about ${Math.max(1, Math.round(S.eta / 60))} min` : '';
      return `<div class="line"><span class="grow"><b>${cap(GOODS[o.good].name.toLowerCase())}, ${esc(o.from.name)} → ${esc(o.to.name)}</b>: ${o.delivered} of ${o.want} delivered${trips}<br><small>${esc(S.doing)}${S.cart ? guard ? ` · guarded by ${esc(guard.name)}` : ' · unguarded' : ''}${o.lost ? ` · ${o.lost} lost` : ''}</small></span><span class="acts">${S.cart ? `<button data-act="army:${S.cart.id}">Find</button>` : ''}${o.cancelled ? '' : `<button data-act="ocancel:${o.id}" title="Stop this order. A wagon on the road finishes its trip.">Cancel</button>`}</span></div>`;
    }).join('');
    const road = `<section class="box"><h4>${ico('map')} On the road</h4>${orders}${carts.length ? carts.map(a => {
      const W = a.wagon, left = runTime(w, a, W.to);
      const guard = w.armies.find(o => o.escort === a.id && !o.gone);
      return `<div class="line"><span class="grow"><b>${esc(W.from.name)} → ${esc(W.to.name)}</b>: ${loadText(W)}<br><small>${W.bought ? 'Bought at market' : 'Supply run'} · ${clock(left)} to go${guard ? ` · guarded by ${esc(guard.name)}` : ' · unguarded'}</small></span><span class="acts"><button data-act="army:${a.id}">Find</button></span></div>`;
    }).join('') : orders ? '' : '<p class="note">No wagons on the road.</p>'}</section>`;

    const spare = `<section class="box wide"><h4>What each village can spare</h4><table><thead><tr><th>Village</th>${[['Food', 'food'], ['Wood', 'wood'], ['Planks', 'planks'], ['Stone', 'stone'], ['Ore', 'ore'], ['Iron', 'iron']].map(([h, g]) => `<th title="A wagon takes at most ${runCap(0, g)}">${h}</th>`).join('')}<th title="Flax, hides, feathers, string, leather and flour">Other crafting</th><th title="A wagon takes arms for at most ${runCap(0, 'spears')} men">Arms</th><th title="A wagon takes four families">Families</th><th></th></tr></thead><tbody>${runs.map(p => {
      const L = runLoad(p), A = runLoad(p, 'arms'), n = g => L.goods[g] || 0;
      const other = RUN_GROUPS.craft.filter(g => g !== 'ore' && g !== 'iron').reduce((k, g) => k + n(g), 0), busy = runsFrom(w, p) >= outFrom(w, 0);
      return `<tr><th><b>${esc(p.name)}</b></th><td>${n('food') + n('bread')}</td><td>${n('wood')}</td><td>${n('planks')}</td><td>${n('stone')}</td><td>${n('ore')}</td><td>${n('iron')}</td><td>${other}</td><td title="${armsNote(A.goods)}">${armsCount(A.goods)}</td><td>${L.people || '<small>none</small>'}</td>
        <td class="acts">${busy ? '<small>wagon out</small>' : `<button data-act="supply:${p.id}">Send from here</button>`}</td></tr>`;
    }).join('')}</tbody></table><p class="note">A wagon takes half of what a village has spare, up to a limit on each good (hover a heading).</p></section>`;
    return `<div class="boxes">${form}${wagons}${shortBox}${road}</div>${spare}`;
  }

  // ---- Vassals ----

  // Great houses that have bent the knee: the same list as your knights, with their terms and a look round each
  // place (world.overseer / campaign.visitVassal: read-only, the way a knight's village is shown).
  houseVassals(compact = false) {
    const w = this.w, hs = FACTIONS.filter(h => w.sworn(h.index));
    if (!hs.length) return '';
    const rows = hs.map(h => {
      const places = w.pois.filter(p => p.owner === h.index).sort((a, b) => (b === h.seat) - (a === h.seat));
      const men = places.reduce((n, p) => n + (p.town ? p.town.garrison().reduce((k, r) => k + r.alive, 0) : headcount(p.garrison || [])), 0)
        + w.armies.filter(a => a.side === h.index && !a.gone).reduce((n, a) => n + headcount(a.units), 0);
      const terms = `Peace with you · ${VASSAL_TRIBUTE} gold a minute while its coffers last${h.gold > 0 ? ` (${Math.round(h.gold)} in them)` : ' (empty now)'} · backs your claim · its places and armies light your map`;
      const look = places.slice(0, compact ? 2 : 6).map(p => `<button data-act="visit:${p.id}" title="Look round ${esc(p.name)}: you can look, not build or give orders">${ico('village')} ${esc(p.name)}</button>`).join('');
      // Land: a village of yours may be given to a house that has sworn to you, as to a knight.
      const gives = compact || w.rank === 'Reeve' ? [] : w.pois.filter(p => p.owner === 0 && p.town && p !== w.home && w.canGrantTo(p, h.index).ok);
      const give = gives.length ? `<br><span class="acts-row"><small>Give them a village:</small> ${gives.map(p => {
        const key = `hg:${p.id}:${h.index}`;
        return this.confirm === key
          ? `<span class="warn">${esc(p.name)} becomes ${esc(h.short)}'s to hold (+20 with them). They keep it if they ever break faith.</span> <button data-act="${key}" class="warn">Yes, give it</button><button data-act="cancel">No</button>`
          : `<button data-act="${key}" title="${esc(w.canGrantTo(p, h.index).warn)}">${ico('crown')} ${esc(p.name)}</button>`;
      }).join('')}</span>` : '';
      return `<div class="line house"><span class="grow"><b style="color:${h.color}">${esc(h.name)}</b> <span class="chip good">sworn to you</span><br><small>${esc(h.lord)} · ${places.length} place${places.length === 1 ? '' : 's'} · ${num(men)} men</small>${compact ? '' : `<br><small>${terms}</small>`}${give}</span>
        <span class="acts">${look}<button data-act="house:${h.index}" title="Their lord, and everything you can do with them">Deal</button></span></div>`;
    }).join('');
    return `<section class="box${compact ? '' : ' wide'}"><h4>${ico('castle')} ${compact ? 'Houses sworn to you' : 'Houses sworn to you, with their terms'}</h4>${rows}</section>`;
  }

  // Everyone you know: your family, your vassals, your captains, and each house you know; one line each, and the
  // picked one's page (specs/V2_3_RELATIONSHIPS.md 7.1).
  tab_people() {
    const w = this.w, me = lordOf(w, 0);
    if (!me) return '<p class="note">Nobody to show.</p>';
    const G = peopleGroups(w), all = allShown(G), open = this.openHouses ||= new Set();
    if (!all.some(p => p.pid === this.pick)) this.pick = (all.find(p => troubled(w, p)) || heirOf(w, 0) || me).pid;
    const picked = all.find(p => p.pid === this.pick) || me;
    const count = { friend: all.filter(p => tiedTo(w, p, 'friend')).length, rival: all.filter(p => tiedTo(w, p, 'rival')).length, need: all.filter(p => troubled(w, p)).length };
    if (this.filter && !count[this.filter]) this.filter = null;
    const F = this.filter, passes = p => !F || (F === 'need' ? troubled(w, p) : tiedTo(w, p, F));
    const chip = (k, words) => `<button data-act="filter:${k}" class="count${F === k ? ' on' : ''}" ${count[k] ? '' : 'disabled'}>${words}</button>`;
    // (can it be held for anyone but your own family: with every house that would come)
    const P0 = feastPlan(w, 0, askable(w, 0).filter(h => !declines(w, h, 0))), may = !!P0.seat && !P0.familyOnly;
    const counts = `<p class="counts">${chip('friend', plural(count.friend, 'friend'))} · ${chip('rival', plural(count.rival, 'rival'))} · ${chip('need', `${count.need} who need${count.need === 1 ? 's' : ''} you`)}
      <button data-act="feast" class="feast${this.feast ? ' on' : ''}" ${may ? '' : 'disabled'} title="${esc(may ? `Warm everyone at once, at ${P0.seat.name}: the cost and the gain are shown first` : P0.seat ? 'A feast needs a guest beyond your own family: wait for a vassal, a captain, or a house that will come' : P0.why)}">Hold a feast</button></p>`;
    const group = (title, list, note = '') => {
      const rows = list.filter(passes);
      return rows.length ? `<h4>${title}</h4>${rows.map(p => this.personLine(p)).join('')}` : note && !F ? `<h4>${title}</h4><p class="note">${note}</p>` : '';
    };
    // A house's family is shut to its lord and whoever is tied to yours, until opened.
    const house = ({ H, members }) => {
      const L = lordOf(w, H.index), shut = !F && !open.has(H.index);
      const near = shut ? members.filter(p => p === L || p.pid === this.pick || this.tieChip(p)) : members.filter(passes);
      const more = members.length - near.length;
      if (!near.length) return '';
      return `<h4 data-house-head="${H.index}"><i class="shield" style="background:${H.color}"></i> ${esc(H.name)}</h4>${near.map(p => this.personLine(p)).join('')}`
        + (shut && more ? `<button class="more" data-act="open:${H.index}">and ${more} more</button>` : !F && open.has(H.index) ? `<button class="more" data-act="open:${H.index}">Close</button>` : '');
    };
    const noVassals = w.rank === 'Reeve' ? 'From the rank of Lord (two places) you can give a village to a vassal.' : 'None yet: select one of your villages on the map and choose "Give it to a new vassal".';
    // With nobody of your blood to follow you, said before it matters (V2-6).
    const heir = heirOf(w, 0), none = (!heir || heir.cadet) && !F ? `<p class="warn">No heir of your blood: if you fall, a cousin from the cadet line will come, a stranger to all (−${SUCCESSION_T.stranger}).</p>` : '';
    const list = group('Your family', G.family) + none + group('Your vassals', G.vassals, noVassals) + group('In your dungeon', G.dungeon)
      + group('Your captains', G.captains) + (G.mages.some(passes) ? `<h4>Your mages</h4><p class="note">${magesWhere(w, 0)}</p>${G.mages.filter(passes).map(p => this.personLine(p)).join('')}` : '') + G.houses.map(house).join('');
    const fv = factionView(w);
    return `${this.factionLine(fv)}${this.houseVassals()}${counts}<div class="split people"><div class="vlist">${list}</div><div class="vdetail">${this.feast ? this.feastCard() : this.personPage(picked)}</div></div>`;
  }

  // The feast, one card: who comes, what it costs, what it gives, before you commit (specs/V2_4_ACTIONS.md 2.1).
  feastCard() {
    const w = this.w, F = this.feast, P = feastPlan(w, 0, [...F.ask]);
    if (!P.seat) return `<p class="note">${esc(P.why)}.</p>`;
    const coming = P.houses.filter(h => !h.declines), n = P.guests.length;
    const who = [P.court.length && `your court ${P.court.length}`, P.vassals.length && `your vassals ${P.vassals.length}`, P.captains.length && `your captains ${P.captains.length}`,
      ...coming.map(x => `${FACTIONS[x.h].name} ${x.people.length}`)].filter(Boolean);
    const foes = P.rivals.map(([a, b]) => `${a === P.host ? 'You' : a.name} and ${b === P.host ? 'you' : b.name} are rivals: ${a === P.host || b === P.host ? 'it will sour the evening for both' : 'both will be the worse for it'}.`);
    const no = P.houses.filter(h => h.declines).map(x => `${FACTIONS[x.h].lord} would decline.`);
    const ticks = F.choosing ? `<div class="choose">${askable(w, 0).map(h => `<button data-act="feast:ask:${h}" class="${F.ask.has(h) ? 'on' : ''}">${F.ask.has(h) ? '☑' : '☐'} ${esc(FACTIONS[h].name)}${declines(w, h, 0) ? ' <small>(would decline)</small>' : ''}</button>`).join('') || '<p class="note">No house is at peace with you and free to come.</p>'}</div>` : '';
    return `<div class="feast-card"><h3>Hold a feast at ${esc(P.seat.name)}</h3>
      <p>${esc(cap(who.join(' · ') || 'nobody yet'))} <small>(${n} guest${n === 1 ? '' : 's'})</small></p>
      <p><b>${P.cost.gold} gold · ${P.cost.food} food</b> <small>(${esc(P.seat.name)} has ${num(Math.floor(P.have))})</small></p>
      <p class="good">Each guest +${Math.round(P.warm)} toward you for ${Math.round(COURT_T.feastFade / 60)} minutes${P.hosted ? ' (you host in person)' : ' (you are away with an army)'}.</p>
      ${foes.map(t => `<p class="warn">${esc(t)}</p>`).join('')}${no.map(t => `<p class="note">${esc(t)}</p>`).join('')}
      <div class="acts-row"><button data-act="feast:hold" class="on" ${P.ok ? '' : 'disabled'} title="${esc(P.why)}">Hold the feast</button><button data-act="feast:choose">Choose guests</button><button data-act="feast:no">Not now</button></div>
      ${P.ok ? '' : `<p class="bad">${esc(P.why)}.</p>`}${ticks}</div>`;
  }

  // Your lord, your heir and your vassals say so once they are old (V2-6 rule 7.4).
  saysOld(p) {
    const w = this.w, mine = p === lordOf(w, 0) || (p.family === 0 && isHeir(w, p)) || (p.kind === 'vassal' && p.side === 0 && !p.gone);
    return mine && band(w, p) === 'old';
  }

  // What p is to you, in a few words.
  whatTo(p) {
    const w = this.w, me = lordOf(w, 0);
    if (p === me) return me.name === 'You' ? 'you' : 'lord of your house';
    const held = p.kind === 'vassal' && !p.gone ? holdingsOf(w, p).map(q => q.name).join(', ') : '';
    const place = p.kind !== 'vassal' ? '' : p.prison ? 'in your dungeon' : p.landless || !held ? 'landless, at your court' : `holds ${held}`;
    if (p.family === 0) {
      const rel = `your ${relationTo(w, p, me)}${isHeir(w, p) ? ', your heir' : ''}`;
      if (isWard(p)) return `${rel}, fostered at ${FACTIONS[p.ward.by]?.name}'s court`;
      if (isHostage(p)) return `${rel}, held by ${FACTIONS[p.hold.by]?.name}${w.byId[p.hold.at] ? ` at ${w.byId[p.hold.at].name}` : ''} as surety (${Math.ceil((p.hold.until - w.time) / 60)} min)`;
      return place ? `${rel}, ${place}` : isGrown(w, p) ? rel : `${rel}, a child (grown in ${Math.max(1, Math.ceil(grownIn(w, p) / 60))} min)`;
    }
    if (p.kind === 'vassal') return place;
    if (p.kind === 'mage') {
      const whose = p.side === 0 ? `your ${mageWord(p)}` : `a ${mageWord(p)} of ${FACTIONS[p.side]?.name || 'a house'}`;
      if (p.hold) return `${whose}, held by ${FACTIONS[p.hold.by]?.name || 'the enemy'}${w.byId[p.hold.at] ? ` at ${w.byId[p.hold.at].name}` : ''}${FACTIONS[p.hold.by]?.invader ? ' (the north does not bargain)' : ''}`;
      if (p.side !== 0) return whose;
      const at = waitingAt(w, p)?.name;
      return `${whose}, ${p.walking ? 'on the road to a muster' : hurtLeft(w, p) ? 'mending' : at ? `at ${at}` : 'riding with a host'}`;
    }
    if (p.kind === 'captain') {
      if (p.hold) return `your captain, held by ${FACTIONS[p.hold.by]?.name || 'the enemy'}${w.byId[p.hold.at] ? ` at ${w.byId[p.hold.at].name}` : ''}`;
      const a = w.armies.find(o => !o.gone && o.captain === p.id);
      return a ? `captain of ${a.name.replace(/^The /, 'the ')}` : 'your captain, at home';
    }
    const h = p.family ?? p.side, H = FACTIONS[h], L = lordOf(w, h);
    if (!H) return '';
    if (isWard(p) && p.ward.by === 0) return `of ${H.name}, your ward (raised at your court)`;
    if (isHostage(p) && p.hold.by === 0) return `of ${H.name}, held by you as surety (${Math.ceil((p.hold.until - w.time) / 60)} min)`;
    if (p === L) return `lord of ${H.name}`;
    const kin = kinOf(w, me).includes(p) ? `your ${relationTo(w, p, me)}, ` : '';
    const from = bornElsewhere(w, p);
    return `${kin}${isHeir(w, p) ? `heir of ${H.name}${p.leaning ? `, a ${p.leaning}` : ''}` : `${L.name}'s ${relationTo(w, p, L)}${p.leaning ? `, a ${p.leaning}` : ''}`}${from ? `, born of ${from.name}` : ''}`;
  }

  // The one tie shown on a line: spouse or kin of your lord, a friend or a rival (V2-3b).
  tieChip(p) {
    const w = this.w, me = lordOf(w, 0);
    if (p === me) return '';
    if (me.spouse === p.pid) return 'spouse';
    if (kinOf(w, me).includes(p)) return 'kin';
    return tiedTo(w, p, 'friend') ? 'friend' : tiedTo(w, p, 'rival') ? 'rival' : '';
  }

  // Their opinion of you as a line or a page shows it: { o, now, word, trend } or null (you, or a child with no view yet).
  viewOf(p) {
    const w = this.w, me = lordOf(w, 0);
    if (p === me || tooYoung(w, p)) return null;
    const o = opinionOf(w, p, me), later = opinionOf(w, p, me, w.time + OPINION_T.ahead).total, d = later - o.total;
    const word = !o.why.length ? 'no view' : p.kind === 'vassal' ? vassalWord(o.total) : mood(o.total);
    const trend = (p.kind === 'vassal' && p.prison) || Math.abs(d) < 2 ? '' : d > 0 ? `<small class="good" title="In five minutes: ${signed(later)}">▲</small>` : `<small class="bad" title="In five minutes: ${signed(later)}">▼</small>`;
    return { o, now: o.total, later, word, trend };
  }

  // The words under a name: what they are, and where in life for anyone whose years are not told.
  lineWords(p) {
    const w = this.w, what = this.whatTo(p), life = p.born === null || p.born === undefined || toldYears(w, p) !== null ? '' : lifeWord(w, p);
    return [what, life && !what.includes(life) ? life : '', this.saysOld(p) && life !== 'old' ? 'old' : ''].filter(Boolean).join(' · ');
  }

  personLine(p) {
    const w = this.w, me = lordOf(w, 0), V = this.viewOf(p), tie = this.tieChip(p);
    const flags = [tie ? `<span class="chip">${tie}</span>` : ''];
    if (p.kind === 'vassal' && !p.prison) flags.push(p.council ? `<span class="chip">${SEATS[p.seat]?.name || 'Council'}</span>` : '', p.refusing ? '<span class="chip bad">refusing</span>' : '',
      w.faction?.members.includes(p.id) ? '<span class="chip bad">⚑ faction</span>' : '', p.feud ? '<span class="chip warn">feud</span>' : '', outlook(w, p).warn ? '<span class="chip warn">!</span>' : '');
    else if (p.kind === 'kin' && p.council) flags.push(`<span class="chip">${SEATS[p.seat]?.name || 'Council'}</span>`);
    else if (p.side === 0 && p.hold) flags.push(`<span class="chip bad">${p.hold.kind === 'hostage' ? 'hostage' : 'captive'}</span>`);
    const choose = p.magic ? choiceWords(w, p) : '';
    if (choose) flags.push(`<span class="chip warn" title="${esc(choose)}">✦ ${esc(choose)}</span>`);
    return `<div class="vcard person${p.pid === this.pick ? ' on' : ''}" data-act="who:${p.pid}">${miniFace(w, p)}<span class="grow"><b>${esc(p === me && me.name === 'You' ? lordName(w, 0) : p.name)}</b><small>${esc(this.lineWords(p))}</small>${flags.join('')}</span>
      ${V && !(p.kind === 'mage' && p.side === 0 && Math.abs(V.now) < 5) ? `<span class="op ${opClass(V.now)}">${signed(V.now)}${V.trend}<small>${V.word}</small></span>` : ''}</div>`;   // (thirty mages' "Wary +1" said nothing: their page still has it)
  }

  // One person: who they are, what they think of you and why, their ties, what they think of others, their memory,
  // and what you can do with them. A vassal's page keeps everything it had.
  // "Honours 2 of 4: Shield-wall, Set for horse ▸", the door to the sheet, for anyone who leads.
  honourLine(p) {
    if (!leads(this.w, p)) return '';
    return `<p class="honline"><button data-act="honours:${p.pid}" title="What they have earned, and what comes next">Honours ${(p.upgrades || []).length} of ${HONOUR_T.most}${p.upgrades?.length ? `: ${esc(honourNames(p))}` : ''} ▸</button></p>`;
  }

  personPage(p) {
    const w = this.w, me = lordOf(w, 0), more = this.honourLine(p) + this.tiesOf(p) + this.othersOf(p);
    if (p.kind === 'vassal' && !p.gone) return `${p.prison ? this.prisoner(p) : this.vassal(p)}${p.magic ? `<p class="note">A ${mageWord(p)} of level ${p.magic.level}: ${spellWords(p)}. ${MADE_FOR_GOOD}</p>${spellBlock(w, p, this)}` : ''}${more}`;
    const V = this.viewOf(p), facts = [this.whatTo(p)];
    const years = ageWords(w, p);
    if (years && !facts[0].includes(years)) facts.push(years);
    // (a child born in your time: the year of it, as the world would say; of anyone else nothing needs saying)
    if (typeof p.born === 'number' && p.born >= 0 && p.parents?.length) facts.push(`born in ${yearName(p.born).replace(/^The/, 'the')} of your rule`);
    if (p.family === 0 && isHeir(w, p)) facts.push(`heir as your ${heirReason(w, p)}`);
    if (p.kind === 'captain') facts.push(`level ${p.level}${p.traits.length ? `: ${p.traits.map(traitName).join(', ')}` : ''}`);
    if (p.magic) facts.push(`a ${mageWord(p)} of level ${p.magic.level}: ${spellWords(p)}`);
    const reasons = V ? `<h4>What they think of you</h4><div class="reasons">${V.o.why.map(([n, t]) => `<div class="${n > 0 ? 'good' : 'bad'}"><b>${signed(n)}</b> ${esc(t)}</div>`).join('') || '<div class="dim">Nothing either way yet</div>'}</div>` : '';
    return `<div class="vhead">${miniFace(w, p)}<div class="grow"><h3>${esc(p === me && me.name === 'You' ? lordName(w, 0) : p.name)}</h3><small>${esc(cap(facts.join(' · ')))}</small></div>
        ${V ? `<div class="op big ${opClass(V.now)}">${signed(V.now)}<small>${V.word}</small></div>` : ''}</div>
      ${p === me && me.skills && unlocked(w, 'lordsheet') ? this.sheetRows(me) : ''}${p.magic ? `<p class="note">${MADE_FOR_GOOD}</p>` : ''}${this.schoolBlock(p)}${this.raiseBlock(p)}${spellBlock(w, p, this)}${reasons}${more}${this.doWith(p)}
      ${p.memory?.length ? `<h4>They remember</h4><div class="memory">${p.memory.slice(-6).reverse().map(m => `<div><small>${clock(m.at)}</small> ${esc(m.text)}</div>`).join('')}</div>` : ''}`;
  }

  // Where a mage of yours is raised to lord is a village's card: their page says so, and shows the way.
  raiseBlock(p) {
    const w = this.w;
    if (p.kind !== 'mage' || !p.magic || p.side !== 0 || !p.alive || p.hold) return '';
    const [sub] = pronouns(p), Sub = cap(sub), word = p.sex === 'f' ? 'lady' : 'lord';
    if (!w.knightable().includes(p)) return p.magic.level < 3 ? `<p class="note">From level 3 ${sub} can be raised to ${word} of a village of yours, and ${sub === 'they' ? 'keep' : 'keeps'} ${sub === 'they' ? 'their' : sub === 'she' ? 'her' : 'his'} spells.</p>` : '';
    const spots = w.pois.filter(q => q.owner === 0 && !q.vassal && w.canGrant(q).ok).slice(0, 3);
    return `<p class="note">${Sub} can be raised to ${word}: choose a village of yours on the map; the button is on its card, under "Give it to a vassal".</p>`
      + (spots.length ? `<div class="acts-row">${spots.map(q => `<button data-act="map:${q.id}">Show ${esc(q.name)}</button>`).join('')}</div>` : '<p class="note">You have no village to give just now.</p>');
  }

  // A mage of yours: where they study, and for a plain one the three schools to take them to (schools.js rule 14).
  schoolBlock(p) {
    const w = this.w;
    if (p.kind !== 'mage' || !p.magic || p.side !== 0 || !p.alive || p.hold) return '';
    const study = `<p class="note">${esc(studyWords(w, p))}</p>`;
    if (p.magic.school !== 'mage' || p.magic.training) return study;
    const [sub, pos, obj] = pronouns(p);
    const buttons = schoolChoices(w, p).map(c => `<button data-act="school:${p.pid}:${c.kind}:${c.spot?.p.id || ''}" ${c.ok ? '' : 'disabled'} title="${esc(c.ok ? `${p.name} goes to the ${BUILDINGS[c.kind].name} of ${c.spot.p.name} and comes out a ${c.school} for good` : c.why)}">`
      + `<b>${SCHOOLS[c.school].glyph} ${SCHOOLS[c.school].name}</b><small>${esc(cap(c.price))}</small><small>${esc(c.ok ? `${BUILDINGS[c.kind].name} of ${c.spot.p.name} · ${SCHOOL_T.fee} gold` : c.why)}</small></button>`).join('');
    return `<h4>Plain mage. School ${obj} as:</h4><div class="school-pick">${buttons}</div>${study}`;
  }

  // Their ties, one line each; the hover gives the pair's reasons both ways.
  tiesOf(p) {
    const w = this.w, me = lordOf(w, 0), kin = kinOf(w, p);
    const named = q => (q === me ? 'you' : q.name);
    const pair = q => `${named(p)} of ${named(q)}: ${reasonsTip(opinionOf(w, p, q).why) || 'nothing'}\n${named(q)} of ${named(p)}: ${reasonsTip(opinionOf(w, q, p).why) || 'nothing'}`;
    const lines = kin.map(q => `<div title="${esc(pair(q))}">${esc(q === me ? `Your ${relationTo(w, p, me)}` : `${cap(relationTo(w, p, q))} of ${q.name}`)}</div>`);
    // Friendships and rivalries, with how each began.
    for (const t of w.ties || []) {
      if (t.a !== p.pid && t.b !== p.pid) continue;
      const q = personOf(w, t.a === p.pid ? t.b : t.a);
      if (!q?.alive) continue;
      const words = t.kind === 'friend' ? `Friends with ${named(q)}, ${t.why}` : `Rival of ${named(q)}, ${t.why}`;
      lines.push(`<div class="${t.kind === 'friend' ? 'good' : 'bad'}" title="${esc(pair(q))}">${esc(words)}</div>`);
    }
    return lines.length ? `<h4>Ties</h4><div class="ties">${lines.join('')}</div>` : '';
  }

  // The three strongest opinions they hold of people you know, other than you.
  othersOf(p) {
    const w = this.w, me = lordOf(w, 0);
    if (tooYoung(w, p)) return '';
    const top = allShown(peopleGroups(w)).filter(q => q !== p && q !== me && met(w, p, q)).map(q => ({ q, o: opinionOf(w, p, q) }))
      .filter(x => x.o.total).sort((a, b) => Math.abs(b.o.total) - Math.abs(a.o.total)).slice(0, 3);
    if (!top.length) return '';
    return `<h4>What they think of others</h4><div class="reasons">${top.map(({ q, o }) => `<div class="${o.total > 0 ? 'good' : 'bad'}" title="${esc(reasonsTip(o.why))}"><b>${signed(o.total)}</b> ${esc(q.name)} <small>${mood(o.total)}</small></div>`).join('')}</div>`;
  }

  // What you can do with someone who is not your vassal: your kin sit on your council or find a match, a house's lord
  // is dealt with through his house.
  doWith(p) {
    const w = this.w, out = [], acts = [], me = lordOf(w, 0);
    const gift = giftBar(w, p);
    if (gift !== null) acts.push(`<button data-act="gift:${p.pid}" ${gift ? 'disabled' : ''} title="${esc(gift || `+${COURT_T.gift} with them for ${Math.round(COURT_T.giftFade / 60)} minutes`)}">Send a gift (${GIFT} gold)</button>`);
    if (mayRelease(p)) acts.push(this.confirm === `release:${p.pid}`
      ? `<span class="warn">${p.sex === 'f' ? 'She' : 'He'} goes home and you ask no gold.</span> <button data-act="release:${p.pid}" class="warn">Yes, free ${p.sex === 'f' ? 'her' : 'him'}</button><button data-act="cancel">No</button>`
      : `<button data-act="release:${p.pid}" title="No ransom: a favour ${p.sex === 'f' ? 'she' : 'he'} will remember">Free ${p.sex === 'f' ? 'her' : 'him'}</button>`);
    // (their child at your court; yours to send home)
    const foster = fosterBar(w, 0, p);
    if (foster !== null) acts.push(`<button data-act="foster:${p.pid}" ${foster ? 'disabled' : ''} title="${esc(foster || 'The child lives at your seat until grown, growing fond of your lord; their house will not march on you while the child is with you. If they die here, it is never forgiven.')}">Offer to foster ${esc(firstName(p.name))} at your court</button>`);
    if (isWard(p) && p.ward.by === 0) acts.push(`<button data-act="wardhome:${p.pid}" title="No cost; their lord is glad of it">Send ${esc(firstName(p.name))} home</button>`);
    // (a feud of theirs: take their side)
    for (const foe of tiedWith(w, p, 'rival')) {
      const bar = backBar(w, me, p, foe);
      if (bar === null || foe === me) continue;
      acts.push(`<button data-act="back:${p.pid}:${foe.pid}" ${bar ? 'disabled' : ''} title="${esc(bar || `A favour between you and ${p.name}; ${foe.name} becomes your rival`)}">Back ${esc(p.name)} against ${esc(foe.name)}</button>`);
    }
    if (isHostage(p) && p.hold.by === 0) acts.push(`<button data-act="sendhome:${p.pid}" title="A favour: they will remember it, and so will their lord">Send ${p.sex === 'f' ? 'her' : 'him'} home (${Math.ceil((p.hold.until - w.time) / 60)} min left)</button>`);
    if (acts.length) out.push(`<h4>What you can do</h4><div class="acts-row">${acts.join('')}</div>`);
    // (a seat is offered from when the Council itself opens: ui/unlocks.js)
    if (unlocked(w, 'tab:council') && w.kinAtCourt().includes(p)) {
      const seats = Object.entries(SEATS).map(([k, S]) => {
        const h = seatHolder(w, k);
        if (h === p) return '';
        return `<button data-act="kin:${p.pid}:seat:${k}" title="${esc(`${S.does(S.knack === p.knack ? S.full : S.half)}${h ? `. Puts ${h.name} off the council (−10 with them).` : ''}`)}">${S.name}${S.knack === p.knack ? ' ★' : ''}</button>`;
      }).join('');
      out.push(`<h4>Council</h4>${p.council ? `<p>Sits on your council as <b>${SEATS[p.seat]?.name || 'councillor'}</b>: ${SEATS[p.seat] ? SEATS[p.seat].does(seatPower(w, p.seat)) : ''}.</p>` : ''}
        <div class="acts-row"><small>${p.council ? 'Move to' : 'Seat them as'}:</small> ${seats}${p.council ? ` <button data-act="kin:${p.pid}:unseat" title="They will mind it (−10)">Put off the council</button>` : ''}</div>
        <p class="note">Has ${KNACKS[p.knack]?.name || 'no special knack'} (★ the seat does its full work). Your own blood never refuse you.</p>`);
    }
    if (p.family === 0 && isGrown(w, p) && !p.spouse && canWed(w, p)) {
      const ok = FACTIONS[0].gold >= PEOPLE_T.lesserMatch;
      out.push(`<h4>A match</h4><div class="acts-row"><button data-act="match:${p.pid}" ${ok ? '' : 'disabled'} title="${ok ? 'A husband or wife from a family of no great house: no tie, but children' : `Needs ${PEOPLE_T.lesserMatch} gold`}">Find a match (${PEOPLE_T.lesserMatch} gold)</button></div>`);
    }
    const h = p.family ?? p.side;
    if (h > 0 && FACTIONS[h]?.alive && lordOf(w, h) === p && friends(w, p, lordOf(w, 0))) {
      const him = p.sex === 'f' ? 'her' : 'him', sure = this.confirm === `insult:${h}`;
      out.push(`<h4>Your friendship</h4><div class="acts-row">${sure ? `<span class="warn">This ends your friendship openly. ${p.sex === 'f' ? 'She' : 'He'} will remember it, and you may not march on ${him} for ${Math.round(OPINION_T.insultWait / 60)} minutes.</span> <button data-act="insult:${h}" class="warn">Yes, insult ${him}</button><button data-act="cancel">No</button>`
        : `<button data-act="insult:${h}" class="warn" title="The honest way to end a friendship before a war: it is no betrayal">Insult ${him}</button>`}</div>`);
    }
    if (h > 0 && FACTIONS[h]?.alive && lordOf(w, h) === p) out.push(`<div class="acts-row"><button data-act="house:${h}" title="Gifts, peace, alliance and marriage">Deal with ${esc(FACTIONS[h].short || FACTIONS[h].name)}</button></div>`);
    return out.join('');
  }

  vassal(v) {
    const w = this.w, T = TEMPERS[v.temper], o = opinion(w, v), ahead = outlook(w, v), pw = powerOf(w, v), held = holdingsOf(w, v);
    const me = FACTIONS[0], want = WANTS[v.want], met = want?.met(w, v);
    // ok: true, or the reason it can't be done, which a greyed button shows instead of its tip.
    const btn = (act, label, ok = true, tip = '', cls = '') => `<button data-act="v:${v.id}:${act}" ${ok === true ? '' : 'disabled'} title="${esc(ok === true || !ok ? tip : ok)}" class="${cls}">${label}</button>`;
    const sure = act => this.confirm === `v:${v.id}:${act}`;
    const held_ = graceWords(w, v);   // (after a succession: not part of their opinion, but what holds them back from rising)
    const reasons = o.why.map(([n, t]) => `<div class="${n > 0 ? 'good' : 'bad'}"><b>${signed(n)}</b> ${esc(t)}</div>`).join('') + (held_ ? `<div class="good">${esc(held_)}</div>` : '');
    const share = pw.share >= 0.4 ? '<b class="bad">bold enough to think themselves your equal</b>' : pw.share >= 0.2 ? 'a real force beside yours' : 'small beside yours';

    // Land: grant one of your villages, or take one back.
    const grants = w.pois.filter(p => p.owner === 0 && p.town && p !== w.home && w.canGrant(p).ok);
    const land = `${held.map(p => `<div class="line"><span class="grow">${ico('village')} <b>${esc(p.name)}</b> <small>${Math.round(p.eco?.pop || 0)} people · ${headcount(p.garrison || [])} men</small></span><span class="acts">
        <button data-act="visit:${p.id}" title="Look round it: you can look, not build or give orders">Look round</button>
        ${sure(`revoke:${p.id}`) ? `${held.length > 1 ? '' : `<span class="warn">All they hold: ${esc(v.name)} leaves your service for good.</span> `}${btn(`revoke:${p.id}`, 'Yes, take it back', true, '', 'warn')}<button data-act="cancel">No</button>` : btn(`revoke:${p.id}`, 'Take it back', true, held.length > 1 ? `You get ${p.name} back as it stands. ${v.name} and every other vassal will remember it (−30 and −12).` : `You get ${p.name} back as it stands. It is all ${v.name} holds: they leave your service for good, and every other vassal minds it (−12).`, 'warn')}</span></div>`).join('')}
      ${grants.length ? `<div class="acts-row"><small>Grant them:</small> ${grants.map(p => btn(`grant:${p.id}`, `${ico('crown')} ${esc(p.name)}`, true, w.canGrant(p).warn || `${p.name} goes to ${v.name} to run for you`)).join('')}</div>` : ''}`;

    // Council.
    const seats = Object.entries(SEATS).map(([k, S]) => {
      const h = seatHolder(w, k);
      if (h === v) return '';
      const rival = seatRival(w, v, h);
      return btn(`seat:${k}`, `${S.name}${S.knack === v.knack ? ' ★' : ''}`, rival ? `Will not sit with ${rival.name}` : true, `${S.does(S.knack === v.knack ? S.full : S.half)}${h ? `. Puts ${h.name} off the council (−10 with them).` : ''}`);
    }).join('');
    const council = v.council ? `<p>Sits on your council as <b>${SEATS[v.seat]?.name || 'councillor'}</b>: ${SEATS[v.seat] ? SEATS[v.seat].does(seatPower(w, v.seat)) : ''}${v.refusing ? ' <b class="bad">(does nothing while refusing you)</b>' : ''}.</p><div class="acts-row">${seats ? `<small>Move to:</small> ${seats}` : ''} ${btn('unseat', 'Put off the council', true, 'They will mind it (−10)')}</div>`
      : `<div class="acts-row"><small>Seat them as:</small> ${seats}</div><p class="note">★ suits their knack: the seat does its full work. A seat pleases them (+15).</p>`;

    // Arms: where they are called to.
    const places = w.pois.filter(p => p.owner === 0 && p.town && !p.vassal);
    const odds = arrestOdds(w, v), demand = Math.floor((v.gold || 0) / 2);
    const honourWait = Math.max(0, (v.honoured ?? -1e9) + HONOUR_EVERY - w.time);
    const foe = v.feud && w.vassals.find(x => x.id === v.feud);
    return `<div class="vhead">${shield(v)}<div class="grow"><h3>${esc(v.name)}</h3><small>${cap(T.name)}: ${esc(T.about)} Has ${KNACKS[v.knack]?.name || 'no special knack'}. Your vassal for ${clock(w.time - v.since)}.</small></div>
        <div class="op big ${opClass(o.total)}">${signed(o.total)}<small>${vassalWord(o.total)}</small></div></div>
      ${ahead.warn ? `<p class="warnline">⚠ ${esc(ahead.warn)} (${signed(ahead.soon)} then).</p>` : Math.abs(ahead.trend) >= 2 ? `<p class="note">In five minutes: ${signed(ahead.soon)} (${vassalWord(ahead.soon).toLowerCase()}).</p>` : ''}
      ${v.refusing ? '<p class="warnline">⚠ Too aggrieved to pay you dues or send men. They pay again once their opinion rises above −17.</p>' : ''}
      <div class="cols"><section><h4>Why they feel so</h4><div class="reasons">${reasons || '<div class="dim">Nothing either way</div>'}</div></section>
      <section><h4>What they want</h4>${want ? `<p class="${met ? 'good' : 'warn'}">${met ? `Has ${want.text}` : `Wants ${want.text}`}${met ? '' : ` <small>(for ${clock(w.time - v.wantSince)})</small>`}</p><p class="note">${met ? 'Met for long enough, they will be grateful and want something new.' : `${esc(want.how)}.`}</p>` : ''}
        <h4>Their power</h4><p>${num(pw.men)} men · ${num(pw.people)} people · ${num(pw.gold)} gold in their purse<br><small>Their men are ${share} (${Math.round(pw.share * 100)}% of yours).</small></p>
        <p>Paid you ${num(v.paid || 0)} gold, sent ${num(v.sent || 0)} men.${v.favours ? ` <b class="good">Owes you ${plural(v.favours, 'favour')}</b>: a demand or harder terms will pass without bad blood.` : ''}</p></section></div>
      <h4>Terms</h4><div class="terms"><span>Dues</span>${btn('dues-', '−', v.dues > 0 || 'Dues are as light as they go', 'Lighter dues please them')}<b title="${v.title >= GREAT ? 'A quarter more, for a great vassal' : v.title ? 'A quarter less, for their title' : ''}">${DUES[v.dues].name} (${Math.round(duesShare(v) * 100)}%)</b>${btn('dues+', '+', v.dues < 2 || 'Dues are as heavy as they go', v.favours ? 'They owe you: no bad blood' : 'Heavier dues anger them')}
        <span>Levies</span>${btn('levy-', '−', v.levy > 0 || 'Levies are as light as they go', 'Lighter levies please them')}<b title="${v.title >= GREAT ? 'Twice over, for a great vassal' : v.title ? 'Half again, for their title' : ''}">${LEVIES[v.levy].name} (${Math.round(Math.min(0.9, levyShare(v)) * 100)}%)</b>${btn('levy+', '+', v.levy < 2 || 'Levies are as heavy as they go', v.favours ? 'They owe you: no bad blood' : 'Heavier levies anger them')}</div>
      <h4>Favour</h4><div class="acts-row">${btn('gift', `${ico('gold', '#e8c45a')} Gift (${GIFT} gold)`, me.gold >= GIFT || `Needs ${GIFT} gold; you have ${num(Math.floor(me.gold))}`, `+15${T.dues ? ' (more for the greedy)' : ''}, fading over 15 minutes`)}
        ${btn('honour', `${ico('crown')} Honour before your court${honourWait ? ` (${Math.ceil(honourWait / 60)} min)` : ''}`, !honourWait || `Honoured lately: again in ${Math.ceil(honourWait / 60)} min`, `Free. +${8 * (T.honour || 1) + courtHonour(w)} with ${v.name}${courtHonour(w) ? '; your lord is at court' : ''}; the proud among the others mind being passed over (−3)`)}
        ${this.titleButton(v, btn)}</div>
      ${this.claimRow(v, btn)}
      ${this.matchRow(v, btn)}
      <h4>Council</h4>${council}
      <h4>Land</h4>${land || '<p class="note">They hold nothing.</p>'}
      <h4>Demands</h4><div class="acts-row">${btn('demand', `${ico('gold', '#e8c45a')} Demand ${demand} gold`, demand >= DEMAND_MIN || `Their purse holds too little to ask for (${num(Math.floor(v.gold || 0))} gold; at least ${DEMAND_MIN * 2} needed)`, v.favours ? 'They owe you: they pay without bad blood' : `Half their purse. −15${T.dues ? ' (more for the greedy)' : ''}; refused if they are resentful`)}
        ${btn('muster', `${ico('spears')} Muster a host with their men`, v.refusing ? `${v.name} refuses to send anyone` : kinWar(w, v) ? `${v.name} won't march against their spouse's kin, ${kinWar(w, v).name}` : v.landless ? 'They hold no land to raise men from' : !places.length ? 'You run no village to gather them at' : w.rank === 'Reeve' ? 'From the rank of Lord' : true, `Their share of men (${LEVIES[v.levy].name.toLowerCase()} levies${seatPower(w, 'marshal') ? ', more with your marshal' : ''}). ${v.want === 'glory' ? 'They want a war: they come gladly.' : 'Called again within ten minutes, they grumble (−6).'} Taking a rival's place while their men are out wins them glory.`)}</div>
      ${foe ? `<h4>Their feud</h4><p class="warn">Feuding with ${esc(foe.name)}: both their villages bleed people, and both mind that you do nothing.</p><div class="acts-row">${btn('judge', `Judge for ${esc(v.name)}`, true, `+15 with them, −20 with ${foe.name}; they owe you a favour`)}<button data-act="v:${foe.id}:judge" title="+15 with ${esc(foe.name)}, −20 with ${esc(v.name)}">Judge for ${esc(foe.name)}</button>${btn('reconcile', `${ico('gold', '#e8c45a')} Reconcile them (${RECONCILE})`, me.gold >= RECONCILE || `Needs ${RECONCILE} gold; you have ${num(Math.floor(me.gold))}`, 'Both a little pleased')}</div>` : ''}
      <h4>Justice</h4><div class="acts-row">${sure('arrest') ? `<span class="warn">${odds ? `About ${Math.round(odds * 100)}% they flee to their men and rise.` : 'They will come quietly.'} Every other vassal will mind it (−10).</span> ${btn('arrest', 'Yes, arrest them', true, '', 'warn')}<button data-act="cancel">No</button>`
        : btn('arrest', 'Arrest them', true, `Every village they hold comes back to you and they go to your dungeon. ${odds ? `Defiant: about ${Math.round(odds * 100)}% they flee and rise instead.` : 'They are not defiant: they will come quietly.'}`, 'warn')}</div>
      ${v.memory?.length ? `<h4>They remember</h4><div class="memory">${v.memory.slice(-6).reverse().map(m => `<div><small>${clock(m.at)}</small> ${esc(m.text)}</div>`).join('')}</div>` : ''}`;
  }

  // Arrange a match into a great house: you pay half the dowry; the house warms to you while their kin
  // is a content vassal, and the vassal minds a war on it.
  matchRow(v, btn) {
    const w = this.w, me = FACTIONS[0];
    const mate = v.spouse ? personOf(w, v.spouse) : null;
    if (!v.wed && mate) return `<p class="good">Wed to ${esc(mate.name)}.</p>`;
    if (!v.wed && v.family === 0) return `<p class="note">Your own blood: matched with your family (a house's marriage line, or a lesser match).</p>${this.doWith(v)}`;
    if (v.wed) {
      const H = FACTIONS[v.wed.house];
      return `<p class="${v.wed.broken ? 'bad' : 'good'}">${v.wed.broken ? `Was wed into ${esc(H.name)}, which is broken.` : `Wed into ${esc(H.name)}: ${esc(H.lord)} thinks better of you while they are content with you; they mind it (${WAR_ON_KIN}), will not march against it, and rise with it if already sour with you, should you go to war on it.`}</p>`;
    }
    if (v.landless) return '';
    const sureMatch = i => this.confirm === `v:${v.id}:marry:${i}`;
    const list = suitors(w, v), warm = FACTIONS.slice(1, w.bandits).filter(H => H.alive && w.knows(H.index) && !w.atWar(0, H.index)).length;
    const tip = `Wed into the house: +6 for good with them, a favour owed, and ${KIN_WARMTH} warmer from the house while they are content; they mind it (${WAR_ON_KIN}) and will not march against it if you go to war on it; one already sour with you rises with it. The proud and ambitious among the rest mind it (−3). You pay half the dowry.`;
    return `<h4>A match</h4><div class="acts-row">${list.length ? list.map(H => sureMatch(H.index) ? `<span class="warn">${esc(v.name)} will not march against ${esc(H.name)}, their spouse's house, if you go to war with it (−15 with them), and a vassal already sour with you rises with it. ${matchCost(w, H.index)} gold, half the dowry.</span> ${btn(`marry:${H.index}`, 'Yes, arrange the match', true, '', 'warn')}<button data-act="cancel">No</button>`
        : btn(`marry:${H.index}`, `${ico('crown')} Wed into ${esc(H.name)} (${matchCost(w, H.index)} gold)`, me.gold >= matchCost(w, H.index) || `Needs ${matchCost(w, H.index)} gold; you have ${num(Math.floor(me.gold))}`, tip)).join('')
      : btn('marry', `${ico('crown')} Arrange a match`, warm ? `No house likes you well enough yet (it takes ${MATCH_WARM}): send gifts` : 'You have met no house at peace with you', tip)}</div>`;
  }

  // A great vassal's claim (world/claims.js): what they say is theirs, and the grant.
  claimRow(v, btn) {
    const w = this.w, p = claimOn(w, v);
    if (!isGreat(v) || !p) return '';
    const held = w.vassals.find(o => o.id === p.vassal), sure = this.confirm === `v:${v.id}:claim`;
    const cost = held ? `${esc(held.name)} loses it and minds it (−${-CLAIM.lost})` : 'you no longer run it yourself';
    const left = Math.max(0, Math.ceil((v.claim.since + CLAIM.press - w.time) / 60));
    return `<h4>Their claim</h4><p class="warn">Claims ${esc(p.name)} by right${held ? `, held by ${esc(held.name)}` : ''}, ${w.time - v.claim.since < 60 ? 'a claim only just made' : `for ${clock(w.time - v.claim.since)}`}. It weighs on them more each minute${v.claim.asked ? '' : `; within ${left} min, or sooner if they turn angry, they press it`}.</p>`
      + `<div class="acts-row">${sure ? `<span class="warn">${esc(p.name)} becomes theirs (+${CLAIM.grant}); ${cost}.</span> ${btn('claim', 'Yes, grant it', true, '', 'warn')}<button data-act="cancel">No</button>`
        : btn('claim', `${ico('crown')} Grant ${esc(p.name)}`, true, `+${CLAIM.grant} with them; ${cost}; the proud and ambitious among the rest mind it (−${-CLAIM.rivals}).`)}</div>`;
  }

  // Raise them a title: one below your own rank, kept for good.
  titleButton(v, btn) {
    const w = this.w, k = (v.title || 0) + 1, cap = titleCap(w), T = TEMPERS[v.temper];
    if (k >= TITLES.length) return '';
    const name = titleName(v, k), seat = holdingsOf(w, v)[0];
    const why = v.landless ? 'They hold no land to take a title from' : k > cap ? `From the rank of ${TITLES[k].from.toLowerCase()} you can make ${TITLES[k].name.toLowerCase()}s` : '';
    const trade = k === GREAT ? ' A duke is a great vassal: twice the men when called and a quarter more in dues, but they claim a place near their lands as theirs by right, and press it if you leave it.' : v.title ? '' : ` A titled vassal sends ${Math.round((TITLED.levy - 1) * 100)}% more men when called but pays ${Math.round((1 - TITLED.dues) * 100)}% less in dues; in a faction against you their men count double, and every vassal minds harm done to them half again as much.`;
    return btn('title', `${ico('crown')} Make them ${name}${seat ? ` of ${esc(seat.name)}` : ''}`, why || true, `Free, and for good: +${10 * (T.honour || 1)}${T.honour ? ' (the proud twice over)' : ''}; the proud and ambitious among the rest mind it (−4).${trade}`);
  }

  prisoner(v) {
    const T = TEMPERS[v.temper];
    return `<div class="vhead">${shield(v)}<div class="grow"><h3>${esc(v.name)}</h3><small>${cap(T.name)}: ${esc(T.about)} In your dungeon.</small></div></div>
      <p>Pardoned, they come out grateful (+25) and landless, and wait at your court for a village; the others think better of you (+5). Banished, they leave the realm for good, and the others mind it a little (−4).</p>
      <div class="acts-row"><button data-act="v:${v.id}:pardon">Pardon them</button><button data-act="v:${v.id}:banish" class="warn">Banish them</button></div>
      ${v.memory?.length ? `<h4>They remember</h4><div class="memory">${v.memory.slice(-6).reverse().map(m => `<div><small>${clock(m.at)}</small> ${esc(m.text)}</div>`).join('')}</div>` : ''}`;
  }

  // ---- Council ----

  tab_council() {
    const w = this.w, vs = living(w);
    const seat = ([k, S]) => {
      const v = seatHolder(w, k), n = seatPower(w, k);
      const me = lordOf(w, 0), cands = [...vs, ...w.kinAtCourt().filter(q => q.kind === 'kin')].filter(o => o !== v)
        .sort((a, b) => (b.knack === S.knack) - (a.knack === S.knack) || opinionOf(w, b, me).total - opinionOf(w, a, me).total);
      const face = o => (o.kind === 'kin' ? miniFace(w, o, 0) : shield(o));
      return `<section class="box seat"><h4>${S.name}</h4><p class="dim">${S.does(S.full)} with one who has ${KNACKS[S.knack].name}; half that with anyone else.</p>
        ${v ? `<div class="line">${face(v)}<span class="grow"><b>${esc(v.name)}</b><br><small>${v.knack === S.knack ? `★ Has ${KNACKS[v.knack].name}` : `Has ${KNACKS[v.knack]?.name || 'no knack'}: does it by half`}</small></span><span class="acts"><button data-act="who:${v.pid}">Deal</button></span></div>
          <p class="${n ? 'good' : 'bad'}">Now: ${n ? S.does(n) : 'nothing, while they refuse you'}.</p>` : '<p class="warn">Empty.</p>'}
        ${cands.length ? `<div class="acts-row"><small>${v ? 'Replace with' : 'Seat'}:</small> ${cands.slice(0, 6).map(o => { const beside = o.kind === 'kin' ? null : seatRival(w, o, v); return `<button data-act="${o.kind === 'kin' ? `kin:${o.pid}` : `v:${o.id}`}:seat:${k}" ${beside ? 'disabled' : ''} title="${beside ? esc(`Will not sit with ${beside.name}`) : ''}${beside ? '. ' : ''}${esc(o.name)}${o.kind === 'kin' ? ', your own blood' : ''}: ${esc(KNACKS[o.knack]?.name || '')}${o.council ? `, moving from ${SEATS[o.seat]?.name || 'another seat'}` : ''}">${esc(o.name)}${o.knack === S.knack ? ' ★' : ''}</button>`; }).join('')}</div>` : ''}</section>`;
    };
    return `<div class="boxes">${Object.entries(SEATS).map(seat).join('')}</div>
      <section class="box wide"><h4>${ico('chronicle')} Counsel</h4>${this.counsel().map(c => this.counselLine(c)).join('')}</section>
      <p class="note">Any vassal can sit on your council, the landless at your court too, and any grown kin of yours at court. A seat pleases a vassal (+15, twice that for the proud) and a seat that suits their knack pleases them more (+5). Your own blood never refuse you. Putting one off the council stings (−10).</p>`;
  }

  // ---- Houses ----

  tab_houses() {
    const w = this.w;
    const list = FACTIONS.slice(1, w.bandits).filter(h => w.knows(h.index));
    if (!list.length) return '<p class="note">You have met no great house yet: explore to find their lands.</p>';
    const row = h => {
      const d = w.dip[h.index], war = w.atWar(0, h.index);
      const tie = !h.alive ? 'Broken' : d.vassal ? 'Your vassal' : married(w, h.index) ? 'Married' : d.allied ? 'Allied' : war ? (w.coalition?.members.includes(h.index) ? 'At war (coalition)' : 'At war') : 'At peace';
      return `<tr><th>${shield(h)}<b>${esc(h.lord)}</b><br><small>${esc(h.name)}</small>${h.alive && unlocked(w, 'lordsheets') && sheetLine(w, h.index) ? `<p class="court">${esc(sheetLine(w, h.index))}</p>` : ''}${h.alive ? familyLine(w, h.index, familyMark(w, h.index)) : ''}${h.alive && courtWord(w, h.index) ? `<p class="court">${esc(courtWord(w, h.index))}</p>` : ''}${h.alive && suretyLine(w, h.index) ? `<p class="court">${esc(suretyLine(w, h.index))}</p>` : ''}${h.alive && wardLine(w, h.index) ? `<p class="court">${esc(wardLine(w, h.index))}</p>` : ''}</th>
        <td class="${war ? 'bad' : ''}">${tie}</td><td class="${opClass(houseOpinion(w, h.index))}" title="${esc(houseWhy(w, h.index))}">${houseFeel(houseOpinion(w, h.index))} (${houseOpinion(w, h.index)})</td>
        <td>${w.pois.filter(p => p.owner === h.index).length}</td><td>${num(w.strength(h.index))}${h.alive ? `<br><small>${strengthWords(w, h.index)}</small>` : ''}</td><td>${num(h.gold || 0)}</td>
        <td class="acts">${h.alive ? `<button data-act="house:${h.index}" title="Gifts, peace, alliance and marriage">Deal</button>` : ''}</td></tr>`;
    };
    const envoy = seatPower(w, 'envoy');
    // Each war of yours, with its bar, and each due still owed by a peace.
    const wars = list.filter(h => h.alive && w.atWar(0, h.index)).map(h => `<section class="box"><h4>${shield(h)}War with ${esc(h.name)}</h4>${warView(w, h.index)}<p><button data-act="house:${h.index}">Make terms</button></p></section>`).join('');
    const owed = list.map(h => [h, duesLine(w, h.index)]).filter(([, d]) => d).map(([h, d]) => `<p class="note">${esc(h.name)}: ${d}</p>`).join('');
    return `${wars ? `<div class="wars">${wars}</div>` : ''}${owed}<table><thead><tr><th>House</th><th>Tie</th><th>Feeling</th><th>Places</th><th>Strength</th><th>Gold</th><th></th></tr></thead><tbody>${list.map(row).join('')}</tbody></table>
      <p class="note">Your strength: ${num(w.strength(0))}. ${envoy ? `Your envoy makes every house think ${envoy} better of you.` : 'An envoy on your council would make every house think better of you.'} Click Deal to send gifts, make terms of peace, ally or marry into a house.</p>`;
  }

  // ---- Treasury ----

  money() {
    const m = moneyOf(this.w), dues = this.rate('paid');
    return { ...m, dues, net: m.planned + (dues || 0), observed: this.rate('gold') };
  }

  tab_treasury() {
    const w = this.w, m = this.money();
    const line = (label, n, sub = '') => `<tr><th>${label}${sub ? `<br><small>${sub}</small>` : ''}</th><td class="${n > 0.5 ? 'good' : n < -0.5 ? 'bad' : 'dim'}">${Math.abs(n) >= 0.5 ? `${signed(n)} a minute` : 'none'}</td></tr>`;
    const steward = seatPower(w, 'steward');
    const byTown = m.towns.map(p => [p, w.taxOf(p) * 60]).sort((a, b) => b[1] - a[1]);
    const vg = living(w).reduce((n, v) => n + (v.gold || 0), 0);
    const lasts = m.net < -0.5 ? FACTIONS[0].gold / -m.net : null;
    return `<div class="boxes"><section class="box"><h4>${ico('gold', '#e8c45a')} Comes in</h4><table class="money"><tbody>
        ${line(`Taxes from ${plural(m.towns.length, 'village')}`, m.taxes, [decreed(w, 'tithe') ? 'the royal tithe adds a quarter' : '', steward ? `your steward adds ${Math.round(steward * 100)}%` : 'no steward on your council', lordTaxWords(w)].filter(Boolean).join(' · '))}
        ${line('Vassals\' dues', m.dues ?? 0, m.dues === null ? 'measuring…' : 'as paid over the last two minutes')}
        ${m.tribute ? line('Tribute from vassal houses', m.tribute) : ''}
      </tbody></table></section>
      <section class="box"><h4>Goes out</h4><table class="money"><tbody>
        ${line(`Soldiers' wages (${num(m.paidMen)} men)`, -m.elites, `every man beyond ${HOME_GUARD} home guard a place, wherever he stands`)}
        ${line(`Sellsword wages (${plural(m.hired.length, 'company', 'companies')})`, -m.wages)}
        ${m.roads ? line("Wardens of the king's roads", -m.roads) : ''}
      </tbody></table></section>
      <section class="box"><h4>The purse</h4><table class="money"><tbody>
        <tr class="sum"><th>Net, as planned</th><td class="${m.net >= 0 ? 'good' : 'bad'}">${signed(m.net)} a minute</td></tr>
        <tr><th>Seen in the purse<br><small>the last two minutes, with markets, caravans and what you spent</small></th><td>${m.observed === null ? 'measuring…' : `${signed(m.observed)} a minute`}</td></tr>
        <tr><th>In the purse</th><td>${num(FACTIONS[0].gold)}${lasts ? ` <small class="bad">lasts about ${Math.round(lasts)} min</small>` : ''}</td></tr>
        <tr><th>In your vassals' purses<br><small>you can demand half of each</small></th><td>${num(vg)}</td></tr>
      </tbody></table></section></div>
      <section class="box wide"><h4>Taxes by village</h4><table><tbody>${byTown.map(([p, n]) => `<tr><th>${esc(p.name)}<br><small>${p.town.population} people · ${TAXES[p.town.taxes]?.name || ''}</small></th><td><div class="bar"><i style="width:${byTown[0][1] ? n / byTown[0][1] * 100 : 0}%"></i></div></td><td>${n.toFixed(0)} a minute</td><td class="acts"><button data-act="go:${p.id}">Go</button></td></tr>`).join('') || '<tr><td class="dim">You run no village yourself.</td></tr>'}</tbody></table>
      <p class="note">Taxes rise with people and the tax rate (set from the gold figure in each village); a content village pays more. Gold also comes from markets selling spare goods and from caravans, and buys market goods, feasts, great keeps, stone walls and peace.</p></section>`;
  }
}
