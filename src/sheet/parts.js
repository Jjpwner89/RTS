// The pieces the sheet behind your lord's four doors is made of (tools/mockups/screens.html: realm, holdings, people,
// houses, tree, mage). Markup only; the look is the "sheet" part at the end of ui/kit.css.
import { ico, num, also, attr } from '../ui/kit.js';
import { faceOf } from '../world/realm.js';
import { lordOf } from '../world/people.js';
import { FACTIONS } from '../world/world.js';
import { SKILLS, levelOf, LORD_T } from '../world/lordt.js';
import { skillTip, lordTraits, lordTraitName, traitTip, skillLine } from '../world/lordsheet.js';

export { ico, num, also, attr };

export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const fig = n => Math.round(n).toLocaleString('en-US');
export const signed = n => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(Math.round(n)).toLocaleString('en-US')}`;
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : '');
export const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const minutes = s => `${Math.max(1, Math.round(s / 60))} min`;
export const tone = n => (n > 0 ? 'pos' : n < 0 ? 'neg' : '');

// Faces: a portrait (or initials) the size of a list row.
export const face = (w, p, tip = '', more = '') => `<span class="face" title="${esc(tip)}"${more}>${p ? faceOf(p, w) : ''}</span>`;
export const houseFace = (w, h, tip = '', more = '') => `<span class="face" style="background:${FACTIONS[h].color}" title="${esc(tip)}"${more}>${faceOf(lordOf(w, h) || FACTIONS[h], w)}</span>`;
// An ink mark where a face would stand.
export const mark = icon => `<span class="face mark">${ico(icon)}</span>`;
export const bigFace = (w, p, more = '') => `<span class="portrait big"${more}><span class="face">${p ? faceOf(p, w) : ''}</span></span>`;

// One line of a list: face or mark, name, a line under it, and a figure or a button at the end.
export const row = ({ lead = '', title, sub = '', end = '', act = '', on = false, tip = '', cls = '' }) =>
  `<div class="prow${on ? ' on' : ''}${cls ? ` ${cls}` : ''}"${act ? ` data-act="${act}"` : ''}${tip ? ` title="${esc(tip)}"` : ''}>${lead}<div class="grow"><b>${title}</b>${sub ? `<div class="sub">${sub}</div>` : ''}</div>${end}</div>`;
export const op = (n, cls = '', tip = '') => `<span class="op ${cls || tone(n) || 'dim'}"${tip ? ` title="${esc(tip)}"` : ''}>${typeof n === 'number' ? signed(n) : n}</span>`;
export const plain = (v, tip = '') => `<span class="op plain"${tip ? ` title="${esc(tip)}"` : ''}>${v}</span>`;

// A painted button. `why`: greyed, and the tooltip says why.
export const btn = (act, words, { why = '', on = false, tip = '', cls = '' } = {}) =>
  `<button class="btn sm${on ? ' on' : ''}${cls ? ` ${cls}` : ''}" data-act="${act}"${why ? ` disabled data-why="${esc(why)}"` : ''}${tip ? ` title="${esc(tip)}"` : ''}>${words}</button>`;
export const tag = (words, cls = '', tip = '', act = '') => `<span class="tag${cls ? ` ${cls}` : ''}"${tip ? ` title="${esc(tip)}"` : ''}${act ? ` data-act="${act}"` : ''}>${words}</span>`;
export const heading = (words, close = '', after = '') => `<div class="phead"><h4>${words}</h4>${after}${close ? btn(close, 'Close', { cls: 'close' }) : ''}</div>`;
export const h5 = (words, tip = '') => `<h4 class="part"${tip ? ` title="${esc(tip)}"` : ''}>${words}</h4>`;

// A line of an opened menu. `why`: greyed; `extra`: the price or the gain, at the end.
export const menuRow = (act, words, { extra = '', why = '', tip = '', cls = '' } = {}) =>
  `<button class="mrow${cls ? ` ${cls}` : ''}" data-act="${act}"${why ? ` disabled data-why="${esc(why)}"` : ''}${tip ? ` title="${esc(tip)}"` : ''}><span>${words}</span>${extra ? `<small>${extra}</small>` : ''}</button>`;
export const menuHead = words => `<div class="mhead">${words}</div>`;

// Your four skills and your lord's traits. The names under the marks are short; each tooltip gives the game's own.
export const SKILL_SHOWN = { command: ['battle', 'Command'], stewardship: ['castle', 'Rule'], diplomacy: ['crown', 'Court'], prowess: ['swords', 'Prowess'] };
export function skillsRow(w, p) {
  if (!p?.skills) return '';
  return `<div class="skills">${SKILLS.map(k => {
    const [icon, word] = SKILL_SHOWN[k], L = levelOf(p.skills[k]);
    const tip = p === lordOf(w, 0) ? skillTip(w, p, k) : `${skillLine(k, L)} (${L} of ${LORD_T.levels.length - 1})`;
    return `<span title="${esc(tip)}">${ico(icon)}<b>${L}</b><small>${word}</small></span>`;
  }).join('')}</div>`;
}
export const lordTraitTags = (w, p) => lordTraits(p).map(k => tag(esc(lordTraitName(k)), '', traitTip(w, p, k)));

// An opinion's reasons, as lines with an edge in its colour.
export const whys = rows => rows.map(([n, t]) => `<div class="why ${n > 0 ? 'pos' : 'neg'}"><b>${signed(n)}</b> ${esc(t)}</div>`).join('') || '<div class="why">Nothing either way yet</div>';

// A balance between your numbers and theirs.
export const tug = (mine, theirs) => `<div class="tug"><i style="width:${Math.round(mine / Math.max(1, mine + theirs) * 100)}%"></i><span></span></div>`;
