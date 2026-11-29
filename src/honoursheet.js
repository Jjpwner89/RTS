// The Honours sheet (specs/V3_7_UPGRADES.md rules 14, 16 and 17): one panel, opened from a person. A path to pick and
// tiles to name the next honour; nothing else. Read-only for anyone not yours. Never needed: the paths pick by themselves.
import { HONOURS, BRANCHES, HONOUR_PATHS, PATH_NAMES, HONOUR_T, honourRow } from './world/honourst.js';
import { standing, naturePath, pathOf, open, nextFor } from './world/honours.js';
import { personOf, lordOf, isGrown } from './world/people.js';
import { SKILLS, levelOf } from './world/lordt.js';
import { miniFace } from './world/realm.js';
import { ico } from './icons.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
let el = null, shown = null;   // shown: { w, pid }

export const yours = (w, p) => !!p && (p.side === 0 || p.kind === 'vassal') && !p.gone;
// Who has a sheet to open: those who lead (a plain mage's spells are his tree).
export const leads = (w, p) => !!p && p.alive && !p.gone && (p.kind === 'lord' || p.kind === 'captain' || p.kind === 'vassal');

const nameOfPerson = (w, p) => (p === lordOf(w, 0) ? p.name : p.kind === 'captain' && !p.jarl ? `Captain ${p.name}` : p.name);
// "level 3", or what a lord's standing counts.
function whereStands(w, p) {
  if (p.kind === 'lord' && p.skills) return `skills add up to ${SKILLS.reduce((n, k) => n + levelOf(p.skills[k]), 0)}`;
  if (p.kind === 'vassal') return `standing ${standing(w, p)}`;
  return `level ${p.level || 1}`;
}
function nextAt(w, p) {
  const have = (p.upgrades || []).length;
  if (have >= HONOUR_T.most) return 'all four taken';
  if (!isGrown(w, p)) return 'none until they are grown';
  if (p.pid === w.north?.king) return '';
  const need = have + 2;   // the standing the next one comes at
  if (p.kind === 'lord' && p.skills) return `the next when their skills add up to ${(need - 1) * HONOUR_T.perSkills}`;
  if (p.kind === 'vassal') return `the next at standing ${need} (a title, or a captain's level)`;
  return `the next at level ${need}`;
}

function tile(w, p, h, mine, next) {
  const have = p.upgrades || [], taken = have.includes(h.key), isOpen = open(p, h.key);
  const state = taken ? 'taken' : h.key === next ? 'next' : isOpen ? 'open' : 'locked';
  const before = HONOURS.find(o => o.branch === h.branch && o.tier === h.tier - 1);
  const tip = `${h.name}: ${h.line}. Shows ${h.shows}.${state === 'locked' && before ? ` Needs ${before.name}.` : ''}${mine && isOpen ? (p.honourNext === h.key ? ' Chosen as the next: click to leave it to the path.' : ' Click to make it the next.') : ''}`;
  return `<button class="honour ${state}" data-honour="${h.key}" title="${esc(tip)}"${mine && isOpen ? '' : ' aria-disabled="true"'}><b>${h.name}</b><small>${h.line}</small></button>`;
}

function html(w, p) {
  const mine = yours(w, p) && p.alive, have = (p.upgrades || []).length, next = have < HONOUR_T.most ? nextFor(w, p) : null;
  const columns = tree => BRANCHES.filter(([b]) => HONOURS.find(h => h.branch === b).tree === tree).map(([b, name, icon]) => `<div class="branch"><h5>${ico(icon)} ${name}</h5>${HONOURS.filter(h => h.branch === b).map(h => tile(w, p, h, mine, next)).join('')}</div>`).join('');
  const options = [['', `By nature (${PATH_NAMES[naturePath(w, p)]})`], ...Object.keys(HONOUR_PATHS).map(k => [k, PATH_NAMES[k]])];
  const path = mine ? `<select data-path>${options.map(([k, n]) => `<option value="${k}"${(p.honourPath || '') === k ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>` : `<b>${PATH_NAMES[pathOf(w, p)]}</b>`;
  const she = p.sex === 'f' ? 'Her' : 'His';
  return `<div class="box">
    <header>${miniFace(w, p)}<span class="grow"><b>${esc(nameOfPerson(w, p))}</b><small>${esc(whereStands(w, p))} · Honours ${have} of ${HONOUR_T.most} · ${esc(nextAt(w, p))}</small></span><button data-close title="Close (Esc)">✕</button></header>
    <p class="path">Path: ${path}${next ? ` <span>Next: <b>${honourRow(next).name}</b></span>` : ''}</p>
    <div class="trees"><section><h4>The field (while they ride)</h4><div class="branches">${columns('field')}</div></section><section><h4>The hall (where they are)</h4><div class="branches">${columns('hall')}</div></section></div>
    <p class="note">Field honours work while ${p.sex === 'f' ? 'she' : 'he'} rides with a host; Hall honours where ${p.sex === 'f' ? 'she' : 'he'} is, when not riding.</p>
    ${p.magic ? `<p class="note">${she} spells are on ${she.toLowerCase()} spell sheet. Honours never change a spell.</p>` : ''}</div>`;
}
function draw() {
  if (!shown) return;
  const { w, pid } = shown, p = personOf(w, pid);
  if (!p || p.gone) return closeHonours();
  const h = html(w, p);
  if (el.dataset.was !== h) { el.dataset.was = h; el.innerHTML = h; }
}

function click(e) {
  if (e.target === el || e.target.closest('[data-close]')) return closeHonours();
  const t = e.target.closest('[data-honour]');
  if (!t || !shown) return;
  const { w, pid } = shown, p = personOf(w, pid), key = t.dataset.honour;
  if (!yours(w, p) || !open(p, key)) return;
  p.honourNext = p.honourNext === key ? null : key;
  draw();
}
function change(e) {
  if (!shown || !e.target.matches('[data-path]')) return;
  const p = personOf(shown.w, shown.pid);
  if (!yours(shown.w, p)) return;
  p.honourPath = e.target.value || null;
  e.target.blur();
  draw();
}

export function openHonours(w, pid) {
  const p = personOf(w, pid);
  if (!p) return false;
  if (!el) {
    el = document.createElement('div');
    el.id = 'honours';
    el.addEventListener('click', click);
    el.addEventListener('change', change);
    document.body.appendChild(el);
    // (Esc closes the sheet first, whatever else is open under it)
    addEventListener('keydown', e => { if (e.key === 'Escape' && shown) { e.stopImmediatePropagation(); e.preventDefault(); closeHonours(); } }, true);
    setInterval(() => { if (shown && !el.contains(document.activeElement)) draw(); }, 1000);
  }
  shown = { w, pid };
  el.hidden = false;
  el.dataset.was = '';
  draw();
  return true;
}
export function closeHonours() {
  shown = null;
  if (el) el.hidden = true;
}
