// The skill tree (the mock-ups' Skill tree) of anyone who leads: their honours (specs/V3_7_UPGRADES.md rules 14, 16
// and 17), branches side by side, what is held, what can be taken next, what is still shut. A click on one shows its
// exact figures; there you may name it the next. Opened from a person's card, a house's card or the muster. Read-only
// for anyone not yours. Never needed: the paths pick by themselves.
import { HONOURS, BRANCHES, HONOUR_PATHS, PATH_NAMES, HONOUR_T, LINES, honourRow, wordsFor } from './world/honourst.js';
import { TYPES } from './battle.js';
import { REACH_WORDS } from './world/ridet.js';
import { standing, naturePath, pathOf, open, nextFor, owed, pointLord, pointsOf, heldIn, sheetLines, manualHonours, pointsLeft, spendHonour } from './world/honours.js';
import { personOf, lordOf, isGrown } from './world/people.js';
import { SKILLS, levelOf } from './world/lordt.js';
import { faceOf } from './world/realm.js';
import { ico } from './icons.js';
import { put } from './ui/kit.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
let el = null, shown = null;   // shown: { w, pid, node: the honour opened, paths: the list of paths opened }

export const yours = (w, p) => !!p && (p.side === 0 || p.kind === 'vassal') && !p.gone;
// Who has a tree to open: those who lead (a plain mage's spells are his tree).
export const leads = (w, p) => !!p && p.alive && !p.gone && (p.kind === 'lord' || p.kind === 'captain' || p.kind === 'vassal');

// What each honour does, in figures taken from its own numbers (world/honourst.js).
const off = n => `${Math.round((1 - n) * 100)}%`, more = n => `${Math.round((n - 1) * 100)}%`, share = n => `${Math.round(n * 100)}%`;
const FIGURES = {
  shieldwall: h => `Foot take ${off(h.n)} less from the front`,
  sethorse: h => `Braced spears deal ${h.n} damage to a charging rider. Their chance to hit a mounted target is ${share(TYPES.spear.vsMounted + h.n2)} higher`,
  standfast: h => `Foot lose heart only below ${share(h.n)} of their number, not 50%`,
  loose: h => `Bows loose ${off(h.n)} sooner`,
  longshafts: h => `Bows reach ${more(h.n)} further`,
  galling: h => `Each arrow that strikes shakes ${share(h.n - 1)} more`,
  knee: h => `A charge hits ${more(h.n)} harder`,
  ridedown: h => `+${share(h.n)} to hit the routing, not +35%`,
  thunder: h => `A charge shakes ${more(h.n)} more`,
  forced: h => `The host marches ${more(h.n)} faster`,
  lean: h => `The host eats ${off(h.n)} less outside its own lands`,
  siegemaster: h => `Engines reload ${off(h.n)} faster; a blockade eats ${more(h.n2)} faster`,
  granary: h => `Farms there yield ${more(h.n)} more`,
  laidup: h => `A siege there lasts ${more(h.n)} longer`,
  feeds: h => `Carts filled there carry ${more(h.n)} more`,
  gates: h => `Its gates are ${more(h.n)} stronger`,
  oil: h => `Oil from gates and towers every ${h.n} s, not 20`,
  tolast: h => `On its walls: morale +${h.n}; +${more(h.n2)} defence`,
  drill: h => `Drilling there takes ${off(h.n)} less time`,
  physicians: h => `Wounded resting there heal ${share(h.n - 1)} faster`,
  blooded: () => 'Men called up there come Blooded',
  drilled: h => `+${share(h.n)} to hit`,
  closeranks: h => `${off(h.n)} less damage from the front`,
  steel: h => `${off(h.n)} less morale lost as men fall`,
  followme: h => `Charges ${more(h.n)} harder`,
  seasoned: h => `Gains experience ${more(h.n)} faster`,
  bringhome: h => `${share(h.n)} more of the fallen come home wounded`,
  hardy: h => `+${more(h.n)} hit points`,
  heavy: h => `+${more(h.n)} damage. Against foot soldiers his blow deals another ${HONOUR_T.heavyFootDamage}× damage`,
  mail: h => `${off(h.n)} less damage taken`,
  fearsome: h => `Enemies within ${h.n2} m lose ${h.n} morale a second. Troops regain ${HONOUR_T.couragePerWound} morale per HP they take from him in melee`,
  duelist: h => `${h.n} times the damage on enemy heroes`,
  hardtokill: h => `${share(h.n)} of the fallen are taken, not killed`,
  mountain: h => `+${more(h.n)} hit points and +${more(h.n2)} damage, on top of Hardy and Heavy. His heavy strikes against foot take ${more(HONOUR_T.mountainFootRecovery)} longer to repeat`,
};
export const honourFigures = h => FIGURES[h.key]?.(h) ?? h.line;

const nameOfPerson = (w, p) => (p === lordOf(w, 0) ? p.name : p.kind === 'captain' && !p.jarl ? `Captain ${p.name}` : p.name);
// "level 3", or what a lord's standing counts.
function whereStands(w, p) {
  if (p.kind === 'lord' && p.skills) return `skills add up to ${SKILLS.reduce((n, k) => n + levelOf(p.skills[k]), 0)}`;
  if (p.kind === 'vassal') return `standing ${standing(w, p)}`;
  return `level ${p.level || 1}`;
}
function nextAt(w, p) {
  if (!isGrown(w, p)) return `none until ${p.sex === 'f' ? 'she' : 'he'} is grown`;
  if (p.pid === w.north?.king) return '';
  // (a lord has points to spend, not honours to earn: one General point a level of command, one Steward point a level of stewardship)
  if (pointLord(w, p)) { const P = pointsOf(w, p); return `General points ${heldIn(p, 'general')} of ${P.general} spent, Steward ${heldIn(p, 'steward')} of ${P.steward}; ${p.skills && p.pid !== w.north?.king ? 'command and stewardship earn them' : 'by rank'}`; }
  const have = (p.upgrades || []).length, at = HONOUR_T.captainAt;
  if (p.kind === 'captain' && !(p.jarl || p.jarlOf)) return have >= HONOUR_T.most ? 'all ten taken' : have < owed(w, p) ? '' : `the next at level ${at[have]}`;
  if (have >= 4) return 'all four taken';
  return p.kind === 'vassal' ? `the next at standing ${have + 2}` : `the next at level ${have + 2}`;
}

function node(w, p, h, mine, next) {
  const taken = (p.upgrades || []).includes(h.key), isOpen = open(p, h.key), isNext = !taken && next.has(h.key);
  const state = taken ? 'have' : isOpen && mine ? 'next' : isOpen ? 'open' : 'shut';
  return `<button class="node ${state}" data-honour="${h.key}" title="${esc(`${LINES[h.grp]} line, reaches ${REACH_WORDS[h.reach]}. ${wordsFor(h.line, p)}`)}"><b>${h.name}${isNext ? ' <span class="tag">next</span>' : ''}</b><small>${honourFigures(h)}</small></button>`;
}

function detail(w, p, mine, next) {
  const h = honourRow(shown.node);
  if (!h) return '';
  const taken = (p.upgrades || []).includes(h.key), isOpen = open(p, h.key), picked = p.honourNext === h.key;
  const before = HONOURS.find(o => o.branch === h.branch && o.tier === h.tier - 1);
  const state = taken ? 'Held.' : !isOpen ? `Needs ${before?.name} first.` : next.has(h.key) ? 'The next they will take.' : '';
  const act = manualHonours(w, p) && mine && isOpen
    ? `<button class="btn sm on" data-take ${pointsLeft(w, p, h.grp) ? '' : 'disabled'}>${pointsLeft(w, p, h.grp) ? 'Spend 1 point' : 'No point available'}</button>`
    : mine && isOpen && !taken ? `<button class="btn sm on" data-take>${picked ? 'Leave it to their path' : 'Take it next'}</button>` : '';
  return `<div class="panel pop"><div class="scroll"><div class="phead"><h4>${h.name}</h4><button class="btn sm close" data-shut>${act ? 'Not now' : 'Close'}</button></div>
    <p class="good-words"><b>${honourFigures(h)}</b></p><p class="sub">${LINES[h.grp]} line, reaches ${REACH_WORDS[h.reach]}. ${esc(wordsFor(h.line, p))}. Shows ${esc(wordsFor(h.shows, p))}.</p>${state ? `<p class="sub">${esc(state)}</p>` : ''}${act ? `<div class="acts">${act}</div>` : ''}</div></div>`;
}

function html(w, p) {
  const mine = yours(w, p) && p.alive, have = (p.upgrades || []).length, lines = sheetLines(w, p);
  // (what each line would take next: a lord spends a General point in General, a Steward point in Steward)
  const manual = manualHonours(w, p);
  const next = new Set(manual ? [] : pointLord(w, p) ? lines.map(g => nextFor(w, p, [g])) : [have < owed(w, p) || p.kind === 'lord' || p.kind === 'vassal' ? nextFor(w, p) : null]);
  const inLine = g => BRANCHES.filter(([b]) => HONOURS.find(h => h.branch === b).grp === g)
    .map(([b, name, icon]) => `<div class="branch"><div class="bhead">${ico(icon)}<h4>${name}</h4></div>${HONOURS.filter(h => h.branch === b).map(h => node(w, p, h, mine, next)).join('')}</div>`).join('');
  const section = g => { const reach = REACH_WORDS[HONOURS.find(h => h.grp === g).reach]; return `<div class="lineof"><h5 title="${esc(`${LINES[g]} line: reaches ${reach}`)}">${LINES[g]}${manual ? ` · ${pointsLeft(w, p, g)} available` : ''} <small class="sub">reaches ${reach}</small></h5><div class="branches">${inLine(g)}</div></div>`; };
  const mayPath = k => lines.includes(honourRow(HONOUR_PATHS[k][0])?.grp);
  const options = [['', `By nature (${PATH_NAMES[naturePath(w, p)]})`], ...Object.keys(HONOUR_PATHS).filter(mayPath).map(k => [k, PATH_NAMES[k]])];
  const path = manual ? '' : mine ? `<span class="has-menu"><button class="btn sm${shown.paths ? ' on' : ''}" data-paths title="Which honours they take by themselves">Path: ${PATH_NAMES[pathOf(w, p)]} ▾</button>${shown.paths ? `<div class="menu">${options.map(([k, n]) => `<button class="mrow" data-path="${k}"><span>${esc(n)}</span>${(p.honourPath || '') === k ? '<small>chosen</small>' : ''}</button>`).join('')}</div>` : ''}</span>` : `<span class="sub">Path: ${PATH_NAMES[pathOf(w, p)]}</span>`;
  const count = pointLord(w, p) ? `${have} honours from points` : `${have} of ${p.kind === 'captain' && !(p.jarl || p.jarlOf) ? HONOUR_T.most : 4} honours`;
  return `<div class="panel page tree"><div class="scroll"><div class="pagehead"><span class="portrait"><span class="face">${faceOf(p, w)}</span></span><div class="grow"><h4>${esc(nameOfPerson(w, p))}</h4><p class="sub">${count} · ${esc(whereStands(w, p))}${nextAt(w, p) ? ` · ${esc(nextAt(w, p))}` : ''}</p></div>${path}<button class="btn" data-close title="Close (Esc)">Back</button></div>
    ${lines.map(section).join('')}${p.magic ? '<p class="sub">Honours never change a spell.</p>' : ''}</div></div>${shown.node ? detail(w, p, mine, next) : ''}`;
}
function draw() {
  if (!shown) return;
  const { w, pid } = shown, p = personOf(w, pid);
  if (!p || p.gone) return closeHonours();
  put(el, html(w, p));
}

function click(e) {
  if (!shown) return;
  if (e.target === el || e.target.closest('[data-close]')) return closeHonours();
  const { w, pid } = shown, p = personOf(w, pid);
  if (!p) return closeHonours();
  if (e.target.closest('[data-paths]')) { shown.paths = !shown.paths; return draw(); }
  const path = e.target.closest('[data-path]');
  if (path) { if (yours(w, p)) p.honourPath = path.dataset.path || null; shown.paths = false; return draw(); }
  if (e.target.closest('[data-shut]')) { shown.node = null; return draw(); }
  if (e.target.closest('[data-take]')) {
    const key = shown.node;
    if (manualHonours(w, p)) spendHonour(w, p, key);
    else if (yours(w, p) && open(p, key)) p.honourNext = p.honourNext === key ? null : key;
    shown.node = null;
    return draw();
  }
  const t = e.target.closest('[data-honour]');
  shown.paths = false;
  if (t) shown.node = t.dataset.honour;
  draw();
}

export function openHonours(w, pid) {
  const p = personOf(w, pid);
  if (!p) return false;
  if (!el) {
    el = document.createElement('div');
    el.id = 'honours';
    el.className = 'kit sheetkit';
    el.addEventListener('click', click);
    document.body.appendChild(el);
    setInterval(() => { if (shown && !el.matches(':active')) draw(); }, 1000);
  }
  shown = { w, pid, node: null, paths: false };
  el.hidden = false;
  el.dataset.was = '';
  draw();
  return true;
}
export const honoursOpen = () => !!shown;   // (campaign.js closes it first on Esc)
export function closeHonours() {
  shown = null;
  if (el) el.hidden = true;
}
