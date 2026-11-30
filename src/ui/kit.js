// The shared parts of the interface, in code; their look is ui/kit.css (from the approved mock-ups,
// tools/mockups/screens.html). Ink icons come from icons.js (CSS masks of assets/icons), a greyed button
// says why with ui/why.js, tooltips are ui/tooltip.js, and every <button> clicks (audio.js).
import { ico } from '../icons.js';
export { why } from './why.js';
export { ico };

export const attr = s => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

// Writes HTML only when it changed, so nothing under the pointer is rebuilt for nothing.
export const put = (el, html) => { if (el && el.dataset.was !== html) { el.dataset.was = html; el.innerHTML = html; } };

// A figure with its mark: "1,340 +38", "86 | 340". The words are in the tooltip.
export const num = (icon, value, extra = '', word = '', cls = '') => `<span class="num${cls ? ` ${cls}` : ''}" title="${attr(word)}">${ico(icon)}<b>${value}</b>${extra}</span>`;
export const also = v => `<small class="also">${v}</small>`;
export const change = n => (n ? `<span class="${n > 0 ? 'up' : 'down'}">${n > 0 ? '+' : ''}${n}</span>` : '');
export const figure = n => Math.floor(n).toLocaleString('en-US');

// A counted tab: what needs you, or a thing that opens (the goal, the log).
export const tab = (key, cls, icon, text, word, open = false) =>
  `<button class="att ${cls}${open ? ' open' : ''}" data-need="${key}" title="${attr(word)}">${ico(icon)}${text}</button>`;

// The darkened top and bottom of the screen that standing text is read against: put in once, just after the
// 3D view and the names drawn on it, under everything else.
export function edges(doc = document) {
  if (doc.querySelector('.hud-edge')) return;
  const after = doc.getElementById('world-labels') || doc.getElementById('view');
  for (const side of ['bottom', 'top']) {
    const el = Object.assign(doc.createElement('div'), { className: `hud-edge ${side}` });
    if (after) after.after(el); else doc.body.prepend(el);
  }
}
