// The Holdings door (the mock-ups' Holdings): first a line a place, to see what wants you; then every good in every
// place; and under both, the send strip (from, to, a basket or one good), with the two places and the road between
// them lit on the map. Mixed into RealmScreen (realmscreen.js). The sending rules are world/supply.js.
import { FACTIONS } from '../world/world.js';
import { GOODS, BUILDINGS } from '../economy.js';
import { opinion, moodWord } from '../world/vassals.js';
import { BASKETS, PARTS, basketLoad, basketCheck, sendBasket, orderSpare, orderCheck, sendOrder, cancelOrder, recallRun, canRecallRun, orderStatus, ordersOf, runTime,
  loadText, wagonsOf, wagonPlan, buyWagons, runCap, outFrom } from '../world/supply.js';
import { stewardWord, idleHands } from '../steward.js';
import { villageRow, townMood, placeIcon } from '../realmscreen.js';
import { ico, esc, fig, signed, plural, cap, clock, minutes, mark, btn, tag, heading, h5 } from './parts.js';

// The mock-up's goods in its order; any other a place holds follows them.
const LEDGER = ['food', 'wood', 'stone', 'planks', 'iron', 'leather', 'spears', 'swords', 'shields', 'bows', 'mail', 'horses'];
const EVERY = ['food', 'flour', 'bread', 'wood', 'stone', 'ore', 'planks', 'iron', 'leather', 'spears', 'swords', 'shields', 'bows', 'mail', 'horses'];
const icon = g => ico(GOODS[g].icon);
const goodName = g => GOODS[g].name.toLowerCase();
// What a steward's word comes to on a line of the summary: [short, how bad].
const MARKS = { attack: ['attacked', 'neg'], food: ['food', 'neg'], cold: ['cold', 'neg'], misery: ['unhappy', 'neg'], room: ['no room', 'warn'], input: ['stalled', 'warn'], site: ['building', 'warn'], piling: ['full', 'warn'], growth: ['no newcomers', 'warn'] };

// The villages you run yourself: those that can send and be sent to.
const runsOwn = w => w.pois.filter(p => p.owner === 0 && p.town && !p.vassal).sort((a, b) => (b === w.home) - (a === w.home));
// All of good g a place has.
function heldOf(p, g) {
  if (p.town && !p.vassal) return orderSpare(p.town, g);
  return Math.floor(p.eco?.stock?.[g] || 0);
}
const meals = p => heldOf(p, 'food') + heldOf(p, 'bread');

export const holdings = {
  // What is chosen to send, kept to places and goods that still stand.
  sending() {
    const w = this.w, R = this.run, mine = runsOwn(w);
    if (mine.length < 2) return null;
    const has = id => mine.some(p => p.id === id);
    if (!has(R.from)) R.from = mine.find(p => p.id !== R.to).id;
    if (!has(R.to) || R.to === R.from) R.to = mine.find(p => p.id !== R.from).id;
    const from = w.byId[R.from], to = w.byId[R.to];
    if (R.mode === 'one' && !GOODS[R.good]) R.good = EVERY.find(g => heldOf(from, g) > 0) || 'food';
    const goods = R.mode === 'basket' ? basketLoad(from, R.basket, R.part) : {};
    const spare = R.mode === 'one' ? orderSpare(from.town, R.good) : 0;
    const n = R.mode === 'one' ? Math.min(R.amount ?? Math.min(spare, runCap(0, R.good)), spare) : 0;
    // (one good goes by the one-good order, with the villagers as a basket of their own if they are asked for too)
    const check = R.mode === 'basket' ? basketCheck(w, from, to, goods, R.fam) : R.fam ? basketCheck(w, from, to, n ? { [R.good]: n } : {}, true) : orderCheck(w, from, to, R.good, n);
    return { mine, from, to, goods, spare, n, check };
  },

  sheet_villages(doors) {
    const w = this.w, stores = this.hview === 'stores';
    const places = w.pois.filter(p => p.owner === 0).sort((a, b) => (b === w.home) - (a === w.home) || !!a.vassal - !!b.vassal);
    if (this.hpick && !places.some(p => p.id === this.hpick)) this.hpick = null;
    const S = this.sending();
    const views = `<div class="tabs views"><button class="btn${stores ? '' : ' on'}" data-act="hview:summary">Summary</button><button class="btn${stores ? ' on' : ''}" data-act="hview:stores">Stores</button></div>`;
    const goods = stores ? [...LEDGER, ...Object.keys(GOODS).filter(g => !LEDGER.includes(g) && places.some(p => heldOf(p, g) > 0))] : [];
    const wide = stores ? Math.max(820, Math.min(1346, 240 + goods.length * 48)) : 740;
    const body = stores ? this.storesView(places, goods) : this.summaryView(places);
    const card = !stores && this.hpick ? this.holdingCard(w.byId[this.hpick]) : '';
    return `<div class="panel holdings" style="width:${wide}px"><div class="scroll hold"><div class="hhead">${doors}${views}</div>${body}${this.onTheRoad()}${S ? this.sendStrip(S) : '<p class="sub">Goods go between villages you run: hold a second, and send from one to the other here.</p>'}</div></div>${card}`;
  },

  summaryView(places) {
    const w = this.w;
    let rows = places.map(p => villageRow(w, p));
    const by = { name: r => r.p.name, pop: r => -r.pop, mood: r => (r.t ? r.mood : 999), food: r => r.food, men: r => -r.men, gold: r => -r.tax }[this.sort];
    if (by) rows = [...rows].sort((a, b) => (by(a) < by(b) ? -1 : by(a) > by(b) ? 1 : 0));
    const head = (key, i, tip) => `<span class="lh${this.sort === key ? ' on' : ''}" data-act="sort:${key}" title="${tip}. Click to sort by it">${ico(i)}</span>`;
    const tally = { pop: 0, grow: 0, food: 0, trend: 0, men: 0, gold: 0 };
    const lines = rows.map(r => {
      const p = r.p, on = this.hpick === p.id, cell = (html, cls = '', tip = '') => `<span class="lc${on ? ' on' : ''}${cls ? ` ${cls}` : ''}" data-act="hpick:${p.id}"${tip ? ` title="${esc(tip)}"` : ''}>${html}</span>`;
      const own = r.t && !r.v, food = Math.round(r.meals), trend = this.rate(s => s.meals[p.id]);
      tally.pop += r.pop; tally.food += food; tally.men += r.men; tally.gold += own ? r.tax : 0; tally.grow += own ? r.newcomers || 0 : 0; tally.trend += trend || 0;
      const grow = own && r.newcomers > 0.05 ? ` <span class="up">+${r.newcomers.toFixed(1)}</span>` : '';
      const mood = own ? [townMood(r.mood), r.mood >= 80 ? 'good' : r.mood >= 45 ? '' : r.mood >= 30 ? 'amb' : 'red', `${Math.round(r.mood)} of 100`]
        : r.v ? [moodWord(r.mood), r.mood > -10 ? '' : 'red', `${r.v.name} thinks ${signed(r.mood)} of you`] : ['', '', ''];
      return `<span class="lp${on ? ' on' : ''}" data-act="hpick:${p.id}"${r.v ? ` title="${esc(r.v.name)} holds it"` : ''}>${ico(placeIcon(w, p))}<b>${esc(p.name)}</b></span>
        ${cell(`${fig(r.pop)}${grow}`, '', own ? `${fig(r.pop)} of ${fig(r.room)} homes filled. ${r.newcomers > 0.05 ? `About ${r.newcomers.toFixed(1)} newcomers a minute` : `No newcomers${r.newWhy ? `: ${r.newWhy}` : ''}`}` : '')}
        ${cell(mood[0], mood[1], mood[2])}
        ${cell(`${fig(food)}${this.gain(trend)}`, r.food < 1 ? 'red' : r.food < 3 ? 'amb' : '', `Food and bread in store: ${plural(Math.round(r.food), 'minute')} for everyone`)}
        ${cell(r.men ? fig(r.men) : '·', r.men ? '' : 'nil')}
        ${cell(own ? `<span class="up">${signed(r.tax)}</span>` : r.v ? '<span class="sub">dues</span>' : '', '', own ? 'Gold a minute to you' : '')}
        ${cell(this.marks(r), 'marks')}`;
    }).join('');
    const total = (html, tip = '') => `<span class="lc all"${tip ? ` title="${tip}"` : ''}>${html}</span>`;
    return `<div class="ledwrap"><div class="led sum"><span class="lh" data-act="sort:name" title="Click to sort by name"></span>${head('pop', 'people', 'People, and how many come a minute')}${head('mood', 'crown', 'Mood')}${head('food', 'food', 'Food, and how it is moving a minute')}${head('men', 'shields', 'Men under arms')}${head('gold', 'gold', 'Gold a minute to you')}<span class="lh"></span>
      ${lines}<span class="lp all"><b>All</b></span>${total(`${fig(tally.pop)}${tally.grow > 0.05 ? ` <span class="up">+${tally.grow.toFixed(1)}</span>` : ''}`)}${total('')}${total(`${fig(tally.food)}${this.gain(tally.trend)}`)}${total(fig(tally.men))}${total(`<span class="up">${signed(tally.gold)}</span>`)}${total('')}</div></div>`;
  },

  // Where a place wants you: idle hands, and what its steward would say first.
  marks(r) {
    const out = [];
    if (r.v) {
      if (r.trouble.length) out.push(tag(r.trouble[0][0].length > 18 ? 'trouble' : esc(r.trouble[0][0].toLowerCase()), 'neg', r.trouble.map(t => t[0]).join('. ')));
      return out.join(' ');
    }
    if (!r.t) return '';
    const word = stewardWord(r.t), idle = idleHands(r.t);
    if (MARKS[word.cause]) out.push(tag(MARKS[word.cause][0], MARKS[word.cause][1], `${word.text}. Click to be shown`, `word:${r.p.id}`));
    if (idle > Math.max(4, r.t.atWork / 5)) out.push(tag(`${idle} idle`, 'warn', 'Hands with no work. Click to be shown', `go:${r.p.id}`));
    else if (word.cause === 'idle') out.push(tag('idle', 'warn', word.text, `word:${r.p.id}`));
    return out.slice(0, 2).join(' ');
  },

  storesView(places, goods) {
    const w = this.w, R = this.run;
    const head = goods.map(g => `<span class="lh" title="${goodName(g)}">${icon(g)}</span>`).join('');
    const lines = places.map(p => {
      const own = p.town && !p.vassal, pop = Math.round(p.town ? p.town.population : p.eco?.pop || 0), low = pop ? meals(p) / pop : 9;
      return `<span class="lp" title="${pop} people">${ico(placeIcon(w, p))}<b>${esc(p.name)}</b></span>${goods.map(g => {
        const n = heldOf(p, g), on = own && R.mode === 'one' && R.from === p.id && R.good === g;
        const cls = `lc${on ? ' on' : ''}${n ? '' : ' nil'}${g === 'food' && n && low < 1 ? ' red' : g === 'food' && n && low < 3 ? ' amb' : ''}`;
        return `<span class="${cls}"${n && own ? ` data-act="cell:${p.id}:${g}" title="Send ${goodName(g)} from ${esc(p.name)}"` : ''}>${n ? fig(n) : '·'}</span>`;
      }).join('')}`;
    }).join('');
    return `<div class="ledwrap"><div class="led stores" style="grid-template-columns:170px repeat(${goods.length}, minmax(0, 1fr))"><span class="lh"></span>${head}${lines}</div></div>`;
  },

  // The wagons out: runs, and orders that go there and back until it has all arrived.
  onTheRoad() {
    const w = this.w, rows = [];
    const guard = cart => cart && w.armies.find(a => a.escort === cart.id && !a.gone);
    const load = goods => Object.entries(goods).map(([g, n]) => `${fig(n)} ${goodName(g)}`).join(', ') || 'empty';
    for (const o of ordersOf(w)) {
      const S = orderStatus(w, o), g = guard(S.cart);
      const what = o.goods ? (S.cart ? load(S.cart.wagon.goods) : 'goods') : `${fig(o.want - o.delivered)} ${goodName(o.good)}`;
      const tip = [`${o.delivered} of ${o.want} delivered${S.trips > 1 ? `, ${S.trips} more trips` : ''}`, cap(S.doing), S.cart ? (g ? `Guarded by ${g.name}` : 'Unguarded') : '', o.lost ? `${o.lost} lost on the road` : '', S.cart ? 'Click to find it' : ''].filter(Boolean).join('. ');
      const route = S.returning ? `Returning to ${esc(o.from.name)}` : `${esc(o.from.name)} to ${esc(o.to.name)}`;
      const cargo = S.returning && S.cart ? (S.cart.wagon.empty ? 'Empty wagon' : loadText(S.cart.wagon)) : what;
      rows.push(`<span class="wagon"${S.cart ? ` data-act="army:${S.cart.id}"` : ''} title="${esc(tip)}">${ico('caravan')} <b>${esc(cargo)}</b> ${route} <span class="sub">· ${minutes(S.eta)}</span></span>${o.cancelled ? '' : btn(`ocancel:${o.id}`, S.cart ? 'Recall wagon' : 'Cancel order', { tip: S.cart ? 'Send this wagon home and stop further trips' : 'Stop this order' })}`);
    }
    for (const a of w.armies) {
      const W = a.wagon;
      if (!W?.run || W.order || a.side !== 0 || a.gone) continue;
      const g = guard(a), n = Object.keys(W.goods).length;
      const what = n > 2 ? 'goods' : n ? load(W.goods) : `${W.people} villagers`;
      const route = W.to === W.from ? `Returning to ${esc(W.from.name)}` : `${esc(W.from.name)} to ${esc(W.to.name)}`;
      rows.push(`<span class="wagon" data-act="army:${a.id}" title="${esc(`${loadText(W)}. ${W.bought ? 'Bought at market' : 'Supply run'}, ${g ? `guarded by ${g.name}` : 'unguarded'}. Click to find it`)}">${ico('caravan')} <b>${esc(what)}</b> ${route} <span class="sub">· ${minutes(runTime(w, a, W.to))}</span></span>${canRecallRun(w, a) ? btn(`recall:${a.id}`, 'Recall wagon', { tip: 'Send this wagon home with its load' }) : ''}`);
    }
    return rows.length ? `${h5('On the road')}<div class="road-list">${rows.join('')}</div>` : '';
  },

  sendStrip(S) {
    const w = this.w, R = this.run, { from, to, check } = S;
    // (the figure beside each place is of whatever is being chosen)
    const shown = R.mode === 'one' ? R.good : BASKETS[R.basket].show.find(g => heldOf(from, g) > 0) || BASKETS[R.basket].show[0];
    const list = (key, other, chosen) => S.mine.filter(p => p.id !== other).map(p => `<div class="prow${p.id === chosen ? ' on' : ''}" data-act="${key}:${p.id}"><div class="grow"><b>${esc(p.name)}</b></div><span class="good" title="${goodName(shown)}">${icon(shown)}${fig(heldOf(p, shown))}</span></div>`).join('');
    const basket = () => {
      const B = BASKETS[R.basket], goods = B.goods.filter(g => heldOf(from, g) > 0 || B.show.includes(g));
      return `<div class="basket"><div class="kinds">${Object.entries(BASKETS).map(([k, b]) => `<div class="prow${k === R.basket ? ' on' : ''}" data-act="basket:${k}" title="${cap(b.words)}"><div class="grow"><b>${b.name}</b></div></div>`).join('')}</div>
        <div class="grow"><div class="sub">${B.words}</div><div class="glines">${goods.map(g => `<div class="gline"><span class="good">${icon(g)}${goodName(g)}</span><b>${fig(S.goods[g] || 0)} <small>of ${fig(heldOf(from, g))}</small></b></div>`).join('')}</div>
        <div class="much"><span class="sub">How much</span>${PARTS.map((v, i) => btn(`part-of:${i}`, ['¼', '½', '¾', 'All'][i], { on: R.part === v, tip: `${['A quarter', 'Half', 'Three quarters', 'All'][i]} of what ${from.name} can spare` })).join('')}</div></div></div>`;
    };
    const one = () => {
      const goods = [...EVERY, ...Object.keys(GOODS).filter(g => !EVERY.includes(g) && heldOf(from, g) > 0)];
      const grid = goods.map(g => { const n = heldOf(from, g); return `<button class="bcard${R.good === g ? ' sel' : ''}${n ? '' : ' none'}" data-act="good:${g}" title="${goodName(g)}">${icon(g)}<small>${fig(n)}</small></button>`; }).join('');
      return `<div class="goods-grid">${grid}</div><div class="much"><span class="sub">${goodName(R.good)}</span>${btn('amt:-10', '−', { tip: 'Ten fewer' })}<b class="amount">${fig(S.n)}</b>${btn('amt:10', '+', { tip: 'Ten more' })}${btn('amt:all', 'All', { tip: `All ${from.name} can spare` })}</div>`;
    };
    const tabs = `<div class="tabs modes"><button class="btn${R.mode === 'basket' ? ' on' : ''}" data-act="mode:basket" title="Several goods at once">A basket</button><button class="btn${R.mode === 'one' ? ' on' : ''}" data-act="mode:one" title="A single good, in an exact amount">One good</button></div>`;
    const crowd = from.town.population > 20 ? '' : `${from.name} has too few people to part with 4`;
    const tier = wagonsOf(0), plan = wagonPlan(w, 0, from), nx = plan.next;
    const wagons = nx ? btn('wagons', `Buy ${nx.name.toLowerCase()}`, { why: plan.ok ? '' : plan.why, tip: `Your realm drives ${tier.name.toLowerCase()}. ${nx.name}: ${nx.size === 2 ? 'twice' : 'three times'} the load a trip. ${nx.gold} gold, ${nx.planks} planks, ${nx.iron} iron${plan.src ? ` from ${plan.src.name}` : ''}` }) : '';
    const trip = check.ok ? `${check.trips > 1 ? `${check.trips} trips, the last in ${clock(check.eta)}` : `There in ${clock(check.eta)}`}. A wagon takes at most so much of each good a trip, and ${outFrom(w, 0) > 1 ? 'two' : 'one'} may be out from a village at once. A raider who meets it takes the load` : '';
    return `<div class="send"><div class="ends"><h4>From</h4>${list('from', R.to, R.from)}</div><div class="ends"><h4>To</h4>${list('to', R.from, R.to)}</div>
      <div class="carry"><div class="phead"><h4>Carry</h4>${tabs}</div>${R.mode === 'one' ? one() : basket()}
      <div class="sendrow">${btn('fam', 'and 4 villagers', { on: R.fam, why: crowd, tip: 'Four villagers go with the wagon to live there' })}${wagons}<span class="grow"></span>${check.ok ? `<span class="sub">${check.trips > 1 ? `${check.trips} trips` : ''}</span>` : ''}<button class="btn on" data-act="send"${check.ok ? '' : ` disabled data-why="${esc(check.why)}"`} title="${esc(trip)}">Send</button></div></div></div>`;
  },

  // The place picked in the summary: its stores and what can be done there.
  holdingCard(p) {
    const w = this.w, R = villageRow(w, p), pop = Math.round(R.pop), low = pop ? R.meals / pop : 9;
    const goods = Object.keys(GOODS).filter(g => heldOf(p, g) > 0).sort((a, b) => (LEDGER.indexOf(a) + 100) % 100 - (LEDGER.indexOf(b) + 100) % 100);
    const list = goods.map(g => `<span class="good${g === 'food' && low < 1 ? ' red' : g === 'food' && low < 3 ? ' amb' : ''}" title="${goodName(g)}">${icon(g)}${fig(heldOf(p, g))}</span>`).join('') || '<span class="sub">Nothing in store</span>';
    const vets = R.vets ? `<p class="sub" title="Villagers at home who have fought as levies: they can drill or train as elite men">${plural(R.vets, 'veteran')} at home</p>` : '';
    const t = !R.v && p.town, shops = t && t.buildings.some(b => b.B.recipes), open = this.folds.has(`shops:${p.id}`);
    const more = shops ? btn(`fold:shops:${p.id}`, `Workshops ${open ? '▴' : '▾'}`, { on: open, tip: `What ${p.name}’s workshops make` }) : '';
    return `<div class="panel hcard"><div class="scroll">${heading(esc(p.name), `hpick:${p.id}`)}<div class="goodrow">${list}</div>${vets}${this.placeActs(p, `${more}${btn(`map:${p.id}`, 'On the map')}`)}${shops && open ? this.workshops(p) : ''}</div></div>`;
  },

  // A village's recipe switches, each kind of workshop once (Town.toggleDefault).
  workshops(p) {
    const t = p.town, kinds = new Map();
    for (const b of t.buildings) if (b.B.recipes) (kinds.get(b.kind) || kinds.set(b.kind, []).get(b.kind)).push(b);
    const goods = o => Object.entries(o).map(([g, n]) => `${n} ${icon(g)}`).join(' + ');
    return [...kinds].map(([kind, list]) => {
      const B = BUILDINGS[kind], off = t.defaultOff(kind), hand = list.filter(b => b.hand).length;
      const switches = B.recipes.map((r, i) => {
        const made = r.buy ? `buys ${Object.keys(r.out).map(goodName).join()}` : r.gold ? `sells ${Object.keys(r.in).map(goodName).join()}` : `makes ${Object.keys(r.out).map(goodName).join()}`;
        return `<button class="btn sm${off.has(i) ? '' : ' on'}" data-act="recipe:${p.id}:${kind}:${i}" title="${cap(made)}: ${off.has(i) ? 'off' : 'on'}">${r.buy ? `${ico('gold')} → ${goods(r.out)}` : `${goods(r.in)} → ${r.gold ? `${r.gold} ${ico('gold')}` : goods(r.out)}`}</button>`;
      }).join('');
      return `<div class="shop"><span title="${list.length} of them${hand ? `, ${hand} set by hand` : ''}">${ico(B.icon)} <b>${B.name}</b></span><div>${switches}</div></div>`;
    }).join('');
  },

  holdingsClick(act, a) {
    const w = this.w, R = this.run, [id, x] = a, done = () => { this.update(true); return true; };
    if (act === 'hview') { this.hview = id; return done(); }
    if (act === 'sort') { this.sort = this.sort === id ? null : id; return done(); }
    if (act === 'hpick') {
      this.hpick = this.hpick === id ? null : id;
      // (a place you pick is where the next wagon would go)
      if (this.hpick && runsOwn(w).some(p => p.id === id) && R.from !== id) R.to = id;
      return done();
    }
    if (act === 'word') {
      const p = w.byId[id], b = p?.town && stewardWord(p.town).at[0];
      this.hide();
      if (b) this.hooks.find(p, b); else this.hooks.enter(p);
      return true;
    }
    if (act === 'from') { R.from = id; R.amount = null; return done(); }
    if (act === 'to') { R.to = id; return done(); }
    if (act === 'mode') { R.mode = id; R.amount = null; return done(); }
    if (act === 'basket') { R.basket = id; return done(); }
    if (act === 'part-of') { R.part = PARTS[+id]; return done(); }
    if (act === 'good') { R.good = id; R.amount = null; return done(); }
    if (act === 'cell') { R.from = id; R.good = x; R.mode = 'one'; R.amount = null; if (R.to === id) R.to = null; return done(); }
    if (act === 'amt') {
      const S = this.sending();
      if (!S) return done();
      R.amount = id === 'all' ? S.spare : Math.max(0, Math.min(S.spare, S.n + +id));
      return done();
    }
    if (act === 'fam') { R.fam = !R.fam; return done(); }
    if (act === 'send') {
      const S = this.sending();
      if (!S) { this.refuse('Two villages of your own are needed to send between.'); return true; }
      const { from, to, goods, n } = S;
      const r = R.mode === 'basket' ? sendBasket(w, from, to, goods, R.fam) : R.fam ? sendBasket(w, from, to, n ? { [R.good]: n } : {}, true) : sendOrder(w, from, to, R.good, n);
      if (!r.ok) { this.refuse(r.why); return true; }
      this.hooks.flash?.(`A wagon sets out from ${from.name} for ${to.name}.`, true);
      R.amount = null; R.fam = false;
      return done();
    }
    if (act === 'ocancel' || act === 'recall') {
      const r = act === 'ocancel' ? cancelOrder(w, +id) : recallRun(w, w.armies.find(a => a.id === +id));
      if (!r.ok) this.refuse(r.why);
      else if (r.text) this.hooks.flash?.(r.text, true);
      return done();
    }
    if (act === 'wagons') {
      // Better wagons for the realm, their planks and iron from the village sending, or your seat.
      const r = buyWagons(w, 0, w.byId[R.from]);
      if (!r.ok) { this.refuse(r.why); return true; }
      this.hooks.flash?.(`Your realm now drives ${r.next.name.toLowerCase()}.`, true);
      return done();
    }
    if (act === 'recipe') {
      // recipe:place:kind:index: the village's switches, as a following workshop's panel would.
      const t = w.byId[id]?.town;
      if (!t || w.byId[id].owner !== 0 || t.readOnly) { this.refuse(`${w.byId[id]?.name ?? id} is not yours to set.`); return true; }
      t.toggleDefault(x, +a[2]);
      return done();
    }
    return false;
  },

  // The pair whose road the map lights while the send strip is up (worldView.lit, as the muster's roads are).
  roads() {
    if (!this.open || this.tab !== 'villages' || this.page || this.cardUp()) return [];
    const w = this.w, from = w.byId[this.run.from], to = w.byId[this.run.to];
    return from && to && from !== to && runsOwn(w).length > 1 ? [[from, to]] : [];
  },

  // Over that road: both names glow and the time the wagon takes stands between them. Once for each pair chosen, the map
  // is brought round so both stand clear of the sheet.
  road() {
    const labels = document.getElementById('world-labels');
    const clear = () => {
      for (const el of document.querySelectorAll('.wlabel.sending')) el.classList.remove('sending');
      this.roadEl?.remove();
      this.roadEl = null;
      this.framed = null;
      cancelAnimationFrame(this.roadFrame);
      this.roadFrame = null;
    };
    const pair = () => (document.body.classList.contains('mode-world') ? this.roads()[0] : null);
    if (!pair()) return clear();
    const [from, to] = pair(), card = !!this.el.querySelector('.hcard'), key = `${from.id}:${to.id}:${this.hview}:${card}`;
    if (this.framed !== key) {
      this.framed = key;
      const panel = this.el.querySelector('.holdings');
      if (panel) this.hooks.frame?.(from, to, panel.getBoundingClientRect().right, card ? 90 : 0);
    }
    this.roadEl ||= document.body.appendChild(Object.assign(document.createElement('div'), { className: 'road-time' }));
    const find = p => labels && [...labels.querySelectorAll('.wlabel.place')].find(el => el.querySelector('b')?.textContent.trim() === p.name);
    const draw = () => {
      if (!pair()) return clear();
      const [A, B] = pair(), a = find(A), b = find(B), time = this.roadEl;
      for (const el of document.querySelectorAll('.wlabel.sending')) if (el !== a && el !== b) el.classList.remove('sending');
      a?.classList.add('sending');
      b?.classList.add('sending');
      time.hidden = !a?.getClientRects().length || !b?.getClientRects().length;
      if (!time.hidden) {
        const mid = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
        const [x1, y1] = mid(a), [x2, y2] = mid(b), words = `${ico('caravan')} ${minutes(runTime(this.w, A, B))}`;
        if (time.dataset.was !== words) { time.dataset.was = words; time.innerHTML = words; }
        time.style.cssText = `left:${(x1 + x2) / 2}px;top:${(y1 + y2) / 2}px`;
      }
      this.roadFrame = requestAnimationFrame(draw);
    };
    if (!this.roadFrame) draw();
  },
};
