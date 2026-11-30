// Regiment cards along the bottom, time controls on top, and battle messages.
import { drawIcon, SIDE_COLORS } from './view.js';
import { FORMATIONS, WEATHER, ARMOUR, VET_RANKS, canShield, hasShield } from './battle.js';
import { ico } from './icons.js';
import { why } from './ui/why.js';
import { askedOrder, askOrder, askedCast, askCast, barSpells, barByKind, kindOf, KINDS, KIND_NAMES } from './controls.js';
import { SPELL_KEYS, CAST_KEYS, SCHOOLS } from './spells.js';

// The badge on a card's icon: rank as gold chevrons (none for green men) beside the armour
// level, and a mark when men who could carry shields have none. Two regiments in the same
// armour are told apart by their chevrons.
const chevrons = n => n ? `<svg class="rank" viewBox="0 0 8 ${4 + n * 3.5}" width="8" height="${4 + n * 3.5}">${
  Array.from({ length: n }, (_, i) => `<path d="M1 ${4.5 + i * 3.5}L4 ${2 + i * 3.5}L7 ${4.5 + i * 3.5}"/>`).join('')}</svg>` : '';
const ARMOUR_TINT = { none: '#c9bfae', leather: '#c08a52', mail: '#b4bcc6', plate: '#f0f4f8' };
const kitBadge = r => chevrons(r.vet) + ico(`armour-${r.armour}`, ARMOUR_TINT[r.armour]) + (!hasShield(r) && canShield(r.T.key) ? ico('no-shield', '#e07a5a') : '');
// A regiment that has earned a name wears a small gold star beside it (world/names.js).
// (on the narrow card without its "The", so the place and the noun fit)
const nameHtml = r => (r.called ? `<i class="renown">★</i>${r.name.replace(/^The /, '')}` : r.name);
const served = r => `${r.battles} battle${r.battles === 1 ? '' : 's'}`;
const kitWords = r => `${VET_RANKS[r.vet] || ''}${r.battles ? ', ' + served(r) : ''} · ${ARMOUR[r.armour]?.name || ''}${hasShield(r) ? ', shields' : canShield(r.T.key) ? ', no shields' : ''}`;

const T0 = b => b.terms && b.winner === null;

export class Hud {
  // endPanel: show the Victory / Defeat box when the battle is decided. fresh: only
  // report events from now on, for a battle that was already running.
  constructor(battle, hooks, { endPanel = true, fresh = false } = {}) {
    this.battle = battle;
    this.hooks = hooks;
    this.endPanel = endPanel;
    this.cardsEl = document.getElementById('cards');
    this.cardsEl.innerHTML = '';
    this.logEl = document.getElementById('log');
    this.seenEvents = fresh ? battle.events.length : 0;
    this.cards = [];
    this.seenRegs = 0;
    this.syncCards();
    document.getElementById('pause').onclick = () => hooks.togglePause();
    for (const b of document.querySelectorAll('[data-speed]')) b.onclick = () => hooks.setSpeed(+b.dataset.speed);
    const help = document.getElementById('help-toggle');
    if (help) help.onclick = () => document.getElementById('help').classList.toggle('open');
    document.getElementById('again').onclick = () => location.reload();
    this.buildOrders();
    this.buildDeploy();
    this.buildTerms();
  }

  // A garrison asking for terms: the player answers.
  buildTerms() {
    let el = document.getElementById('terms');
    if (!el) { el = document.createElement('div'); el.id = 'terms'; document.body.append(el); }
    el.innerHTML = `<b></b><button class="yes"></button><button class="extra" hidden></button><button class="no">Fight on</button>`;
    el.querySelector('.yes').onclick = () => this.battle.acceptTerms();
    // The campaign may offer a third answer (battle.termsExtra(terms) → { label, run }), e.g. a ransom.
    el.querySelector('.extra').onclick = () => { const x = this.battle.terms && this.battle.termsExtra?.(this.battle.terms); if (x) x.run(); };
    el.querySelector('.no').onclick = () => this.battle.refuseTerms();
    this.termsEl = el;
    // A champion's challenge, for the player to take up or refuse.
    let d = document.getElementById('duel');
    if (!d) { d = document.createElement('div'); d.id = 'duel'; document.body.append(d); }
    d.innerHTML = `<b></b><button class="yes">Accept the challenge</button><button class="no">Refuse</button>`;
    d.querySelector('.yes').onclick = () => this.battle.acceptDuel();
    d.querySelector('.no').onclick = () => this.battle.refuseDuel();
    this.duelEl = d;
  }

  // While the army deploys: what to do, and the button that starts the battle.
  buildDeploy() {
    let el = document.getElementById('deploy');
    if (!el) { el = document.createElement('div'); el.id = 'deploy'; document.body.append(el); }
    el.innerHTML = `<b>Deploy your army</b>
      <span>Select regiments, then press Move (or right-click) to place them anywhere on the lit ground. Set formations, hold or targets now.</span>
      <span class="left"></span>
      <button class="go" title="Start the fight (Enter)">Begin battle</button>`;
    el.querySelector('.go').onclick = () => { this.battle.beginBattle(); if (this.paused) this.hooks.togglePause(); };
    this.deployEl = el;
    this.deployLeft = el.querySelector('.left');
  }

  // The command bar over the cards: formations, charge, hold and fire at will for the selection.
  buildOrders() {
    let el = document.getElementById('orders');
    if (!el) { el = document.createElement('div'); el.id = 'orders'; document.body.append(el); }
    const f = Object.entries(FORMATIONS).map(([k, F]) => `<button data-f="${k}" title="${F.desc || 'The standard line'} (${F.key.toUpperCase()})">${F.name}<kbd>${F.key.toUpperCase()}</kbd></button>`).join('');
    const spells = SPELL_KEYS.map(k => `<button data-spell="${k}"><span class="what"></span><kbd></kbd><small></small><i class="cd"></i></button>`).join('');
    const kinds = KINDS.map((k, i) => `<button data-kind="${k}" hidden><span class="what">${KIND_NAMES[k]}</span><kbd>${CAST_KEYS[i].toUpperCase()}</kbd><small></small></button>`).join('');
    el.innerHTML = `<span class="ask"></span><span class="group">
      <button data-c="move" title="Press, then click the ground to move there; drag to set the line they form. The same as a right-click">Move</button>
      <button data-c="attack" title="Press, then click an enemy regiment or wall. The same as a right-click on it">Attack</button></span><span class="group forms">${f}</span><span class="group spells" hidden>${kinds}${spells}<button data-more hidden></button></span><span class="group">
      <button data-c="charge" title="Charge the target, or the nearest enemy ahead (C)">Charge<kbd>C</kbd></button>
      <button data-c="hold" title="Stand fast: fight only whoever reaches you (G)">Hold<kbd>G</kbd></button>
      <button data-c="fire" title="Bows loose at will at anything in range (R)">Fire at will<kbd>R</kbd></button>
      <button data-c="run" title="Run, not walk, on every order: faster, but it tires them. Double right-click runs one order (Z)">Run<kbd>Z</kbd></button>
      <button data-c="burn" title="Set the nearest bridge alight from this bank (B)">Burn bridge<kbd>B</kbd></button>
      <button data-c="mine" title="Dig a mine under an enemy wall: press, then choose Attack and click the wall (U)">Dig mine<kbd>U</kbd></button>
      <button data-c="counter" title="Dig out the mine heard under our wall (U)">Counter-mine<kbd>U</kbd></button></span>`;
    el.onclick = e => {
      const btn = e.target.closest('button');
      if (!btn || !this.selection?.size) return;
      const sel = [...this.selection], b = this.battle;
      if (btn.dataset.f) b.setFormation(sel, btn.dataset.f);
      if (btn.dataset.spell) askCast(askedCast() === btn.dataset.spell ? null : btn.dataset.spell);
      if (btn.dataset.kind) askCast(askedCast() === `kind:${btn.dataset.kind}` ? null : `kind:${btn.dataset.kind}`);
      if (btn.dataset.more !== undefined) { if (document.body.dataset.unfold) delete document.body.dataset.unfold; else document.body.dataset.unfold = '1'; askOrder(null); }
      if (btn.dataset.c === 'move' || btn.dataset.c === 'attack') askOrder(askedOrder() === btn.dataset.c ? null : btn.dataset.c);
      if (btn.dataset.c === 'charge') b.orderCharge(sel);
      if (btn.dataset.c === 'hold') b.setHold(sel, !sel.every(r => r.hold));
      if (btn.dataset.c === 'fire') b.setFireAtWill(sel, !sel.every(r => r.fireAtWill));
      if (btn.dataset.c === 'run') b.setRun(sel, !sel.every(r => r.run));
      if (btn.dataset.c === 'burn') { const br = this.bridgeFor(sel); if (br) b.orderBurnBridge(sel, br); }
      if (btn.dataset.c === 'mine') document.body.classList.toggle('mining');
      if (btn.dataset.c === 'counter') { const m = b.heardMine(0, sel[0].cx, sel[0].cz); if (m) b.orderCounterMine(sel, m); }
    };
    this.ordersEl = el;
  }

  updateOrders(selection) {
    this.selection = selection;
    const sel = [...selection].filter(r => !r.gone);
    this.ordersEl.classList.toggle('open', sel.length > 0);
    // The orders bar rides just above the cards, however many rows they take.
    const h = this.cardsEl.offsetHeight;
    if (h && h !== this.cardsH) { this.cardsH = h; this.ordersEl.style.bottom = `${h + 24}px`; }
    // In a village in a small window the bar rides under whatever panels are on top (skin.css).
    let top = '';
    if (sel.length && innerWidth <= 800 && document.body.matches('.town, .campaign.mode-town')) {
      const y = Math.max(0, ...['stock', 'info'].map(id => document.getElementById(id)).filter(e => e?.offsetParent).map(e => e.getBoundingClientRect().bottom));
      if (y) top = `${Math.round((y + 4) / (parseFloat(getComputedStyle(this.ordersEl).zoom) || 1))}px`;
    }
    if (this.ordersEl.style.top !== top) this.ordersEl.style.top = top;
    if (!sel.length) { askOrder(null); return; }
    const mages = sel.filter(r => r.T.mage);
    if (!mages.length && askedCast()) askOrder(null);
    const asked = askedOrder();
    for (const k of ['move', 'attack']) this.ordersEl.querySelector(`[data-c="${k}"]`).classList.toggle('on', asked === k);
    const ask = this.ordersEl.querySelector('.ask'), text = asked === 'move' ? 'Click the ground to move there; drag to set the line. Esc cancels.' : asked === 'attack' ? 'Click an enemy to attack. Esc cancels.' : this.castLine(sel, mages);
    this.updateSpells(sel, mages);
    if (ask.textContent !== text) ask.textContent = text;
    for (const btn of this.ordersEl.querySelectorAll('[data-f]')) {
      const f = btn.dataset.f;
      btn.classList.toggle('on', sel.every(r => r.formation === f));
      const no = sel.map(r => r.T.engine ? "Siege engines don't take formations" : r.T.giant ? 'A giant takes no formation' : r.posts ? 'Men on the walls keep their posts' : f === 'square' && r.T.mounted ? "Horse can't form a square" : '');
      why(btn, no.every(Boolean) ? [...new Set(no)].join('; ') : '');
    }
    const on = (k, test) => { const btn = this.ordersEl.querySelector(`[data-c="${k}"]`); btn.classList.toggle('on', sel.every(test)); return btn; };
    why(on('charge', r => this.battle.time < r.chargeUntil), sel.every(r => r.T.range || r.T.engine) ? "Bowmen and siege engines don't charge" : '');
    on('hold', r => r.hold);
    why(on('fire', r => r.fireAtWill), sel.some(r => r.T.range) ? '' : 'Only bows and crossbows shoot');
    why(on('run', r => r.run), sel.every(r => r.T.engine) ? "Siege engines don't run" : '');
    // Only shown with a standing bridge near the selection.
    const burn = on('burn', r => !!r.burnBridge);
    burn.hidden = !this.bridgeFor(sel);
    // Mines: against standing enemy walls, with foot; counter-mines once one is heard.
    const b = this.battle, foot = sel.some(r => !r.T.engine && !r.T.mounted && !r.T.mage);
    const charge = this.ordersEl.querySelector('[data-c="charge"]'), allMages = sel.every(r => r.T.mage);
    if (charge.hidden !== allMages) charge.hidden = allMages;
    const mine = on('mine', () => document.body.classList.contains('mining'));
    mine.hidden = !foot || !b.walls.any || !b.walls.pieces.some(p => p.side === 1 && p.state === 'up');
    on('counter', r => !!r.mine).hidden = !foot || !b.heardMine(0);
  }

  // The ask line for mages: what to click for the spell waiting, and a group's mana.
  castLine(sel, mages) {
    const k = askedCast(), b = this.battle;
    // (what the last group click came to, for a few seconds)
    const G = b.groupSaid, said = G && G.side === 0 && b.time - G.time < 6 ? ` · ${G.key ? b.spellOf(null, G.key).name : G.kind[0].toUpperCase() + G.kind.slice(1)}: ${G.n} of ${G.of} cast${G.n < G.of ? ', the rest keep their mana' : ''}` : '';
    const group = mages.length > 1 && mages.length === sel.length ? `${mages.length} mages, ${Math.floor(mages.reduce((n, r) => n + r.mana, 0))} of ${mages.reduce((n, r) => n + r.manaMax, 0)} mana${said}` : '';
    if (!k || !mages.length) return group;
    const kind = kindOf(k), S = kind ? null : b.spellOf(null, k);
    const how = document.body.dataset.castNote
      || (kind ? `Click ${kind === 'aid' ? 'one of your regiments' : 'a regiment of theirs'}: each mage ${kind === 'aid' ? 'aids' : kind === 'break' ? 'breaks' : 'strikes'} with his best. Shift-click: one mage only. Esc cancels.`
        : S.area || S.aim === 'line' ? `Click ground, a unit, a wall or a building to cast ${S.name}. On a unit or what is built every cast goes there. Shift-click: one mage. Esc cancels.`
          : `Click ${S.aim === 'ours' ? 'one of your regiments' : 'an enemy regiment'} to cast ${S.name}. Shift-click: one mage only. Esc cancels.`);
    return group ? `${group} · ${how}` : how;
  }

  // The spell bar: shown only with a mage selected. A button for each spell any of them knows, with its key, a dark
  // sweep emptying as the readiest mage's cooldown runs, and in a group how many can cast it now.
  updateSpells(sel, mages) {
    const bar = this.ordersEl.querySelector('.spells'), forms = this.ordersEl.querySelector('.forms'), fire = this.ordersEl.querySelector('[data-c="fire"]');
    if (bar.hidden !== !mages.length) bar.hidden = !mages.length;
    // (a man alone takes no formation)
    const alone = mages.length > 0 && mages.length === sel.length;
    if (forms.hidden !== alone) forms.hidden = alone;
    fire.dataset.plain ??= fire.title;
    // For mages alone the button says what it does for them: on, they cast and bolt by themselves; off, only your orders.
    const word = alone ? (mages.length > 1 ? 'Cast on their own' : 'Casts on his own') : 'Fire at will';
    if (fire.firstChild.textContent !== word) fire.firstChild.textContent = word;
    const title = alone ? 'On (from the start): bolts and casts by himself. Off: does nothing until you order it (R)'
      : mages.length ? 'Fire at will (R), on from the start. On: bows loose, and mages bolt and cast by themselves. Off: they hold, and a mage neither bolts nor casts until told.' : fire.dataset.plain;
    if (fire.title !== title && (mages.length || fire.dataset.mage)) { fire.title = title; fire.dataset.mage = mages.length ? '1' : ''; }
    if (!mages.length) return;
    const b = this.battle, known = barSpells(mages), byKind = barByKind(mages);
    for (const btn of bar.querySelectorAll('[data-kind]')) {
      if (btn.hidden !== !byKind) btn.hidden = !byKind;
      if (!byKind) continue;
      const kind = btn.dataset.kind, of = r => r.spells.filter(k => b.spellOf(r, k).kind === kind && b.spellOf(r, k).aim !== 'line');
      const knows = mages.filter(r => of(r).length), ready = knows.filter(r => of(r).some(k => !b.castWhy(r, k)));
      const small = btn.querySelector('small'), count = `${ready.length} of ${knows.length}`;
      if (small.textContent !== count) small.textContent = count;
      btn.title = `Each mage casts his own best ${KIND_NAMES[kind]} spell at the regiment you click`;
      btn.classList.toggle('on', askedCast() === `kind:${kind}`);
      why(btn, ready.length ? '' : knows.length ? 'None is ready' : `No mage here can ${kind === 'break' ? 'break' : kind}`);
    }
    const more = bar.querySelector('[data-more]'), many = known.length > CAST_KEYS.length, label = byKind ? 'Spells ▸' : '◂ Kinds';
    if (more.hidden !== !many) more.hidden = !many;
    if (more.textContent !== label) more.textContent = label;
    for (const btn of bar.querySelectorAll('[data-spell]')) {
      const k = btn.dataset.spell, at = byKind ? -1 : known.indexOf(k);
      if (btn.hidden !== at < 0) btn.hidden = at < 0;
      if (at < 0) continue;
      const knows = mages.filter(r => r.spells.includes(k)), S = b.spellOf(knows[0], k), ready = knows.filter(r => !b.castWhy(r, k));   // (a mage's own form, if he has one)
      const wait = Math.min(...knows.map(r => Math.max(0, (r.cd[k] || 0) - b.time)));
      const set = (el, text) => { if (el.textContent !== text) el.textContent = text; };
      set(btn.querySelector('.what'), S.name);
      set(btn.querySelector('kbd'), (CAST_KEYS[at] || '').toUpperCase());
      set(btn.querySelector('small'), mages.length > 1 ? `${ready.length} of ${knows.length}` : '');
      const sweep = `${Math.round(100 * Math.min(1, wait / (S.cd || 1)))}%`;
      if (btn.style.getPropertyValue('--cd') !== sweep) btn.style.setProperty('--cd', sweep);
      const tip = `${S.desc}. ${Math.round(S.mana)} mana, ${Math.round(S.cd)} s cooldown, range ${S.range} m${CAST_KEYS[at] ? ` (${CAST_KEYS[at].toUpperCase()})` : ''}`;
      if (btn.title !== tip) btn.title = tip;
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
    el.className = 'card';
    const icon = document.createElement('canvas');
    icon.width = icon.height = 44;
    const ctx = icon.getContext('2d');
    ctx.fillStyle = SIDE_COLORS[0];
    ctx.fillRect(0, 0, 44, 44);
    drawIcon(ctx, r.T.key, 22, 22, 30);
    el.append(icon);
    const mage = !!r.T.mage, giant = !!r.T.giant;
    // (a schooled mage: the school's mark before the name, "★ Maud of Ashford, Wizard 3")
    const S = mage && r.school && r.school !== 'mage' ? SCHOOLS[r.school] : null, school = S?.name || '';
    const level = S ? this.battle.riders?.find(R => R.reg === r)?.level : 0;
    el.insertAdjacentHTML('beforeend', `
      <span class="name">${S ? `<i class="school-mark" style="color:${S.mark}">${S.glyph}</i> ` : ''}${nameHtml(r)}${school ? ` <small>${school}${level ? ` ${level}` : ''}</small>` : ''}</span>
      <span class="bar strength" title="${mage || giant ? 'Health' : 'Men left'}"><b>${mage || giant ? 'Health' : 'Men'}</b><u><i></i></u></span>
      <span class="bar morale${mage ? ' mana' : ''}"${giant ? ' style="visibility:hidden"' : ''} title="${mage ? 'Mana: what his spells cost; it comes back by itself' : 'Morale: when it runs out, the regiment breaks'}"><b>${mage ? 'Mana' : 'Nerve'}</b><u><i></i></u></span>
      <span class="state"></span>
      <span class="kit">${mage ? '' : kitBadge(r)}</span>
      <span class="grp" title="Control group: press its number to select it"></span>`);
    el.title = giant ? `${r.name}: ${r.T.role}\nNo nerve of his own: he runs only when his army breaks. He cannot climb or stand on a wall.` : mage ? `${r.name}${school ? `, ${school}` : ''}: ${r.T.role || ''}\nKnows the bolt${r.spells.length ? `, ${r.spells.map(k => this.battle.spellOf(r, k).name).join(', ')}` : ' only'}` : `${r.name}: ${r.T.role || ''}\n${kitWords(r)}`;
    el.onclick = e => this.hooks.selectCard(r, e.shiftKey || e.metaKey || e.ctrlKey);
    el.ondblclick = () => this.hooks.focus(r);
    this.cardsEl.append(el);
    return { r, el, strength: el.querySelector('.strength i'), morale: el.querySelector('.morale i'), state: el.querySelector('.state'), kit: el.querySelector('.kit'), grp: el.querySelector('.grp'), worn: '' };
  }

  // However many cards, the rows come out even: 11 cards in a row of 10 would leave one alone.
  fitCards() {
    const el = this.cardsEl, first = this.cards[0]?.el;
    if (!first) return;
    // A big army (30 to 50 regiments in a 1,200-man fight) turns the cards into small tiles, kept together by kind:
    // the name and state go to the tooltip, the bars and the control-group number stay.
    const dense = this.cards.length > 16;
    if (el.classList.contains('dense') !== dense) el.classList.toggle('dense', dense);
    const kinds = [...new Set(this.cards.map(c => c.r.T.key))];
    for (const c of this.cards) { const o = dense ? kinds.indexOf(c.r.T.key) + 1 : 0; if (c.el.style.order !== String(o)) c.el.style.order = o; }
    const w = first.offsetWidth + 6, fit = Math.max(1, Math.floor((el.clientWidth + 6) / w));
    const cols = Math.ceil(this.cards.length / Math.ceil(this.cards.length / fit));
    if (el.dataset.cols !== String(cols)) { el.dataset.cols = cols; el.style.setProperty('--cols', cols); }
  }

  // A giant's card: Health, no nerve (he runs only with his whole army), what he is about and what he has done.
  updateGiantCard(c, selection) {
    const r = c.r, b = this.battle, s = r.soldiers[0];
    const hp = s?.alive ? Math.max(0, s.hp) : 0;
    c.strength.style.width = (100 * hp / r.T.hp) + '%';
    const doing = b.doingLabel(r), struck = r.tally.kills;
    const text = [s?.alive ? `${Math.ceil(hp)} of ${r.T.hp}` : 'Fallen', r.routing ? 'Routing' : '', doing, struck ? `${struck} struck down` : ''].filter(Boolean).join(' · ');
    if (c.state.textContent !== text) c.state.textContent = text;
    const grp = r.group ? String(r.group) : '';
    if (c.grp.textContent !== grp) c.grp.textContent = grp;
    c.el.classList.toggle('selected', selection.has(r));
    c.el.classList.toggle('routing', r.routing);
    c.el.classList.toggle('gone', r.gone);
  }

  // A mage's card: Health and Mana where others show Men and Nerve, and what he is about.
  updateMageCard(c, selection) {
    const r = c.r, b = this.battle, s = r.soldiers[0];
    c.strength.style.width = (100 * (s?.alive ? Math.max(0, s.hp) / r.T.hp : 0)) + '%';
    c.morale.style.width = (100 * Math.max(0, r.mana) / r.manaMax) + '%';
    const text = b.mageLabel(r);
    if (c.state.textContent !== text) c.state.textContent = text;
    const grp = r.group ? String(r.group) : '';
    if (c.grp.textContent !== grp) c.grp.textContent = grp;
    c.el.classList.toggle('selected', selection.has(r));
    c.el.classList.toggle('routing', r.routing);
    c.el.classList.toggle('gone', r.gone);
  }

  update(selection, paused, speed) {
    const b = this.battle;
    this.syncCards();
    this.fitCards();
    for (const c of this.cards) {
      const r = c.r;
      // The regiment a lord rides with carries the crown (specs/V2_6 rule 2).
      const crowned = b.riders.some(R => R.lord && !R.died && R.reg === r);
      // (inside the name, so the card keeps its shape; put back if the name is written anew)
      const mark = c.el.querySelector('.lordmark');
      if (crowned && !mark) c.el.querySelector('.name').insertAdjacentHTML('afterbegin', `<span class="lordmark" title="A lord of yours rides with them">${ico('crown', '#8d3b16')} </span>`);
      else if (!crowned) mark?.remove();
      if (r.T.mage) { this.updateMageCard(c, selection); continue; }
      if (r.T.giant) { this.updateGiantCard(c, selection); continue; }
      c.strength.style.width = (100 * Math.max(0, r.alive) / r.initial) + '%';
      c.morale.style.width = (100 * Math.max(0, r.morale) / r.T.morale) + '%';
      const doing = b.doingLabel(r), E = r.engine;
      // Tiredness comes right after the count, where a narrow card still shows it.
      const tired = r.gone ? '' : b.fatigueLabel(r), extra = [b.arrowsLabel(r)].filter(Boolean).map(t => ' · ' + t).join('');
      c.state.textContent = `${Math.max(0, r.alive)}${r.battles ? ' · ' + served(r) : ''}${tired ? ' · ' + tired : ''} · ${b.moraleLabel(r)}${doing ? ' · ' + doing : ''}${extra}${E?.maxHp && !r.gone ? ` · ${Math.max(0, Math.round(100 * E.hp / E.maxHp))}%` : ''}`;
      // A refit between fights shows at once.
      const worn = `${r.vet}|${r.armour}|${hasShield(r)}|${r.battles}|${r.name}`;
      if (worn !== c.worn) { c.worn = worn; c.kit.innerHTML = kitBadge(r); c.el.querySelector('.name').innerHTML = nameHtml(r); c.el.title = `${r.name}: ${r.T.role || ''}\n${kitWords(r)}`; }
      const grp = r.group ? String(r.group) : '';
      if (c.grp.textContent !== grp) c.grp.textContent = grp;
      c.el.classList.toggle('selected', selection.has(r));
      c.el.classList.toggle('called', !!r.called);
      c.el.classList.toggle('routing', r.routing);
      c.el.classList.toggle('regrouping', r.regrouping);
      c.el.classList.toggle('gone', r.gone);
    }
    this.updateOrders(selection);
    this.deployEl.classList.toggle('open', b.deploying?.side === 0);
    // A storm's men wait only so long before they go in.
    const D = b.deploying, left = D?.limit ? Math.max(0, Math.ceil(D.limit - D.waited)) : 0;
    const leftText = left ? `They go in by themselves in ${left} s.` : '';
    if (this.deployLeft.textContent !== leftText) this.deployLeft.textContent = leftText;
    const O = b.duelOffer?.side === 1 && b.winner === null ? b.duelOffer : null;
    this.duelEl.classList.toggle('open', !!O && !T0(b));
    if (O) this.duelEl.querySelector('b').textContent = `${O.champion.name} challenges you to single combat${O.decides ? ' to settle the battle' : ''}.`;
    const T = b.terms && b.winner === null ? b.terms : null;
    this.termsEl.classList.toggle('open', !!T);
    if (T && this.termsEl.dataset.side !== String(T.side)) {
      this.termsEl.dataset.side = T.side;
      this.termsEl.querySelector('b').textContent = T.side ? 'The garrison asks for terms.' : 'Our garrison cannot hold.';
      this.termsEl.querySelector('.yes').textContent = T.side ? 'Accept their surrender' : 'Yield on terms';
    }
    if (T) { const x = b.termsExtra?.(T), xe = this.termsEl.querySelector('.extra'); xe.hidden = !x; if (x && xe.textContent !== x.label) xe.textContent = x.label; }
    const men = side => b.regs.filter(r => r.side === side && !r.gone && !r.routing && !r.regrouping).reduce((n, r) => n + r.alive, 0);
    // Men running or regrouping are counted apart, so the standing count doesn't jump as they rally.
    const off = side => b.regs.filter(r => r.side === side && !r.gone && (r.routing || r.regrouping)).reduce((n, r) => n + r.alive, 0);
    const fled = side => off(side) ? `<small> +${off(side)} fled</small>` : '';
    const strength = document.getElementById('strength');
    strength.innerHTML =
      `<b style="color:${SIDE_COLORS[0]}">${men(0)}</b>${fled(0)} <span class="long">men standing</span><span class="short">men</span><span class="foe" data-n="${men(1)}"> &nbsp;·&nbsp; enemy <b style="color:${SIDE_COLORS[1]}">${men(1)}</b>${fled(1)}</span>`
      + (b.weather && b.weather !== 'clear' ? ` &nbsp;·&nbsp; ${WEATHER[b.weather].name}` : '');
    strength.title = `${men(0)} of your men standing and ${off(0)} running or regrouping; enemy ${men(1)} standing, ${off(1)} running`;
    delete strength.dataset.was;   // so the world map's top bar knows to write its own line again
    const m = Math.floor(b.time / 60), s = Math.floor(b.time % 60);
    document.getElementById('clock').textContent = `${m}:${String(s).padStart(2, '0')}`;
    document.getElementById('pause').textContent = paused ? 'Resume' : 'Pause';
    document.body.classList.toggle('paused', paused);
    this.paused = paused;
    document.body.classList.toggle('deploying', !!b.deploying);
    for (const btn of document.querySelectorAll('[data-speed]')) btn.classList.toggle('on', +btn.dataset.speed === speed);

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
    if (this.endPanel && b.winner !== null && !this.shownEnd) {
      this.shownEnd = true;
      const end = document.getElementById('end');
      end.querySelector('h2').textContent = b.winner === 0 ? 'Victory' : 'Defeat';
      end.querySelector('p').textContent = `Your losses: ${b.losses[0]} · Enemy losses: ${b.losses[1]} · ${document.getElementById('clock').textContent}`;
      end.classList.add('open');
    }
  }
}
