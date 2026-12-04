// The screen of a fight, as the approved mock-ups: the two lords and their numbers with the balance between them,
// one notice line top left, the orders as marked buttons bottom left, the regiments as cards along the bottom and
// the picked one's card bottom right, with formations shown as shapes. battle.html, a field fight, a storm and the
// sandbox are the "battle" screen. A village (town.html, or one inside the campaign) uses the same order buttons,
// cards and formations, laid out round the village's own screen (ui/kit.css). Styles: ui/battle.css.
import { FORMATIONS, WEATHER, ARMOUR, VET_RANKS, canShield, hasShield } from './battle.js';
import { ico } from './icons.js';
import { why } from './ui/why.js';
import { style } from './ui/style.js';
import { edges, put, attr } from './ui/kit.js';
import { askedOrder, askOrder, askedCast, askCast, barSpells, barByKind, kindOf, KINDS, KIND_NAMES } from './controls.js';
import { SPELL_KEYS, CAST_KEYS, SCHOOLS } from './spells.js';
import { resultCard, closeResult, menOf } from './ui/battleresult.js';

style('kit.css');
style('battle.css');

// The orders, in the bar's order: [data-c, ink icon, label, tooltip, key].
const ORDERS = [
  ['move', 'flag', 'Move', 'Press, then click the ground to move there; drag to set the line they form. The same as a right-click'],
  ['attack', 'battle', 'Attack', 'Press, then click an enemy regiment or wall. The same as a right-click on it'],
  ['hold', 'shields', 'Hold', 'Stand fast: fight only whoever reaches you', 'G'],
  ['fallback', 'retreat', 'Fall back', 'The whole army leaves the field'],
  ['join', 'shields', 'Join', 'The hero rides to the nearest regiment and joins it: he rides with it, and his help is its own. The same as a right-click on a regiment'],
  ['leave', 'crown', 'Alone', 'The lord or captain riding with this regiment steps out and stands beside it, on his own'],
  ['spells', 'academy', 'Spells', 'Your mages’ spells'],
  ['charge', 'lances', 'Charge', 'Charge the target, or the nearest enemy ahead', 'C'],
  ['run', 'feathers', 'Run', 'Run, not walk, on every order: faster, but it tires them. A double right-click runs one order', 'Z'],
  ['fire', 'arrows', 'Fire at will', 'Bows loose at will at anything in range', 'R'],
  ['burn', 'ford', 'Burn bridge', 'Set the nearest bridge alight from this bank', 'B'],
  ['mine', 'pick', 'Dig mine', 'Dig a mine under an enemy wall: press, then choose Attack and click the wall', 'U'],
  ['counter', 'mine', 'Counter-mine', 'Dig out the mine heard under our wall', 'U'],
];
const PICK_FIRST = 'Pick a regiment first';
const NOTICE_SECONDS = 7;

const iconOf = T => (T.mage ? 'academy' : T.hero ? 'crown' : T.giant ? 'invader' : T.key === 'ladder' ? 'woodtower' : T.key === 'ram' ? 'gate' : T.engine || T.key === 'mangonel' || T.key === 'trebuchet' ? 'siegeworks'
  : T.mounted ? 'horses' : /crossbow|xbow/.test(T.key) ? 'crossbows' : T.javelin || T.key === 'spear' ? 'spears' : T.range ? 'bows' : T.militia ? 'people' : T.key === 'wardog' ? 'raid' : 'swords');

// A regiment that has earned a name wears a small gold star beside it (world/names.js), and drops its "The"
// so the place and the noun fit a card.
const nameHtml = r => (r.called ? `<i class="renown">★</i>${attr(r.name.replace(/^The /, ''))}` : attr(r.name));
const served = r => `${r.battles} battle${r.battles === 1 ? '' : 's'}`;
const armourWords = r => `${ARMOUR[r.armour]?.name || ''}${hasShield(r) ? ', shields' : canShield(r.T.key) ? ', no shields' : ''}`;
const kitWords = r => `${VET_RANKS[r.vet] || ''}${r.battles ? ', ' + served(r) : ''} · ${armourWords(r)}`;
const schoolOf = r => (r.T.mage && r.school && r.school !== 'mage' ? SCHOOLS[r.school] : null);
const lower = s => (s ? s.charAt(0).toLowerCase() + s.slice(1) : '');
const joined = list => list.filter(Boolean).join(' · ');

const html = (tag, id, cls, inner = '') => {
  document.getElementById(id)?.remove();
  const el = Object.assign(document.createElement(tag), { id, className: cls, innerHTML: inner });
  document.body.append(el);
  return el;
};

// The formation shapes. Each button says why when the picked men cannot take it.
const formsHtml = () => Object.entries(FORMATIONS).map(([k, F]) => `<button type="button" class="form" data-f="${k}" data-key="${F.key.toUpperCase()}" title="${attr(`${F.name}: ${F.desc || 'the standard line'}`)}"><i class="shape s-${k}"></i><small>${F.name}</small></button>`).join('');
const noForm = (r, f) => (r.T.engine ? "Siege engines don't take formations" : r.T.giant ? 'A giant takes no formation' : r.T.person ? 'A man alone takes no formation' : r.posts ? 'Men on the walls keep their posts' : f === 'square' && r.T.mounted ? "Horse can't form a square" : '');
function updateForms(root, sel) {
  for (const btn of root.querySelectorAll('[data-f]')) {
    const f = btn.dataset.f;
    btn.classList.toggle('on', sel.every(r => r.formation === f));
    const no = sel.map(r => noForm(r, f));
    why(btn, no.every(Boolean) ? [...new Set(no)].join('; ') : '');
  }
}

export class Hud {
  // endPanel: show how it went when the battle is decided. fresh: only report events from now on, for a battle
  // that was already running. sides: show the two lords and their numbers at the top. again: what the end card's
  // button says. bench: the builders' sandbox, which keeps its own top bar and counts the men there.
  constructor(battle, hooks, { endPanel = true, fresh = false, again = 'Fight again (new map)', bench = false } = {}) {
    this.battle = battle;
    this.hooks = hooks;
    this.endPanel = endPanel;
    this.again = again;
    this.bench = bench;
    document.body.classList.toggle('bench', bench);
    // A field fight or a storm says so (hooks.fight: { banners(), fallBack() }); a village does not.
    this.fight = hooks.fight?.() || null;
    this.village = !this.fight && document.body.matches('.town, .mode-town');
    document.body.classList.toggle('battle-ui', !this.village);
    document.body.classList.toggle('storming', !this.village && document.body.matches('.mode-town'));
    if (!this.village) edges();
    closeResult();
    this.cardsEl = document.getElementById('cards');
    this.cardsEl.innerHTML = '';
    this.logEl = document.getElementById('log');
    this.seenEvents = fresh ? battle.events.length : 0;
    this.cards = [];
    this.seenRegs = 0;
    this.spellsOpen = false;
    this.selKey = '';
    this.railWide = 0;
    this.syncCards();
    document.getElementById('pause').onclick = () => hooks.togglePause();
    for (const b of document.querySelectorAll('[data-speed]')) b.onclick = () => hooks.setSpeed(+b.dataset.speed);
    this.buildSides(!bench && !this.village);
    this.buildNotice();
    this.buildOrders();
    this.buildPicked();
    this.buildSpells();
    this.buildDeploy();
    this.buildTerms();
  }

  // ---- the two sides ----

  buildSides(show) {
    this.sidesEl = html('div', 'sides', 'hud', '');
    this.sidesEl.hidden = !show;
    if (!show) return;
    const named = this.fight?.banners?.() || [{ name: 'Your lord', face: '<img src="assets/art/portraits/player.png" alt="">' }, { name: 'The enemy lord', face: 'EL' }];
    const side = (s, i) => `<div class="side s${i}"><span class="portrait"><span class="face">${s.face}</span></span><div><div class="sub">${attr(s.name)}</div><b data-men="${i}">0</b></div></div>`;
    this.sidesEl.innerHTML = `${side(named[0], 0)}<div class="tug"><i></i><span></span></div>${side(named[1], 1)}`;
  }

  updateSides() {
    if (this.sidesEl.hidden) return;
    const b = this.battle;
    const count = (side, test) => b.regs.filter(r => r.side === side && !r.gone && test(r)).reduce((n, r) => n + r.alive, 0);
    // Men running or regrouping are counted apart, so the standing count doesn't jump as they rally.
    const men = [0, 1].map(s => count(s, r => !r.routing && !r.regrouping));
    const off = [0, 1].map(s => count(s, r => r.routing || r.regrouping));
    men.forEach((n, i) => { const el = this.sidesEl.querySelector(`[data-men="${i}"]`); if (el.textContent !== String(n)) el.textContent = n; });
    const share = `${Math.round(100 * men[0] / Math.max(1, men[0] + men[1]))}%`;
    const bar = this.sidesEl.querySelector('.tug'), fill = bar.firstElementChild;
    if (fill.style.width !== share) fill.style.width = share;
    const clock = `${Math.floor(b.time / 60)}:${String(Math.floor(b.time % 60)).padStart(2, '0')}`;
    const tip = joined([`${clock} into the battle`, b.weather && b.weather !== 'clear' ? WEATHER[b.weather].name : '', `Yours: ${men[0]} standing, ${off[0]} running`, `Theirs: ${men[1]} standing, ${off[1]} running`, this.fight?.note?.()]);
    if (!bar.dataset.tipHeld && bar.title !== tip) bar.title = tip;
  }

  // ---- the notice line ----

  buildNotice() {
    this.noticeEl = html('div', 'notice', 'hud', '<div class="urgent" hidden><span><b></b></span><button type="button" class="btn sm">Show</button></div>');
    this.noticeEl.querySelector('button').onclick = () => { if (this.noticeAt) this.hooks.focus(this.noticeAt); };
    this.lines = [];
  }

  // Where a line of news happened: the regiment it names (the longest name that is in it).
  regIn(text) {
    const b = this.battle;
    return b.regs.filter(r => !r.gone && text.includes(b.label(r))).sort((p, q) => b.label(q).length - b.label(p).length)[0] || null;
  }

  // The newest line for a few seconds; after that, whoever of yours is about to break.
  updateNotice() {
    const b = this.battle, now = performance.now();
    while (this.seenEvents < b.events.length) {
      const ev = b.events[this.seenEvents++];
      let good = ev.side === 0;
      if (/routing!/.test(ev.text)) good = !good;
      this.lines.push({ text: ev.text, good });
      if (this.lines.length > 4) this.lines.shift();
      this.latest = { text: ev.text, good, until: now + NOTICE_SECONDS * 1000, at: this.regIn(ev.text) };
    }
    let line = this.latest && now < this.latest.until ? this.latest : null;
    if (!line && b.winner === null && !b.deploying) {
      const r = b.regs.find(r => r.side === 0 && !r.gone && !r.routing && !r.regrouping && !r.T.person && !r.T.giant && !r.T.engine && r.fought && b.moraleLabel(r) === 'Wavering');
      if (r) line = { text: `${r.name} are wavering`, good: false, at: r };
    }
    const row = this.noticeEl.firstElementChild;
    if (row.hidden !== !line) row.hidden = !line;
    if (!line) return;
    const words = row.querySelector('b');
    if (words.textContent !== line.text) words.textContent = line.text;
    row.classList.toggle('good', line.good);
    const span = row.querySelector('span'), tip = this.lines.map(l => l.text).join('\n');
    if (!span.dataset.tipHeld && span.title !== tip) span.title = tip;
    this.noticeAt = line.at && !line.at.gone ? line.at : null;
    const show = row.querySelector('button');
    if (show.hidden !== !this.noticeAt) show.hidden = !this.noticeAt;
  }

  // ---- terms and challenges ----

  // A garrison asking for terms, or a champion's challenge: the player answers.
  buildTerms() {
    const el = html('div', 'terms', 'panel', '<b></b><div class="answers"><button type="button" class="btn on yes"></button><button type="button" class="btn extra" hidden></button><button type="button" class="btn no">Fight on</button></div>');
    el.querySelector('.yes').onclick = () => this.battle.acceptTerms();
    // The campaign may offer a third answer (battle.termsExtra(terms) → { label, run }), e.g. a ransom.
    el.querySelector('.extra').onclick = () => { const x = this.battle.terms && this.battle.termsExtra?.(this.battle.terms); if (x) x.run(); };
    el.querySelector('.no').onclick = () => this.battle.refuseTerms();
    this.termsEl = el;
    const d = html('div', 'duel', 'panel', '<b></b><div class="answers"><button type="button" class="btn on yes">Accept the challenge</button><button type="button" class="btn no">Refuse</button></div>');
    d.querySelector('.yes').onclick = () => this.battle.acceptDuel();
    d.querySelector('.no').onclick = () => this.battle.refuseDuel();
    this.duelEl = d;
  }

  updateTerms() {
    const b = this.battle;
    const O = b.duelOffer?.side === 1 && b.winner === null ? b.duelOffer : null;
    this.duelEl.classList.toggle('open', !!O && !(b.terms && b.winner === null));
    if (O) put(this.duelEl.querySelector('b'), `${attr(O.champion.name)} challenges you to single combat${O.decides ? ' to settle the battle' : ''}.`);
    const T = b.terms && b.winner === null ? b.terms : null;
    this.termsEl.classList.toggle('open', !!T);
    if (!T) return;
    if (this.termsEl.dataset.side !== String(T.side)) {
      this.termsEl.dataset.side = T.side;
      this.termsEl.querySelector('b').textContent = T.side ? 'The garrison asks for terms.' : 'Our garrison cannot hold.';
      this.termsEl.querySelector('.yes').textContent = T.side ? 'Accept their surrender' : 'Yield on terms';
    }
    const x = b.termsExtra?.(T), xe = this.termsEl.querySelector('.extra');
    xe.hidden = !x;
    if (x && xe.textContent !== x.label) xe.textContent = x.label;
  }

  // ---- before the fight ----

  buildDeploy() {
    const el = html('div', 'deploy', '', '<div class="hud"><h4>Set out your men</h4><p class="sub"></p></div><button type="button" class="btn big on go" data-key="Enter" title="Start the fight">Begin the battle</button>');
    el.querySelector('.go').onclick = () => { this.battle.beginBattle(); if (this.paused) this.hooks.togglePause(); };
    this.deployEl = el;
    this.deploySub = el.querySelector('.sub');
  }

  updateDeploy() {
    const b = this.battle, D = b.deploying, mine = D?.side === 0;
    this.deployEl.classList.toggle('open', mine);
    document.body.classList.toggle('deploying', !!D);
    if (!mine) return;
    const weather = { rain: 'rain: bows reach less', fog: 'fog: nobody sees far', night: 'night: nobody sees far' }[b.weather];
    // A storm's men wait only so long before they go in.
    const left = D.limit ? `they go in by themselves in ${Math.max(0, Math.ceil(D.limit - D.waited))} s` : '';
    const text = joined([D.frame ? 'on the lit ground' : 'behind the line', weather, left]);
    if (this.deploySub.textContent !== text) this.deploySub.textContent = text;
  }

  // ---- orders ----

  buildOrders() {
    const orders = ORDERS.map(([c, icon, label, tip, key]) => `<span class="order" data-o="${c}"><button type="button" class="btn" data-c="${c}"${key ? ` data-key="${key}"` : ''} title="${attr(tip)}">${ico(icon)}</button><small>${label}</small></span>`).join('');
    const el = html('div', 'orders', '', `<span class="ask hud"></span><div class="rail">${orders}</div>${this.village ? `<div class="forms">${formsHtml()}</div>` : ''}`);
    el.onclick = e => {
      const btn = e.target.closest('button');
      if (!btn || btn.disabled) return;
      const c = btn.dataset.c, b = this.battle;
      if (c === 'fallback') return this.fight.fallBack();
      if (c === 'spells') return this.toggleSpells();
      const sel = [...(this.selection || [])];
      if (!sel.length) return;
      if (btn.dataset.f) b.setFormation(sel, btn.dataset.f);
      if (c === 'move' || c === 'attack') askOrder(askedOrder() === c ? null : c);
      if (c === 'join') { const t = b.joinCandidate(sel[0]); if (t) b.orderJoin(sel.filter(r => r.T.hero), t); }
      if (c === 'leave') { const R = b.seatedIn(sel[0]); if (R) { const r = b.leaveRegiment(R); if (r.ok) this.hooks.selectCard?.(b.riders.find(o => o.person === R.person)?.reg, false); } }
      if (c === 'charge') b.orderCharge(sel);
      if (c === 'hold') b.setHold(sel, !sel.every(r => r.hold));
      if (c === 'fire') b.setFireAtWill(sel, !sel.every(r => r.fireAtWill));
      if (c === 'run') b.setRun(sel, !sel.every(r => r.run));
      if (c === 'burn') { const br = this.bridgeFor(sel); if (br) b.orderBurnBridge(sel, br); }
      if (c === 'mine') document.body.classList.toggle('mining');
      if (c === 'counter') { const m = b.heardMine(0, sel[0].cx, sel[0].cz); if (m) b.orderCounterMine(sel, m); }
    };
    this.ordersEl = el;
  }

  myMages() { return this.battle.regs.filter(r => r.side === 0 && !r.gone && r.T.mage); }

  updateOrders(selection) {
    this.selection = selection;
    const sel = [...selection].filter(r => !r.gone), b = this.battle, el = this.ordersEl;
    const mages = sel.filter(r => r.T.mage), mine = this.village ? mages : this.myMages();
    // Picking mages alone opens their spells; the Spells order opens and shuts them at any time.
    const key = sel.map(r => b.regs.indexOf(r)).join(',');
    if (key !== this.selKey) {
      this.selKey = key;
      this.spellsOpen = sel.length > 0 && mages.length === sel.length;
    }
    if (!mages.length) { this.spellsOpen = false; if (askedCast()) askOrder(null); }
    if (!sel.length) askOrder(null);
    const open = this.village ? sel.length > 0 : !b.deploying || sel.length > 0 || !!this.fight?.fallBack;
    el.classList.toggle('open', open);
    if (this.village) {
      // The bar rides just above the cards, however many rows they take.
      const h = this.cardsEl.offsetHeight;
      if (h && h !== this.cardsH) { this.cardsH = h; el.style.bottom = `${h + 24}px`; }
      // In a village in a small window the bar rides under whatever panels are on top (skin.css).
      let top = '';
      if (sel.length && innerWidth <= 800) {
        const y = Math.max(0, ...['stock', 'info'].map(id => document.getElementById(id)).filter(e => e?.offsetParent).map(e => e.getBoundingClientRect().bottom));
        if (y) top = `${Math.round((y + 4) / (parseFloat(getComputedStyle(el).zoom) || 1))}px`;
      }
      if (el.style.top !== top) el.style.top = top;
    }
    const span = c => el.querySelector(`[data-o="${c}"]`), btn = c => el.querySelector(`[data-c="${c}"]`);
    const show = (c, yes) => { const s = span(c); if (s.hidden !== !yes) s.hidden = !yes; };
    const on = (c, yes) => btn(c).classList.toggle('on', !!yes);
    const none = sel.length ? '' : PICK_FIRST, all = test => sel.length > 0 && sel.every(test);
    // Before the battle with nobody picked there is nothing to order yet: only the way off the field.
    const waiting = !!b.deploying && !sel.length;
    const asked = askedOrder();
    for (const c of ['move', 'attack', 'hold']) { show(c, !waiting); why(btn(c), none); }
    on('move', asked === 'move');
    on('attack', asked === 'attack');
    on('hold', all(r => r.hold));
    // A hero alone may join a regiment; a regiment with a lord or captain seated in it may let him stand alone (battle.orderJoin, leaveRegiment).
    const heroes = sel.filter(r => r.T.hero);
    const target = heroes.length === sel.length && heroes.length ? b.joinCandidate(heroes[0]) : null;
    show('join', !!target);
    if (target) { const t = `Join the ${target.name}: he rides with it, and his help is its own. The same as a right-click on a regiment`; if (btn('join').title !== t) btn('join').title = t; }
    const seated = sel.length === 1 && !sel[0].T.person ? b.seatedIn(sel[0]) : null;
    show('leave', !!seated);
    if (seated) { const t = `${seated.person.name} steps out and stands beside the ${sel[0].name}, on his own`; if (btn('leave').title !== t) btn('leave').title = t; }
    show('fallback', !!this.fight?.fallBack);
    show('spells', !waiting && mine.length > 0);
    on('spells', this.spellsOpen);
    // The rest only where they could apply to the men picked.
    show('charge', sel.some(r => !r.T.range && !r.T.engine && (!r.T.person || r.T.hero)));
    on('charge', all(r => b.time < r.chargeUntil));
    show('run', sel.some(r => !r.T.engine));
    on('run', all(r => r.run));
    const alone = sel.length > 0 && mages.length === sel.length;
    show('fire', sel.some(r => r.T.range || r.T.mage));
    on('fire', all(r => r.fireAtWill));
    // For mages alone the button says what it does for them: on, they cast and bolt by themselves; off, only your orders.
    const label = span('fire').lastElementChild, word = alone ? (sel.length > 1 ? 'On their own' : 'On his own') : 'Fire at will';
    if (label.textContent !== word) label.textContent = word;
    const tip = alone ? 'On (from the start): bolts and casts by himself. Off: does nothing until you order it'
      : mages.length ? 'On (from the start): bows loose, and mages bolt and cast by themselves. Off: they hold, and a mage neither bolts nor casts until told' : 'Bows loose at will at anything in range';
    const fire = btn('fire');
    if (!fire.dataset.tipHeld && fire.title !== tip) fire.title = tip;
    show('burn', !!this.bridgeFor(sel));
    on('burn', all(r => !!r.burnBridge));
    // Mines: against standing enemy walls, with foot; counter-mines once one is heard.
    const foot = sel.some(r => !r.T.engine && !r.T.mounted && !r.T.person);
    show('mine', foot && b.walls.any && b.walls.pieces.some(p => p.side === 1 && p.state === 'up'));
    on('mine', document.body.classList.contains('mining'));
    show('counter', foot && !!b.heardMine(0));
    on('counter', all(r => !!r.mine));
    const ask = el.querySelector('.ask');
    const text = asked === 'move' ? 'Click the ground to move there; drag to set the line. Esc cancels.' : asked === 'attack' ? 'Click an enemy to focus on it. Shift-click to spread four or more regiments along its line. Esc cancels.' : this.castLine(sel, mages);
    if (ask.textContent !== text) ask.textContent = text;
    if (this.village) {
      const forms = el.querySelector('.forms'), none = sel.every(r => r.T.engine || r.T.giant || r.T.person);
      if (forms.hidden !== none) forms.hidden = none;
      updateForms(forms, sel);
    }
    this.updateSpells(sel, mages);
  }

  // The ask line for mages: what to click for the spell waiting, and a group's mana.
  castLine(sel, mages) {
    const k = askedCast(), b = this.battle;
    // (what the last group click came to, for a few seconds)
    const G = b.groupSaid, said = G && G.side === 0 && b.time - G.time < 6 ? ` · ${G.key ? b.spellOf(null, G.key).name : G.kind[0].toUpperCase() + G.kind.slice(1)}: ${G.n} of ${G.of} cast${G.n < G.of ? ', the rest keep their mana' : ''}` : '';
    const group = mages.length > 1 && mages.length === sel.length && said ? said.slice(3) : '';
    if (!k || !mages.length) return group;
    const kind = kindOf(k), S = kind ? null : b.spellOf(null, k);
    const how = document.body.dataset.castNote
      || (kind ? `Click ${kind === 'aid' ? 'one of your regiments' : 'a regiment of theirs'}: each mage ${kind === 'aid' ? 'aids' : kind === 'break' ? 'breaks' : 'strikes'} with his best. Shift-click: one mage only. Esc cancels.`
        : S.area || S.aim === 'line' ? `Click ground, a unit, a wall or a building to cast ${S.name}. On a unit or what is built every cast goes there. Shift-click: one mage. Esc cancels.`
          : `Click ${S.aim === 'ours' ? 'one of your regiments' : 'an enemy regiment'} to cast ${S.name}. Shift-click: one mage only. Esc cancels.`);
    return group ? `${group} · ${how}` : how;
  }

  // ---- spells ----

  buildSpells() {
    const spells = SPELL_KEYS.map(k => `<button type="button" class="btn spell" data-spell="${k}">${ico('wyrd')}<span class="what"></span><small></small><kbd></kbd><i class="cd"></i></button>`).join('');
    const kinds = KINDS.map((k, i) => `<button type="button" class="btn spell" data-kind="${k}" hidden>${ico('wyrd')}<span class="what">${KIND_NAMES[k]}</span><small></small><kbd>${CAST_KEYS[i].toUpperCase()}</kbd></button>`).join('');
    const el = html('div', 'spellcard', 'panel', `<div class="head"><h4></h4><span class="sub"></span></div><div class="spells">${kinds}${spells}<button type="button" class="btn sm" data-more hidden></button></div>`);
    el.hidden = true;
    el.onclick = e => {
      const btn = e.target.closest('button');
      if (!btn || btn.disabled) return;
      if (btn.dataset.spell) askCast(askedCast() === btn.dataset.spell ? null : btn.dataset.spell);
      if (btn.dataset.kind) askCast(askedCast() === `kind:${btn.dataset.kind}` ? null : `kind:${btn.dataset.kind}`);
      if (btn.dataset.more !== undefined) { if (document.body.dataset.unfold) delete document.body.dataset.unfold; else document.body.dataset.unfold = '1'; askOrder(null); }
    };
    this.spellsEl = el;
  }

  // The Spells order: with no mage picked it picks yours, and opens their spells.
  toggleSpells() {
    const sel = [...(this.selection || [])].filter(r => !r.gone);
    if (sel.some(r => r.T.mage)) { this.spellsOpen = !this.spellsOpen; if (!this.spellsOpen && askedCast()) askOrder(null); return; }
    const mages = this.myMages();
    mages.forEach((r, i) => this.hooks.selectCard(r, i > 0));
  }

  updateSpells(sel, mages) {
    const el = this.spellsEl, open = this.spellsOpen && mages.length > 0;
    if (el.hidden !== !open) el.hidden = !open;
    if (!open) return;
    const b = this.battle, known = barSpells(mages), byKind = barByKind(mages), set = (n, text) => { if (n.textContent !== text) n.textContent = text; };
    set(el.querySelector('h4'), mages.length > 1 ? `${mages.length} mages' spells` : `${mages[0].name}'s spells`);
    set(el.querySelector('.head .sub'), `mana ${Math.floor(mages.reduce((n, r) => n + r.mana, 0))}${mages.length > 1 ? ` of ${mages.reduce((n, r) => n + r.manaMax, 0)}` : ''}`);
    for (const btn of el.querySelectorAll('[data-kind]')) {
      if (btn.hidden !== !byKind) btn.hidden = !byKind;
      if (!byKind) continue;
      const kind = btn.dataset.kind, of = r => r.spells.filter(k => b.spellOf(r, k).kind === kind && b.spellOf(r, k).aim !== 'line');
      const knows = mages.filter(r => of(r).length), ready = knows.filter(r => of(r).some(k => !b.castWhy(r, k)));
      set(btn.querySelector('small'), `${ready.length} of ${knows.length}`);
      const tip = `Each mage casts his own best ${KIND_NAMES[kind]} spell at the regiment you click`;
      if (!btn.dataset.tipHeld && btn.title !== tip) btn.title = tip;
      btn.classList.toggle('on', askedCast() === `kind:${kind}`);
      why(btn, ready.length ? '' : knows.length ? 'None is ready' : `No mage here can ${kind === 'break' ? 'break' : kind}`);
    }
    const more = el.querySelector('[data-more]'), many = known.length > CAST_KEYS.length;
    if (more.hidden !== !many) more.hidden = !many;
    set(more, byKind ? 'Spells ▸' : '◂ Kinds');
    for (const btn of el.querySelectorAll('[data-spell]')) {
      const k = btn.dataset.spell, at = byKind ? -1 : known.indexOf(k);
      if (btn.hidden !== at < 0) btn.hidden = at < 0;
      if (at < 0) continue;
      const knows = mages.filter(r => r.spells.includes(k)), S = b.spellOf(knows[0], k), ready = knows.filter(r => !b.castWhy(r, k));   // (a mage's own form, if he has one)
      const wait = Math.min(...knows.map(r => Math.max(0, (r.cd[k] || 0) - b.time)));
      set(btn.querySelector('.what'), S.name);
      set(btn.querySelector('kbd'), (CAST_KEYS[at] || '').toUpperCase());
      set(btn.querySelector('small'), mages.length > 1 ? `${ready.length} of ${knows.length}` : String(Math.round(S.mana)));
      const sweep = `${Math.round(100 * Math.min(1, wait / (S.cd || 1)))}%`;
      if (btn.style.getPropertyValue('--cd') !== sweep) btn.style.setProperty('--cd', sweep);
      const tip = `${S.desc}. ${Math.round(S.mana)} mana, ${Math.round(S.cd)} s cooldown, range ${S.range} m`;
      if (!btn.dataset.tipHeld && btn.title !== tip) btn.title = tip;
      if (CAST_KEYS[at]) btn.dataset.key = CAST_KEYS[at].toUpperCase(); else delete btn.dataset.key;
      btn.classList.toggle('on', askedCast() === k);
      why(btn, ready.length ? '' : !knows.length ? 'None of these knows it' : wait > 0 ? `Ready in ${Math.ceil(wait)} s` : 'No mana');
    }
  }

  bridgeFor(sel) {
    const b = this.battle;
    if (!b.river) return null;
    for (const r of sel) { const br = b.bridgeNear(r.cx, r.cz, 60); if (br && !r.T.engine) return br; }
    return null;
  }

  // ---- the picked regiment's card ----

  buildPicked() {
    const el = html('div', 'picked', 'panel', `<h4></h4><p class="sub"></p><div class="forms">${formsHtml()}</div>`);
    el.hidden = true;
    el.onclick = e => {
      const btn = e.target.closest('[data-f]');
      if (btn && !btn.disabled) this.battle.setFormation([...this.selection], btn.dataset.f);
    };
    this.pickedEl = el;
  }

  // What one regiment's card says under its name.
  wordsOf(r) {
    const b = this.battle;
    if (r.T.mage) return joined([`health ${Math.ceil(Math.max(0, r.soldiers[0]?.hp || 0))}`, `mana ${Math.floor(r.mana)} of ${r.manaMax}`, lower(b.mageLabel(r))]);
    if (r.T.hero) {
      const s = r.soldiers[0], hp = s?.alive ? Math.max(0, s.hp) : 0;
      return joined([s?.alive ? `health ${+hp.toFixed(1)} of ${+r.T.hp.toFixed(1)}` : 'fallen', r.routing ? 'routing' : '', lower(b.doingLabel(r)), r.kills ? `${r.kills} struck down` : '']);
    }
    if (r.T.giant) {
      const s = r.soldiers[0], hp = s?.alive ? Math.max(0, s.hp) : 0;
      return joined([s?.alive ? `${Math.ceil(hp)} of ${r.T.hp}` : 'fallen', r.routing ? 'routing' : '', lower(b.doingLabel(r)), r.tally.kills ? `${r.tally.kills} struck down` : '']);
    }
    const E = r.engine;
    return joined([`${Math.max(0, r.alive)} of ${r.initial}`, lower(b.moraleLabel(r)), r.gone ? '' : lower(b.fatigueLabel(r)), lower(b.doingLabel(r)), b.arrowsLabel(r),
      E?.maxHp && !r.gone ? `engine ${Math.max(0, Math.round(100 * E.hp / E.maxHp))}%` : '',
      r.T.engine || E ? '' : lower(armourWords(r)), r.vet ? lower(VET_RANKS[r.vet]) : '', r.battles ? served(r) : '']);
  }

  updatePicked(selection) {
    const el = this.pickedEl, sel = [...selection].filter(r => !r.gone || this.cards.some(c => c.r === r));
    const show = !this.village && sel.length > 0;
    if (el.hidden !== !show) el.hidden = !show;
    // (in a storm the village's own panel says the same of them: it steps aside while this card is up)
    document.body.classList.toggle('picked', show);
    if (!show) return;
    const one = sel.length === 1 ? sel[0] : null, S = one && schoolOf(one);
    const forming = sel.filter(r => !r.T.engine && !r.T.giant && !r.T.person), mages = sel.filter(r => r.T.mage).length === sel.length;
    const title = one ? joined([one.name, S?.name]) : `${sel.length} ${mages ? 'mages' : 'regiments'}`;
    const sub = one ? this.wordsOf(one) : mages ? `mana ${Math.floor(sel.reduce((n, r) => n + r.mana, 0))} of ${sel.reduce((n, r) => n + r.manaMax, 0)}`
      : joined([`${sel.reduce((n, r) => n + Math.max(0, r.alive), 0)} men`, forming.length ? 'one formation for all' : '']);
    const h = el.querySelector('h4'), p = el.querySelector('p');
    if (h.textContent !== title) h.textContent = title;
    if (p.textContent !== sub) p.textContent = sub;
    // An engine, a giant or a mage on his own has no formation to choose.
    const forms = el.querySelector('.forms');
    if (forms.hidden !== !forming.length) forms.hidden = !forming.length;
    if (forming.length) updateForms(forms, sel);
  }

  // ---- the regiment cards ----

  // Cards for regiments raised since the last frame; disbanded regiments lose theirs.
  syncCards() {
    const b = this.battle;
    this.seenRegs = Math.min(this.seenRegs, b.regs.length);   // (checks() takes its test regiments out again)
    for (const r of b.regs.slice(this.seenRegs)) if (r.side === 0) this.cards.push(this.makeCard(r));
    this.seenRegs = b.regs.length;
    this.cards = this.cards.filter(c => {
      if (c.r.disbanded) c.el.remove();
      return !c.r.disbanded;
    });
  }

  makeCard(r) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'card';
    const mage = !!r.T.mage, giant = !!(r.T.giant || r.T.hero);
    el.innerHTML = `${ico(iconOf(r.T))}<span class="name"></span>
      <span class="bar strength" title="${mage || giant ? 'Health' : 'Men'}"><u><i></i></u></span>
      <span class="bar morale${mage ? ' mana' : ''}"${giant ? ' style="visibility:hidden"' : ''} title="${mage ? 'Mana' : 'Nerve'}"><u><i></i></u></span>
      <span class="count"></span><span class="state"></span><span class="grp"></span>`;
    el.onclick = e => this.hooks.selectCard(r, e.shiftKey || e.metaKey || e.ctrlKey);
    el.ondblclick = () => this.hooks.focus(r);
    this.cardsEl.append(el);
    const q = s => el.querySelector(s);
    return { r, el, name: q('.name'), strength: q('.strength i'), morale: q('.morale i'), count: q('.count'), state: q('.state'), grp: q('.grp'), worn: '' };
  }

  updateCard(c, selection) {
    const r = c.r, b = this.battle, s = r.soldiers[0], S = schoolOf(r);
    const set = (el, text) => { if (el.textContent !== text) el.textContent = text; };
    const wide = (el, v) => { const w = `${Math.round(100 * Math.max(0, Math.min(1, v)))}%`; if (el.style.width !== w) el.style.width = w; };
    // The regiment a lord rides with carries the crown (specs/V2_6 rule 2).
    const crowned = b.riders.some(R => R.lord && !R.died && R.reg === r);
    const heroic = !!r.T.hero;
    // A refit between fights, a new name or a lord joining shows at once.
    const level = S ? b.riders.find(R => R.reg === r)?.level : 0;
    const worn = `${r.vet}|${r.armour}|${hasShield(r)}|${r.battles}|${r.name}|${r.called}|${crowned}|${level}`;
    if (worn !== c.worn) {
      c.worn = worn;
      c.name.innerHTML = `${crowned ? `<span class="lordmark">${ico('crown', '#8d3b16')}</span>` : ''}${S ? `<i class="school-mark" style="color:${S.mark}">${S.glyph}</i> ` : ''}${nameHtml(r)}`;
    }
    c.el.classList.toggle('called', !!r.called);
    if (r.T.mage) { wide(c.strength, s?.alive ? s.hp / r.T.hp : 0); wide(c.morale, r.mana / r.manaMax); }
    else if (r.T.giant || r.T.hero) wide(c.strength, (s?.alive ? s.hp : 0) / r.T.hp);
    else { wide(c.strength, r.alive / r.initial); wide(c.morale, r.morale / r.T.morale); }
    const count = r.T.person || r.T.giant ? String(s?.alive ? 1 : 0) : String(Math.max(0, r.alive));
    set(c.count, count);
    // (a village's card says how they stand in words; a battle's says it on the picked one's card)
    if (this.village) set(c.state, r.T.mage ? b.mageLabel(r) : joined([count, r.battles ? served(r) : '', r.gone ? '' : b.fatigueLabel(r), b.moraleLabel(r), b.doingLabel(r), b.arrowsLabel(r)]));
    set(c.grp, r.group ? String(r.group) : '');
    const tip = joined([r.name, S?.name, crowned && !heroic ? 'A lord of yours rides with them' : '']) + `\n${this.wordsOf(r)}${r.T.mage ? `\nKnows the bolt${r.spells.length ? `, ${r.spells.map(k => b.spellOf(r, k).name).join(', ')}` : ' only'}` : r.T.giant ? `\n${r.T.role}\nHe runs only when his army breaks, and cannot climb or stand on a wall.` : `\n${r.T.role || ''}\n${kitWords(r)}`}`;
    if (!c.el.dataset.tipHeld && c.el.title !== tip) c.el.title = tip;
    c.el.classList.toggle('selected', selection.has(r));
    c.el.classList.toggle('routing', !!r.routing);
    c.el.classList.toggle('regrouping', !!r.regrouping);
    c.el.classList.toggle('gone', !!r.gone);
  }

  // However many cards, the rows come out even: 11 cards in a row of 10 would leave one alone. In a battle they
  // keep clear of the orders on one side and the picked card on the other.
  fitCards() {
    const el = this.cardsEl, first = this.cards[0]?.el;
    if (!first) return;
    if (!this.village) this.placeCards();
    const w = first.offsetWidth + 4, fit = Math.max(1, Math.floor((el.clientWidth + 4) / w));
    // A big army (30 to 50 regiments in a 1,200-man fight) turns the cards into small tiles, kept together by kind:
    // the name goes to the tooltip, the icon, the bars and the control-group number stay.
    const dense = this.village ? this.cards.length > 16 : this.cards.length > 18;
    if (el.classList.contains('dense') !== dense) el.classList.toggle('dense', dense);
    const kinds = [...new Set(this.cards.map(c => c.r.T.key))];
    for (const c of this.cards) { const o = dense ? kinds.indexOf(c.r.T.key) + 1 : 0; if (c.el.style.order !== String(o)) c.el.style.order = o; }
    const cols = Math.ceil(this.cards.length / Math.ceil(this.cards.length / fit));
    if (el.dataset.cols !== String(cols)) { el.dataset.cols = cols; el.style.setProperty('--cols', cols); }
  }

  placeCards() {
    const el = this.cardsEl, z = parseFloat(getComputedStyle(el).zoom) || 1;
    const rail = this.ordersEl.querySelector('.rail').getBoundingClientRect();
    // (the widest the orders have been, so the cards don't shift as the selection changes)
    this.railWide = Math.max(this.railWide, rail.width ? rail.right + 8 : 0);
    const room = this.pickedEl.querySelector('.forms').dataset.wide || 0;
    if (!this.pickedEl.hidden) this.pickedEl.querySelector('.forms').dataset.wide = Math.max(+room, this.pickedEl.getBoundingClientRect().width);
    const left = this.railWide, right = (+room || 320 * z) + 18;
    // Centred on the screen where they fit between the two; else in what room there is.
    const even = Math.max(left, right), wants = this.cards.length * 88 * z;
    const [l, r] = innerWidth - 2 * even >= wants ? [even, even] : [left, right];
    const ls = `${Math.round(l / z)}px`, rs = `${Math.round(r / z)}px`;
    if (el.style.left !== ls) el.style.left = ls;
    if (el.style.right !== rs) el.style.right = rs;
  }

  // ---- once a frame ----

  update(selection, paused, speed) {
    const b = this.battle;
    this.syncCards();
    this.selection = selection;
    for (const c of this.cards) this.updateCard(c, selection);
    this.updateOrders(selection);
    this.updatePicked(selection);
    this.fitCards();
    this.updateDeploy();
    this.updateTerms();
    if (this.village || this.bench) this.countLine();
    if (this.village) this.logLines();
    else { this.updateSides(); this.updateNotice(); }
    const pause = document.getElementById('pause');
    if (pause.textContent !== (paused ? 'Resume' : 'Pause')) pause.textContent = paused ? 'Resume' : 'Pause';
    pause.classList.toggle('on', paused);
    document.body.classList.toggle('paused', paused);
    this.paused = paused;
    for (const btn of document.querySelectorAll('[data-speed]')) btn.classList.toggle('on', +btn.dataset.speed === speed);
    if (this.endPanel && b.winner !== null && !this.shownEnd) this.showEnd();
  }

  // In a village the top bar counts the men while an enemy is about (the sandbox's does too).
  countLine() {
    const b = this.battle;
    const men = side => b.regs.filter(r => r.side === side && !r.gone && !r.routing && !r.regrouping).reduce((n, r) => n + r.alive, 0);
    const off = side => b.regs.filter(r => r.side === side && !r.gone && (r.routing || r.regrouping)).reduce((n, r) => n + r.alive, 0);
    const fled = side => off(side) ? `<small> +${off(side)} fled</small>` : '';
    const strength = document.getElementById('strength');
    strength.innerHTML =
      `<b>${men(0)}</b>${fled(0)} <span class="long">men standing</span><span class="short">men</span><span class="foe" data-n="${men(1)}"> &nbsp;·&nbsp; enemy <b>${men(1)}</b>${fled(1)}</span>`
      + (b.weather && b.weather !== 'clear' ? ` &nbsp;·&nbsp; ${WEATHER[b.weather].name}` : '');
    strength.title = `${men(0)} of your men standing and ${off(0)} running or regrouping; enemy ${men(1)} standing, ${off(1)} running`;
    delete strength.dataset.was;   // so the world map's top bar knows to write its own line again
    const m = Math.floor(b.time / 60), s = Math.floor(b.time % 60);
    document.getElementById('clock').textContent = `${m}:${String(s).padStart(2, '0')}`;
  }

  // In a village the news comes as lines over the middle.
  logLines() {
    const b = this.battle;
    while (this.seenEvents < b.events.length) {
      const ev = b.events[this.seenEvents++];
      const line = document.createElement('div');
      line.textContent = ev.text;
      line.className = ev.side === 0 ? 'good' : 'bad';
      if (/routing!/.test(ev.text)) line.className = ev.side === 0 ? 'bad' : 'good';
      this.logEl.prepend(line);
      while (this.logEl.children.length > 4) this.logEl.lastChild.remove();
      setTimeout(() => line.classList.add('fade'), 6000);
      setTimeout(() => line.remove(), 7000);
    }
  }

  // A fight with no campaign behind it ends on the same card, with the way to fight again.
  showEnd() {
    this.shownEnd = true;
    const b = this.battle;
    const face = i => this.sidesEl.querySelector(`.s${i} .face`)?.innerHTML || '';
    resultCard({
      title: b.winner === 0 ? 'Victory' : 'Defeat', ...menOf(b, [face(0) || '<img src="assets/art/portraits/player.png" alt="">', face(1) || 'EL']),
      button: this.again, go: () => location.reload(),
    });
  }
}
