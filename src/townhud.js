// Town panels: the stockpile, the build menu, and details of whatever is selected.
// Panels are built once per selection and then only their numbers change, so a
// button never disappears from under the cursor mid-click.
import { levyService, GUARD_TIERS, guardKit, forLife, ROAD, ELITE, LEVY_KINDS, trainsAt, HALL, DRILLED, DRILL, GOODS, GOOD_GROUPS, BUILDINGS, BUILD_GROUPS, TEMPLATES, templateCost, KITS, ENGINES, HIRES, UPGRADES, TAXES, listCost, POLICIES, ARMOUR_NAME, ARMOUR_GOOD, HOUSEHOLD_PAY, gearOf, outfitKit, weaponKit, FEAST, CAMPAIGN_WORKS, KEEP_RAISE, KEEP_TAX, TAX_HEAD, TAX_MANOR, MARKET_DUES, devOf, keepLevel, hasCourtyardKeep, GLUT, priceShare, saleGood, BUY, buyGood, derived, kindMany, FAR_STORE } from './economy.js';
import {keepNames} from './keep-yard.js';
import { WYRD_T } from './world/wyrdmap.js';
import { MADE_FOR_GOOD, mageWord } from './world/mages.js';
import { SCHOOL_T, KINDS as SCHOOL_BUILDINGS } from './world/schools.js';
import { stewardWord } from './steward.js';
import { folkName, tradeOf } from './world/folk.js';
import { workHistory, serviceHistory } from './folk-history.js';
// A regiment's armour in a few words: "Mail, shields".
const gearText = g => `${ARMOUR_NAME[g.armour]}${g.shield ? ', shields' : ''}`;
import { ico, edges, also, figure, why, num as figureOf, attr } from './ui/kit.js';
import { TYPES } from './battle.js';
import { watch } from './ui/news.js';
import { wageFor, levyWage } from './world/treasury.js';
import { govText } from './world/governor.js';
import { KINDS as BAN_KINDS, TIERS as BAN_TIERS, BATCH as BAN_BATCH, kitFor as banKit } from './world/ban.js';

// The "about" notes are the player's choice, kept between visits and sessions.
const pref = (k, d) => { try { const v = localStorage.getItem(`rts.ui.${k}`); return v === null ? d : v === '1'; } catch { return d; } };
const setPref = (k, v) => { try { localStorage.setItem(`rts.ui.${k}`, v ? '1' : '0'); } catch {} };
// Goods always worth a cell; the rest show once there is some, or a building here makes or uses them.
const BASIC = new Set(['wood', 'stone', 'food']);
// What each build tab holds, for its tooltip.
// The build rail's six marks.
const TAB_ICONS = { Village: 'house', Gather: 'woodcutter', Craft: 'weaponsmith', Military: 'barracks', Walls: 'stonewall', Towns: 'village' };
const TAB_TIPS = { Village: 'Houses, stores, the market and the church', Gather: 'Wood, stone, ore, food and flax', Craft: 'Workshops: planks, iron, bread, arms and armour (leather armour at the tanner, mail and plate at the armourer)', Military: 'Barracks, stables, siege workshop and watchtowers', Walls: 'Palisades, stone walls, towers and gates: they keep raiders off your stores. Drag a line to build one', Towns: 'Town templates: a whole quarter laid out at once' };
const CLOSE = '<button class="close-t" title="Close" data-key="Esc">×</button>';

const gi = g => ico(GOODS[g].icon, GOODS[g].color, GOODS[g].name.toLowerCase());
// Writes HTML only when it changed, so icons are not rebuilt every frame.
const put = (el, html) => { if (el.dataset.was !== html) { el.dataset.was = html; el.innerHTML = html; } };

const goldIco = () => ico('gold', '#e8c45a', 'gold');
// A price: the good's ink mark and how many.
const price = (g, n) => `<span class="good" title="${g === 'gold' ? 'Gold' : GOODS[g].name}">${ico(g === 'gold' ? 'gold' : GOODS[g].icon)}<b>${n}</b></span>`;
// The head of a workshop's, the keep's and the guard's panel: its name (what it is, on hover) and Close.
const panelHead = (words, about = '') => `<div class="phead"><h4${about ? ` title="${attr(about)}"` : ''}>${words}</h4><button class="close-t btn sm" title="Close" data-key="Esc">Close</button></div>`;
const TAX_TABS = ['None', 'Light', 'Fair', 'Heavy', 'Cruel'];   // (economy.js TAXES, said short)
const moodWord = m => m >= 80 ? 'Joyful' : m >= 62 ? 'Content' : m >= 45 ? 'Settled' : m >= 30 ? 'Uneasy' : m >= 18 ? 'Unhappy' : 'Miserable';
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const upper = s => s[0].toUpperCase() + s.slice(1);
// What draws newcomers, line by line (the panel's tooltip and the keep's notes).
const settlerWhy = (t, d) => {
  const food = d.food >= 1 ? 'plenty of food to spare' : d.food > 0 ? 'a little food to spare' : 'no food to spare';
  const name = d.why.length ? d.why.map(([n, w]) => `${n > 0 ? '+' : ''}${Math.round(n * 100)}% ${w}`).join(', ') : 'nothing known of it yet';
  return [d.rate > 0.05 ? `Newcomers: about ${d.rate.toFixed(1)} a minute` : 'Newcomers: none for now',
    ...(d.limit ? [`Held back: ${d.limit.why}`] : []),
    // (the held-back line has already said the food)
    ...(d.limit?.key === 'food' ? [] : [`Food: ${food} (${t.larder.toFixed(1)} meals a head)`]),
    `Mood: ${moodWord(t.mood).toLowerCase()}`,
    `The village's name: ${name}`];
};
// The town panel's two short lines: a number, a word or two of state, and the reasons in the tooltip.
export function newcomerLine(t) {
  const d = t.settlers(), coming = d.rate > 0.05;
  return { num: coming ? `+${d.rate.toFixed(1)}/min` : '0/min', state: d.limit?.state || '', bad: !coming, tip: settlerWhy(t, d).join('\n') };
}
export function storesLine(t) {
  const L = t.larderForecast(), mins = L.mins >= 10 ? Math.round(L.mins) : Math.round(L.mins * 10) / 10, meals = Math.floor(L.meals);
  // Meals lying at the farms while the stores run low: say so on the line itself.
  const piled = L.yard >= Math.max(10, t.population / 2) && L.mins < 4;
  const state = t.starving ? 'hungry' : piled ? `${L.yard} ${t.yardPlaces().replace('at the', 'at')}` : L.mins < 1.5 ? 'low' : L.short ? 'winter short' : '';
  const tip = [`Food in the stores: ${meals} meals${L.yard >= 1 ? `, and ${L.yard} ${t.yardPlaces()}` : ''}`,
    `Lasts ${mins} min at ${t.population} mouths (a meal each a minute)`,
    ...(L.yard >= 1 ? ['Only stored meals are eaten and draw newcomers: haulers carry the rest in'] : []),
    ...(t.starving ? [upper(t.hungerWhy().why)] : []),
    `${upper(L.winter)}${L.lacks || L.lasts ? `: ${L.lacks || L.lasts}` : ''}`,
    ...(t.hall?.('granary') ? ['Full granary: the fields yield 15% more'] : []),
    ...(t.underAttack && t.hall?.('laidup') ? ['Laid up for siege: the stores last half as long again'] : [])].join('\n');
  // (the bar fills at four minutes in store, where newcomers come fastest)
  return { num: `${mins} min`, state, bad: t.starving || L.mins < 1.5 || L.short, fill: Math.max(0, Math.min(1, L.mins / 4)), tip };
}
// The mark on the troubles tab, by what the steward finds holding the village back.
const TROUBLE_ICON = { attack: 'battle', food: 'food', cold: 'wood', misery: 'people', room: 'house', input: 'crate', site: 'warning', piling: 'storehouse', idle: 'pick', growth: 'people' };

// Build hotkeys: B, then a letter. Each building takes the first letter of its name that
// no earlier building has (C for carpenter, H for house), shown on its button.
export const BUILD_KEYS = {};
{
  const taken = new Set();
  for (const [k, B] of Object.entries(BUILDINGS)) {
    if (B.camp) continue;   // (found in the north's camps, never built)
    const letter = [...B.name.toLowerCase().replace(/[^a-z]/g, ''), ...'abcdefghijklmnopqrstuvwxyz'].find(c => !taken.has(c));
    if (!letter) continue;   // (every letter is spoken for: this one is picked by clicking, as the Academy is)
    taken.add(letter);
    BUILD_KEYS[letter] = k;
  }
  // Paved roads, from the Village tab, if a letter is left over.
  const r = [...'roadpaved', ...'abcdefghijklmnopqrstuvwxyz'].find(c => !taken.has(c));
  if (r) BUILD_KEYS[r] = 'road';
}
const KEY_OF = Object.fromEntries(Object.entries(BUILD_KEYS).map(([c, k]) => [k, c]));
// One listener for whichever village is on screen (the last to draw its panels). It runs
// before the camera and battle keys, and takes the letter after B for itself.
let active = null, armed = false;
// Esc shuts the open list (when nothing is in hand: that is put down first, by the village's own keys).
addEventListener('keydown', e => {
  const hud = active;
  if (e.key !== 'Escape' || !hud || hud.town.hostile || !hud.stockEl.getClientRects().length || hud.placing) return;
  const list = !hud.buildEl.hidden && !hud.buildEl.classList.contains('folded');
  if (!list && !hud.openKey) return;
  e.escUsed = true; e.stopImmediatePropagation();
  hud.openKey = null;
  hud.buildEl.classList.add('folded');
}, true);
addEventListener('keydown', e => {
  const hud = active;
  if (!hud || hud.town.hostile || !hud.buildEl.getClientRects().length || e.metaKey || e.ctrlKey || e.altKey || e.target.tagName === 'INPUT') { armed = false; return; }
  const key = e.key.toLowerCase();
  if (!armed) {
    if (key !== 'b' || e.repeat) return;
    armed = true;
    hud.buildEl.classList.add('armed');
    hud.buildEl.classList.remove('folded');
    hud.flash('Build: press a letter');
  } else {
    armed = false;
    hud.buildEl.classList.remove('armed');
    const kind = BUILD_KEYS[key];
    if (kind && !hud.refused(kind)) {
      hud.tab = BUILDINGS[kind]?.group || 'Village';
      hud.hooks.startPlacing(kind);
      hud.flash(`Placing: ${BUILDINGS[kind]?.name || 'Paved road'}`);
    }
    if (key === 'escape') { e.escUsed = true; hud.flash(''); }
  }
  e.stopImmediatePropagation();
  e.preventDefault();
}, true);

function trainingBar(label, left, total) {
  if (!(total > 0) || !Number.isFinite(left)) return '';
  const remaining = Math.ceil(Math.min(total, Math.max(0, left)));
  const done = Math.min(total, Math.max(0, total - left));
  const clock = Math.floor(remaining / 60) + ':' + String(remaining % 60).padStart(2, '0');
  return `<label class="training-progress"><span>${attr(label)} · ${clock} left</span><progress max="${total}" value="${Math.floor(done)}"></progress></label>`;
}

export class TownHud {
  constructor(town, hooks) {
    this.town = town;
    this.hooks = hooks;
    this.stockEl = document.getElementById('stock');
    this.buildEl = document.getElementById('build');
    this.infoEl = document.getElementById('info');
    this.toastEl = document.getElementById('toast');
    this.tab = 'Village';
    this.infoKey = null;
    this.openKey = null;   // what is open under the stores: 'trouble' or 'tax'
    edges();
    // What this rank may see (ui/unlocks.js); the village page on its own sees everything.
    this.can = key => this.hooks.unlocked ? this.hooks.unlocked(key) : true;
    if (town.hostile) this.buildStorm();
    else {
      this.buildStock();
      this.buildMenu();
      this.stockEl.onclick = e => {
        const need = e.target.closest('[data-need]')?.dataset.need;
        if (need === 'goal' || need === 'log') { this.shut(); return this.hooks.need?.(need); }
        if (need) return this.show(need);
        if (e.target.closest('[data-s="gold"]')) return this.show('tax');
        // A vassal's village is theirs to run: you may look, not act (creator's call, 2026-11-19).
        if (town.readOnly) return;
        // Clicking the alarm takes you to the attackers.
        if (e.target.closest('.raid.now button')) this.hooks.findAttackers?.();
        // Everyone out: the whole village turns militia while it is attacked.
        if (e.target.closest('[data-act="muster"]')) { const r = town.muster(); if (!r.ok) this.flash(r.reason); }
        if (e.target.closest('[data-act="standdown"]')) town.standDown();
        if (e.target.closest('[data-act="steward"]')) this.showWord();
        const tax = e.target.closest('[data-tax]');
        if (tax) town.taxes = Math.max(0, Math.min(TAXES.length - 1, town.taxes + +tax.dataset.tax));
      };
    }
    this.buildEl.hidden = !!town.hostile || !!town.readOnly;
    // onclick rather than addEventListener: a new village's panels replace the old handlers.
    this.infoEl.classList.toggle('about', pref('about', false));
    this.guardEl = document.getElementById('guard') || document.body.appendChild(Object.assign(document.createElement('aside'), { id: 'guard', className: 'panel kit crd' }));
    this.guardEl.hidden = true;
    this.guardEl.dataset.was = '';
    this.guardEl.onclick = e => {
      if (e.target.closest('.close-t')) { this.guardOpen = null; return; }
      const btn = e.target.closest('[data-act]');
      if (btn && !btn.disabled) this.act(btn.dataset.act);
    };
    this.moodOpen = false;
    this.guardOpen = null;     // the household guard's card: a regiment's id, 'new' to raise one, or null (shut)
    this.infoEl.onclick = e => {
      if (e.target.closest('.close-t')) { this.hooks.deselect?.(); return; }
      if (e.target.closest('.about-t')) { const on = !this.infoEl.classList.contains('about'); this.infoEl.classList.toggle('about', on); setPref('about', on); return; }
      const btn = e.target.closest('[data-act]');
      if (btn && !btn.disabled) this.act(btn.dataset.act);
    };
  }

  // One list at a time under the stores; the same tab again shuts it, and so does opening the goal or the log.
  show(key) {
    this.openKey = this.openKey === key ? null : key;
    if (this.openKey) this.hooks.need?.(null);
  }
  shut() { this.openKey = null; }

  // While you storm a place: who holds it, how the fight goes, and a way out.
  buildStorm() {
    const h = this.town.hostile;
    this.stockEl.innerHTML = `
      <h4>${ico('battle')} Storming ${h.where || 'the village'}</h4>
      <p class="storm" data-s="theirs"></p><p class="storm" data-s="ours"></p><p class="storm" data-s="burned"></p>
      <p class="note">Beat or rout every defender and the place is yours as it stands. Select one of their buildings to burn it: it costs them dearly even if you fall back, but you lose it too if you win.</p>
      <button data-act="pullback" class="btn" title="March away and keep your men">Pull back</button>`;
    this.stockEl.style.setProperty('--hc', h.color);
    this.stockEl.onclick = e => { if (e.target.closest('[data-act="pullback"]')) this.hooks.pullBack?.(); };
    this.parkDefences();
    this.buildEl.innerHTML = '';
  }

  // The defences panel (siegeui.js) is one element shared by every village and docked in the Walls
  // tab. Anything that rewrites the bar takes it out first, or it is thrown away with the old tab and
  // every village after shows an empty one (creator, 2026-11-22; a storm still did, QC 2026-11-28).
  // update() docks it again.
  parkDefences() {
    const kept = document.getElementById('defences');
    if (kept && this.buildEl.contains(kept)) document.body.append(kept);
  }

  updateStorm() {
    const t = this.town, b = t.battle;
    const count = side => b.regs.filter(r => r.side === side && !r.gone && !r.routing).reduce((n, r) => n + r.alive, 0);
    const set = (k, v) => put(this.stockEl.querySelector(`[data-s="${k}"]`), v);
    set('theirs', `<b style="color:${t.hostile.color}">${t.hostile.name}</b>: ${count(1)} defenders standing`);
    set('ours', `<b>Your men</b>: ${count(0)} standing`);
    const burned = t.buildings.filter(o => o.state === 'ruined').length;
    set('burned', burned ? `${burned} of their buildings burned` : '');
  }

  // Top left, always: people, mood, food and the stores; under them the troubles, the goal and the log as tabs.
  buildStock() {
    // A look-round's taxes are the vassal's to set: no − / + there.
    const lever = (d, title, mark) => this.town.readOnly ? '' : `<button class="btn sm" data-tax="${d}" title="${title}">${mark}</button>`;
    const goods = GOOD_GROUPS.flatMap(([, list]) => list);
    this.stockEl.innerHTML = `
      <div class="vnums"><span class="num" data-s="settlers"></span><span class="num" data-s="mood"></span><span class="num" data-s="larder"></span><span class="num" data-s="arms" hidden></span></div>
      <div class="goods"><button class="good" data-s="gold"></button>${goods.map(g =>
        `<span class="good" title="${GOODS[g].name}" data-cell="${g}" hidden>${ico(GOODS[g].icon)}<b data-g="${g}">0</b></span>`).join('')}</div>
      <div class="tabrow">
        <button class="att amb" data-need="trouble" title="What holds the village back" hidden></button>
        <button class="att ink goalline" data-need="goal" data-s="goal" hidden>${ico('flag')}Goal</button>
        <button class="att ink" data-need="log" title="What has happened: nothing here needs you" hidden>${ico('chronicle')}Log</button>
      </div>
      <div class="vline raid" data-s="raid" hidden></div>
      <div class="vline warn" data-s="hunger"></div>
      <button data-act="muster" class="muster btn" hidden>Muster the militia</button>
      <button data-act="standdown" class="muster btn" title="Back to their work" hidden>Stand the militia down</button>
      <div class="vopen panel kit" hidden>
        <div data-open="trouble"><div class="item amb"><button class="steward btn sm" data-act="steward" data-s="steward" hidden></button></div></div>
        <div data-open="tax"><h4>Taxes</h4><div class="taxrow">${lever(-1, 'Lower taxes', '−')}<b data-s="tax"></b>${lever(1, 'Raise taxes', '+')}</div><div class="taxwhy" data-s="taxnote"></div></div>
      </div>`;
    this.goodEls = [...this.stockEl.querySelectorAll('[data-g]')];
    this.cellEls = [...this.stockEl.querySelectorAll('[data-cell]')];
    this.hist = null;
    this.per = {};   // each good's change a minute (trends())
  }

  buildMenu() {
    this.parkDefences();
    // Walls holds the defences panel (siegeui.js), docked here rather than a panel of its own.
    const tabs = [...BUILD_GROUPS, 'Walls', 'Towns'].map(g => `<button class="tab" data-tab="${g}" title="${TAB_TIPS[g] || g}">${ico(TAB_ICONS[g] || 'house')}</button>`).join('');
    const card = (key, group, tip, icon, name, cost, kbd) => `
      <button class="item" data-build="${key}" data-group="${group}" title="${tip}">
        ${ico(icon)}<b>${name}</b><small>${cost}</small>${kbd ? `<kbd>${kbd.toUpperCase()}</kbd>` : ''}
      </button>`;
    const items = Object.entries(BUILDINGS).filter(([, B]) => !B.camp).map(([k, B]) => card(k, B.group, B.desc, B.icon, B.name, listCost(B.cost), KEY_OF[k])).join('')
      + card('road', 'Village', 'Stone paving between two points: everyone walking on it goes half as fast again. Click where it starts, then where it ends; it carries on from there. Shift-click a road to lift it (half the stone back).', 'stone', 'Paved road', `1 stone per ${ROAD.perStone} m`, KEY_OF.road)
      + card('hire', 'Military', 'Hire men with gold: the household guard, and sellsword companies you have found. Opens the keep.', 'swords', 'Hire men', 'with gold')
      + Object.entries(TEMPLATES).map(([k, T]) => card(`tpl:${k}`, 'Towns', `${T.focus}: ${T.desc}`, T.icon, T.name, listCost(templateCost(k)))).join('');
    this.buildEl.innerHTML = `<div class="rail">${tabs}</div>
      <div class="flyout panel"><div class="flyhead"><h4 title="B and then a letter picks one · click to place, again for more · Esc stops"></h4><button class="btn sm" data-back title="Shut the list">Back</button></div>
      <div class="items">${items}</div><div class="walls"></div><div class="hint"></div></div>`;
    this.wallsEl = this.buildEl.querySelector('.walls');
    this.titleEl = this.buildEl.querySelector('.flyhead h4');
    // Shut until a mark is clicked: the village keeps the screen.
    this.buildEl.classList.add('folded');
    // Looking elsewhere puts down what is in hand: a ghost with no button lit was left for minutes
    // unnoticed (the scout, 2026-11-28).
    const putDown = () => { for (let i = 0; i < 3 && this.hooks.cancelPlacement?.(); i++); };
    this.buildEl.onclick = e => {
      if (e.target.closest('[data-back]')) { putDown(); this.buildEl.classList.add('folded'); return; }
      const tab = e.target.closest('[data-tab]');
      if (tab) {
        // The open mark again shuts the list.
        const fold = tab.dataset.tab === this.tab && !this.buildEl.classList.contains('folded');
        if (fold || tab.dataset.tab !== this.tab) putDown();
        this.buildEl.classList.toggle('folded', fold);
        this.tab = tab.dataset.tab;
        return;
      }
      const item = e.target.closest('[data-build]');
      if (item?.dataset.build === 'hire') { putDown(); return this.hooks.findBuilding?.(this.town.keep); }
      if (item && !this.refused(item.dataset.build)) this.hooks.startPlacing(item.dataset.build);
    };
    this.hintEl = this.buildEl.querySelector('.hint');
    this.itemEls = [...this.buildEl.querySelectorAll('[data-build]')];
    this.tabEls = [...this.buildEl.querySelectorAll('[data-tab]')];
    // Where each new thing lives, for its introduction (ui/news.js): the button if its list is
    // open, else the mark of the list it is in.
    const mark = tab => this.buildEl.querySelector(`[data-tab="${tab}"]`);
    const at = (sel, tab) => () => { const el = this.buildEl.querySelector(sel); return el && !el.hidden && el.getClientRects().length ? el : [mark(tab), true]; };
    // The second-step recipe, where it starts off, the first time such a workshop's panel is open.
    for (const kind of ['carpenter', 'tanner', 'armourer']) watch(`off:${kind}`, () => this.infoEl.querySelector(`[data-derived="${kind}"]`));
    watch('towns', () => mark('Towns'));
    watch('tab:walls', () => mark('Walls'));
    watch('b:hall', at('[data-build="hall"]', 'Military'));
    watch('drill', at('[data-build="barracks"]', 'Military'));
    watch('b:cathedral', at('[data-build="cathedral"]', 'Village'));
  }

  // The steward's word under the stores (steward.js), weighed again about once a second.
  updateWord(t) {
    const el = this.stockEl.querySelector('[data-s="steward"]');
    if (!el) return;
    if (t.readOnly) { el.hidden = true; this.word = null; return; }
    el.hidden = false;
    const now = performance.now();
    if (this.wordOf === t && now - this.wordWhen < 1000) return;
    this.wordOf = t; this.wordWhen = now;
    this.word = stewardWord(t);
    put(el, this.word.text);
    el.classList.toggle('well', this.word.cause === 'well');
    el.title = this.word.at.length ? "The steward's word. Click to be shown." : "The steward's word";
    why(el, this.word.at.length ? '' : 'Nothing to show on the ground');
  }
  // Goes to what the word is about, the next one at each click.
  showWord() {
    const at = this.word?.at.filter(b => !b.removed) || [];
    if (!at.length) return;
    this.wordClick = this.wordClicked === this.word.text ? (this.wordClick + 1) % at.length : 0;
    this.wordClicked = this.word.text;
    this.hooks.findBuilding?.(at[this.wordClick % at.length]);
  }

  // What raises the village's tax, line by line (economy.js devTax, World.taxOf): the hint
  // to build first, then each part with its number leading. { hint, lines }.
  taxWhy(t, tax) {
    const r = n => Math.round(n * 10) / 10, f = n => Math.round(n * 100) / 100, lvl = keepLevel(t);
    return {
      hint: 'Raise it with workshops, mills, a market or a greater keep.',
      lines: [`+${r(t.population * TAX_HEAD)} · ${t.population} people`,
        `+${TAX_MANOR} · the manor`,
        `+${r(devOf(t.devCounts()))} · buildings (a second of a kind adds half)`,
        ...(KEEP_TAX[lvl] !== 1 ? [`×${KEEP_TAX[lvl]} · the keep, level ${lvl}`] : []),
        ...(tax.dues > 0.05 ? [`+${r(tax.dues)} · trade at the market (${Math.round(MARKET_DUES * 100)}% of sales)`] : []),
        `×${f(t.taxRate)} · ${TAXES[t.taxes].name.toLowerCase()} and the mood`,
        ...(tax.kind !== 1 ? [`×${f(tax.kind)} · the kind of place`] : []),
        ...(tax.tithe > 1 ? [`×${tax.tithe} · the tithe decree`] : []),
        ...(tax.steward > 1 ? [`×${f(tax.steward)} · your steward`] : []),
        ...(tax.lord > 1 ? [`×${f(tax.lord)} · your lord is here`] : [])] };
  }

  // A good earns a cell once there is some, or once a building here gathers, makes or uses
  // it; a group's heading shows with its first cell. Worked out again when buildings change.
  showGoods() {
    const t = this.town, key = t.buildings.length + ':' + t.buildings.filter(b => b.state === 'active').length;
    const want = new Set(BASIC);
    for (const g of Object.keys(t.stock)) if (t.stock[g] >= 1) want.add(g);
    if (key !== this.goodsKey) {
      this.goodsKey = key;
      const uses = this.uses = new Set();
      for (const b of t.buildings) {
        if (b.state === 'ruined') continue;
        for (const g of Object.keys(b.B.gather?.out || {})) uses.add(g);
        for (const r of b.B.recipes || []) for (const g of [...Object.keys(r.in || {}), ...Object.keys(r.out || {})]) uses.add(g);
      }
    }
    for (const g of this.uses) want.add(g);
    if (t.wyrdHeld?.() > 0 || t.wyrdLand) want.add('wyrd');
    for (const el of this.cellEls) el.hidden = !want.has(el.dataset.cell);
  }

  // Each good's change over the last minute or so, a minute's worth, so a delivery doesn't flicker it:
  // said in the good's tooltip. Food that is falling with under three minutes in store turns red.
  trends(s = this.town.stock) {
    const t = this.town, now = t.time;
    if (!this.hist || this.hist.town !== t) this.hist = { town: t, at: -99, rows: [] };
    const h = this.hist;
    if (now < h.at) { h.rows = []; h.at = -99; }   // the clock went back: a new game
    if (now - h.at >= 5) { h.at = now; h.rows.push({ now, v: { ...s } }); while (h.rows.length > 2 && now - h.rows[1].now >= 75) h.rows.shift(); }
    const ref = h.rows[0], span = ref ? now - ref.now : 0;
    this.per = {};
    for (const cell of this.cellEls) {
      const g = cell.dataset.cell, per = span >= 30 ? (s[g] - ref.v[g]) * 60 / span : 0, n = Math.round(per);
      if (Math.abs(per) >= 0.5 && n) this.per[g] = per;
      const moving = this.per[g], low = g === 'food' && moving < 0 && s[g] / -moving < 3;
      cell.classList.toggle('low', !!low);
      if (cell.hidden) continue;
      const tip = [GOODS[g].name, ...t.goodNotes(g), ...(moving ? [`${n > 0 ? 'Rising' : 'Falling'} by about ${Math.abs(n)} a minute over the last minute${low ? `: at that rate it lasts about ${Math.max(1, Math.floor(s[g] / -per))} min` : ''}`] : [])].join('\n');
      if (cell.dataset.tip !== tip) cell.dataset.tip = tip;
    }
  }

  flash(text) {
    if (!text) { this.toastEl.classList.remove('show'); return; }
    this.toastEl.textContent = text;
    this.toastEl.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toastEl.classList.remove('show'), 1800);
  }

  // A figure with its mark, rewritten only when it changes; its words in the tooltip.
  figureAt(key, icon, value, extra, tip, bad = false) {
    const el = this.stockEl.querySelector(`[data-s="${key}"]`);
    put(el, `${ico(icon)}<b>${value}</b>${extra}`);
    el.classList.toggle('bad', bad);
    if (el.dataset.tip !== tip) { el.dataset.tip = tip; el.setAttribute('aria-label', tip); }
    return el;
  }

  updateStock(t, spend) {
    const set = (k, v) => put(this.stockEl.querySelector(`[data-s="${k}"]`), v);
    const find = sel => this.stockEl.querySelector(sel);
    // People: how many, the room for them and how fast they come.
    const N = newcomerLine(t), d = t.settlers(), vets = t.veterans().length, armed = t.underArms;
    const remembered = this.hooks?.amongVeterans?.();
    this.figureAt('settlers', 'people', t.population, `<small>/ ${t.housing}</small>${d.rate > 0.05 ? `<span class="up">+${d.rate.toFixed(1)}</span>` : N.bad ? '<span class="down">+0</span>' : ''}`,
      [`${t.population} people, room for ${t.housing}`, N.tip, `${t.hauling} carrying · ${t.idle} without a job`].join('\n'));
    // The men under arms here, and the veterans at home, where you plan with them (creator, 2026-11-28).
    const arms = find('[data-s="arms"]');
    arms.hidden = !armed && !vets;
    if (!arms.hidden) this.figureAt('arms', 'shields', armed, vets ? also(vets) : '',
      [`${armed} under arms`, ...(vets || this.can('drill') ? [`${vets} veteran${vets === 1 ? '' : 's'} at home: villagers who fought as levies and came back. They can drill at a barracks or train in a knights' hall. Those still under arms count once they are home.`] : []), ...(remembered ? [remembered] : [])].join('\n'));
    const m = Math.round(t.mood);
    this.figureAt('mood', 'crown', moodWord(m), '', [`Mood: ${m}`, ...(t.moodWhy.length ? t.moodWhy.map(([n, w]) => `${n > 0 ? '+' : ''}${n} ${w}`) : ['Nothing much either way'])].join('\n'), m < 30);
    // Food: what is in store, how it is moving, and what winter will want of it.
    const L = storesLine(t), meals = Math.floor(t.larderForecast().meals), moving = Math.round((this.per.food || 0) + (this.per.bread || 0));
    const winter = !t.winter && t.season >= 1 ? t.winterOutlook() : null;
    this.figureAt('larder', 'food', figure(meals), `${moving ? `<span class="${moving > 0 ? 'up' : 'down'}">${moving > 0 ? '+' : ''}${moving}</span>` : ''}${winter?.show ? also(`winter ${figure(winter.show)}`) : ''}`, L.tip, L.bad);
    // Gold, with the taxes behind a click (economy.js devTax; on the campaign, with its market's dues).
    const tax = this.hooks.tax?.() ?? { gold: t.taxBase * t.taxRate, dues: 0, kind: 1, tithe: 1, steward: 1 };
    const W = this.taxWhy(t, tax), gt = find('[data-s="gold"]');
    set('gold', `${ico('gold')}${figure(t.purse.gold)}`);
    const goldTip = [`${figure(t.purse.gold)} gold · taxes ${tax.gold.toFixed(0)}/min`, W.hint, 'Click for the taxes'].join('\n');
    if (gt.title !== goldTip && !gt.dataset.tipHeld) gt.title = goldTip;
    gt.classList.toggle('on', this.openKey === 'tax');
    set('tax', t.readOnly ? `${TAXES[t.taxes].name}, set by ${t.readOnly.name}` : TAXES[t.taxes].name);
    set('taxnote', `<b>${W.hint}</b><br>${W.lines.join('<br>')}`);

    this.updateWord(t);
    // The tabs: what holds the village back, and on the campaign the goal and the log.
    const trouble = find('[data-need="trouble"]'), word = this.word && this.word.cause !== 'well' ? this.word : null;
    trouble.hidden = !word;
    if (word) put(trouble, `${ico(TROUBLE_ICON[word.cause] || 'warning')}1`);
    const goal = t.readOnly ? null : this.hooks.goal?.(), goalTab = find('[data-need="goal"]');
    goalTab.hidden = !goal;
    const tipped = goal ? [goal.title, goal.next, goal.aside ? `Optional: ${goal.aside}` : ''].filter(Boolean).join('\n') : '';
    if (goalTab.dataset.tip !== tipped) goalTab.dataset.tip = tipped;
    find('[data-need="log"]').hidden = !this.hooks.need;
    if (this.openKey === 'trouble' && !word) this.openKey = null;
    const opened = this.hooks.opened?.();
    for (const b of this.stockEl.querySelectorAll('[data-need]')) b.classList.toggle('open', b.dataset.need === this.openKey || b.dataset.need === opened);
    const vopen = find('.vopen');
    vopen.hidden = !this.openKey;
    for (const el of vopen.querySelectorAll('[data-open]')) el.hidden = el.dataset.open !== this.openKey;

    // What cannot wait, said outright. (What the steward's word already says is not said twice.)
    const said = this.word?.cause;
    set('hunger', t.misery > 30 ? `The village is close to revolt! Lift the mood within ${Math.max(0, Math.ceil(120 - t.misery))} s.` : t.mood < 20 ? 'The village is miserable: families are leaving.' : t.starving && said !== 'food' ? `Meals are short: ${t.hungerWhy().why}. Nobody new will settle.` : t.coldNow && said !== 'cold' ? t.coldText() : '');
    const raid = find('[data-s="raid"]');
    raid.hidden = !t.underAttack && !t.timedRaids;
    set('raid', t.underAttack ? `${ico('battle')}<b>Under attack!</b>${t.readOnly || !this.hooks.findAttackers ? '' : '<button class="btn sm">Show me</button>'}` : t.timedRaids ? `Bandits expected in ${clock(t.raid.next)}` : '');
    raid.classList.toggle('now', t.underAttack);
    const mb = find('[data-act="muster"]'), sb = find('[data-act="standdown"]');
    const mc = t.underAttack && !t.readOnly ? t.musterCheck() : null, out = t.militia.length;
    mb.hidden = !mc || (!mc.ok && out > 0);
    if (mc) {
      why(mb, mc.ok ? '' : mc.reason);
      const mtip = mc.ok ? `All ${mc.n} villagers: weak, but every one counts; work stops` : '';
      if (mb.title !== mtip && !mb.dataset.tipHeld) mb.title = mtip;
    }
    sb.hidden = !out || !!t.readOnly;
  }

  update(selected, regs, placing, man = null, at = null) {
    const t = this.town, s = t.stock;
    active = this;
    this.placing = placing;
    if (t.hostile) { this.updateStorm(); this.updateInfo(selected, regs, man); return; }
    // Every number is what can be spent now (economy.js goodCount); the rest is in its tooltip.
    const spend = Object.fromEntries(Object.keys(s).map(g => [g, Math.max(0, t.free(g))]));
    // (wyrdstone is the realm's one store: the cell says that, wherever you stand)
    const wyrd = t.wyrdHeld?.() || 0;
    for (const el of this.goodEls) el.textContent = Math.floor((el.dataset.g === 'wyrd' ? wyrd + (spend.wyrd || 0) : spend[el.dataset.g]) + 1e-6);
    this.showGoods();
    this.trends(spend);
    this.updateStock(t, spend);

    // What is in hand, said under the bar.
    const inHand = !placing ? '' : placing === 'road' ? 'the paved road' : placing.startsWith('tpl:') ? `the ${TEMPLATES[placing.slice(4)]?.name.toLowerCase()}` : `the ${BUILDINGS[placing]?.name.toLowerCase()}`;
    // (a farm or lodge held far from any store says what that will cost)
    const far = at && BUILDINGS[placing]?.gather?.out?.food ? t.storeDistance(at) : 0;
    if (this.hintEl) put(this.hintEl, inHand ? `<b>Placing ${inHand}</b> · ${far > FAR_STORE ? `<b>${far} m from the nearest store: meals will be slow to come in</b> · ` : ''}Esc or right-click puts it down` : '');
    // Tabs and buildings your rank can't use yet aren't shown at all (DESIGN_NOTES).
    const lord = this.can('towns') && (this.hooks.templates?.() ?? true);
    // A building a rank or two off is shown greyed with its reason (ui/unlocks.js ahead).
    const soon = el => !el.dataset.build.startsWith('tpl:') && el.dataset.build !== 'hire' ? this.hooks.ahead?.(`b:${el.dataset.build}`) : null;
    const shown = el => el.dataset.build.startsWith('tpl:') ? lord : el.dataset.build === 'hire' ? !!this.hooks.findBuilding && this.can('hire') : this.can(`b:${el.dataset.build}`) || !!soon(el);
    if (this.tab === 'Towns' && !lord) this.tab = 'Village';
    const folded = this.buildEl.classList.contains('folded');
    for (const el of this.tabEls) {
      el.classList.toggle('on', el.dataset.tab === this.tab && !folded);
      el.hidden = el.dataset.tab === 'Towns' && !lord;
      const tip = `${el.dataset.tab}: ${TAB_TIPS[el.dataset.tab] || ''}`;
      if (el.title && el.title !== tip) el.title = tip;
    }
    put(this.titleEl, this.tab);
    const walls = this.tab === 'Walls', def = document.getElementById('defences');
    if (def && def.parentElement !== this.wallsEl) this.wallsEl.append(def);
    this.buildEl.classList.toggle('walls-on', walls);
    this.buildEl.classList.toggle('no-masons', !this.can('masons'));
    for (const el of this.itemEls) {
      const tpl = el.dataset.build.startsWith('tpl:');
      el.hidden = el.dataset.group !== this.tab || !shown(el);
      const T = tpl && TEMPLATES[el.dataset.build.slice(4)], small = T?.at && t.population < T.at;
      const great = CAMPAIGN_WORKS.has(el.dataset.build), why = great ? this.greatWhy(el.dataset.build) : soon(el);
      el.classList.toggle('poor', !!why || small || el.dataset.build !== 'hire' && !t.canAfford(tpl ? templateCost(el.dataset.build.slice(4)) : BUILDINGS[el.dataset.build]?.cost || { stone: 1 }));
      const B = BUILDINGS[el.dataset.build];
      if (B) {
        el.disabled = !!why && !great;   // (the Academy's, Observatory's and Conclave's can be pressed to hear all they lack: refused)
        const label = el.querySelector('small'), text = why ? why.split(/ \(|\. /)[0] : `${listCost(B.cost)}${B.wyrd ? ` · ${B.wyrd} wyrdstone` : ''}`, short = !why && t.shortText(B.cost), title = why ? `${why}. ${B.desc}` : short ? `${short}.\n${B.desc}` : B.desc;
        if (label && label.textContent !== text) label.textContent = text;
        if (el.title !== title) el.title = title;
      }
      const tip = T && `${T.focus}: ${T.desc}${T.at ? `\nFor a village of ${T.at} people or more${small ? ` (you have ${t.population})` : ''}.` : ''}`;
      if (T && el.title !== tip) el.title = tip;
      el.classList.toggle('on', placing === el.dataset.build);
      if (el.dataset.build === 'wyrdpit') el.hidden = !t.wyrdLand;   // (only where there is a lode to dig)
    }
    this.updateInfo(selected, regs, man);
  }

  // The Academy, the Observatory and the Conclave show in the build menu from the start, greyed with the next thing it lacks (world/wyrd.js academyRule);
  // pressed or keyed while it lacks anything, it says all of it instead of coming to hand.
  greatWhy(kind) {
    if (!this.town.greatRule) return 'Only in a campaign';
    return this.town.greatRule(kind) || (kind !== 'academy' && this.town.population < 100 ? 'Needs a village of 100 people' : null);
  }
  refused(kind) {
    const why = CAMPAIGN_WORKS.has(kind) ? this.greatWhy(kind) : null;
    if (why) this.flash(why);
    return !!why;
  }

  // ---- the details panel ----

  updateInfo(selected, regs, man = null) {
    const reg = !selected && regs.length === 1 ? regs[0] : null;
    this.man = !selected && !regs.length ? man : null;
    const key = selected ? `b${selected.id || 'keep'}:${selected.state}:${selected.level || 1}${selected.kind === 'keep' ? `:${keepLevel(this.town)}:${this.moodOpen}:${this.can('hire')}:${this.town.keepBought || 0}:${(this.hooks.companies?.() || []).filter(c => c.known).map(c => c.id)}` : ''}` : reg ? `r${reg.id}:${reg.name}:${reg.alive}:${this.town?.combineWith?.(reg)?.id ?? ''}:${this.hooks?.amongThem?.(reg) || ''}` : this.man ? `v${this.man.slot}:${JSON.stringify(this.folk(this.man))}` : '';   // (a name earned, or a deed, redraws it)
    this.selected = selected;
    this.reg = reg;
    if (key !== this.infoKey) {
      this.infoKey = key;
      this.infoEl.innerHTML = selected ? this.buildingHtml(selected) : reg ? this.regHtml(reg) : this.man ? this.manHtml(this.man) : '';
      this.infoEl.hidden = !key;
      // (the workshop's and the keep's panels are the mock-ups' own width: ui/kit.css)
      if (this.infoEl.dataset) this.infoEl.dataset.card = this.man ? 'villager' : !selected || this.town.hostile ? '' : selected.kind === 'keep' ? 'keep' : selected.B.recipes || selected.B.gather ? 'shop' : '';
    }
    this.updateGuard?.(selected);
    if (!key) return;
    for (const el of this.infoEl.querySelectorAll('[data-f]')) {
      put(el, this.field(el.dataset.f));
      if (el.dataset.f === 'status') el.hidden = !!selected?.training;
      if (el.dataset.f === 'warn' || el.dataset.f === 'hurt') el.hidden = !el.innerHTML;
    }
    for (const el of this.infoEl.querySelectorAll('[data-act]')) {
      if (/^(school|magepage):/.test(el.dataset.act)) continue;   // (written with their own state: the mage lists)
      const [ok, title] = this.allowed(el.dataset.act);
      el.disabled = !ok;
      el.title = title || '';
      if (el.dataset.act.startsWith('raise:')) {
        const key = el.dataset.act.slice(6), c = this.town.levyCheck(key, selected);
        const service = c.ok && levyService(this.town.levyMen(key, selected, c.n));
        el.querySelector('small').textContent = title || `${c.n} men · ${service} · ${gearText(c.fit)}${this.levyPay(el.dataset.act.slice(6), c)}`;
        this.makerLine(el, c, title);
      }
      if (el.dataset.act.startsWith('banpick:') || el.dataset.act.startsWith('bantier:')) { const P = this.banPick ||= { key: 'spear', tier: 'leather' }, [what, v] = el.dataset.act.split(':'); el.disabled = false; el.classList.toggle('on', (what === 'banpick' ? P.key : P.tier) === v); }
      if (el.dataset.act === 'banarm') { const P = this.banPick ||= { key: 'spear', tier: 'leather' }, c = this.town.banCheck(P.key, P.tier); el.querySelector('span').textContent = `Arm ${BAN_BATCH} ${TYPES[P.key].name.toLowerCase()}${P.tier === 'none' ? '' : ' in ' + ARMOUR_NAME[P.tier].toLowerCase()}`; el.querySelector('small').textContent = c.ok ? this.goodsText(banKit(P.key, P.tier)) : c.reason; }
      if (el.dataset.act.startsWith('policy:')) { el.disabled = false; el.classList.toggle('on', (selected.policy || 'best') === el.dataset.act.slice(7)); }
      if (el.dataset.act === 'refit') { const c = this.town.refitCheck(reg); el.querySelector('small').textContent = c.ok ? `at the ${c.rack.B.name.toLowerCase()}: ${gearText(c.fit)}` : c.reason; }
      if (el.dataset.act === 'upgrade') { const c = this.town.upgradeCheck(selected); el.hidden = !!c.done; }
      if (el.dataset.act.startsWith('engine:') || el.dataset.act.startsWith('hire:')) el.querySelector('small').textContent = title || 'ready';
      if (el.dataset.act.startsWith('train:')) {
        const c = this.town.trainCheck(el.dataset.act.slice(6), selected);
        el.querySelector('small').textContent = c.ok ? `${c.n} men` : c.reason;
        this.makerLine(el, c, c.reason);
      }
      if (el.dataset.act.startsWith('co:')) {
        const c = this.hooks.companies().find(o => o.id === +el.dataset.act.slice(3));
        el.querySelector('small').textContent = c ? `${c.status} · ${c.wage} gold a minute` : '';
      }
      if (el.dataset.act === 'feast') put(el.querySelector('.cost'), `${price('gold', this.town.feastPrice())}<span class="gain">mood +${FEAST.mood} for ${FEAST.secs / 60} min</span>`);
      if (el.dataset.act === 'keepraise') {
        const c = this.town.keepRaiseCheck();
        el.hidden = !!c.done;
        if (c.K) { put(el.querySelector('b'), `Build a ${c.K.name}`); put(el.querySelector('.cost'), `${price('gold', c.K.gold)}${Object.entries(c.K.cost).map(([g, n]) => price(g, n)).join('')}<span class="gain">homes for ${c.K.housing} more, mood +${c.K.mood}</span>`); }
      }
      if (el.dataset.act.startsWith('tax:')) el.classList.toggle('on', this.town.taxes === +el.dataset.act.slice(4));
      if (el.dataset.act === 'governor') el.classList.toggle('on', this.town.governor !== false);
      if (el.dataset.act.startsWith('guard:')) el.classList.toggle('on', String(this.guardOpen) === el.dataset.act.slice(6));
      if (el.dataset.act === 'pause') el.textContent = selected.paused ? 'Resume' : 'Pause';
      if (el.dataset.act === 'priority') {
        el.textContent = 'Priority';
        el.classList.toggle('on', !!selected.priority);
        el.title = selected.priority ? 'Click to clear. Only one place at a time is the priority.' : selected.state === 'site' ? 'Up to four builders come first, borrowed from the jobs the village misses least, and its materials are hauled first. Clears the old priority.' : 'Workers fill this place first, and its goods are hauled first. Clears the old priority.';
      }
      if (el.dataset.act === 'follow') el.checked = !selected.hand;
      if (el.dataset.act === 'trainmage') { const A = this.hooks.academy?.(); if (A) { el.disabled = A.left !== null || !!A.why; const why = A.left !== null ? 'One is in training' : A.why || ''; el.title = why || `A villager of this place goes to the Academy and comes out a mage. ${MADE_FOR_GOOD}`; el.querySelector('small').textContent = why; } }
      if (el.dataset.act === 'takenew') el.checked = !!this.hooks.school?.(selected.kind)?.take;
      if (el.dataset.act.startsWith('recipe:')) {
        const i = +el.dataset.act.slice(7), off = selected.off.has(i), r = selected.B.recipes?.[i];
        el.classList.toggle('on', !off);
        // A market's price falls as it sells (economy.js GLUT): say what this one pays now.
        const now = r?.gold ? priceShare(this.town.glut, saleGood(r), this.town.time) : 1;
        if (r?.buy) {
          // Buying: the price now, off or on, and why it has stopped when it has.
          const asks = Math.round(this.town.buyPrice(r)), short = this.town.stock[buyGood(r)] >= r.keep ? `, enough (${r.keep})` : asks > r.buy * BUY.most ? ', held: price too high' : this.town.purse.gold < asks ? ', not enough gold' : '';
          el.querySelector('small').textContent = `${asks} gold${short}`;
        } else el.querySelector('small').textContent = !off && now < 0.95 ? ` · ${Math.round(r.gold * now)} gold${now < GLUT.floor ? ', held' : ' now'}` : '';
      }
    }
  }

  // A villager's card (specs/V2_8_NAMED_VILLAGERS.md 8): who he is and what he is doing; of one the game remembers, in
  // a village of yours, what he has done. Nothing to press.
  manHtml(v) {
    const m = this.folk(v);
    const history = v.record ? '<h4>Work completed</h4><div data-f="workHistory"></div><h4>Service history</h4><div data-f="serviceHistory"></div>' : '';
    return `<h3>${m ? `${m.name} <small>· ${m.rung}</small>` : folkName(this.town.placeKey, v.slot).name}${CLOSE}</h3><p data-f="trade"></p>${history}${(m?.lines || []).map(l => `<p class="story">${l}</p>`).join('')}`;
  }
  // What the realm remembers of him: nothing in a village that is not yours (you know no foreign village's history).
  folk(v) { return this.town.hostile || this.town.readOnly ? null : this.hooks?.folk?.(v) || null; }

  // The upgrade, worded as the game has it: the level, the price, what it gives.
  upgradeHtml(b) {
    const B = b.B, next = (b.level || 1) + 1, U = UPGRADES[next];
    // (the great works have no upgrade: their hidden button left its line, "lifts the mood more", behind)
    if (b.state !== 'active' || !U || b.kind === 'well' || B.camp || B.great) return '';
    const gain = B.housing ? 'room for 3 more, and a finer house lifts the mood' : B.haul ? 'one more hauler' : B.jobs ? `work for ${B.jobs * (next + (this.town.seatCharter()?.level || 0))}, a little faster` : B.mood ? 'lifts the mood more' : 'sturdier';
    return `<button data-act="upgrade" class="deal"><b>Upgrade to level ${next}</b><span class="cost">${U.gold ? price('gold', U.gold) : ''}${Object.entries(U.cost).map(([g, n]) => price(g, n)).join('')}<span class="gain">${gain}</span></span></button>`;
  }

  // A workshop (or any place that gathers): who works there, what it makes as ticked rows, one warning, the upgrade.
  shopHtml(b) {
    const B = b.B, town = this.town;
    const about = [B.desc, B.storage ? 'Haulers carry goods from here, and from the buildings nearby, to wherever they are needed.' : '',
      b.kind === 'market' ? `Sells only what is spare, and the price falls as it sells. The rows that buy are off until you switch them on.` : B.recipes?.length > 1 ? 'With several on, it takes turns.' : '',
      B.group === 'Craft' && town.craftBoost?.() > 0 ? `Speed +${Math.round(town.craftBoost() * 100)}% (Observatory)` : ''].filter(Boolean).join('\n');
    const rows = [panelHead(`${B.name}${(b.level || 1) > 1 ? ` <small>level ${b.level}</small>` : ''}`, about)];
    rows.push(b.state === 'site' ? `<p data-f="progress"></p><p data-f="materials"></p>` : '');
    if (B.jobs && b.state === 'active') rows.push(`<div class="line"><span data-f="crew"></span><button data-act="staff:-1" class="btn sm" title="Fewer workers here">−</button><button data-act="staff:1" class="btn sm" title="More workers here">+</button></div>`);
    rows.push(`<div class="colhead" data-f="holds"></div>`);
    const row = (icon, name, needs, extra) => `<div class="prow">${ico(icon)}<span class="who"><b>${name}</b><span class="sub">${needs}</span></span>${extra || ''}</div>`;
    const words = goods => Object.entries(goods).map(([g, n]) => `${GOODS[g].name.toLowerCase()} ${n}`).join(', ');
    const names = goods => upper(Object.keys(goods).map(g => GOODS[g].name.toLowerCase()).join(' and '));
    if (B.recipes) {
      const off = derived(b.kind);
      rows.push(`<div class="recipes">${B.recipes.map((r, i) => {
        const name = r.gold ? `Sell ${names(r.in).toLowerCase()}` : r.buy ? `Buy ${names(r.out).toLowerCase()}` : names(r.out);
        const needs = r.gold ? `${words(r.in)} for ${r.gold} gold` : r.buy ? words(r.out) : words(r.in);
        return `<button data-act="recipe:${i}" ${off.includes(i) ? `data-derived="${b.kind}"` : ''} class="recipe prow"><span class="box"></span>${ico(GOODS[Object.keys(r.gold ? r.in : r.out)[0]].icon)}<span class="who"><b>${name}</b><span class="sub">${needs}<small></small></span></span></button>`;
      }).join('')}</div>`);
    }
    if (B.gather) rows.push(...Object.entries(B.gather.out).map(([g, n]) => row(GOODS[g].icon, GOODS[g].name, `${n} each trip`)));
    if (B.gather?.game && b.state === 'active') rows.push(`<p class="sub" data-f="game"></p>`);
    if (B.gather && (B.gather.node === 'rock' || B.gather.node === 'ore') && b.state === 'active') rows.push(`<p class="sub" data-f="deposit"></p>`);
    rows.push(`<div class="item amb warnline" data-f="warn" hidden></div>`, this.upgradeHtml(b));
    const buttons = [];
    if (b.state === 'site' || (b.state === 'active' && B.jobs)) buttons.push(`<button data-act="priority"></button>`);
    if (B.jobs && b.state === 'active') buttons.push(`<button data-act="pause"></button>`);
    if (b.state === 'active' && (B.gather?.node === 'rock' || B.gather?.node === 'ore')) buttons.push(`<button data-act="find" title="Look at the nearest deposit nobody is working">Find a deposit</button>`);
    buttons.push(`<button data-act="demolish">${b.state === 'ruined' ? 'Clear ruin' : 'Pull down'}</button>`);
    rows.push(`<div class="row">${buttons.join('')}</div>`);
    if (B.recipes) rows.push(`<label class="follow" title="Ticked: switching a row here switches it in every ${B.name.toLowerCase()} of this village that follows, and new ones start the same. Unticked: this one keeps its own."><input type="checkbox" class="tick" data-act="follow"> All ${kindMany(b.kind)} here follow this</label>`);
    return rows.join('');
  }

  // The keep: how the village feels and why, its taxes, the household guard, the greater keep it can become, the steward.
  keepHtml(b) {
    const town = this.town;
    const title=hasCourtyardKeep(town)?keepNames[keepLevel(town)-1]:'The keep';
    const rows = [panelHead(title, 'Home for 12 villagers and a store for any goods. Its haulers, and anyone without a job, carry crates where they are needed. Villagers shelter here during raids. If it falls, the town is lost.'),
      `<p class="item amb warnline" data-f="hurt" hidden></p>`,
      `<div class="line spread"><button class="opline" data-act="mood" title="Why they feel so" data-f="moodword"></button><span data-f="keepgold"></span></div>`,
      this.moodOpen ? `<div class="reasons" data-f="reasons"></div>` : '',
      `<div class="colhead"><h4>Taxes</h4></div><div class="tabs">${TAXES.map((T, i) => `<button data-act="tax:${i}">${TAX_TABS[i]}</button>`).join('')}</div>`];
    if (this.can('hire')) rows.push(`<div data-f="guardline"></div>`);
    if (this.can('greatkeep')) rows.push(`<button data-act="keepraise" class="deal"><b></b><span class="cost"></span></button>`);
    rows.push(`<button data-act="feast" class="deal"><b>Hold a feast</b><span class="cost"></span></button>`);
    // Sellswords: a price to hire, then wages every minute. Only the companies whose market you have seen.
    // (the village page on its own, with no campaign, hires its two kinds outright)
    if (this.can('hire')) {
      const known = (this.hooks.companies?.() || []).filter(c => c.known);
      const hires = this.hooks.companies ? [] : HIRES.filter(h => h.key !== 'household');
      if (known.length || hires.length) rows.push(`<div class="colhead" title="Paid in gold from your treasury; they cost no villagers. A company marches to you from where it waits. Unpaid, they desert."><h4>Sellswords</h4></div>`,
        ...known.map(c => `<button data-act="co:${c.id}" class="wide"><span>${upper(c.name)}: ${c.size} ${c.unit}</span><small></small></button>`),
        ...hires.map(h => `<button data-act="hire:${h.key}" class="wide"><span>${h.count} ${h.name.toLowerCase()} · ${h.gold} gold</span><small></small></button>`));
    }
    rows.push(`<div class="row"><button data-act="governor" title="Builds houses, farms and the like while you are away, and now and then a workshop to raise the tax">Steward builds</button></div>`);
    if (town.villageMatters?.()) rows.push(`<label class="follow" title="Unticked: your steward answers small matters in villages away from your seat and writes them in the log. Ticked: every one comes to you."><input type="checkbox" class="tick" data-act="askvillage"${town.villageMatters().ask ? ' checked' : ''}> Ask me about village matters</label>`);
    return rows.join('');
  }

  // The household guard's lines on the keep: each company here, and one to raise where another may be.
  guardLines() {
    const town = this.town, regs = this.guards(), rule = town.householdRule?.();
    const line = (id, sub, off) => `<button class="prow guardline" data-act="guard:${id}"${off ? ` data-off="${attr(off)}"` : ''} title="${attr(off || 'Open the guard')}">${ico('swords')}<span class="who"><b>Household guard</b><span class="sub">${sub}</span></span><span class="mark">${String(this.guardOpen) === String(id) ? '▸' : 'Open'}</span></button>`;
    return regs.map(r => line(r.id, `${r.alive} men · ${ARMOUR_NAME[gearOf(r).armour].toLowerCase()}`)).join('')
      + (!regs.length || !rule ? line('new', regs.length ? 'raise another' : 'not raised', rule) : '');
  }
  guards() { return this.town.battle.regs.filter(r => r.side === 0 && !r.gone && r.T.key === 'household' && r.alive > 0); }

  // The guard's own card beside the keep's: raised, re-armed in better armour from the racks, filled or stood down.
  guardHtml(reg) {
    const town = this.town, H = HIRES.find(h => h.key === 'household'), worn = reg ? gearOf(reg) : null;
    const tiers = reg ? ['leather', 'mail', 'plate'] : GUARD_TIERS, tier = tiers.includes(this.guardTier) ? this.guardTier : 'mail';
    const wage = wageFor([{ key: 'household', count: H.count }]);
    const racks = town.buildings.filter(o => o.kind === 'barracks' && o.state === 'active'), pool = town.kitPool(racks);
    const guardShield = reg?.guardWeapon !== 'archer';
    const wearing = reg && tier === worn.armour && (worn.shield || !guardShield);
    // what it would take from the racks: the whole kit to raise them, what they do not already wear to re-arm them
    const need = reg ? Object.entries(outfitKit('household', reg.alive, { armour: tier, shield: guardShield })).filter(([g]) => !(g in weaponKit('household')) && !(g === 'shields' && worn.shield)) : Object.entries(guardKit(tier, H.count));
    const kit = wearing ? '<span class="sub">what they wear now</span>' : need.map(([g, n]) => { const have = town.kitHave(pool, g); return `<span class="good${have < n ? ' short' : ''}" title="${GOODS[g].name}">${ico(GOODS[g].icon)}<b>${n}</b><small>${have} on the racks</small></span>`; }).join('');
    const btn = (act, words, c, tip = '', cls = '') => `<button data-act="${act}"${cls ? ` class="${cls}"` : ''}${town.readOnly ? ` disabled data-why="${attr(`${town.readOnly.name}'s to decide`)}"` : c.ok ? '' : ` disabled data-why="${attr(c.reason)}"`}${tip ? ` title="${attr(tip)}"` : ''}>${words}</button>`;
    const acts = reg
      ? (wearing ? '' : btn('rearm', `Re-arm in ${ARMOUR_NAME[tier].toLowerCase()}`, town.refitCheck(reg, tier))) + btn('fill', 'Fill the ranks', town.guardFill(reg), reg.alive < H.count ? `${(H.count - reg.alive) * (H.gold / H.count)} gold and kit for ${H.count - reg.alive} men` : '')
        + btn('standdown:guard', 'Stand them down', reg.routing ? { ok: false, reason: 'They are fleeing' } : { ok: true }, 'They leave your service; no refund, and nobody joins the village')
      : btn('hire:household', `Raise ${H.count}`, town.hireCheck('household', tier), `${H.gold} gold, then ${wage} gold a minute`, 'on');
    const k = town.householdCount?.();
    return panelHead('Household guard', `Paid men armed from your own racks, in the armour you choose. Raised at your seat.${k?.cap ? ` Household guards ${k.have} of ${k.cap}.` : ''}`)
      + (reg ? `<div class="line">${figureOf('swords', reg.alive, also(H.count), 'Men standing, and the full company')}<span class="sub">${gearText(worn).toLowerCase()} · ${(this.hooks.moraleLabel?.(reg) || '').toLowerCase()}</span></div>`
        : `<div class="line">${price('gold', H.gold)}<span class="sub">${H.count} men, then ${wage} gold a minute</span></div>`)
      + `<div class="colhead"><h4>Armour</h4></div><div class="tabs">${tiers.map(t => `<button data-act="guardtier:${t}"${t === tier ? ' class="on"' : ''}>${t === 'none' ? 'None' : ARMOUR_NAME[t]}</button>`).join('')}</div>`
      + `<div class="kitline">${kit}</div><div class="row">${acts}</div>`;
  }

  // Shown while the keep is the thing picked and its guard line is open.
  updateGuard(selected) {
    const el = this.guardEl;
    if (!el) return;
    if (!selected || selected.kind !== 'keep' || this.town.hostile) this.guardOpen = null;
    const reg = typeof this.guardOpen === 'number' ? this.guards().find(r => r.id === this.guardOpen) : null;
    if (typeof this.guardOpen === 'number' && !reg) this.guardOpen = null;
    el.hidden = this.guardOpen === null;
    if (!el.hidden) put(el, this.guardHtml(reg));
  }

  buildingHtml(b) {
    const B = b.B;
    if (!this.town.hostile && b.kind === 'keep') return this.keepHtml(b);
    if (!this.town.hostile && (B.recipes || B.gather)) return this.shopHtml(b);
    const name=b.kind==='keep' && hasCourtyardKeep(this.town)?keepNames[keepLevel(this.town)-1]:B.name;
    const rows = [`<h3>${ico(B.icon)} ${name}${(b.level || 1) > 1 ? ` <small>level ${b.level}</small>` : ''}${!B.housing && B.jobs && this.town.seatCharter() ? ` <small title="Your seat, as a builder of cities">works as level ${this.town.lv(b)}</small>` : ''}<button class="about-t" title="What this building does: show or hide the notes">?</button>${CLOSE}</h3>`, `<p class="status" data-f="status"></p>`];
    if (this.town.hostile) {
      rows.push(`<p data-f="hp"></p>`);
      if (b.kind === 'keep') rows.push(`<p class="note">Their keep. Beat or rout the men defending it and the place is yours.</p>`);
      else if (b.state !== 'ruined') rows.push(`<button data-act="burn" class="wide"><span>Burn it</span><small>sends your nearest free regiment with torches</small></button>`);
      return rows.join('');
    }
    if (b.state === 'active' && (b.kind === 'barracks' || B.hall)) rows.push('<div data-f="training"></div>');
    if (b.state === 'site') rows.push(`<p data-f="progress"></p><p data-f="materials"></p>`);
    if (B.jobs) rows.push(`<p class="staff" data-f="workers"></p>`, ...(b.state === 'active' ? [`<div class="row staff"><button data-act="staff:-1" title="Fewer workers here">−</button><span>workers wanted</span><button data-act="staff:1" title="More workers here">+</button></div>`] : []));
    rows.push(`<p data-f="hp"></p>`);
    if (b.state === 'active' && (B.storage || b.kind === 'barracks')) rows.push(`<p class="store" data-f="store"></p>`);
    if (B.storage) rows.push(`<p class="note">Haulers carry goods from here, and from the buildings nearby, to wherever they are needed. Build it close to your workshops to save them walking.</p>`);
    if (B.housing) rows.push(`<p class="note">Room for ${Math.round((B.housing + 3 * ((b.level || 1) - 1)) * (1 + (this.town.seatCharter()?.homes || 0)))} more villagers. Its hearth burns a little wood. Houses only make room: newcomers come for spare food, a good mood and the village's name.</p>`);
    // The Academy: one button that trains a mage, and every mage you have (world/wyrd.js mageList). Nothing is trained
    // until you say, and nobody is schooled from here: that is done at the school's own building (creator, 2026-12-01).
    if (b.kind === 'academy' && b.state === 'active' && this.hooks.academy) rows.push(`<div data-f="academy"></div>`,
      `<button data-act="trainmage" class="wide"><span>Train a mage</span><small></small></button>`,
      `<p class="kit">${WYRD_T.mageGold} ${goldIco()} + ${WYRD_T.mageWyrd} ${ico('wyrd', '#a8e4dc', 'wyrdstone')} · ${WYRD_T.mageTime} s</p>`,
      `<div class="magelist" data-f="magelist"></div>`);
    // A school's great work (the Cathedral once the realm has an Academy): its mages, the training, and one button for
    // each mage who waits (world/schools.js rule 13).
    if (SCHOOL_BUILDINGS.includes(b.kind) && b.state === 'active' && this.hooks.school?.(b.kind)?.shown) rows.push(`<div data-f="school"></div>`,
      `<div data-f="schoollist"></div>`,
      `<label class="follow" title="Every mage who waits, now and later, is schooled here or at your other schools that take new mages, in turn. Each forgets the two basics not of this school."><input type="checkbox" data-act="takenew"> Take new mages</label>`);
    if (B.mood) rows.push(`<p class="note">Lifts the village's mood by ${B.mood}.</p>`);
    if (B.engines && b.state === 'active') {
      rows.push(`<h4>Build an engine</h4><p class="note">Materials must be carried here first. Villagers go with it as crew.</p>`);
      for (const [k, E] of Object.entries(ENGINES)) rows.push(`<button data-act="engine:${k}" class="wide"><span>${E.name} · ${E.crew} crew</span><small></small></button><p class="kit">needs ${this.goodsList(this.town.engineCost(E))} in this workshop</p>`);
    }
    if (b.B.hall && b.state === 'active') {
      rows.push(`<h4>Train elite men</h4><p class="note">Only veterans may train: villagers who fought as levies and came home (${this.town.veterans().length} in the village). Up to ${HALL.batch} veterans train together, each for their kit, a fee and time to drill. The hall keeps ${HALL.cap} men at most.${this.hooks.companies ? ` On campaign they draw pay from your treasury: ${this.town.trainPay(ELITE.maa)} gold a minute for a man-at-arms, ${this.town.trainPay(ELITE.knight)} for a knight.` : ''}</p>`);
      for (const [k, E] of Object.entries(ELITE)) rows.push(`<button data-act="train:${k}" class="wide"><span>${KITS[k].name}</span><small></small></button><p class="kit" title="each needs ${this.goodsText(KITS[k].kit)}, ${this.town.trainFee(E)} gold and ${E.drill} s of drill">each needs ${this.goodsList(KITS[k].kit)}, ${this.town.trainFee(E)} ${goldIco()} and ${E.drill} s of drill${this.hooks.companies ? `, then ${this.town.trainPay(E)} gold a minute each` : ''}</p>`);
    }
    if (b.kind === 'barracks' && b.state === 'active') {
      // Calling up a levy first: under Drill and the ban it was below the fold (QC, 2026-11-28).
      rows.push(`<h4>Call up a levy</h4><p class="note">Men take their kit from these racks first, then straight from your keep and storehouses.</p>`);
      rows.push(`<p class="kit" data-f="racks"></p>`);
      rows.push(`<p class="note">Each man takes his weapon, and wears what there is enough of:</p><div class="row policy">${Object.entries(POLICIES).map(([k, P]) => `<button data-act="policy:${k}" title="${P.about}">${P.name}</button>`).join('')}</div>`);
      for (const k of LEVY_KINDS) {
        const K = KITS[k];
        rows.push(`<button data-act="raise:${k}" class="wide"><span>${K.name}</span><small></small></button><p class="kit">each needs ${this.goodsList(K.kit)}</p>`);
      }
      rows.push(`<p class="note">Men-at-arms and knights are trained in a knights' hall, from veterans.</p>`);
      // Then the drilled men, and the ban.
      if (this.can('drill')) {
        rows.push(`<h4>Drill veterans</h4><p class="note">Veterans (${this.town.veterans().length} in the village) drill here into serjeants and yeoman archers: up to ${DRILL.batch} at a time, each for his kit, a fee and some drill. A barracks keeps ${DRILL.cap} drilled men.${this.hooks.companies ? ` On campaign each draws ${this.town.trainPay(DRILLED.serjeant)} gold a minute.` : ''}</p>`);
        for (const [k, E] of Object.entries(DRILLED)) rows.push(`<button data-act="train:${k}" class="wide"><span>${KITS[k].name}</span><small></small></button><p class="kit" title="each needs ${this.goodsText({ ...KITS[k].kit, [ARMOUR_GOOD[TYPES[k].armour]]: 1 })}, ${this.town.trainFee(E)} gold and ${E.drill} s of drill">each needs ${this.goodsList({ ...KITS[k].kit, [ARMOUR_GOOD[TYPES[k].armour]]: 1 })}${TYPES[k].shield ? ' (and a shield if there is one)' : ''}, ${this.town.trainFee(E)} ${goldIco()} and ${E.drill} s of drill${this.hooks.companies ? `, then ${this.town.trainPay(E)} gold a minute each` : ''}</p>`);
      }
      if (this.town.banInfo?.().per) {
        rows.push(`<h4>Arm the ban</h4><p class="note">The arrière-ban of this village: the men of its countryside the rank can call. Arm a batch here and they keep the kit for good: it never comes back to the racks, they take it on every call and bring it home, and what they learn stays with them. It belongs to the land: if the village falls, its armed men go with it.</p>`);
        rows.push(`<p class="kit" data-f="ban"></p>`);
        rows.push(`<div class="row policy">${BAN_KINDS.map(k => `<button data-act="banpick:${k}">${TYPES[k].name}</button>`).join('')}</div>`);
        rows.push(`<div class="row policy">${BAN_TIERS.map(k => `<button data-act="bantier:${k}">${ARMOUR_NAME[k]}</button>`).join('')}</div>`);
        rows.push(`<button data-act="banarm" class="wide"><span>Arm ${BAN_BATCH}</span><small></small></button>`);
      }
    }
    rows.push(this.upgradeHtml(b));
    const buttons = [];
    if (b.state === 'site' || (b.state === 'active' && B.jobs)) buttons.push(`<button data-act="priority"></button>`);
    if (B.jobs && b.state === 'active') buttons.push(`<button data-act="pause"></button>`);
    if (b.state === 'active' && (B.gather?.node === 'rock' || B.gather?.node === 'ore')) buttons.push(`<button data-act="find" title="Look at the nearest deposit nobody is working">Find a deposit</button>`);
    buttons.push(`<button data-act="demolish">${b.state === 'ruined' ? 'Clear ruin' : 'Pull down'}</button>`);
    rows.push(`<div class="row">${buttons.join('')}</div>`);
    return rows.join('');
  }

  regHtml(r) {
    const rows = [`<h3>${r.name}${CLOSE}</h3>`, `<p data-f="men"></p>`, `<p data-f="gear"></p>`, `<p class="status" data-f="morale"></p>`];
    if (r.T.mage) {
      const pid = r.mageRider;
      rows.push(`<p class="note">${MADE_FOR_GOOD}</p>`);
      if (pid && !this.town.hostile && !this.town.readOnly) rows.push(`<button data-act="magepage:${pid}" class="wide"><span>Open their page ▸</span></button>`);
    }
    // In a village that isn't yours (a storm) there is nothing to do with a regiment but give it
    // orders: no refit from their racks, no standing down among their people.
    if (this.town.hostile || this.town.readOnly || r.T.person) return rows.join('');
    const among = this.hooks?.amongThem?.(r);
    if (among) rows.push(`<p class="story">${among}</p>`);
    if ((r.levy || r.elite || r.T.key === 'household') && !r.T.engine && !r.T.militia) rows.push(`<button data-act="refit" class="wide"><span>Refit</span><small></small></button>`);
    const other = this.town?.combineWith?.(r);
    if (other) rows.push(`<button data-act="combine" class="wide" title="They become one regiment; gear and experience are averaged by the number of men"><span>Combine with ${other.name}</span><small>${other.alive} men join, ${r.alive + other.alive} in all</small></button>`);
    const co = this.hooks.companyOf?.(r);
    if (co) rows.push(`<p class="note">A mercenary company under ${co.captain}. Wages: ${co.wage} gold a minute, from your treasury.${co.unpaid ? ' <b class="bad">They are owed pay.</b>' : ''}</p>`,
      `<button data-act="dismiss" class="wide"><span>Dismiss them</span><small>they leave your service; no refund</small></button>`);
    else if (r.T.key !== 'household' && !r.T.merc && forLife(r)) rows.push(`<p class="note">${r.levy ? "Sworn in your knights' hall from veterans" : 'Sworn men'}: they never go back to work. Slow to replace: losing them hurts.${this.hooks.companies ? ` Pay: ${Math.round(r.alive * this.town.trainPay(ELITE[r.T.key] ?? ELITE.maa) * 10) / 10} gold a minute.` : ''}</p>`,
      `<button data-act="disband" class="wide"><span>Dismiss them</span><small>they leave your service for good, and their kit goes with them</small></button>`);
    else if (DRILLED[r.T.key]) rows.push(`<p class="note">Drilled at your barracks from veterans.${this.hooks.companies ? ` Pay: ${Math.round(r.alive * this.town.trainPay(DRILLED[r.T.key]) * 10) / 10} gold a minute.` : ''}</p>`,
      `<button data-act="disband" class="wide"><span>Send them home to work</span><small>their kit goes back to the racks</small></button>`);
    else if (r.levy) rows.push(`<button data-act="disband" class="wide"><span>Send them home to work</span><small>their kit goes back to the racks</small></button>`);
    else if (r.T.key === 'household') rows.push(`<p class="note">Your household guard: paid men, ${Math.round(r.alive * HOUSEHOLD_PAY * 10) / 10} gold a minute from your treasury. Dismissed, they leave, and nobody joins the village.</p>`,
      `<button data-act="disband" class="wide"><span>Dismiss them</span><small>they leave your service; no refund</small></button>`);
    else if (r.retinue) rows.push(`<p class="note">Your own household troops. They cost no villagers.</p>`,
      `<button data-act="disband" class="wide"><span>Send them home to work</span><small>kit goes to the stores</small></button>`);
    return rows.join('');
  }

  // What the row would add to the wages, on the campaign: a village's first dozen under arms draw none.
  levyPay(key, c) {
    if (!this.hooks.companies) return '';
    const w = levyWage(this.town, key, c.n, c.fit?.armour);
    return w > 0 ? ` · +${w} gold a minute` : ' · no wage (home guard)';
  }

  // Under a troop row that is short of something: the workshop that makes it, in place of the
  // usual "each needs ..." line, so the panel grows no longer. The row's tooltip says it too.
  makerLine(btn, c, reason) {
    const p = btn.nextElementSibling;
    if (!p?.classList.contains('kit')) return;
    p.dataset.kit ??= p.innerHTML;
    const makers = !c.ok && c.makers?.length ? c.makers : null;
    const want = makers ? makers.map(upper).join(' · ') : null;
    if (want) { if (p.textContent !== want) p.textContent = want; }
    else if (p.dataset.shown) p.innerHTML = p.dataset.kit;
    p.dataset.shown = want ? '1' : '';
    if (want && reason) btn.title = `${reason}\n${want}`;
  }

  // The same in words, for a tooltip (touch has no hover over the icons).
  // The one thing wrong at a workshop, worst first: damaged, then an input running out, then why it stands idle.
  warning(b) {
    const t = this.town, line = (words, when = '') => `<b>${words}</b>${when ? `<span class="when">${when}</span>` : ''}`;
    if (b.state !== 'active') return b.state === 'ruined' ? line(b.status) : '';
    if (b.hp < b.B.hp - 0.5) return line('Damaged', `${Math.ceil(b.hp)} / ${b.B.hp}`);
    const low = (b.B.recipes || []).filter((r, i) => !b.off.has(i)).flatMap(r => Object.keys(r.in || {}))
      .map(g => [g, this.per?.[g] < 0 ? Math.max(0, t.free(g)) / -this.per[g] : Infinity]).sort((x, y) => x[1] - y[1])[0];
    if (low && low[1] < 5) return line(`${GOODS[low[0]].name} runs out`, low[1] < 1 ? 'now' : `${Math.ceil(low[1])} min`);
    return /wait|^no |full|held|worked out|hunted|paused|short|nothing/i.test(b.status || '') ? line(b.status) : '';
  }

  goodsText(goods) { return Object.entries(goods).map(([g, n]) => `${n} × ${GOODS[g].name.toLowerCase()}`).join(' + '); }
  goodsList(goods) { return Object.entries(goods).map(([g, n]) => `${n} ${gi(g)}`).join(' + '); }

  field(f) {
    const b = this.selected, r = this.reg;
    if (f === 'training') {
      const t = b.training;
      if (!t) return '';
      const kind = trainsAt(b).kinds[t.key];
      return trainingBar(`${t.n} ${KITS[t.key].name.toLowerCase()}`, t.left, t.total ?? t.n * kind.drill);
    }
    if (f === 'academy') {
      const A = this.hooks.academy?.();
      if (!A) return '';
      return `<p class="kit">${ico('wyrd', '#a8e4dc')} Wyrdstone ${A.wyrd}</p>`
        + (A.left !== null ? trainingBar('Training a mage', A.left, WYRD_T.mageTime) : '');
    }
    // Every mage of yours, of any school: portrait, name, school and level. A click opens their page.
    if (f === 'magelist') {
      const list = this.hooks.mages?.() || [];
      if (!list.length) return '<p class="kit">You have no mage yet.</p>';
      return `<h4>Your mages (${list.length})</h4>` + list.map(m => `<button data-act="magepage:${m.pid}" class="wide magerow" title="${attr([m.where, m.choose].filter(Boolean).join(' · '))}"><span class="face">${m.face}</span><span class="who"><b>${attr(m.name)}${m.choose ? ' ✦' : ''}</b><small>${m.word[0].toUpperCase()}${m.word.slice(1)} · level ${m.level}</small></span></button>`).join('');
    }
    if (f === 'schoollist') {
      const list = this.hooks.mageWaiting?.(this.selected.kind) || [];
      if (!list.length) return '<p class="note">No mage waits to be schooled.</p>';
      const q = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
      return list.map(m => `<button data-act="school:${m.pid}:${this.selected.kind}" class="wide"${m.ok ? '' : ' disabled'} title="${q(m.ok ? `Waiting at ${m.at}` : m.why)}"><span>School ${q(m.name)}, level ${m.level} (${SCHOOL_T.fee} gold)</span></button>`).join('');
    }
    if (f === 'school') {
      const S = this.hooks.school?.(b.kind);
      if (!S) return '';
      return (S.boost ? `<p>Your workshops work ${S.boost}% faster</p>` : '')
        + `<p title="${S.list.replace(/"/g, '&quot;') || 'None yet'}">${S.plural}: ${S.count} · mages waiting: ${S.waiting}</p>`
        + (S.trainee ? trainingBar('Schooling ' + S.trainee, S.left, SCHOOL_T.time) : '');
    }
    if (f === 'workHistory') return workHistory(this.man.record);
    if (f === 'serviceHistory') return serviceHistory(this.man.record, this.man.slot);
    if (f === 'trade') { const t = tradeOf(this.town, this.man); return t.charAt(0).toUpperCase() + t.slice(1); }
    if (f === 'status') return this.town.hostile ? (b.state === 'ruined' ? b.status : `Held by ${this.town.hostile.name}`) : b.state === 'ruined' ? b.status : b.kind === 'keep' ? `${this.town.peopleText()} · ${b.status.toLowerCase()}` : b.priority && this.town.prioText ? `${this.town.prioText}${b.status && !/^(Waiting for builders|Under construction)/.test(b.status) && !(/^No workers/.test(b.status) && b.workers?.length) ? ` · ${b.status.toLowerCase()}` : ''}` : b.status;
    if (f === 'progress') return `Built: ${Math.floor(b.progress * 100)}% · builders: ${b.builders.length}`;
    if (f === 'materials') return `Materials here: ${Object.entries(b.B.cost).map(([g, n]) => `${Math.floor(b.store[g] || 0)}/${n} ${gi(g)}`).join(' · ')}`;
    if (f === 'crew') { const t = this.town, room = t.jobs(b), want = t.staffed(b); return figureOf('pick', b.workers.length, `<small>/ ${want}</small>`, `${b.workers.length} at work of ${want} wanted${want < room ? ` (room for ${room})` : ''}`); }
    if (f === 'warn') return this.warning(b);
    if (f === 'holds') {
      const held = Object.entries(b.store).filter(([, n]) => n >= 1).map(([g, n]) => `${Math.floor(n)} ${GOODS[g].name.toLowerCase()}`).join(', ');
      return `<h4 title="Holds: ${held || 'nothing'}">Makes</h4>`;
    }
    if (f === 'hurt') return b.hp < b.B.hp - 0.5 ? `<b>Damaged</b><span class="when">${Math.ceil(b.hp)} / ${b.B.hp}</span>` : '';
    if (f === 'moodword') { const m = this.town.mood; return `<span class="mood ${m >= 62 ? 'pos' : m < 30 ? 'neg' : ''}">${moodWord(m)}</span> <small>▾</small>`; }
    if (f === 'keepgold') { const tax = this.hooks.tax?.() ?? { gold: this.town.taxBase * this.town.taxRate }; return figureOf('gold', '', `<span class="up">+${Math.round(tax.gold)}</span>`, 'Gold a minute from this place'); }
    if (f === 'reasons') {
      const t = this.town;
      return (t.moodWhy.length ? t.moodWhy.map(([n, w]) => `<div class="reason ${n > 0 ? 'pos' : 'neg'}"><b>${n > 0 ? '+' : ''}${n}</b> ${w}</div>`).join('') : '<div class="sub">Nothing much either way</div>')
        + `<div class="sub" title="${attr(settlerWhy(t, t.settlers()).join('\n'))}">Newcomers ${newcomerLine(t).num}</div>`;
    }
    if (f === 'guardline') return this.guardLines();
    if (f === 'ban') {
      const I = this.town.banInfo(), P = this.banPick ||= { key: 'spear', tier: 'leather' };
      const rank = I.armed ? [' (green)', ' (blooded)', ' (seasoned)', ' (veteran)'][I.xp >= 6 ? 3 : I.xp >= 3 ? 2 : I.xp >= 1 ? 1 : 0] : '';
      return `Ban: up to ${I.per} men at a call · ${I.armed} armed${rank}${I.out ? ` · ${I.out} out serving` : ''}${I.units.length ? ': ' + I.units.map(u => `${u.count} ${TYPES[u.key].name.toLowerCase()}${u.armour === 'none' ? '' : ' in ' + ARMOUR_NAME[u.armour].toLowerCase()}`).join(', ') : ''}`;
    }
    if (f === 'workers') {
      const t = this.town, want = t.staffed(b), room = t.jobs(b);
      return `${b.B.haul ? 'Haulers' : 'Workers'}: ${b.workers.length} of ${want} wanted${want < room ? ` (room for ${room})` : ''}`;
    }
    if (f === 'game') { const g = this.town.gameNear(b); return `<span title="${Math.round(g * 100)}% left. It breeds back over about 25 minutes.">Game in reach: ${g > 0.66 ? 'plenty' : g > 0.33 ? 'thinning' : g > 0.12 ? 'scarce' : 'hunted out'}</span>`; }
    if (f === 'deposit') {
      const g = b.B.gather, near = this.town.nodes[g.node].filter(n => Math.hypot(n.x - b.x, n.z - b.z) < g.range);
      const left = near.reduce((n, d) => n + Math.max(0, d.left ?? 0), 0), next = left > 0 ? null : this.town.nextDeposit(b);
      return `<span title="${left > 0 ? `In ${near.filter(d => (d.left ?? 1) > 0).length} ${g.node === 'rock' ? 'outcrop' : 'deposit'}(s). It runs out, and places sharing it strip it faster.` : next ? `The next deposit is ${next.m} m ${next.to}.` : 'No other deposit is left in your land.'}">${left > 0 ? `${Math.round(left)} ${g.node === 'rock' ? 'stone' : 'ore'} left in reach` : 'Worked out'}</span>`;
    }
    if (f === 'racks') {
      const n = this.town.levyMax?.() || 20, pool = this.town.kitPool([b]);
      return `Armour to hand, for a levy of ${n}: ${['leather', 'mail', 'plate'].map(l => `${GOODS[ARMOUR_GOOD[l]].name} ${Math.min(n, this.town.kitHave(pool, ARMOUR_GOOD[l]))}/${n}`).join(' · ')}`;
    }
    if (f === 'store') {
      const held = Object.entries(b.store).filter(([, n]) => n >= 1);
      const here = held.length ? held.map(([g, n]) => `${Math.floor(n)} ${gi(g)}`).join(' · ') : 'nothing';
      // The stock panel adds up every store; this is one building's own.
      return b.kind === 'keep' || b.B.storage ? `In this store: ${here}. The stores top left count every store.` : `Holds: ${here}`;
    }
    if (f === 'hp') return `Condition: ${Math.ceil(b.hp)} / ${b.B.hp}`;
    if (f === 'men' && r.T.hero) { const R = this.town.battle.riders.find(R => R.reg === r); return `${R?.lord ? 'A lord' : R?.kind === 'command' ? 'A captain' : 'Kin'} standing on his own`; }
    if (f === 'men' && r.T.mage) { const R = this.town.battle.riders.find(R => R.reg === r); return `A ${R?.person?.magic ? mageWord(R.person) : 'mage'} of level ${R?.level || 1}: casts as they see fit unless you cast by hand`; }
    if (f === 'men') return `${r.alive} men${r.levy && !forLife(r) ? ' (villagers)' : r.sworn !== undefined ? ' (a sworn house\'s men: home when their term is up)' : r.until ? ' (arrière-ban: home when their time is up)' : ''}`;
    if (f === 'gear') return r.T.engine || r.T.person ? '' : `${gearText(gearOf(r))}${r.battles ? ` · ${r.battles} battle${r.battles > 1 ? 's' : ''}` : ''}`;
    if (f === 'morale') return this.hooks.moraleLabel(r);
    return '';
  }

  allowed(act) {
    const t = this.town;
    if (t.readOnly) return [false, `${t.readOnly.name}'s to decide`];
    if (act.startsWith('raise:')) { const c = t.levyCheck(act.slice(6), this.selected); return [c.ok, c.reason]; }
    if (act === 'banarm') { const P = this.banPick ||= { key: 'spear', tier: 'leather' }, c = t.banCheck(P.key, P.tier); return [c.ok, c.reason]; }
    if (act === 'refit') { const c = t.refitCheck(this.reg); return [c.ok, c.reason]; }
    if (act === 'disband') return this.reg && !this.reg.routing ? [true] : [false, 'They are fleeing'];
    if (act === 'upgrade') { const c = t.upgradeCheck(this.selected); return [c.ok, c.reason]; }
    if (act === 'find') return this.town.nextDeposit(this.selected) ? [true] : [false, 'No other deposit is left in your land'];
    if (act === 'staff:-1') return t.staffed(this.selected) > 0 ? [true] : [false, 'Nobody works here'];
    if (act === 'staff:1') return t.staffed(this.selected) < t.jobs(this.selected) ? [true] : [false, 'Every place is wanted; upgrade for more'];
    if (act.startsWith('engine:')) { const c = t.engineCheck(act.slice(7), this.selected); return [c.ok, c.reason]; }
    if (act.startsWith('hire:')) { const c = t.hireCheck(act.slice(5), this.guardTier || 'mail'); return [c.ok, c.reason]; }
    if (act.startsWith('train:')) { const c = t.trainCheck(act.slice(6), this.selected); return [c.ok, c.reason]; }
    if (act.startsWith('co:')) { const c = this.hooks.companies().find(o => o.id === +act.slice(3)); return [!!c?.ok, c?.why]; }
    if (act === 'feast') { const c = t.feastCheck(); return [c.ok, c.reason]; }
    if (act === 'keepraise') { const c = t.keepRaiseCheck(); return [c.ok, c.reason]; }
    if (act.startsWith('tax:')) return [true, TAXES[+act.slice(4)].name];
    if (act === 'guard:new') { const rule = t.householdRule?.(); return [!rule, rule || 'Open the guard']; }
    if (act.startsWith('guard:')) return [true, 'Open the guard'];
    if (act === 'mood') return [true, 'Why they feel so'];
    if (act === 'governor') return [true, `Builds houses, farms and the like while you are away, and now and then a workshop to raise the tax\n${govText(t)}`];
    if (act === 'demolish') return [true, 'Half of what it cost comes back to the stores'];
    return [true];
  }

  act(act) {
    const t = this.town;
    if (t.readOnly) return;
    if (act === 'burn') {
      const r = t.burn(this.selected);
      this.flash(r ? `${r.name} go to burn the ${this.selected.B.name.toLowerCase()}.` : 'No regiment is free to send.');
      return;
    }
    if (act.startsWith('recipe:')) t.toggleRecipe(this.selected, +act.slice(7));
    if (act === 'follow') t.setFollow(this.selected, !!this.selected.hand);
    if (act === 'trainmage') { const r = this.hooks.academyTrain?.(); if (r && !r.ok) this.flash(r.why); }
    if (act.startsWith('school:')) { const [, pid, kind] = act.split(':'); const r = this.hooks.schoolMage?.(+pid, kind); if (r && !r.ok) this.flash(r.why); }
    if (act.startsWith('magepage:')) this.hooks.openMage?.(+act.slice(9));
    if (act === 'takenew') this.hooks.schoolTake?.(this.selected.kind);
    if (act === 'pause') t.setPaused(this.selected, !this.selected.paused);
    if (act === 'priority') { t.setPriority(this.selected); t.prioText = t.prioNote(); }
    if (act.startsWith('staff:')) t.setStaff(this.selected, t.staffed(this.selected) + +act.slice(6));
    if (act === 'find') {
      const n = t.nextDeposit(this.selected);
      if (n) { this.hooks.findDeposit?.(n.node); this.flash(`Nearest unworked ${n.node.kind === 'rock' ? 'outcrop' : 'deposit'}: ${n.m} m to the ${n.to}. Build a ${this.selected.B.name.toLowerCase()} beside it.`); }
    }
    if (act === 'demolish') { t.demolish(this.selected); this.hooks.deselect(); }
    if (act === 'disband' && t.disband(this.reg)) this.hooks.deselect();
    if (act === 'combine') t.combine(this.reg);
    if (act.startsWith('policy:')) this.selected.policy = act.slice(7);
    if (act.startsWith('guardtier:')) this.guardTier = act.slice(10);
    if (act.startsWith('banpick:')) (this.banPick ||= { key: 'spear', tier: 'leather' }).key = act.slice(8);
    if (act.startsWith('bantier:')) (this.banPick ||= { key: 'spear', tier: 'leather' }).tier = act.slice(8);
    if (act === 'banarm') { const P = this.banPick ||= { key: 'spear', tier: 'leather' }, r = t.armBan(P.key, P.tier); if (!r.ok) this.flash(r.reason); }
    if (act === 'refit') { const r = t.refit(this.reg); if (!r.ok) this.flash(r.reason); }
    if (act === 'upgrade') { const r = t.upgrade(this.selected); if (!r.ok) this.flash(r.reason); }
    if (act === 'governor') t.governor = t.governor === false;
    if (act === 'mood') this.moodOpen = !this.moodOpen;
    if (act.startsWith('tax:')) t.taxes = +act.slice(4);
    if (act.startsWith('guard:')) {
      const id = act === 'guard:new' ? 'new' : +act.slice(6);
      this.guardOpen = this.guardOpen === id ? null : id;
      const reg = this.guards().find(r => r.id === id), worn = reg && gearOf(reg).armour;
      // (opens on the next armour up from what they wear)
      this.guardTier = reg ? { none: 'leather', leather: 'mail', mail: 'plate', plate: 'plate' }[worn] : 'mail';
    }
    const guard = typeof this.guardOpen === 'number' ? this.guards().find(r => r.id === this.guardOpen) : null;
    if (act === 'rearm' && guard) { const r = t.refit(guard, this.guardTier); if (!r.ok) this.flash(r.reason); }
    if (act === 'fill' && guard) { const r = t.fillGuard(guard); if (!r.ok) this.flash(r.reason); else this.guardOpen = r.reg.id; }
    if (act === 'standdown:guard' && guard && t.disband(guard)) this.guardOpen = null;
    if (act === 'askvillage') this.town.villageMatters?.()?.toggle();
    if (act === 'feast') { const r = t.feast(); if (!r.ok) this.flash(r.reason); }
    if (act === 'keepraise') { const r = t.raiseKeep(); if (!r.ok) this.flash(r.reason); }
    if (act.startsWith('engine:') || act.startsWith('hire:')) {
      const res = act.startsWith('engine:') ? t.buildEngine(act.slice(7), this.selected) : t.hire(act.slice(5), this.guardTier || 'mail');
      if (!res.ok) this.flash(res.reason);
      else if (act.startsWith('engine:')) this.hooks.selectRegiment(res.reg);
      else { this.flash(`${res.reg.name} hired: they wait by the keep.`); if (act === 'hire:household') this.guardOpen = res.reg.id; }   // the keep stays open to hire again
    }
    if (act.startsWith('train:')) { const r = t.train(act.slice(6), this.selected); if (!r.ok) this.flash(r.reason); }
    if (act.startsWith('co:')) { const r = this.hooks.hireCompany(+act.slice(3)); if (!r.ok) this.flash(r.why || r.reason); else if (r.marching) this.flash(`Hired: they march from ${r.from}, about ${r.mins} min on the road.`); }
    if (act === 'dismiss' && !t.hostile) { this.hooks.dismissCompany(this.reg); this.hooks.deselect(); }
    if (act.startsWith('raise:')) {
      const res = t.raise(act.slice(6), this.selected);
      if (!res.ok) this.flash(res.reason);
      else this.hooks.selectRegiment(res.reg);
    }
  }
}
