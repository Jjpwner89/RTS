// The campaign screen's standing parts (the approved mock-up's Campaign): the counted tabs of what needs you top
// left, with Goal and Log beside them and what cannot wait said under them; the realm's key numbers top right; your
// lord and the four doors bottom left. The goal's list (#goals) is campaign.js's own; this opens and shuts it.
// What a tab opens is the only thing here with a frame, and the middle of the screen stays clear.
import { ico, why, attr, put, num, also, change, figure, tab, edges } from './kit.js';
import { FACTIONS, headcount } from '../world/world.js';
import { moneyOf } from '../realmscreen.js';
import { living, powerOf } from '../world/vassals.js';
import { lordOf } from '../world/people.js';
import { lordWhere, lordTip } from '../world/lordsheet.js';
import { faceOf } from '../world/realm.js';
import { wyrdOf, reached, lodeLine, WYRD_T } from '../world/wyrd.js';
import { unlocked } from './unlocks.js';

// The three kinds of need, most pressing first on the screen: what can cost you in arms, what waits on your answer,
// what your places are short of (world/alerts.js sorts every line into one).
export const NEEDS = {
  war: { cls: 'red', icon: 'raid', word: 'War' },
  court: { cls: 'blu', icon: 'crown', word: 'Your lords and vassals: waiting on you' },
  realm: { cls: 'amb', icon: 'food', word: 'Your places: what they are short of' },
};
// The doors beside your lord, and the tab of the Realm screen each opens.
export const DOORS = [['realm', 'Realm'], ['villages', 'Holdings'], ['people', 'People'], ['houses', 'Houses']];
const MOST_URGENT = 3;

// A herald can put a place on the map before anyone has scouted its owner.
export function placeOwnerLine(w, p, vassal) {
  if (!p.seen) return 'Unexplored';
  const owner = p.visible ? p.owner : p.known?.owner;
  if (owner === 0) return vassal ? `Yours, held for you by <b style="color:${attr(vassal.color)}">${attr(vassal.name)}</b>` : 'Yours';
  const lastSeen = p.visible ? '' : ' (last seen)';
  if (owner === null) {
    const free = p.free ? `Held free of you by ${attr(p.free)}, who rose against you` : 'Free folk with their own militia';
    return free + lastSeen;
  }
  const house = FACTIONS[owner];
  if (!house) return 'Owner unknown';
  return `Held by ${attr(house.name)}${w.atWar(0, owner) ? ' (at war with you)' : ''}${lastSeen}`;
}

// Why a door is shut, or '' (the same rule the Realm screen shows its tabs by).
export function doorWhy(w, door) {
  if (door === 'people') return '';
  if (!unlocked(w, 'realm')) return 'From the rank of Lord';
  if (door === 'houses' && !unlocked(w, 'tab:houses')) return 'Once you have found a great house';
  return '';
}

const needOf = a => (a.level > 0 ? a.cat || 'realm' : null);   // (level 0 is news: it goes to the log)
const goLabel = a => (a.away ? 'Take command' : a.muster ? 'Muster' : a.person ? 'Read' : a.act || (a.cat === 'war' ? 'Go there' : 'Open'));
const goes = a => !!(a.at || a.away || a.person);
const when = a => {
  if (!a.when) return '';
  if (a.when === 'now') return ' now';
  return a.when.endsWith('to respond') ? ` · ${a.when}` : ` in ${a.when}`;
};

export class CampaignHud {
  // hooks: go(alert), dismiss(alert), seen(alerts), door(tab), lord(), chronicle(), foes() → a line or ''.
  constructor(world, hooks) {
    this.w = world;
    this.hooks = hooks;
    this.open = null;      // 'war' | 'court' | 'realm' | 'goal' | 'log' | null
    this.list = [];
    this.at = 0;
    edges();
    this.el = document.getElementById('alerts');
    this.needEl = Object.assign(document.createElement('aside'), { id: 'needlist', className: 'panel kit', hidden: true });
    this.logEl = document.getElementById('logbook');
    this.numsEl = document.getElementById('nums');
    this.lordEl = document.getElementById('lord');
    this.el.after(this.needEl);
    this.el.innerHTML = '<div class="tabrow"></div><div class="urgents"></div>';
    this.tabsEl = this.el.firstChild;
    this.urgentEl = this.el.lastChild;
    this.lordEl.innerHTML = `<button class="portrait" data-lord></button><div><h4></h4><p class="sub"></p><div class="doors">${
      DOORS.map(([k, n]) => `<button class="btn sm" data-door="${k}" id="door-${k}">${n}</button>`).join('')}</div></div>`;
    const click = e => {
      const need = e.target.closest('[data-need]');
      if (need) return this.toggle(need.dataset.need);
      const row = e.target.closest('[data-alert]'), a = row && this.list[+row.dataset.alert];
      if (!a) return;
      if (e.target.closest('.nag-x')) return this.hooks.dismiss(a);
      if (e.target.closest('[data-go]')) { this.toggle(null); this.hooks.go(a); }
    };
    this.el.onclick = click;
    this.needEl.onclick = click;
    this.lordEl.onclick = e => {
      const door = e.target.closest('[data-door]');
      if (door) return this.hooks.door(door.dataset.door);
      if (e.target.closest('[data-lord]')) this.hooks.lord();
    };
    this.logEl.onclick = e => {
      if (e.target.closest('[data-chronicle]')) { this.toggle(null); return this.hooks.chronicle(); }
      const row = e.target.closest('[data-alert]'), a = row && this.list[+row.dataset.alert];
      if (a?.at) { this.toggle(null); this.hooks.go(a); }
    };
    // Esc shuts what a tab opened, before anything else takes the key.
    addEventListener('keydown', e => {
      if (e.key !== 'Escape' || !this.open) return;
      e.escUsed = true; e.stopImmediatePropagation(); this.toggle(null);
    }, true);
  }

  toggle(key) {
    this.open = !key || this.open === key ? null : key;
    this.render();
    this.hooks.opened?.(this.open);
  }

  // What needs you now, worst first (campaign.js alertList).
  alerts(list) {
    this.list = list;
    this.render();
  }

  of(kind) { return this.list.map((a, i) => [a, i]).filter(([a]) => needOf(a) === kind); }

  render() {
    const w = this.w, goals = document.getElementById('goals'), town = document.body.classList.contains('mode-town');
    // A kind with nothing left in it shuts itself.
    if (NEEDS[this.open] && !this.of(this.open).length) this.open = null;
    put(this.tabsEl, Object.entries(NEEDS).map(([k, n]) => { const c = this.of(k).length; return c ? tab(k, n.cls, n.icon, c, n.word, this.open === k) : ''; }).join('')
      + (goals && !goals.hidden ? tab('goal', 'ink', 'flag', 'Goal', 'What to do next', this.open === 'goal') : '')
      + tab('log', 'ink', 'chronicle', 'Log', 'What has happened: nothing here needs you', this.open === 'log'));

    // What cannot wait, in a line each down the left: shut while something is open over them.
    const urgent = this.open ? [] : this.list.map((a, i) => [a, i]).filter(([a]) => a.level >= 3).slice(0, MOST_URGENT);
    const foes = this.open ? '' : this.hooks.foes?.(this.list) || '';
    if (!town && urgent.length) this.hooks.seen(urgent.map(([a]) => a));
    put(this.urgentEl, urgent.map(([a, i]) => `<div class="urgent ${a.cat === 'war' ? '' : 'amb'}" data-alert="${i}"><span title="${attr(a.text)}"><b>${a.short || a.text}</b>${when(a)}</span>${
      goes(a) ? `<button class="btn sm" data-go>${goLabel(a)}</button>` : ''}</div>`).join('')
      + (foes ? `<div class="urgent"><span id="foes" title="${attr(foes.title)}">${ico('warning')} ${foes.text}</span></div>` : ''));

    const kind = NEEDS[this.open] ? this.open : null;
    this.needEl.hidden = !kind || town;
    if (kind) {
      const rows = this.of(kind);
      put(this.needEl, rows.map(([a, i]) => `<div class="item ${NEEDS[kind].cls}" data-alert="${i}"><b title="${attr(a.text)}">${a.short || a.text}</b>${a.when ? `<span class="when">${a.when}</span>` : ''}${
        goes(a) ? `<button class="btn sm" data-go>${goLabel(a)}</button>` : ''}${a.nag ? '<button class="btn sm nag-x" title="Dismiss: not shown again for a good while">×</button>' : ''}</div>`).join(''));
      if (!town) this.hooks.seen(rows.map(([a]) => a));
    }

    if (goals) goals.classList.toggle('shut', this.open !== 'goal');
    this.logEl.hidden = this.open !== 'log';
    if (this.open === 'log') {
      const news = this.list.map((a, i) => [a, i]).filter(([a]) => a.level === 0);
      const past = w.events.slice(-8).reverse();
      put(this.logEl, `<div class="loghead"><h4>Chronicle</h4><button class="btn sm" data-chronicle title="The whole history of your house, year by year">Read it all</button></div>${news.map(([a, i]) => `<p class="go" data-alert="${i}">${a.text}</p>`).join('')}${past.map(e => `<p>${e.text}</p>`).join('') || '<p>Nothing yet.</p>'}`);
    }
    this.place();
  }

  // In a village the stores stand where the tabs do on the map: what is opened goes under them.
  place() {
    const town = document.body.classList.contains('mode-town'), stock = document.getElementById('stock');
    let top = '';
    if (town && stock?.getClientRects().length) {
      const row = stock.querySelector('.tabrow');
      if (row) top = `${Math.round(row.getBoundingClientRect().bottom / (parseFloat(getComputedStyle(this.logEl).zoom) || 1) + 6)}px`;
    }
    for (const el of [this.logEl, document.getElementById('goals')]) if (el && el.style.top !== top) el.style.top = top;
  }

  // Top right: wide first, what the whole realm has. A second figure after the rule is the whole of it.
  numbers() {
    const w = this.w, held = w.pois.filter(p => p.owner === 0), mine = held.filter(p => !p.vassal), theirs = held.length - mine.length;
    const menAt = p => (p.town ? p.town.garrison().reduce((k, r) => k + r.alive, 0) : headcount(p.garrison));
    const own = mine.reduce((n, p) => n + menAt(p), 0) + w.armies.filter(a => a.side === 0 && !a.wagon).reduce((n, a) => n + headcount(a.units), 0);
    const ban = mine.reduce((n, p) => n + (p.town?.banInfo?.().per || 0), 0), vassals = living(w).reduce((n, v) => n + powerOf(w, v).men, 0);
    const all = own + ban + vassals;
    const people = Math.round(held.reduce((n, p) => n + (p.town ? p.town.population : p.eco?.pop || 0), 0));
    const gold = Math.floor(FACTIONS[0].gold), gain = Math.round(moneyOf(w).planned);
    const wyrd = wyrdOf(w, 0), showWyrd = wyrd > 0 || reached(w, 0, WYRD_T.digRank);
    put(this.numsEl, num('gold', figure(gold), change(gain), 'Gold, and what it gains a minute')
      + num('shields', figure(own), all > own ? also(figure(all)) : '', `${figure(own)} men under arms${all > own ? `; ${figure(all)} with the ban and your vassals called` : ''}`)
      + num('people', figure(people), '', 'People in your places')
      + num('castle', mine.length, theirs ? also(theirs) : '', `${mine.length} place${mine.length === 1 ? ' is' : 's are'} yours${theirs ? `; ${theirs} more ${theirs === 1 ? "is your vassal's" : "are your vassals'"}` : ''}, of ${w.pois.length} in the realm`)
      + (showWyrd ? num('wyrd', wyrd, '', `Wyrdstone. It lies at ${lodeLine(w)}`) : ''));
  }

  lord() {
    const w = this.w, me = lordOf(w, 0);
    const face = this.lordEl.querySelector('.portrait');
    put(face, `<span class="face">${me ? faceOf(me, w) : ''}</span>`);
    const name = me ? me.name : 'Your lord', rank = w.crowned ? 'King' : w.rank;
    put(this.lordEl.querySelector('h4'), attr(name));
    put(this.lordEl.querySelector('.sub'), rank);
    const tip = `Your realm at a glance${me?.skills ? `\n${lordTip(w)}\n${lordWhere(w).text}` : ''}`;
    if (face.title !== tip && !face.dataset.tipHeld) face.title = tip;
    for (const btn of this.lordEl.querySelectorAll('[data-door]')) why(btn, doorWhy(w, btn.dataset.door));
  }

  // A few times a second; the numbers once a second.
  update() {
    const now = performance.now();
    if (now - this.at < 500) return;
    this.at = now;
    if (!document.body.classList.contains('mode-world')) { this.place(); this.lord(); if (this.open === 'log') this.render(); return; }   // (the doors show in a village too)
    this.numbers();
    this.lord();
    this.render();
  }
}
